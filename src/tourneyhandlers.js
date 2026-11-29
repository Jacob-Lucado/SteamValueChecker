// /together tournament and the buttons on tournament cards.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { TN } from "./tourneysvc.js";
import { FORMATS } from "./tourney.js";

export function createTourneyHandlers({ db, tourney }) {
    const eph = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
    const canManage = i => Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
    const nameOf = i => i.member?.displayName ?? i.member?.nick ?? i.user.globalName ?? i.user.username;
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[tournament] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.editReply({ content }).catch(() => {});
        else await eph(i, content).catch(() => {});
    }

    async function handleCommand(i) {
        if (!i.guildId) return eph(i, "Use this in a server.");
        const sub = i.options.getSubcommand();
        try {
            if (sub === "create") {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                const t = await tourney.create({ guildId: i.guildId, channelId: i.channelId, hostId: i.user.id, title: i.options.getString("name", true), game: i.options.getString("game"),
                    format: i.options.getString("format") ?? "single", max: i.options.getInteger("players") ?? undefined, prize: i.options.getString("prize") });
                return void await i.editReply(`Posted **${t.title}** for sign-ups. Press **Start** on the card when everyone's in.`);
            }
            if (sub === "list") {
                const list = db.listTourneys(i.guildId, 10);
                if (!list.length) return eph(i, "No tournaments here yet. Start one with `/together tournament create`.");
                const word = { signup: "sign-ups open", running: "in progress", done: "finished", cancelled: "called off" };
                return i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x7c6cff, title: "🏆 Tournaments",
                    description: list.map(t => `**#${t.id} ${t.title}** · ${FORMATS[t.format]} · ${word[t.status]}${t.winner_id ? ` · 👑 <@${t.winner_id}>` : ""}${t.message_id ? ` · [open](https://discord.com/channels/${t.guild_id}/${t.channel_id}/${t.message_id})` : ""}`).join("\n") }] });
            }
            if (sub === "result") {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                const r = await tourney.report(i.options.getInteger("match", true), i.user.id, i.options.getInteger("score", true), i.options.getInteger("opponent", true), { canManage: canManage(i) });
                return void await i.editReply(r.result === "final" ? "Result saved." : "Score sent. Your opponent needs to confirm it on the match card.");
            }
            if (sub === "cancel") {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                await tourney.cancel(i.options.getInteger("id", true), i.user.id, { canManage: canManage(i) });
                return void await i.editReply("Called off.");
            }
            return eph(i, "Unknown option.");
        } catch (err) { await failed(i, err); }
    }

    async function handleComponent(i) {
        const id = i.customId;
        try {
            if (i.isButton() && id.startsWith(TN.join)) { const r = await tourney.join(Number(id.slice(TN.join.length)), i.user.id, nameOf(i)); return eph(i, `You're in! ${r.players} signed up so far.`); }
            if (i.isButton() && id.startsWith(TN.leave)) { await tourney.leave(Number(id.slice(TN.leave.length)), i.user.id); return eph(i, "You've left the tournament."); }
            if (i.isButton() && id.startsWith(TN.start)) {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                await tourney.start(Number(id.slice(TN.start.length)), i.user.id, { canManage: canManage(i) });
                return void await i.editReply("The bracket is live. Match cards are going up in this channel.");
            }
            if (i.isButton() && id.startsWith(TN.report)) {
                const m = db.getMatch(Number(id.slice(TN.report.length)));
                if (!m) return eph(i, "That match doesn't exist.");
                return i.showModal({ custom_id: TN.modal + m.id, title: "Report the score", components: [
                    { type: 1, components: [{ type: 4, custom_id: "mine", label: "Your score", style: 1, required: true, max_length: 3, placeholder: "e.g. 2" }] },
                    { type: 1, components: [{ type: 4, custom_id: "theirs", label: "Your opponent's score", style: 1, required: true, max_length: 3, placeholder: "e.g. 1" }] }] });
            }
            if (i.isModalSubmit() && id.startsWith(TN.modal)) {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                const mine = Number(i.fields.getTextInputValue("mine").trim()), theirs = Number(i.fields.getTextInputValue("theirs").trim());
                const r = await tourney.report(Number(id.slice(TN.modal.length)), i.user.id, mine, theirs, { canManage: canManage(i) });
                return void await i.editReply(r.result === "final" ? "Result saved. On to the next one!" : "Got it. Your opponent needs to press **Confirm** on the match card.");
            }
            if (i.isButton() && id.startsWith(TN.ok)) { await i.deferReply({ flags: MessageFlags.Ephemeral }); await tourney.confirm(Number(id.slice(TN.ok.length)), i.user.id); return void await i.editReply("Confirmed."); }
            if (i.isButton() && id.startsWith(TN.no)) { await i.deferReply({ flags: MessageFlags.Ephemeral }); await tourney.dispute(Number(id.slice(TN.no.length)), i.user.id); return void await i.editReply("Disputed. The host has been asked to sort it out."); }
        } catch (err) { await failed(i, err); }
    }

    return { handleCommand, handleComponent, isMine: id => Object.values(TN).some(p => id.startsWith(p)) };
}
