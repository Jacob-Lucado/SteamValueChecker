// /together lfg: Discord side of looking-for-group posts.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { parseWhen } from "./lfg.js";
import { LFG_JOIN, LFG_LEAVE, LFG_CLOSE } from "./lfgrender.js";
import { validTimezone, DEFAULT_TZ } from "./timeutil.js";
import { UserError } from "./errors.js";
import { PACT_JOIN, PACT_LEAVE, PACT_CANCEL } from "./pact.js";
import { money } from "./render.js";
import { PLEDGE_BACK, PLEDGE_DOUBT, PLEDGE_CANCEL, boardEmbed, pledgeEmbed } from "./pledge.js";

export function createLfgHandlers({ db, lfg, pact, pledge }) {
    const eph = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
    const canManage = i => Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[lfg] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.editReply({ content }).catch(() => {});
        else await eph(i, content).catch(() => {});
    }

    async function handleCommand(i) {
        if (!i.guildId) return eph(i, "Use this in a server.");
        const sub = i.options.getSubcommand();
        try {
            if (sub === "list") {
                const posts = db.listOpenLfg(i.guildId), pacts = db.listPactsGuild(i.guildId);
                if (pacts.length) {
                    const lines = pacts.slice(0, 10).map(p => `**${p.title}** at ${money(p.target, p.currency)}, ${db.pactMembers(p.id).length}/${p.min_players} in${p.message_id ? ` [open](https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id})` : ""}`);
                    if (!posts.length) return i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x4da3ff, title: "Open buy pacts", description: lines.join("\n") }] });
                    return i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x57f287, title: "Open looking-for-group posts",
                        description: posts.slice(0, 15).map(p => `**#${p.id}** ${p.game}, <t:${Math.floor(p.starts_at / 1000)}:R>, ${db.lfgMembers(p.id).length}/${p.slots}${p.message_id ? ` [open](https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id})` : ""}`).join("\n") },
                        { color: 0x4da3ff, title: "Open buy pacts", description: lines.join("\n") }] });
                }
                if (!posts.length) return eph(i, "No open posts here. Start one with `/together lfg post`, or a buy pact with `/games pact`.");
                return i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x57f287, title: "Open looking-for-group posts",
                    description: posts.slice(0, 15).map(p => `**#${p.id}** ${p.game}, <t:${Math.floor(p.starts_at / 1000)}:R>, ${db.lfgMembers(p.id).length}/${p.slots}${p.message_id ? ` [open](https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id})` : ""}`).join("\n") }] });
            }
            if (sub === "network") {
                if (!canManage(i)) return eph(i, "You need the Manage Server permission for that.");
                const ch = i.options.getChannel("channel");
                db.setCommunity(i.guildId, { lfg_network_channel: ch ? ch.id : null });
                return eph(i, ch ? `Network LFG posts from other servers will show up in <#${ch.id}>. Your members can join them with the button, and share their own with \`/together lfg post network:True\`.` : "This server is out of the LFG network. Posts from other servers won't show up here any more.");
            }
            if (sub === "close") {
                const p = await lfg.close(i.options.getInteger("id", true), i.user.id, { canManage: canManage(i), guildId: i.guildId });
                return eph(i, `Closed **${p.game}**.`);
            }
            const user = db.ensureUser(i.user.id, i.guildId);
            const tz = validTimezone(user.tz) ? user.tz : DEFAULT_TZ;
            const startsAt = parseWhen(i.options.getString("when", true), { tz });
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const { post, eventError, shared } = await lfg.create({
                guildId: i.guildId, channelId: i.channelId, creatorId: i.user.id, game: i.options.getString("game", true),
                startsAt: startsAt ?? NaN, slots: i.options.getInteger("slots") ?? 4, note: i.options.getString("note"), event: Boolean(i.options.getBoolean("event")), network: Boolean(i.options.getBoolean("network"))
            });
            return void await i.editReply(`Posted **${post.game}** in this channel.${post.network ? ` Shared with ${shared} other server${shared === 1 ? "" : "s"} in the LFG network.` : ""}${eventError ? ` ${eventError}` : ""}`);
        } catch (err) { await failed(i, err); }
    }

    /** /games pact: start a buy pact in this channel. */
    async function handlePact(i) {
        if (!i.guildId) return eph(i, "Use this in a server.");
        try {
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const user = db.ensureUser(i.user.id, i.guildId);
            const { pact: made, now: current, approx } = await pact.create({
                guildId: i.guildId, channelId: i.channelId, creatorId: i.user.id, title: i.options.getString("game", true),
                target: i.options.getNumber("price", true), minPlayers: i.options.getInteger("players") ?? 2, country: user.region || "US"
            });
            await i.editReply(`Started a pact for **${made.title}**${approx ? " (closest match)" : ""} at ${money(made.target, made.currency)}.${current ? ` It is ${money(current.price, made.currency)} at ${current.shop} right now.` : ""} I'll ping everyone who joins when it gets there.`);
        } catch (err) { await failed(i, err); }
    }

    /** /games pledge: make a pledge, or with no game show your open ones and the board. */
    async function handlePledge(i) {
        if (!i.guildId) return eph(i, "Use this in a server.");
        try {
            const game = i.options.getString("game");
            if (!game) {
                const mine = db.listPledgesGuild(i.guildId).filter(p => p.user_id === i.user.id);
                return i.reply({ flags: MessageFlags.Ephemeral, embeds: [boardEmbed(db.pledgeBoard(i.guildId)), ...(mine.length ? [{ color: 0x4da3ff, title: "Your open pledges", description: mine.map(p => `**${p.title}**, ${p.hours} hours, due <t:${Math.floor(p.due_at / 1000)}:R>`).join("\n") }] : [])] });
            }
            const hours = i.options.getInteger("hours");
            if (!hours) return eph(i, "Say how many hours you will play, like `hours: 10`.");
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const made = await pledge.create({ guildId: i.guildId, channelId: i.channelId, userId: i.user.id, title: game, hours, days: i.options.getInteger("days") ?? 14 });
            await i.editReply(`Pledged **${made.hours} hours** of **${made.title}** by <t:${Math.floor(made.due_at / 1000)}:D>. It's posted in this channel. No pressure.`);
        } catch (err) { await failed(i, err); }
    }

    async function handleButton(i) {
        const [action, idText] = i.customId.split(":");
        const id = Number(idText);
        try {
            if (action === PLEDGE_BACK || action === PLEDGE_DOUBT) {
                const r = await pledge.vote(id, i.user.id, action === PLEDGE_BACK ? "back" : "doubt");
                return eph(i, r.result === "same" ? "You already called that one." : `${action === PLEDGE_BACK ? "🙌 You back" : "🤨 You doubt"} <@${r.pledge.user_id}> on **${r.pledge.title}**.`);
            }
            if (action === PLEDGE_CANCEL) { const p = await pledge.cancel(id, i.user.id, { canManage: canManage(i) }); return eph(i, `Cancelled the pledge for **${p.title}**.`); }
            if (action === PACT_JOIN) {
                const r = await pact.join(id, i.user.id);
                return eph(i, r.result === "already" ? "You are already in this pact." : `You are in the pact for **${r.pact.title}**. I'll ping you when it hits ${money(r.pact.target, r.pact.currency)}.`);
            }
            if (action === PACT_LEAVE) { const p = await pact.leave(id, i.user.id); return eph(i, `You left the pact for **${p.title}**.`); }
            if (action === PACT_CANCEL) { const p = await pact.cancel(id, i.user.id, { canManage: canManage(i) }); return eph(i, `Cancelled the pact for **${p.title}**.`); }
            if (action === LFG_JOIN) {
                const r = await lfg.join(id, i.user.id);
                return eph(i, r.result === "already" ? "You are already in." : `You are in for **${r.post.game}**.`);
            }
            if (action === LFG_LEAVE) { const p = await lfg.leave(id, i.user.id); return eph(i, `You left **${p.game}**.`); }
            if (action === LFG_CLOSE) { const p = await lfg.close(id, i.user.id, { canManage: canManage(i), guildId: i.guildId }); return eph(i, `Closed **${p.game}**.`); }
        } catch (err) { await failed(i, err); }
    }
    return { handleCommand, handleButton, handlePact, handlePledge };
}
