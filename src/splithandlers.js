// /games split and the buttons on a bundle split card.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { SPLIT } from "./bundlesplit.js";
import { currencyOfRegion } from "./alertwins.js";

export function createSplitHandlers({ db, splits }) {
    const eph = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[split] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.editReply({ content }).catch(() => {}); else await eph(i, content).catch(() => {});
    }
    async function handleCommand(i) {
        if (!i.guildId) return eph(i, "Use this in a server, so your friends can claim games.");
        try {
            await i.deferReply({ flags: MessageFlags.Ephemeral });
            const user = db.ensureUser(i.user.id, i.guildId);
            const s = await splits.create({ guildId: i.guildId, channelId: i.channelId, buyerId: i.user.id, title: i.options.getString("bundle", true), price: i.options.getNumber("price", true),
                games: i.options.getString("games", true), url: i.options.getString("link"), currency: currencyOfRegion(user.region) });
            return void await i.editReply(`Posted the split for **${s.title}**. Friends claim games from the menu, and you press **Bought it** once you've bought it.`);
        } catch (err) { await failed(i, err); }
    }
    async function handleComponent(i) {
        const id = i.customId, n = Number(id.slice(id.indexOf(":") + 1));
        try {
            if (id.startsWith(SPLIT.claim)) { const r = await splits.claim(n, i.user.id, i.values ?? []); return void await eph(i, `Claimed ${r.got.join(", ")}. You'll get a message with your share once it's bought.`); }
            if (id.startsWith(SPLIT.drop)) { await splits.drop(n, i.user.id); return void await eph(i, "Your claims are dropped."); }
            if (id.startsWith(SPLIT.paid)) { await splits.paid(n, i.user.id, true); return void await eph(i, "Marked as paid. Thanks!"); }
            if (id.startsWith(SPLIT.bought)) { await i.deferReply({ flags: MessageFlags.Ephemeral }); const t = await splits.bought(n, i.user.id); return void await i.editReply(`Marked as bought. I messaged ${t.people.filter(p => !p.buyer).length} people with what they owe.`); }
            if (id.startsWith(SPLIT.close)) { await splits.close(n, i.user.id, { canManage: Boolean(i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) }); return void await eph(i, "Closed."); }
        } catch (err) { await failed(i, err); }
    }
    return { handleCommand, handleComponent, isMine: id => Object.values(SPLIT).some(p => id.startsWith(p)) };
}
