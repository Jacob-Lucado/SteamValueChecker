// /tools remind set | list | cancel, and the buttons on a reminder when it goes off.
import { MessageFlags } from "discord.js";
import { UserError } from "./errors.js";
import { REM } from "./reminders.js";
import { DEFAULT_TZ, validTimezone } from "./timeutil.js";

const CANCEL = "rem_cancel";
const ts = (ms, f = "f") => `<t:${Math.floor(ms / 1000)}:${f}>`;

export function listPayload(rows, publicUrl) {
    if (!rows.length) return { embeds: [{ color: 0xf2b84b, title: "⏰ Your reminders", description: "Nothing waiting. Set one with `/tools remind set`, like `when: in 2h` `text: check the sale`." }], components: [] };
    return {
        embeds: [{ color: 0xf2b84b, title: `⏰ Your reminders · ${rows.length}`,
            description: rows.slice(0, 15).map(r => `**#${r.id}** · ${ts(r.due_at)} (${ts(r.due_at, "R")})${r.repeat ? ` · 🔁 ${r.repeat}` : ""}\n${r.text.slice(0, 120)}`).join("\n\n").slice(0, 4000),
            footer: { text: publicUrl ? `Also on the dashboard: ${publicUrl.replace(/^https?:\/\//, "")}/reminders` : "Cancel one from the menu below" } }],
        components: [{ type: 1, components: [{ type: 3, custom_id: CANCEL, placeholder: "Cancel a reminder…", options: rows.slice(0, 25).map(r => ({ label: `#${r.id} · ${r.text}`.slice(0, 100), value: String(r.id), description: new Date(r.due_at).toUTCString().slice(0, 100) })) }] }]
    };
}

export function createReminderHandlers({ db, reminders, publicUrl = null }) {
    const eph = (i, body) => i.reply({ ...(typeof body === "string" ? { content: body } : body), flags: MessageFlags.Ephemeral });
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[remind] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => {}); else await eph(i, content).catch(() => {});
    }
    async function handleCommand(i, sub) {
        try {
            if (sub === "set") {
                const user = db.ensureUser(i.user.id, i.guildId ?? null), tz = validTimezone(user.tz) ? user.tz : DEFAULT_TZ;
                const here = Boolean(i.options.getBoolean("here")) && Boolean(i.guildId);
                const r = reminders.add({ userId: i.user.id, when: i.options.getString("when", true), text: i.options.getString("text", true), repeat: i.options.getString("repeat"),
                    channelId: i.channelId ?? null, guildId: i.guildId ?? null, tz, here });
                return void await eph(i, { embeds: [{ color: 0x3ddc97, title: "✅ Reminder set", description: r.text,
                    fields: [{ name: "When", value: `${ts(r.due_at)} (${ts(r.due_at, "R")})`, inline: true }, { name: "Where", value: here ? "In this channel" : "In your DMs", inline: true },
                        ...(r.repeat ? [{ name: "Repeats", value: r.repeat === "daily" ? "Every day" : "Every week", inline: true }] : [])],
                    footer: { text: `#${r.id} · /tools remind list to see or cancel` } }] });
            }
            if (sub === "list") return void await eph(i, listPayload(reminders.list(i.user.id), publicUrl));
            if (sub === "cancel") { reminders.cancel(i.user.id, i.options.getInteger("id", true)); return void await eph(i, "Canceled."); }
        } catch (err) { await failed(i, err); }
    }
    async function handleComponent(i) {
        const id = i.customId;
        try {
            if (id === CANCEL) {
                reminders.cancel(i.user.id, Number(i.values?.[0]));
                return void await i.update(listPayload(reminders.list(i.user.id), publicUrl));
            }
            const [rid, mins] = id.slice(id.indexOf(":") + 1).split(":");
            if (id.startsWith(REM.snooze)) {
                const at = reminders.snooze(i.user.id, rid, Number(mins) * 60_000);
                return void await i.update({ components: [], embeds: [{ ...(i.message.embeds[0]?.toJSON?.() ?? {}), footer: { text: "Snoozed" } }], content: i.message.content || undefined })
                    .then(() => i.followUp({ content: `💤 Snoozed until ${ts(at)} (${ts(at, "R")}).`, flags: MessageFlags.Ephemeral }));
            }
            if (id.startsWith(REM.done)) {
                reminders.done(i.user.id, rid);
                return void await i.update({ components: [], embeds: [{ ...(i.message.embeds[0]?.toJSON?.() ?? {}), color: 0x3ddc97, title: "✅ Done", footer: undefined }] });
            }
        } catch (err) { await failed(i, err); }
    }
    return { handleCommand, handleComponent, isMine: id => id === CANCEL || id.startsWith(REM.snooze) || id.startsWith(REM.done) };
}
