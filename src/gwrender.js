// Messages for giveaways: plain Discord API objects, so they can be tested without Discord and sent by the bot or the dashboard.
// Prize keys appear only in the private DM or reply sent to the winner (keyMessage). Nothing else here ever receives one.

const COLOR = 0xff9800;
const GREEN = 0x57f287;
const GREY = 0x8b95a5;
const RED = 0xed4245;
import { isVideoLink } from "./gwparse.js";
import { describeRegions } from "./gwregion.js";
import { roleIds } from "./gwroles.js";
import { crossServerParts, stepParts, stepRows } from "./gwpartner.js";
import { kindInfo, isCode, theme } from "./prizes.js";
const GALLERY_URL = "https://store.steampowered.com/";
const safeUrl = u => (typeof u === "string" && /^https:\/\//i.test(u) ? u : undefined);
const ts = (ms, f = "R") => `<t:${Math.floor(ms / 1000)}:${f}>`;
const role = id => `<@&${id}>`;

export const ID = { enter: "gw_enter", claim: "gw_claim", confirm: "gw_confirm", problem: "gw_problem", keysModal: "gw_keys", replaceModal: "gw_replace", reproof: "gw_reproof", repostModal: "gw_repost", repostHost: "gw_rehost" };

export const messageLink = g => (g.message_id ? `https://discord.com/channels/${g.guild_id}/${g.channel_id}/${g.message_id}` : null);

/** "🎮 **Hades** ×2" for the prize list, in the order the host listed them. Each prize type has its own icon. */
export function prizeSummary(keys) {
    const order = [];
    const count = new Map();
    const id = k => `${k.kind ?? "key"}\u0000${k.label}`;
    for (const k of keys) { if (!count.has(id(k))) order.push(k); count.set(id(k), (count.get(id(k)) ?? 0) + 1); }
    return order.map(k => `${kindInfo(k.kind).icon} **${k.label}**${count.get(id(k)) > 1 ? ` ×${count.get(id(k))}` : ""}`);
}

function requirements(g) {
    const r = [];
    if (g.regions) r.push(`🌍 Regions: ${describeRegions(g.regions)}${g.require_steam ? " (checked through Steam)" : " (checked against your Steam country or the region you set)"}`);
    if (g.require_boost) r.push("Server boosters only");
    if (g.require_steam) r.push("Must be Steam Verified");
    if (g.require_wishlist) r.push(`📜 Wishlist raffle: have **${g.require_wishlist}** on your wishlist`);
    const need = roleIds(g.require_role_id);
    if (need.length) r.push(need.length === 1 ? `Must have ${role(need[0])}` : `Must have ${g.require_all ? "all of" : "one of"}: ${need.map(role).join(", ")}`);
    if (g.min_account_days) r.push(`Discord account at least ${g.min_account_days} days old`);
    if (g.min_member_days) r.push(`⏳ In this server at least ${g.min_member_days} days`);
    const bonus = roleIds(g.bonus_role_id);
    if (bonus.length && g.bonus_entries > 1) r.push(`${bonus.map(role).join(", ")} get ${g.bonus_entries} entries`);
    const skip = roleIds(g.override_role_id);
    if (skip.length) r.push(`${skip.map(role).join(", ")} skip these requirements`);
    return r;
}

/** Who won what, for the finished giveaway post. */
function winnerLines(keys) {
    const won = keys.filter(k => k.winner_id && ["assigned", "delivered", "problem", "confirmed"].includes(k.status));
    return won.map(k => `${kindInfo(k.kind).icon} **${k.label}** → <@${k.winner_id}>${k.status === "confirmed" ? " ✅" : ""}`);
}

/** The giveaway post. state: "active" | "ended" | "cancelled". */
export function giveawayPayload(g, keys, entryCount, state = g.status) {
    const lines = prizeSummary(keys);
    const cross = g.is_global && g.host_name ? crossServerParts(g) : null; // a cross-server giveaway says so and who hosts it
    const tasks = cross ? null : stepParts(g); // a normal giveaway can ask for steps too
    const th = theme(keys);
    const winners = state === "ended" ? winnerLines(keys) : [];
    const shown = lines.slice(0, 12);
    if (lines.length > shown.length) shown.push(`…and ${lines.length - shown.length} more`);

    // The prizes sit in a quote block under the host's own text, so the top of the post is the first thing people read.
    const prizeBlock = shown.map(l => `> ${l}`).join("\n");
    const description = [
        g.description ?? null,
        `**${keys.length === 1 ? "PRIZE" : `PRIZES (${keys.length})`}**\n${prizeBlock}`.slice(0, 2600)
    ].filter(Boolean).join("\n\n");

    const fields = state === "active"
        ? [
            { name: "⏰ Ends", value: `${ts(g.ends_at)}\n${ts(g.ends_at, "f")}`, inline: true },
            { name: "👑 Hosted by", value: cross ? cross.hostLine : g.host_id === "deleted" ? "-" : `<@${g.host_id}>`, inline: true },
            { name: "🎟️ Entries", value: `**${entryCount}**`, inline: true }
        ]
        : [
            { name: "⏰ Ended", value: ts(g.ended_at ?? g.ends_at), inline: true },
            { name: "👑 Hosted by", value: cross ? cross.hostLine : g.host_id === "deleted" ? "-" : `<@${g.host_id}>`, inline: true },
            { name: "🎟️ Entries", value: `**${entryCount}**`, inline: true }
        ];
    if (state === "ended") fields.push({ name: winners.length ? (winners.length === 1 ? "🎉 Winner" : `🎉 Winners (${winners.length})`) : "😔 No winner", value: (winners.join("\n") || "Nobody entered, so nobody won.").slice(0, 1000) });
    const req = requirements(g);
    if (req.length && state === "active") fields.push({ name: "📋 To enter", value: req.join("\n").slice(0, 1000) });
    if (cross?.howToEnter && state === "active") fields.push({ name: "How to enter", value: `${cross.howToEnter}\n\n${cross.stepsNote}`.slice(0, 1020) });
    if (tasks?.howToEnter && state === "active") fields.push({ name: "✅ Required steps", value: `${tasks.howToEnter}\n\n${tasks.stepsNote}`.slice(0, 1020) });

    // A video can't sit inside an embed, so its link goes in the message text where Discord plays it.
    const video = safeUrl(g.image_url) && isVideoLink(g.image_url);
    const headline = state === "cancelled" ? "🚫 CANCELED" : state === "ended" ? (winners.length ? "🏁 GIVEAWAY ENDED" : "🏁 GIVEAWAY ENDED · NO WINNER") : `${th.icon} ${th.name}`;
    const embed = {
        color: state === "cancelled" ? GREY : state === "ended" ? (winners.length ? GREEN : GREY) : (g.color ?? th.color),
        author: cross?.author ?? { name: headline },
        title: state === "cancelled" ? `${g.title} (canceled)` : g.title,
        description,
        fields,
        image: safeUrl(g.image_url) && !video ? { url: g.image_url } : undefined,
        thumbnail: safeUrl(g.thumbnail_url) && !isVideoLink(g.thumbnail_url) ? { url: g.thumbnail_url } : undefined,
        footer: { text: state === "active"
            ? (cross ? `${cross.footerNote}  •  Press the button to enter, press it again to leave` : `Giveaway #${g.id}  •  Press the button to enter, press it again to leave`)
            : (cross ? cross.footerNote : `Giveaway #${g.id}`) },
        timestamp: state === "active" && g.ends_at ? new Date(g.ends_at).toISOString() : undefined
    };
    const enter = {
        type: 2, style: 3, custom_id: `${ID.enter}:${g.id}`, disabled: state !== "active",
        label: state === "active" ? (g.button_label || "Enter giveaway") : state === "cancelled" ? "Canceled" : "Ended",
        emoji: { name: state === "active" ? "🎉" : state === "cancelled" ? "🚫" : "🏁" }
    };
    // Embeds that share a url are shown by Discord as one picture gallery, so extra prize art rides in extra embeds.
    const extra = [];
    try { extra.push(...JSON.parse(g.gallery || "[]").filter(u => safeUrl(u) && !isVideoLink(u)).slice(0, 3)); } catch { /* ignore a bad value */ }
    const embeds = [embed];
    if (extra.length && embed.image) {
        embed.url = GALLERY_URL;
        for (const u of extra) embeds.push({ url: GALLERY_URL, image: { url: u } });
    }
    const row = [enter];
    if (state === "active" && /^https:\/\/[^\s]{4,300}$/.test(g.region_link ?? "")) row.push({ type: 2, style: 5, url: g.region_link, label: "Check region", emoji: { name: "🌍" } });
    const payload = { embeds, components: [{ type: 1, components: row }, ...(state === "active" ? stepRows((cross ?? tasks)?.buttons ?? []) : [])] };
    const ping = state === "active" && g.ping_role_id ? role(g.ping_role_id) : null;
    const content = [ping, video ? g.image_url : null].filter(Boolean).join("\n");
    if (content) payload.content = content;
    if (ping) payload.allowedMentions = { roles: [g.ping_role_id] };
    return payload;
}

/** Status wording that fits the prize: a code is "sent" and "redeemed", money is "on its way" and "received". */
const statusText = k => (isCode(k.kind) ? STATUS[k.status] : ({ delivered: "host will send it", confirmed: "received" }[k.status] ?? STATUS[k.status])) ?? k.status;
const ICON = { assigned: "⏳", delivered: "📨", confirmed: "✅", problem: "⚠️", available: "➖", expired: "⌛", returned: "➖" };
const STATUS = { assigned: "waiting to claim", delivered: "key sent", confirmed: "redeemed", problem: "reported a problem", available: "no winner", expired: "expired", returned: "no winner" };

/** The winners message, kept up to date as people claim and confirm. */
export function winnersPayload(g, keys) {
    const mentions = [];
    const lines = keys.map(k => {
        if (k.winner_id) mentions.push(k.winner_id);
        return `${ICON[k.status] ?? "•"} ${kindInfo(k.kind).icon} **${k.label}** → ${k.winner_id ? `<@${k.winner_id}>` : "no winner"} · *${statusText(k)}*`;
    });
    const waiting = keys.some(k => ["assigned", "delivered", "problem"].includes(k.status) && k.winner_id);
    const embed = {
        color: GREEN, title: `🏆 Winners: ${g.title}`,
        author: g.is_global && g.host_name ? { name: `Cross-server giveaway · hosted by ${g.host_name}` } : { name: "🎉 Winners" },
        description: lines.join("\n").slice(0, 4000),
        thumbnail: safeUrl(g.thumbnail_url) && !isVideoLink(g.thumbnail_url) ? { url: g.thumbnail_url } : undefined,
        footer: { text: `${g.is_global ? "" : `Giveaway #${g.id}  •  `}Winners have ${g.claim_hours} hours to press Claim prize` }
    };
    const payload = {
        content: mentions.length ? `🎉 Congratulations ${[...new Set(mentions)].slice(0, 30).map(id => `<@${id}>`).join(" ")}! Press **Claim prize** below.` : undefined,
        embeds: [embed], allowedMentions: { users: [...new Set(mentions)].slice(0, 30) },
        components: waiting ? [{ type: 1, components: [{ type: 2, style: 3, label: "Claim prize", emoji: { name: "🎁" }, custom_id: `${ID.claim}:${g.id}` }] }] : []
    };
    return payload;
}

/** The private message that carries the key, or tells the winner what happens next for a prize the host sends themselves. */
export function keyMessage(g, label, plain, { fallback = false, kind = "key" } = {}) {
    const info = kindInfo(kind);
    const host = g.host_id && g.host_id !== "deleted" ? `<@${g.host_id}>` : "the host";
    const manual = !isCode(kind);
    return {
        content: fallback ? "Your DMs are closed, so the prize is posted here:" : undefined,
        embeds: [{
            color: GREEN, title: `${info.icon} Your prize: ${label}`,
            description: manual
                ? `From **${g.title}**\n\n${host} will send this to you directly, so keep an eye on your DMs and make sure you can receive messages from them.${plain && plain !== "-" ? `\n\n**Note from the host:**\n${plain}` : ""}`
                : `From **${g.title}**\n\n\`\`\`\n${plain}\n\`\`\`${kind === "nitro" ? "\nOpen the link while signed in to Discord to claim your Nitro." : ""}`,
            footer: { text: manual ? "When it arrives you will be asked to confirm. You can press Claim prize again to see this message." : "Keep this private. After you redeem it you will be asked to confirm. You can press Claim prize again if you lose this message." }
        }]
    };
}

/** "Did it work?" prompt, sent to the winner by DM or, if DMs are closed, in the giveaway channel. */
export function confirmPayload(g, key, { reminder = false } = {}) {
    return {
        embeds: [{
            color: COLOR, title: isCode(key.kind) ? (reminder ? "Reminder: did your key work?" : "Did your key work?") : (reminder ? "Reminder: did your prize arrive?" : "Did your prize arrive?"),
            description: `You won **${key.label}** in **${g.title}**. ${isCode(key.kind) ? "Once you have redeemed it" : "Once you have received it"}, let us know. Confirming also posts a short thank-you in the server's vouches channel.`
        }],
        components: [{ type: 1, components: [
            { type: 2, style: 3, label: isCode(key.kind) ? "Yes, it redeemed" : "Yes, I got it", custom_id: `${ID.confirm}:${key.id}` },
            { type: 2, style: 4, label: isCode(key.kind) ? "It didn't work" : "Not yet", custom_id: `${ID.problem}:${key.id}` }
        ] }]
    };
}

/** Posted in the vouches channel. */
export function vouchPayload(g, key, winnerId) {
    const link = messageLink(g);
    return {
        embeds: [{
            color: GREEN, title: "✅ Verified",
            description: `<@${winnerId}> confirmed that their ${kindInfo(key.kind).icon} **${key.label}** ${isCode(key.kind) ? "key redeemed successfully" : "prize arrived"}.`,
            fields: [
                { name: "Giveaway", value: link ? `[${g.title}](${link})` : g.title, inline: true },
                { name: "Hosted by", value: g.host_id === "deleted" ? "-" : `<@${g.host_id}>`, inline: true }
            ],
            timestamp: new Date().toISOString()
        }],
        allowedMentions: { parse: [] }
    };
}

/** A winner's screenshot, posted in the vouches channel. The picture is attached, not linked, so it does not expire. */
export function proofPayload(g, key, winnerId, fileName, file, video = false) {
    const link = messageLink(g);
    return {
        embeds: [{
            color: GREEN, title: "📸 Proof",
            description: `<@${winnerId}> added a ${video ? "video" : "screenshot"} of their ${kindInfo(key.kind).icon} **${key.label}**.`,
            fields: [{ name: "Giveaway", value: link ? `[${g.title}](${link})` : g.title, inline: true }],
            ...(video ? {} : { image: { url: `attachment://${fileName}` } }),
            timestamp: new Date().toISOString()
        }],
        files: [{ attachment: file, name: fileName }],
        allowedMentions: { parse: [] }
    };
}

/** For the host: where each prize is. Never shows key values. */
export function infoPayload(g, keys, entryCount) {
    const lines = keys.map(k => `${ICON[k.status] ?? "•"} **${k.position}. ${k.label}** ${k.winner_id ? `→ <@${k.winner_id}> ` : ""}(${STATUS[k.status] ?? k.status})`);
    return {
        embeds: [{
            color: g.color ?? COLOR, title: g.title,
            description: lines.join("\n").slice(0, 4000) || "No prizes.",
            fields: [
                { name: "Status", value: g.status, inline: true }, { name: "Entries", value: String(entryCount), inline: true },
                { name: g.status === "active" ? "Ends" : "Ended", value: ts(g.ended_at ?? g.ends_at), inline: true }
            ],
            footer: { text: "Prize keys are never shown here" }
        }],
        allowedMentions: { parse: [] }
    };
}

/** Sent to the host with prizes nobody won (or that were canceled). */
export function leftoverMessage(g, rows, why) {
    const text = rows.map(r => (isCode(r.kind) ? `${r.label} | ${r.plain}` : `${r.label} | (nothing to send back, you pay this one yourself)`)).join("\n");
    return {
        embeds: [{
            color: COLOR, title: `Unused prizes from "${g.title}"`,
            description: `${why}\n\n\`\`\`\n${text.slice(0, 3500)}\n\`\`\`\nThe bot has deleted its copy.`
        }]
    };
}

export const hostNote = (g, text) => ({ embeds: [{ color: COLOR, title: g.title, description: text.slice(0, 3900), url: safeUrl(messageLink(g)) }] });
export const redColor = RED;

/** "Time left" for a claim, in words people use: "about 20 hours", "under an hour". */
export function leftText(ms) {
    const h = Math.max(0, ms) / 3600_000;
    if (h < 1) return "under an hour";
    if (h < 36) return `about ${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}`;
    const d = Math.round(h / 24); return `about ${d} days`;
}

/**
 * The private message a winner gets the moment they are drawn, and the nudges after it. `stage` 0 is the news, 1 the halfway reminder,
 * 2 the last call. The Claim prize button works right here in the DM.
 */
export function winnerNudge(g, key, { stage = 0, left = 0 } = {}) {
    const title = stage === 0 ? `🏆 You won: ${key.label}` : stage === 1 ? `⏰ Don't forget your prize: ${key.label}` : `⏳ Last call: ${key.label}`;
    const body = stage === 0
        ? `You won **${key.label}** in **${g.title}**! Press **Claim prize** below to get it. You have ${leftText(left)} before it goes to someone else.`
        : stage === 1
            ? `You haven't claimed **${key.label}** from **${g.title}** yet. Press **Claim prize** below. You have ${leftText(left)} left.`
            : `**${key.label}** from **${g.title}** goes back to the draw in ${leftText(left)}. Press **Claim prize** below now so you don't lose it.`;
    return {
        embeds: [{ color: stage === 2 ? 0xf59e0b : GREEN, title, description: body, url: safeUrl(messageLink(g)), footer: { text: "Only you can claim this prize." } }],
        components: [{ type: 1, components: [{ type: 2, style: 3, label: "Claim prize", emoji: { name: "🎁" }, custom_id: `${ID.claim}:${g.id}` }] }]
    };
}

/** The hidden "vouch" command: every prize this person won lately, where each one stands, and what they can do next. */
export function vouchLookupPayload(prizes) {
    if (!prizes.length) return { embeds: [{ color: COLOR, title: "🔍 No prizes found", description: "I don't see any giveaway wins on your account yet. If you think that's wrong, ask the host to check the winners list." }] };
    const day = t => (t ? `<t:${Math.floor(t / 1000)}:D>` : "");
    const shown = prizes.slice(0, 8);
    const fields = shown.map(p => {
        const link = messageLink(p), where = link ? ` · [giveaway](${link})` : "";
        let value;
        if (p.status === "confirmed") value = `✅ Confirmed ${day(p.confirmed_at)}${p.proof_msg ? ` · [your proof](${p.proof_msg})` : " · no screenshot yet"}${where}`;
        else if (p.status === "delivered") value = `📬 Claimed ${day(p.delivered_at)}, waiting on you to say it ${isCode(p.kind) ? "redeemed" : "arrived"}${where}`;
        else if (p.status === "problem") value = `⚠️ You reported a problem. The host is on it${where}`;
        else value = `🎁 Not claimed yet. Press **Claim prize** on the winners post${p.deadline ? ` before ${day(p.deadline)}` : ""}${where}`;
        return { name: `${kindInfo(p.kind).icon} ${p.label} · ${p.title}`.slice(0, 250), value: value.slice(0, 1000) };
    });
    const rows = [];
    for (const p of shown) {
        if (rows.length >= 5) break;
        const name = p.label.slice(0, 40);
        if (p.status === "delivered" || p.status === "problem") rows.push({ type: 1, components: [
            { type: 2, style: 3, label: `${isCode(p.kind) ? "It redeemed" : "I got it"}: ${name}`.slice(0, 80), custom_id: `${ID.confirm}:${p.id}` },
            ...(p.status === "delivered" ? [{ type: 2, style: 4, label: isCode(p.kind) ? "It didn't work" : "Not yet", custom_id: `${ID.problem}:${p.id}` }] : [])] });
        else if (p.status === "confirmed") rows.push({ type: 1, components: [
            { type: 2, style: 2, emoji: { name: "📸" }, label: `${p.proof_msg ? "New screenshot" : "Add a screenshot"}: ${name}`.slice(0, 80), custom_id: `${ID.reproof}:${p.id}` }] });
    }
    const waiting = shown.some(p => p.status === "delivered");
    return {
        embeds: [{
            color: GREEN, title: "🏆 Your giveaway wins",
            description: waiting
                ? "Once a prize works, hit the green button and I'll post your vouch. You can also just send me a screenshot of it here and I'll take that as a yes."
                : "Everything's squared away. If you want to back up a vouch with a screenshot (or swap the old one), use the button and send it here.",
            fields, footer: { text: prizes.length > shown.length ? `Showing your ${shown.length} most recent wins` : "Only you can see and use these buttons" }
        }],
        components: rows
    };
}
