// Discord side of giveaways: the /server giveaway command, the Enter / Claim prize / confirm buttons, and the key forms.
// Prize keys are typed into a private form (modal), never into a channel, and are encrypted before they are saved.

import { splitRegionInput } from "./gwregionlink.js";
import { randomBytes } from "node:crypto";
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { parseRegions, describeRegions } from "./gwregion.js";
import { fetchDiscordFile, VIDEO_TYPES, MEDIA_MAX_BYTES } from "./gwmedia.js";
import { parseKeys, parseDuration, parseColor, parseImageUrl, cleanText } from "./gwparse.js";
import { ID, keyMessage, infoPayload } from "./gwrender.js";

const DRAFT_MS = 15 * 60_000;
const REFRESH_EVERY_MS = 20_000;
const eph = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
const NOT_SET_UP = "Giveaways are not set up on this bot. The bot owner needs to set `KEY_ENCRYPTION_SECRET` so prize keys can be stored safely.";

const idFrom = value => {
    const n = Number(String(value ?? "").replace(/\D/g, ""));
    if (!Number.isInteger(n) || n <= 0) throw new UserError("Pick a giveaway from the list.");
    return n;
};

export function createGiveawayHandlers({ db, giveaways, now = () => Date.now() }) {
    const drafts = new Map();
    const lastRefresh = new Map();

    function stash(data) {
        const t = now();
        for (const [k, v] of drafts) if (v.exp < t) drafts.delete(k);
        const nonce = randomBytes(8).toString("hex");
        drafts.set(nonce, { ...data, exp: t + DRAFT_MS });
        return nonce;
    }
    function take(nonce, i) {
        const d = drafts.get(nonce);
        drafts.delete(nonce);
        if (!d || d.exp < now() || d.userId !== i.user.id || d.guildId !== i.guildId) throw new UserError("That form expired. Run the command again.");
        return d;
    }

    function isManager(i) {
        if (i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return true;
        const roleId = db.getGiveawaySettings(i.guildId).manager_role_id;
        const roles = i.member?.roles;
        const ids = Array.isArray(roles) ? roles : [...(roles?.cache?.keys?.() ?? [])];
        return Boolean(roleId && ids.includes(roleId));
    }
    function needManager(i) {
        if (!i.inGuild()) throw new UserError("Use this command in a server.");
        if (!isManager(i)) throw new UserError("You need the Manage Server permission, or the giveaway manager role, to do this.");
    }
    function giveawayIn(i, value) {
        const g = db.getGiveaway(idFrom(value));
        if (!g || g.guild_id !== i.guildId) throw new UserError("I can't find that giveaway in this server.");
        return g;
    }

    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[giveaway] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.editReply({ content, embeds: [], components: [] }).catch(() => {});
        else await eph(i, content).catch(() => {});
    }

    // ---------- /server giveaway ----------
    function readCreate(o, i) {
        const textChannel = (c, what) => {
            if (c && ![0, 5].includes(c.type)) throw new UserError(`The ${what} must be a text channel.`);
            return c?.id ?? null;
        };
        const vid = o.getAttachment("video");
        if (vid && !Object.hasOwn(VIDEO_TYPES, String(vid.contentType ?? "").split(";")[0].toLowerCase())) throw new UserError("The video must be an MP4, WebM or MOV file.");
        if (vid && vid.size > MEDIA_MAX_BYTES) throw new UserError("That video is too big. Keep it under 10 MB.");
        const game = cleanText(o.getString("game"), 100);
        return {
            guild_id: i.guildId, host_id: i.user.id,
            title: o.getString("title"), duration_ms: parseDuration(o.getString("length") ?? "24h"),
            channel_id: textChannel(o.getChannel("channel"), "giveaway channel") ?? i.channelId,
            game_title: game, description: o.getString("description"),
            ...(r => ({ regions: parseRegions(r.regions), region_link: r.link }))(splitRegionInput(o.getString("regions"))),
            videoFile: vid ? { url: vid.url, contentType: vid.contentType, size: vid.size, name: vid.name } : null,
            image_url: parseImageUrl(o.getString("image"), "image"), thumbnail_url: parseImageUrl(o.getString("thumbnail"), "thumbnail"),
            color: parseColor(o.getString("color")), button_label: o.getString("buttonlabel"),
            require_role_ids: [o.getRole("requirerole")?.id, o.getRole("requirerole2")?.id].filter(Boolean), override_role_ids: [o.getRole("overriderole")?.id].filter(Boolean),
            bonus_role_ids: [o.getRole("bonusrole")?.id, o.getRole("bonusrole2")?.id].filter(Boolean),
            bonus_entries: o.getInteger("bonusentries") ?? 2, ping_role_id: o.getRole("pingrole")?.id ?? null,
            claim_hours: o.getInteger("claimhours") ?? 48, min_account_days: o.getInteger("accountage") ?? 0, min_member_days: o.getInteger("memberage") ?? 0,
            vouch_channel_id: textChannel(o.getChannel("vouchchannel"), "vouches channel"),
            auto_image: !o.getBoolean("noautoimage"), require_boost: o.getBoolean("boosters") === true, require_steam: o.getBoolean("steamverified") === true,
            start_in_ms: o.getString("startin") ? parseDuration(o.getString("startin"), { min: 0 }) : 0,
            rounds: o.getInteger("rounds") ?? 1, repeat_ms: o.getString("repeatevery") ? parseDuration(o.getString("repeatevery")) : null
        };
    }

    async function create(i) {
        needManager(i);
        const draft = readCreate(i.options, i);
        const nonce = stash({ draft, userId: i.user.id, guildId: i.guildId });
        await i.showModal({
            custom_id: `${ID.keysModal}:${nonce}`, title: "Prizes",
            components: [{ type: 1, components: [{
                type: 4, custom_id: "keys", label: "One prize per line (Name | KEY)", style: 2, required: true, max_length: 4000,
                placeholder: "Hades | KEY\nnitro: Discord Nitro | LINK\nmoney: $25 PayPal\nother: Signed poster"
            }] }]
        });
    }

    // ---------- boss fights: the server beats the boss together, every hit is an entry ----------
    async function boss(i) {
        needManager(i);
        const o = i.options, ch = o.getChannel("channel") ?? i.channel;
        if (!ch || ![0, 5].includes(ch.type)) throw new UserError("Pick a text channel for the fight.");
        const name = cleanText(o.getString("name"), 60);
        const draft = {
            boss: { max: o.getInteger("hp") ?? 50, name }, guild_id: i.guildId, channel_id: ch.id, host_id: i.user.id,
            title: cleanText(o.getString("title"), 80) ?? "👹 Boss fight", button_label: "Attack",
            description: "A boss is guarding the loot. **Hit Attack to fight it.** Every hit is an entry, and crits count triple. Take it down together before the timer runs out, or it escapes with everything.",
            duration_ms: parseDuration(o.getString("length") ?? "1h"), claim_hours: 48
        };
        const nonce = stash({ draft, userId: i.user.id, guildId: i.guildId });
        await i.showModal({
            custom_id: `${ID.keysModal}:${nonce}`, title: "The boss's loot",
            components: [{ type: 1, components: [{
                type: 4, custom_id: "keys", label: "One prize per line (Name | KEY)", style: 2, required: true, max_length: 4000,
                placeholder: "Hades | KEY\nThe winners are drawn from everyone who landed a hit."
            }] }]
        });
    }

    // ---------- supply crates: first to grab it wins ----------
    async function crate(i) {
        needManager(i);
        const o = i.options, ch = o.getChannel("channel") ?? i.channel;
        if (!ch || ![0, 5].includes(ch.type)) throw new UserError("Pick a text channel for the crate to drop in.");
        const within = o.getString("within");
        const windowMs = within ? parseDuration(within, { min: 0 }) : 0;
        if (windowMs > 7 * 86400_000) throw new UserError("Keep the drop window to a week or less.");
        const inTown = o.getString("where") === "town";
        // Armed: it waits, hidden, until something happens on the host's Twitch stream.
        const trig = o.getString("trigger");
        let trigger = null;
        if (trig) {
            const tw = (db.allStreamLinks?.() ?? []).find(l => l.platform === "twitch" && l.user_id === i.user.id && l.guild_id === i.guildId) ?? (db.allStreamLinks?.() ?? []).find(l => l.platform === "twitch" && l.user_id === i.user.id);
            if (!tw) throw new UserError("Link your Twitch channel first (`/server stream`), so I know whose stream to watch.");
            trigger = { type: trig, channel: String(tw.handle).toLowerCase(), min: trig === "bits" ? 500 : 0 };
        }
        const draft = {
            crate: inTown ? "town" : true, guild_id: i.guildId, channel_id: ch.id, host_id: i.user.id,
            title: cleanText(o.getString("title"), 80) ?? (inTown ? "🗺️ Hidden crate" : "🎁 Supply crate"), button_label: inTown ? "Find it in Hometown" : "Grab it!",
            description: inTown
                ? `A supply crate dropped somewhere in this server's **Hometown**. Follow the beam of light and walk right into it. **First to reach it wins.**\n[Open Hometown](https://steamvaluechecker.com/town/${i.guildId})`
                : "A supply crate just dropped. **First to grab it wins.** No raffle, no waiting, just be quick.",
            duration_ms: 24 * 3600_000, claim_hours: 48, color: 0xffb02e,
            // A surprise: somewhere inside the window, nobody knows when. Not even the host.
            start_in_ms: trigger ? 30 * 86400_000 : windowMs ? Math.floor(Math.random() * windowMs) : 0,
            ...(trigger ? { trigger } : {})
        };
        const nonce = stash({ draft, userId: i.user.id, guildId: i.guildId });
        await i.showModal({
            custom_id: `${ID.keysModal}:${nonce}`, title: "What's in the crate?",
            components: [{ type: 1, components: [{
                type: 4, custom_id: "keys", label: "One prize per line (Name | KEY)", style: 2, required: true, max_length: 4000,
                placeholder: "Hades | KEY\nEach prize goes to the next person who grabs it."
            }] }]
        });
    }

    async function keysSubmitted(i) {
        try {
            const d = take(i.customId.split(":")[1], i);
            const { keys, duplicates } = parseKeys(i.fields.getTextInputValue("keys"), d.draft.game_title ?? d.draft.title ?? "Prize");
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const { videoFile, ...rest } = d.draft;
            const video = videoFile ? await fetchDiscordFile(videoFile, { types: VIDEO_TYPES, what: "video" }) : null; // fetched after the reply is deferred, so it can't time out the form
            const { crate: isCrate, ...draftRest } = rest;
            const r = await giveaways.create({ ...draftRest, keys, video, ...(isCrate ? { crate: isCrate } : {}) });
            if (draftRest.boss) return void await i.editReply(`👹 **${(() => { try { return JSON.parse(db.getMeta?.(`gwboss:${r.id}`) || "{}").name; } catch { return null; } })() || "The boss"}** has spawned in <#${d.draft.channel_id}> with ${draftRest.boss.max} HP, guarding ${keys.length} prize${keys.length === 1 ? "" : "s"}. The fight ends <t:${Math.floor(r.ends_at / 1000)}:R>.`);
            if (isCrate && draftRest.trigger) {
                const what = { raid: "the next time someone raids", sub: "on the next sub or gift sub on", bits: "the next time someone cheers 500+ bits on" }[draftRest.trigger.type];
                return void await i.editReply(`🧨 Crate **#${r.id}** is armed with ${keys.length} prize${keys.length === 1 ? "" : "s"}. It drops in <#${d.draft.channel_id}> ${what} twitch.tv/${draftRest.trigger.channel}. (If nothing sets it off in 30 days, it drops anyway.)`);
            }
            if (isCrate) {
                return void await i.editReply(r.scheduled
                    ? `🎁 Crate **#${r.id}** is loaded with ${keys.length} prize${keys.length === 1 ? "" : "s"}. It'll drop in <#${d.draft.channel_id}> at a random moment. Even I won't tell you when. 🤫`
                    : `🎁 Crate **#${r.id}** just dropped in <#${d.draft.channel_id}> with ${keys.length} prize${keys.length === 1 ? "" : "s"}. First to grab wins.`);
            }
            const art = { auto: "Artwork was found automatically.", custom: "Using your image.", none: "No artwork (none was found; you can recreate it with an `image:` link)." }[r.imageSource];
            await i.editReply([
                r.rounds > 1 ? `Series created: **${r.rounds} rounds** scheduled in <#${d.draft.channel_id}>, the first starting <t:${Math.floor(r.starts_at / 1000)}:R> (giveaway #${r.ids.join(", #")}). Cancel any round with \`/server giveaway cancel\`.`
                  : r.scheduled ? `Giveaway **#${r.id}** is scheduled in <#${d.draft.channel_id}>. It starts <t:${Math.floor(r.starts_at / 1000)}:R> and runs until <t:${Math.floor(r.ends_at / 1000)}:R>.`
                  : `Giveaway **#${r.id}** is live in <#${d.draft.channel_id}> with ${r.prizes} prize${r.prizes === 1 ? "" : "s"}. It ends <t:${Math.floor(r.ends_at / 1000)}:R>.${r.videoDropped ? "\n⚠️ It went out without your video. Give the bot **Attach Files** in that channel and keep the video under the server's upload limit." : ""}`,
                art, duplicates ? `${duplicates} duplicate key${duplicates === 1 ? " was" : "s were"} skipped.` : null,
                "Your keys are encrypted. The bot deletes each one once the winner confirms, and sends back any that go unused."
            ].filter(Boolean).join("\n"));
        } catch (err) { await failed(i, err); }
    }

    // the regions box on /giveaway rules: codes, a region link, or both; "nolink" takes the link off
    function regionPatch(raw) {
        if (raw === null) return {};
        if (/^\s*no\s*link\s*$/i.test(raw)) return { region_link: "" };
        const r = splitRegionInput(raw);
        return { ...(r.regions ? { regions: r.regions } : {}), ...(r.link ? { region_link: r.link } : {}) };
    }

    async function rules(i) {
        needManager(i);
        const g = giveawayIn(i, i.options.getString("giveaway", true));
        const o = i.options, ids = names => names.map(n => o.getRole(n)?.id).filter(Boolean);
        const patch = {
            clear: o.getBoolean("clear") === true, require_role_ids: ids(["requirerole", "requirerole2"]), override_role_ids: ids(["overriderole"]), bonus_role_ids: ids(["bonusrole"]),
            bonus_entries: o.getInteger("bonusentries") ?? undefined, require_all: o.getBoolean("needall") ?? undefined, ...regionPatch(o.getString("regions")), require_wishlist: (w => (w === null ? undefined : /^(none|off|no)$/i.test(w.trim()) ? "" : w))(o.getString("wishlist")), require_steam: o.getBoolean("steamverified") ?? undefined
        };
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const row = await giveaways.updateRules(g.id, patch);
        const lines = [];
        const list = v => String(v ?? "").split(",").filter(Boolean).map(r => `<@&${r}>`).join(", ");
        lines.push(row.require_role_id ? `Needs ${row.require_all ? "all of" : "one of"}: ${list(row.require_role_id)}` : "No role needed");
        if (row.override_role_id) lines.push(`Skips every requirement: ${list(row.override_role_id)}`);
        if (row.bonus_role_id) lines.push(`${row.bonus_entries} entries for: ${list(row.bonus_role_id)}`);
        if (row.regions) lines.push(`Regions: ${describeRegions(row.regions)}`);
        if (row.require_steam) lines.push("Steam Verified members only");
        if (row.require_wishlist) lines.push(`Wishlist raffle: ${row.require_wishlist} must be on their wishlist`);
        return i.editReply({ content: `Updated the rules for giveaway #${g.id}.\n${lines.join("\n")}`, allowedMentions: { parse: [] } });
    }

    async function manage(i, action) {
        needManager(i);
        const g = giveawayIn(i, i.options.getString("giveaway", true));
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        if (action === "end") {
            const r = await giveaways.end(g.id, { by: i.user.id });
            return i.editReply(`Ended. ${r.winners.length} winner${r.winners.length === 1 ? "" : "s"} drawn.${r.unused ? ` ${r.unused} unused key${r.unused === 1 ? " was" : "s were"} sent to you by DM.` : ""}`);
        }
        if (action === "cancel") {
            const r = await giveaways.cancel(g.id);
            return i.editReply(`Canceled.${r.unused ? ` ${r.unused} unused key${r.unused === 1 ? " was" : "s were"} sent to you by DM and deleted from the bot.` : ""}`);
        }
        if (action === "reroll") {
            const user = i.options.getUser("winner");
            const r = await giveaways.reroll(g.id, { userId: user?.id ?? null });
            return i.editReply(`Drew ${r.winners.length} new winner${r.winners.length === 1 ? "" : "s"}. They were announced in the channel.`);
        }
        if (action === "info") {
            return i.editReply(infoPayload(g, db.listKeys(g.id), db.countEntries(g.id)));
        }
    }

    async function replace(i) {
        needManager(i);
        const g = giveawayIn(i, i.options.getString("giveaway", true));
        const user = i.options.getUser("winner", true);
        if (!db.keyForWinner(g.id, user.id)) throw new UserError("That person did not win a prize in this giveaway.");
        const nonce = stash({ giveawayId: g.id, winner: user.id, userId: i.user.id, guildId: i.guildId });
        await i.showModal({
            custom_id: `${ID.replaceModal}:${nonce}`, title: "Replacement key",
            components: [{ type: 1, components: [{ type: 4, custom_id: "key", label: "The new key", style: 1, required: true, max_length: 200 }] }]
        });
    }

    async function replaceSubmitted(i) {
        try {
            const d = take(i.customId.split(":")[1], i);
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const r = await giveaways.replaceKey(d.giveawayId, d.winner, i.fields.getTextInputValue("key"));
            await i.editReply(`Replaced. <@${d.winner}> ${r.told ? "was told by DM" : "was told in the channel"} to press **Claim prize** again.`);
        } catch (err) { await failed(i, err); }
    }

    // ---------- repost a finished giveaway ----------
    async function repost(i) {
        needManager(i);
        const g = giveawayIn(i, i.options.getString("giveaway", true));
        if (!["ended", "cancelled"].includes(g.status)) throw new UserError("That giveaway hasn't finished yet. You can repost it once it's over.");
        const len = i.options.getString("length"), ch = i.options.getChannel("channel");
        if (ch && ![0, 5].includes(ch.type)) throw new UserError("Pick a text channel to post it in.");
        const leftover = db.listKeys(g.id).filter(k => k.status === "available" && k.has_key).length;
        const nonce = stash({ giveawayId: g.id, userId: i.user.id, guildId: i.guildId, duration_ms: len ? parseDuration(len) : null, channel_id: ch?.id ?? null, leftover });
        await i.showModal(repostModal(g, nonce, leftover));
    }

    function repostModal(g, nonce, leftover) {
        return {
            custom_id: `${ID.repostModal}:${nonce}`, title: `Repost: ${g.title}`.slice(0, 45),
            components: [{ type: 1, components: [{
                type: 4, custom_id: "keys", style: 2, max_length: 4000, required: !leftover,
                label: leftover ? "New keys (optional)" : "New keys, one per line",
                placeholder: leftover ? `Leave empty to reuse the ${leftover} key${leftover === 1 ? "" : "s"} nobody got last time` : "Game Name: XXXXX-XXXXX-XXXXX"
            }] }]
        };
    }

    /** The "Run it again" button on the host's end-of-giveaway DM. Only the host can use it. */
    async function repostFromHost(i, id) {
        const g = db.getGiveaway(id);
        if (!g || g.host_id !== i.user.id) throw new UserError("Only the person who hosted this giveaway can run it again from here.");
        if (!["ended", "cancelled"].includes(g.status)) throw new UserError("That giveaway hasn't finished yet.");
        const leftover = db.listKeys(g.id).filter(k => k.status === "available" && k.has_key).length;
        const nonce = stash({ giveawayId: g.id, userId: i.user.id, guildId: i.guildId ?? null, duration_ms: null, channel_id: null, leftover });
        await i.showModal(repostModal(g, nonce, leftover));
    }

    async function repostSubmitted(i) {
        try {
            const d = take(i.customId.split(":")[1], i);
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const g = db.getGiveaway(d.giveawayId);
            const typed = String(i.fields.getTextInputValue("keys") ?? "").trim();
            const parsed = typed ? parseKeys(typed, g?.game_title ?? g?.title ?? "Prize") : { keys: null, duplicates: 0 };
            const r = await giveaways.repost(d.giveawayId, { host_id: i.user.id, keys: parsed.keys, duration_ms: d.duration_ms, channel_id: d.channel_id });
            await i.editReply([
                `🔁 Reposted as giveaway **#${r.id}** in <#${d.channel_id || g.channel_id}>. It ends <t:${Math.floor(r.ends_at / 1000)}:R>.`,
                r.carried ? `Reused ${r.carried} key${r.carried === 1 ? "" : "s"} from last time.` : `${r.prizes} new key${r.prizes === 1 ? "" : "s"} locked in.`,
                parsed.duplicates ? `${parsed.duplicates} duplicate key${parsed.duplicates === 1 ? " was" : "s were"} skipped.` : null,
                r.videoDropped ? "The video was too big to repost, so it went up without it." : null
            ].filter(Boolean).join("\n"));
        } catch (err) { await failed(i, err); }
    }

    async function list(i) {
        needManager(i);
        const rows = db.listGiveaways(i.guildId, { limit: 15 });
        const lines = rows.map(g => `**#${g.id}** ${g.title}: ${g.status}${g.status === "active" ? `, ends <t:${Math.floor(g.ends_at / 1000)}:R>` : ""}, ${db.countEntries(g.id)} entries${g.regions ? `, 🌍 ${describeRegions(g.regions)}` : ""}`);
        const st = db.giveawayStats(i.guildId);
        const footer = st.giveaways ? { text: `${st.giveaways} run · ${st.entries} entries from ${st.people} people · ${st.won} prizes won${st.claimRate === null ? "" : `, ${st.claimRate}% claimed`}` } : undefined;
        return i.reply({ embeds: [{ color: 0xff9800, title: "Giveaways", description: lines.join("\n") || "None yet. Start one with `/server giveaway create`.", footer }], flags: MessageFlags.Ephemeral });
    }

    async function setup(i) {
        if (!i.inGuild()) throw new UserError("Use this command in a server.");
        if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) throw new UserError("You need the Manage Server permission to change giveaway settings.");
        const vouch = i.options.getChannel("vouchchannel");
        const role = i.options.getRole("managerrole");
        const clear = i.options.getBoolean("clear");
        const gwChannel = i.options.getChannel("giveawaychannel");
        if (vouch && ![0, 5].includes(vouch.type)) throw new UserError("The vouches channel must be a text channel.");
        if (gwChannel && ![0, 5].includes(gwChannel.type)) throw new UserError("The giveaway channel must be a text channel.");
        const patch = {};
        if (vouch) patch.vouch_channel_id = vouch.id;
        if (role) patch.manager_role_id = role.id;
        if (gwChannel) patch.giveaway_channel_id = gwChannel.id;
        const pause = i.options.getInteger("winnerpause");
        if (pause !== null && pause !== undefined) patch.win_cooldown_days = pause;
        if (clear) { patch.vouch_channel_id = null; patch.manager_role_id = null; patch.giveaway_channel_id = null; patch.win_cooldown_days = 0; }
        const reveal = clear ? "instant" : i.options.getString("reveal");
        if (reveal) db.setMeta?.(`gwshow:${i.guildId}`, reveal === "royale" ? "royale" : "");
        const s = Object.keys(patch).length ? db.setGiveawaySettings(i.guildId, patch) : db.getGiveawaySettings(i.guildId);
        const note = [];
        const bu = i.options.getUser("block"), uu = i.options.getUser("unblock");
        if (bu) {
            if (bu.id === i.user.id) throw new UserError("You can't block yourself.");
            if (bu.bot) throw new UserError("Bots can't enter giveaways anyway.");
            const r = giveaways.setBlocked(i.guildId, bu.id, true, i.user.id);
            note.push(r === "added" ? `🚫 <@${bu.id}> can no longer enter your giveaways, and any open entries of theirs were removed.` : r === "full" ? "The block list is full (200). Unblock someone first." : `<@${bu.id}> is already blocked.`);
        }
        if (uu) note.push(giveaways.setBlocked(i.guildId, uu.id, false) === "removed" ? `✅ <@${uu.id}> can enter your giveaways again.` : `<@${uu.id}> wasn't blocked.`);
        const blocked = giveaways.blockedList(i.guildId);
        return eph(i, [
            ...note,
            `Vouches channel: ${s.vouch_channel_id ? `<#${s.vouch_channel_id}>` : "a channel named #vouches, if there is one"}`,
            `Giveaway manager role: ${s.manager_role_id ? `<@&${s.manager_role_id}>` : "none (only people with Manage Server)"}`,
            `Giveaway channel (network-wide giveaways from the bot owner): ${s.giveaway_channel_id ? `<#${s.giveaway_channel_id}>` : "the alert channel, if one is set"}`,
            `Winner reveal: ${db.getMeta?.(`gwshow:${i.guildId}`) === "royale" ? "🪂 battle royale (everyone who entered gets knocked out live until the winners are left)" : "instant"}`,
            `Winners sit out: ${s.win_cooldown_days ? `${s.win_cooldown_days} day${s.win_cooldown_days === 1 ? "" : "s"} after a prize` : "off"}`,
            `Blocked from your giveaways: ${blocked.length ? blocked.slice(0, 15).map(b => `<@${b.discord_id}>`).join(", ") + (blocked.length > 15 ? ` and ${blocked.length - 15} more` : "") : "nobody"}`
        ].join("\n"));
    }

    async function handleCommand(i) {
        if (!giveaways) return eph(i, NOT_SET_UP);
        try {
            switch (i.options.getSubcommand()) {
                case "create": return await create(i);
                case "end": return await manage(i, "end");
                case "cancel": return await manage(i, "cancel");
                case "reroll": return await manage(i, "reroll");
                case "info": return await manage(i, "info");
                case "replace": return await replace(i);
                case "repost": return await repost(i);
                case "crate": return await crate(i);
                case "boss": return await boss(i);
                case "rules": return await rules(i);
                case "list": return await list(i);
                case "setup": return await setup(i);
            }
        } catch (err) { await failed(i, err); }
    }

    // ---------- buttons ----------
    function who(i) {
        const roles = i.member?.roles;
        return {
            userId: i.user.id, channelId: i.channelId ?? i.channel?.id ?? null,
            roleIds: Array.isArray(roles) ? roles : [...(roles?.cache?.keys?.() ?? [])],
            boosting: Boolean(i.member?.premiumSinceTimestamp ?? i.member?.premiumSince), joinedAt: i.member?.joinedTimestamp ?? null, createdAt: i.user.createdTimestamp ?? null
        };
    }

    async function enter(i, id) {
        const r = await giveaways.enter(id, who(i));
        const todo = r.steps?.length ? `\n\n**Before the draw, make sure you did these:**\n${r.steps.map((s, n) => `${n + 1}. [${s.label.replace(/[\[\]]/g, "")}](${s.url})`).join("\n")}\nWinners may be checked, and a new winner is drawn if a step was skipped.` : "";
        if (r.boss) {
            const line = r.defeated ? `💀 **You landed the final blow on ${r.name}!** It's down. The winners get drawn right now.`
                : `${r.crit ? "💥 **CRITICAL HIT!**" : "⚔️ **Hit!**"} ${r.name} took ${r.hit} damage. **${r.hp.toLocaleString()} / ${r.max.toLocaleString()} HP** left.`;
            return void await eph(i, `${line}\nYou have **${r.entries}** entr${r.entries === 1 ? "y" : "ies"}${r.entries >= 10 ? " (that's the max)" : ""}. Attack again in 20 seconds to add more.`);
        }
        if (r.crate) return void await eph(i, "🎁 **You grabbed it!** Keep an eye on your DMs, the prize is on its way once the crate's empty.");
        await eph(i, r.status === "left" ? "You left the giveaway." : `You're in!${r.entries > 1 ? ` You have ${r.entries} entries.` : ""} Press the button again to leave. Good luck!${todo}`);
        const t = now();
        if (t - (lastRefresh.get(id) ?? 0) > REFRESH_EVERY_MS) { if (lastRefresh.size > 2000) lastRefresh.clear(); lastRefresh.set(id, t); giveaways.refresh(id).catch(() => {}); }
    }

    async function claim(i, id) {
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const c = giveaways.prepareClaim(id, i.user.id);
        let sent = false;
        try { await i.user.send(keyMessage(c.giveaway, c.key.label, c.plain, { kind: c.key.kind })); sent = true; } catch { /* DMs are closed */ }
        if (sent) {
            await giveaways.delivered(c.key.id, "dm");
            await i.editReply("I sent your prize to your DMs. After you redeem it, I'll ask you to confirm.");
        } else {
            // Hand the key over here, visible only to the winner.
            await i.editReply(keyMessage(c.giveaway, c.key.label, c.plain, { fallback: true, kind: c.key.kind }));
            await giveaways.delivered(c.key.id, "channel");
        }
    }

    async function handleButton(i) {
        if (!giveaways) return eph(i, NOT_SET_UP);
        const [kind, rest] = i.customId.split(":");
        try {
            if (kind === ID.enter) return await enter(i, Number(rest));
            if (kind === ID.claim) return await claim(i, Number(rest));
            if (kind === ID.confirm) {
                const r = await giveaways.confirm(Number(rest), i.user.id);
                return await i.update({ content: `Confirmed ✅${r.vouched ? " It was posted in the vouches channel." : ""}\n📸 **Want to add proof?** It's optional. Reply here with a screenshot or short video of the redeemed game in the next ${r.proofMinutes} minutes and I'll post it next to your confirmation.`, embeds: [], components: [] });
            }
            if (kind === ID.repostHost) return await repostFromHost(i, Number(rest));
            if (kind === ID.reproof) {
                const r = giveaways.reopenProof(Number(rest), i.user.id);
                return await i.reply({ content: `📸 Go ahead and send your screenshot (or a short video) here in my DMs. I'll keep the door open for ${r.minutes} minutes.`, flags: MessageFlags.Ephemeral });
            }
            if (kind === ID.problem) {
                const r = await giveaways.reportProblem(Number(rest), i.user.id);
                return await i.update({ content: `${r.hostTold ? "The host has been told and will sort it out." : "I couldn't reach the host, so please message them directly."}`, embeds: [], components: [] });
            }
        } catch (err) { await failed(i, err); }
    }

    async function handleModal(i) {
        if (!giveaways) return eph(i, NOT_SET_UP);
        if (i.customId.startsWith(`${ID.keysModal}:`)) return keysSubmitted(i);
        if (i.customId.startsWith(`${ID.replaceModal}:`)) return replaceSubmitted(i);
        if (i.customId.startsWith(`${ID.repostModal}:`)) return repostSubmitted(i);
    }

    async function handleAutocomplete(i) {
        const q = String(i.options.getFocused() ?? "").toLowerCase();
        if (!i.inGuild() || !giveaways || !isManager(i)) return i.respond([]);
        return i.respond(db.listGiveaways(i.guildId, { limit: 25 })
            .filter(g => !q || g.title.toLowerCase().includes(q) || String(g.id) === q.replace("#", ""))
            .map(g => ({ name: `#${g.id} ${g.title} (${g.status})`.slice(0, 100), value: String(g.id) })));
    }

    return { handleCommand, handleButton, handleModal, handleAutocomplete };
}
