// Discord side of inventory value: /me steam inventory.
import { MessageFlags } from "discord.js";
import { gameByKey, InventoryError, loadInventory, money } from "./market.js";

export function inventoryEmbed(v, { name = null, publicUrl = null } = {}) {
    const top = v.items.filter(it => it.worth).slice(0, 10).map(it => `${it.count > 1 ? `${it.count}× ` : ""}**${it.label}**: ${money(it.worth)}${it.count > 1 ? ` (${money(it.each)} each)` : ""}`);
    const status = v.waiting ? `Priced ${v.priced} of ${v.kinds} kinds of item so far. The rest are being looked up on the Steam Market now, so check back in a few minutes for the full total.` : `All ${v.kinds} kinds of item are priced.`;
    return {
        color: 0x66c0f4, title: `${name ? `${name}'s` : "Your"} ${v.game.short} inventory`,
        description: [`## ${money(v.cents)}${v.waiting ? "+" : ""}`, `${v.count.toLocaleString("en-US")} marketable item${v.count === 1 ? "" : "s"} · Steam Market prices in USD (lowest listing)`, "",
            top.length ? top.join("\n") : "Nothing priced yet.", "", status, publicUrl ? `See every item on the [dashboard](${publicUrl}/#/inventory).` : null].filter(x => x !== null).join("\n").slice(0, 4000),
        footer: { text: `Steam Value Checker · read ${new Date(v.at).toLocaleString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit", month: "short", day: "numeric" })} UTC` }
    };
}

export function createInventoryHandlers({ db, fetchImpl = globalThis.fetch, publicUrl = null }) {
    async function handle(i) {
        const game = gameByKey(i.options.getString("game") ?? "cs2"), pub = i.options.getBoolean("public") ?? false, refresh = i.options.getBoolean("refresh") ?? false;
        await i.deferReply(pub ? {} : { flags: MessageFlags.Ephemeral });
        try {
            const v = await loadInventory({ db, userId: i.user.id, game, refresh, fetchImpl });
            if (!v.kinds) return await i.editReply({ content: `No marketable ${game.short} items in that inventory.` });
            return await i.editReply({ embeds: [inventoryEmbed(v, { name: pub ? (i.member?.displayName ?? i.user.username) : null, publicUrl })] });
        } catch (e) {
            return await i.editReply({ content: e instanceof InventoryError ? e.message : "Steam didn't answer properly. Try again in a minute." });
        }
    }
    return { handle };
}
