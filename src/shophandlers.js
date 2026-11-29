// /server shop and its buttons: look, buy, and (managers) give points.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { UserError } from "./errors.js";
import { SHOP, shopEmbed } from "./shop.js";

export function createShopHandlers({ db, shop, publicUrl = null }) {
    const eph = (i, p) => i.reply({ ...(typeof p === "string" ? { content: p } : p), flags: MessageFlags.Ephemeral });
    const page = publicUrl ? publicUrl.replace(/\/$/, "") + "/shop" : null;
    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[shop] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.editReply({ content, embeds: [], components: [] }).catch(() => {}); else await eph(i, content).catch(() => {});
    }
    const card = (i) => {
        const v = shop.view(i.guildId, i.user.id), p = shopEmbed(v);
        if (page) p.components.push({ type: 1, components: [{ type: 2, style: 5, label: "Open the shop page", url: page }] });
        return p;
    };
    async function handleCommand(i) {
        if (!i.guildId) return eph(i, "Use this in a server.");
        const sub = i.options.getSubcommand();
        try {
            if (sub === "view") {
                if (!shop.settings(i.guildId).on) return eph(i, `This server doesn't have a shop yet.${page ? ` A manager can open one on the [Server shop page](${page}).` : ""}`);
                return eph(i, card(i));
            }
            if (sub === "top") {
                const v = shop.view(i.guildId, null);
                return eph(i, { embeds: [{ color: 0x7c6cff, title: `🏆 ${v.settings.name}: top earners`, description: v.top.length ? v.top.map((r, n) => `**${n + 1}.** <@${r.id}> · ${r.earned.toLocaleString()} earned · ${r.balance.toLocaleString()} left`).join("\n") : "Nobody has earned points yet." }], allowedMentions: { parse: [] } });
            }
            if (sub === "give") {
                if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return eph(i, "You need the Manage Server permission to give points.");
                const who = i.options.getUser("member", true), n = i.options.getInteger("points", true);
                const w = shop.grant(i.guildId, who.id, n, { reason: i.options.getString("reason"), by: i.user.id });
                return eph(i, { content: `${n > 0 ? "Gave" : "Took"} ${Math.abs(n).toLocaleString()} points ${n > 0 ? "to" : "from"} <@${who.id}>. They have ${w.balance.toLocaleString()} now.`, allowedMentions: { parse: [] } });
            }
            return eph(i, "Unknown option.");
        } catch (err) { await failed(i, err); }
    }
    async function handleComponent(i) {
        try {
            if (i.isStringSelectMenu() && i.customId.startsWith(SHOP.buy)) {
                const it = db.shopItem(Number(i.values?.[0]));
                if (!it || it.guild_id !== i.guildId) return eph(i, "That item isn't for sale here.");
                const w = db.wallet(i.guildId, i.user.id);
                return eph(i, { embeds: [{ color: 0x7c6cff, title: `Buy ${it.title}?`, description: `${it.description ? it.description + "\n\n" : ""}It costs **${it.price.toLocaleString()} points**. You have ${w.balance.toLocaleString()}.${it.kind === "key" ? "\nI'll show you the key right here and send it by DM too." : it.kind === "role" ? "\nYou'll get the role straight away." : "\nA manager hands this one out, and they'll be told you bought it."}` }],
                    components: [{ type: 1, components: [{ type: 2, style: 3, label: `Buy for ${it.price.toLocaleString()} points`, custom_id: SHOP.confirm + it.id, disabled: w.balance < it.price }] }] });
            }
            if (i.isButton() && i.customId.startsWith(SHOP.confirm)) {
                await i.deferReply({ flags: MessageFlags.Ephemeral });
                const r = await shop.buy(i.guildId, i.user.id, Number(i.customId.slice(SHOP.confirm.length)));
                const msg = r.code ? `🎉 **${r.order.title}** is yours:\n\`\`\`${r.code.replace(/`/g, "")}\`\`\`I sent it by DM too.` : r.order.kind === "role" ? `🎉 You've got the **${r.order.title}** role.` : `🎉 You bought **${r.order.title}**. A manager will sort it out with you.`;
                return void await i.editReply({ content: msg });
            }
        } catch (err) { await failed(i, err); }
    }
    return { handleCommand, handleComponent, isMine: id => id.startsWith(SHOP.buy) || id.startsWith(SHOP.confirm) };
}
