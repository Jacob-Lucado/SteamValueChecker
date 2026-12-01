// /manage tempvoice setup|off|status, and the buttons and pop-ups on a room's panel.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { TV, TV_MODAL } from "./tempvoice.js";

export function statusEmbed(s, missing = []) {
    if (!s) return { color: 0x8a94a6, title: "🎧 Join-to-create voice is off", description: "Turn it on with `/manage tempvoice setup` and pick a voice channel. Anyone who joins it gets their own room." };
    return { color: 0x4da3ff, title: "🎧 Join-to-create voice is on",
        description: `Join <#${s.hub_id}> and I'll make you a room${s.category_id ? ` in <#${s.category_id}>` : " next to it"}, then delete it when everyone leaves.`,
        fields: [{ name: "Room name", value: "`" + s.name_tpl + "`", inline: true }, { name: "Limit", value: s.user_limit ? `${s.user_limit} people` : "None", inline: true },
            ...(missing.length ? [{ name: "⚠️ I'm missing permissions", value: `Give me **${missing.join("** and **")}** or rooms won't work.` }] : [])] };
}

export function createTempVoiceHandlers({ tempVoice }) {
    const eph = (i, body) => i.reply({ ...(typeof body === "string" ? { content: body } : body), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[tempvoice] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : (err.code === 50013 ? "I don't have permission to change that channel. Give me Manage Channels." : "Something went wrong. Try again in a moment.");
        if (i.deferred || i.replied) await i.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => {}); else await eph(i, content).catch(() => {});
    }
    const missingPerms = i => {
        const me = i.guild?.members?.me;
        if (!me) return [];
        return [[PermissionFlagsBits.ManageChannels, "Manage Channels"], [PermissionFlagsBits.MoveMembers, "Move Members"]].filter(([p]) => !me.permissions.has(p)).map(([, n]) => n);
    };

    async function handleCommand(i, sub) {
        try {
            if (!i.guildId) return void await eph(i, "Use this in your server.");
            if (!i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) return void await eph(i, "You need Manage Channels to set this up.");
            if (sub === "setup") {
                const s = tempVoice.configure(i.guildId, { hubId: i.options.getChannel("hub", true).id, categoryId: i.options.getChannel("category")?.id ?? null,
                    nameTpl: i.options.getString("name") ?? "{user}'s room", userLimit: i.options.getInteger("limit") ?? 0 });
                return void await eph(i, { embeds: [statusEmbed(s, missingPerms(i))] });
            }
            if (sub === "off") { tempVoice.off(i.guildId); return void await eph(i, "Join-to-create voice is off. Rooms that are open now stay until they empty."); }
            return void await eph(i, { embeds: [statusEmbed(tempVoice.settings(i.guildId), missingPerms(i))] });
        } catch (err) { await failed(i, err); }
    }

    async function handleComponent(i) {
        try {
            const [, action, channelId] = i.customId.split(":");
            if (action === "rename" || action === "limit") {
                return void await i.showModal({ custom_id: `${TV_MODAL}${action}:${channelId}`, title: action === "rename" ? "Rename your room" : "How many people fit?",
                    components: [{ type: 1, components: [{ type: 4, custom_id: "v", style: 1, required: true, label: action === "rename" ? "New name" : "Limit (0 = no limit)",
                        max_length: action === "rename" ? 100 : 2, placeholder: action === "rename" ? "Ranked grind" : "5" }] }] });
            }
            const r = await tempVoice.act({ channelId, userId: i.user.id, action, inRoom: i.member?.voice?.channelId === channelId, canManage: Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) });
            if (r.public) return void await i.reply({ content: r.text, allowedMentions: { parse: [] } });
            await eph(i, r.text);
        } catch (err) { await failed(i, err); }
    }

    async function handleModal(i) {
        try {
            const [, action, channelId] = i.customId.split(":");
            const value = i.fields.getTextInputValue("v");
            const r = await tempVoice.act({ channelId, userId: i.user.id, action, value, inRoom: i.member?.voice?.channelId === channelId, canManage: Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) });
            await eph(i, r.text);
        } catch (err) { await failed(i, err); }
    }

    return { handleCommand, handleComponent, handleModal, isMine: id => id.startsWith(TV), isMyModal: id => id.startsWith(TV_MODAL) };
}
