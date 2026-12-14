// Discord side of inventory value: /me steam inventory.
import { MessageFlags } from "discord.js";
import { convertedNote, gameByKey, INVENTORY_GAMES, InventoryError, loadInventory, money, toUsdCents, userCurrency, userCurrencyNow } from "./market.js";
import { MAX_MARKET_WATCHES } from "./marketstore.js";

/** "📈 Up $12.40 (+8%) this week · down $3.10 this month", or nothing until there's a week of history. */
export function trendLine(t, cur = null) {
    if (!t || (t.week == null && t.month == null)) return null;
    const part = (d, span) => { if (d == null) return null; if (d === 0) return `flat ${span}`; return `${d > 0 ? "up" : "down"} ${money(Math.abs(d), cur)} ${span}`; };
    const lead = (t.week ?? t.month) > 0 ? "📈" : (t.week ?? t.month) < 0 ? "📉" : "➖";
    const text = [part(t.week, "this week"), part(t.month, "this month")].filter(Boolean).join(" · ");
    return `${lead} ${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

export function inventoryEmbed(v, { name = null, publicUrl = null, cur = null } = {}) {
    const top = v.items.filter(it => it.worth).slice(0, 10).map(it => `${it.count > 1 ? `${it.count}× ` : ""}**${it.label}**: ${money(it.worth, cur)}${it.count > 1 ? ` (${money(it.each, cur)} each)` : ""}`);
    const status = v.waiting ? `Priced ${v.priced} of ${v.kinds} kinds of item so far. The rest are being looked up on the Steam Market now, so check back in a few minutes for the full total.` : `All ${v.kinds} kinds of item are priced.`;
    return {
        color: 0x66c0f4, title: `${name ? `${name}'s` : "Your"} ${v.game.short} inventory`,
        description: [`## ${money(v.cents, cur)}${v.waiting ? "+" : ""}`, trendLine(v.trend, cur), `${v.count.toLocaleString("en-US")} marketable item${v.count === 1 ? "" : "s"} · lowest Market listing. ${convertedNote(cur)}`, "",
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
            return await i.editReply({ embeds: [inventoryEmbed(v, { name: pub ? (i.member?.displayName ?? i.user.username) : null, publicUrl, cur: await userCurrency(db, i.user.id) })] });
        } catch (e) {
            return await i.editReply({ content: e instanceof InventoryError ? e.message : "Steam didn't answer properly. Try again in a minute." });
        }
    }
    const marketUrl = (appId, name) => `https://steamcommunity.com/market/listings/${appId}/${encodeURIComponent(name)}`;
    const line = (w, cur) => {
        const g = INVENTORY_GAMES.find(x => x.appId === w.app_id);
        const rules = [w.below != null ? `under ${money(w.below, cur)}` : null, w.above != null ? `over ${money(w.above, cur)}` : null].filter(Boolean).join(" or ");
        return `**[${w.label ?? w.name}](${marketUrl(w.app_id, w.name)})** (${g?.short ?? "Steam"}): ${rules}. Now ${w.cents != null ? money(w.cents, cur) : "checking…"}`;
    };

    async function alert(i) {
        const cur = userCurrencyNow(db, i.user.id); // must answer within 3 seconds, so no waiting on exchange rates here
        const raw = i.options.getString("item")?.trim();
        if (!raw) {
            const list = db.userMarketWatches(i.user.id);
            return void await i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x66c0f4, title: "Your Market price alerts",
                description: (list.length ? list.map(w => line(w, cur)).join("\n") : "None yet. Pick an item with `/me steam pricealert item:` and set `below` or `above`.")
                    + `\n\n${list.length}/${MAX_MARKET_WATCHES} used. Prices are checked every few hours and you get one DM each time an item crosses your line.${publicUrl ? ` Manage them on the [dashboard](${publicUrl}/#/inventory).` : ""}`,
                footer: { text: `Steam Value Checker · ${convertedNote(cur)}` } }] });
        }
        // autocomplete sends "appId|name"; a typed name uses the game option
        let appId, name;
        const m = /^(\d+)\|(.+)$/.exec(raw) ?? /steamcommunity\.com\/market\/listings\/(\d+)\/([^?#\s]+)/i.exec(raw);
        if (m) { appId = Number(m[1]); name = m[2]; if (!/^\d+\|/.test(raw)) { try { name = decodeURIComponent(name); } catch { /* keep as typed */ } } }
        else { appId = gameByKey("cs2").appId; name = raw; } // a bare name: CS2 is by far the most common
        if (!INVENTORY_GAMES.some(g => g.appId === appId)) return void await i.reply({ content: "That item isn't from a game I can price.", flags: MessageFlags.Ephemeral });
        if (i.options.getBoolean("remove")) {
            const gone = db.removeMarketWatch(i.user.id, appId, name);
            return void await i.reply({ content: gone ? `Stopped watching **${name}**.` : "You weren't watching that one.", flags: MessageFlags.Ephemeral });
        }
        const below = toUsdCents(i.options.getNumber("below"), cur), above = toUsdCents(i.options.getNumber("above"), cur);
        if (below == null && above == null) return void await i.reply({ content: "Give me a `below` price, an `above` price, or both.", flags: MessageFlags.Ephemeral });
        if (below != null && above != null && below >= above) return void await i.reply({ content: "`below` has to be lower than `above`.", flags: MessageFlags.Ephemeral });
        const mine = db.userMarketWatches(i.user.id);
        if (mine.length >= MAX_MARKET_WATCHES && !mine.some(w => w.app_id === appId && w.name === name)) return void await i.reply({ content: `You're at the limit of ${MAX_MARKET_WATCHES} price alerts. Remove one first.`, flags: MessageFlags.Ephemeral });
        const label = findLabel(i.user.id, appId, name);
        db.setMarketWatch({ discordId: i.user.id, appId, name, label, below, above });
        db.queueMarketPrice(appId, name, 1_000_000);
        const now = db.marketPricesFor(appId, [name]).get(name);
        await i.reply({ flags: MessageFlags.Ephemeral, content: `Watching **${label ?? name}**. I'll DM you when it's ${[below != null ? `at or under ${money(below, cur)}` : null, above != null ? `at or over ${money(above, cur)}` : null].filter(Boolean).join(" or ")}.`
            + (now ? ` Right now it's ${money(now.cents, cur)}.` : " Looking up today's price now.") + " Make sure your DMs are open." });
    }

    function findLabel(userId, appId, name) {
        const snap = db.getInventory(userId, appId);
        return snap?.items.find(it => it.name === name)?.label ?? null;
    }

    async function autocomplete(i) {
        const q = String(i.options.getFocused() ?? "").toLowerCase();
        const seen = new Set(), out = [];
        const add = (appId, name, label) => { const k = `${appId}|${name}`; if (seen.has(k) || k.length > 100) return; seen.add(k); out.push({ name: label.slice(0, 100), value: k }); };
        for (const w of db.userMarketWatches(i.user.id)) if (!q || (w.label ?? w.name).toLowerCase().includes(q)) add(w.app_id, w.name, `★ ${w.label ?? w.name}`);
        for (const g of INVENTORY_GAMES) {
            const snap = db.getInventory(i.user.id, g.appId);
            for (const it of snap?.items ?? []) if (!q || it.label.toLowerCase().includes(q) || it.name.toLowerCase().includes(q)) add(g.appId, it.name, `${it.label} (${g.short})`);
            if (out.length >= 25) break;
        }
        await i.respond(out.slice(0, 25));
    }

    return { handle, alert, autocomplete };
}

/** The DM someone gets when an item crosses their line. */
export function priceAlertMessage(a, cur = null) {
    const g = INVENTORY_GAMES.find(x => x.appId === a.app_id);
    const down = a.hit === "below";
    return { embeds: [{ color: down ? 0x4fd1a5 : 0xf5c542, title: `${down ? "📉" : "📈"} ${a.label ?? a.name}`,
        description: `${down ? "Dropped to" : "Climbed to"} **${money(a.cents, cur)}** on the Steam Market. You asked to hear when it's ${down ? `at or under ${money(a.below, cur)}` : `at or over ${money(a.above, cur)}`}.\n\nPrices move fast, so check the listing before you buy or sell.`,
        footer: { text: `${g?.name ?? "Steam"} · Steam Value Checker price alert` } }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: "Open on the Market", url: `https://steamcommunity.com/market/listings/${a.app_id}/${encodeURIComponent(a.name)}` }] }] };
}
