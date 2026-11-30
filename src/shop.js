// The server shop: members earn points by being around (a share of the XP they get, plus tournament wins and gifts from
// managers) and spend them on what the server stocks: game keys, roles, or anything else a manager hands out by hand.
// Keys are encrypted with the same vault as giveaway prizes, so a copy of the database never shows them.
import { UserError } from "./errors.js";

export const KINDS = { key: "Game key", role: "Server role", custom: "Something else" };
export const SHOP = { buy: "shop_buy:", confirm: "shop_ok:", show: "shop_view:" };
export const SHOP_DEFAULTS = { on: 0, name: "Server shop", rate: 10, tourney_win: 100, bump_win: 5 };
const MAX_ITEMS = 25, MAX_CODES = 200;

export const shopSchema = `
CREATE TABLE IF NOT EXISTS shop_settings (
    guild_id    TEXT PRIMARY KEY,
    on_         INTEGER NOT NULL DEFAULT 0,
    name        TEXT NOT NULL DEFAULT 'Server shop',
    rate        INTEGER NOT NULL DEFAULT 10,
    tourney_win INTEGER NOT NULL DEFAULT 100,
    bump_win    INTEGER NOT NULL DEFAULT 5
);
CREATE TABLE IF NOT EXISTS shop_wallets (
    guild_id   TEXT NOT NULL,
    discord_id TEXT NOT NULL,
    balance    INTEGER NOT NULL DEFAULT 0,
    earned     INTEGER NOT NULL DEFAULT 0,
    xp_pool    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, discord_id)
);
CREATE TABLE IF NOT EXISTS shop_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id    TEXT NOT NULL,
    kind        TEXT NOT NULL,
    title       TEXT NOT NULL,
    description TEXT,
    price       INTEGER NOT NULL,
    role_id     TEXT,
    stock       INTEGER,
    active      INTEGER NOT NULL DEFAULT 1,
    created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_items_guild ON shop_items(guild_id, active);
CREATE TABLE IF NOT EXISTS shop_codes (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL REFERENCES shop_items(id) ON DELETE CASCADE,
    enc     TEXT NOT NULL,
    sold_to TEXT,
    sold_at INTEGER
);
CREATE TABLE IF NOT EXISTS shop_orders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    item_id    INTEGER NOT NULL,
    title      TEXT NOT NULL,
    kind       TEXT NOT NULL,
    discord_id TEXT NOT NULL,
    price      INTEGER NOT NULL,
    code_id    INTEGER,
    status     TEXT NOT NULL DEFAULT 'done',
    at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_orders_guild ON shop_orders(guild_id, at);
CREATE TABLE IF NOT EXISTS shop_grants (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    discord_id TEXT NOT NULL,
    amount     INTEGER NOT NULL,
    reason     TEXT,
    by_id      TEXT,
    at         INTEGER NOT NULL
);`;

export function shopStore({ run, get, all, now }) {
    const shopSettings = guildId => { const r = get("SELECT * FROM shop_settings WHERE guild_id = ?", guildId); return r ? { on: Boolean(r.on_), name: r.name, rate: r.rate, tourney_win: r.tourney_win, bump_win: r.bump_win ?? SHOP_DEFAULTS.bump_win } : { ...SHOP_DEFAULTS, on: false }; };
    const saveShopSettings = (guildId, s) => run(`INSERT INTO shop_settings (guild_id, on_, name, rate, tourney_win, bump_win) VALUES (?,?,?,?,?,?)
        ON CONFLICT(guild_id) DO UPDATE SET on_ = excluded.on_, name = excluded.name, rate = excluded.rate, tourney_win = excluded.tourney_win, bump_win = excluded.bump_win`, guildId, s.on ? 1 : 0, s.name, s.rate, s.tourney_win, s.bump_win ?? SHOP_DEFAULTS.bump_win);
    const wallet = (guildId, userId) => get("SELECT * FROM shop_wallets WHERE guild_id = ? AND discord_id = ?", guildId, userId) ?? { guild_id: guildId, discord_id: userId, balance: 0, earned: 0, xp_pool: 0 };
    const addPoints = (guildId, userId, n) => run(`INSERT INTO shop_wallets (guild_id, discord_id, balance, earned) VALUES (?,?,?,?)
        ON CONFLICT(guild_id, discord_id) DO UPDATE SET balance = balance + excluded.balance, earned = earned + MAX(0, excluded.earned)`, guildId, userId, n, Math.max(0, n));
    /** Some of the XP someone just got turns into points: one point for every `rate` XP, with the remainder kept for next time. */
    function earnFromXp(guildId, userId, xp) {
        if (!(xp > 0)) return 0;
        const s = get("SELECT on_, rate FROM shop_settings WHERE guild_id = ?", guildId);
        if (!s?.on_) return 0;
        const pool = (wallet(guildId, userId).xp_pool ?? 0) + Math.round(xp), pts = Math.floor(pool / Math.max(1, s.rate));
        run(`INSERT INTO shop_wallets (guild_id, discord_id, balance, earned, xp_pool) VALUES (?,?,?,?,?)
            ON CONFLICT(guild_id, discord_id) DO UPDATE SET balance = balance + excluded.balance, earned = earned + excluded.earned, xp_pool = excluded.xp_pool`, guildId, userId, pts, pts, pool - pts * Math.max(1, s.rate));
        return pts;
    }
    /** Takes points if they have enough. Returns true when it did. */
    const spendPoints = (guildId, userId, n) => run("UPDATE shop_wallets SET balance = balance - ? WHERE guild_id = ? AND discord_id = ? AND balance >= ?", n, guildId, userId, n).changes > 0;
    const addGrant = (guildId, userId, amount, reason, byId) => run("INSERT INTO shop_grants (guild_id, discord_id, amount, reason, by_id, at) VALUES (?,?,?,?,?,?)", guildId, userId, amount, reason ?? null, byId ?? null, now());
    const shopTop = (guildId, limit = 10) => all("SELECT discord_id, balance, earned FROM shop_wallets WHERE guild_id = ? AND (balance > 0 OR earned > 0) ORDER BY earned DESC LIMIT ?", guildId, limit);

    const shopItems = (guildId, { all: everything = false } = {}) => all(`SELECT i.*, (SELECT COUNT(*) FROM shop_codes c WHERE c.item_id = i.id AND c.sold_to IS NULL) AS codes_left,
        (SELECT COUNT(*) FROM shop_orders o WHERE o.item_id = i.id) AS sold FROM shop_items i WHERE i.guild_id = ? ${everything ? "" : "AND i.active = 1"} ORDER BY i.active DESC, i.price, i.id`, guildId);
    const shopItem = id => get(`SELECT i.*, (SELECT COUNT(*) FROM shop_codes c WHERE c.item_id = i.id AND c.sold_to IS NULL) AS codes_left FROM shop_items i WHERE i.id = ?`, Number(id)) ?? null;
    const countShopItems = guildId => get("SELECT COUNT(*) AS n FROM shop_items WHERE guild_id = ? AND active = 1", guildId).n;
    const addShopItem = it => Number(run("INSERT INTO shop_items (guild_id, kind, title, description, price, role_id, stock, created_at) VALUES (?,?,?,?,?,?,?,?)",
        it.guild_id, it.kind, it.title, it.description ?? null, it.price, it.role_id ?? null, it.stock ?? null, now()).lastInsertRowid);
    const updateShopItem = (id, p) => run("UPDATE shop_items SET price = COALESCE(?, price), active = COALESCE(?, active), stock = CASE WHEN ? THEN ? ELSE stock END WHERE id = ?", p.price ?? null, p.active === undefined ? null : (p.active ? 1 : 0), p.stock !== undefined ? 1 : 0, p.stock ?? null, id);
    const addShopCodes = (itemId, encs) => { for (const e of encs) run("INSERT INTO shop_codes (item_id, enc) VALUES (?,?)", itemId, e); };
    /** Hands one unsold code to a buyer, or null when they're gone. */
    const takeShopCode = (itemId, userId) => {
        const c = get("SELECT id FROM shop_codes WHERE item_id = ? AND sold_to IS NULL ORDER BY id LIMIT 1", itemId);
        if (!c) return null;
        return run("UPDATE shop_codes SET sold_to = ?, sold_at = ? WHERE id = ? AND sold_to IS NULL", userId, now(), c.id).changes ? c.id : null;
    };
    const returnShopCode = codeId => run("UPDATE shop_codes SET sold_to = NULL, sold_at = NULL WHERE id = ?", codeId);
    const shopCodeEnc = codeId => get("SELECT enc FROM shop_codes WHERE id = ?", codeId)?.enc ?? null;
    const returnShopStock = itemId => run("UPDATE shop_items SET stock = stock + 1 WHERE id = ? AND stock IS NOT NULL", itemId);
    const takeShopStock = itemId => run("UPDATE shop_items SET stock = stock - 1 WHERE id = ? AND (stock IS NULL OR stock > 0)", itemId).changes > 0;
    const addShopOrder = o => Number(run("INSERT INTO shop_orders (guild_id, item_id, title, kind, discord_id, price, code_id, status, at) VALUES (?,?,?,?,?,?,?,?,?)",
        o.guild_id, o.item_id, o.title, o.kind, o.discord_id, o.price, o.code_id ?? null, o.status ?? "done", now()).lastInsertRowid);
    const shopOrder = id => get("SELECT * FROM shop_orders WHERE id = ?", Number(id)) ?? null;
    const shopOrders = (guildId, { userId = null, limit = 50 } = {}) => all(`SELECT * FROM shop_orders WHERE guild_id = ? ${userId ? "AND discord_id = ?" : ""} ORDER BY at DESC LIMIT ?`, ...(userId ? [guildId, userId, limit] : [guildId, limit]));
    const setShopOrderStatus = (id, status) => run("UPDATE shop_orders SET status = ? WHERE id = ?", status, id);
    const forgetShopUser = userId => { run("DELETE FROM shop_wallets WHERE discord_id = ?", userId); run("DELETE FROM shop_grants WHERE discord_id = ?", userId); run("UPDATE shop_orders SET discord_id = 'forgotten' WHERE discord_id = ?", userId); };
    return { shopSettings, saveShopSettings, wallet, addPoints, earnFromXp, spendPoints, addGrant, shopTop, shopItems, shopItem, countShopItems, addShopItem, updateShopItem, addShopCodes,
        takeShopCode, returnShopCode, shopCodeEnc, takeShopStock, returnShopStock, addShopOrder, shopOrder, shopOrders, setShopOrderStatus, forgetShopUser };
}

const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

/** Codes pasted one per line. A "Name | CODE" line keeps only the code, since the item already has a name. */
export function parseCodes(text) {
    const out = [], seen = new Set();
    for (const raw of String(text ?? "").split(/\r?\n/)) {
        const line = raw.trim(); if (!line) continue;
        const code = (line.includes("|") ? line.slice(line.lastIndexOf("|") + 1) : line).trim();
        if (!code) continue;
        if (code.length > 300) throw new UserError("One of the codes is longer than 300 characters. Put one code per line.");
        if (seen.has(code)) continue;
        seen.add(code); out.push(code);
    }
    if (out.length > MAX_CODES) throw new UserError(`Up to ${MAX_CODES} codes at a time.`);
    return out;
}

export function createShop({ db, vault = null, discord, now = () => Date.now(), log = () => {} }) {
    const settings = guildId => db.shopSettings(guildId);
    function save(guildId, p) {
        const cur = settings(guildId);
        const s = { on: p.on === undefined ? cur.on : Boolean(p.on), name: String(p.name ?? cur.name).trim().slice(0, 40) || "Server shop",
            rate: int(p.rate ?? cur.rate, 1, 1000) ?? cur.rate, tourney_win: int(p.tourney_win ?? cur.tourney_win, 0, 100000) ?? cur.tourney_win,
            bump_win: int(p.bump_win ?? cur.bump_win, 0, 10000) ?? cur.bump_win };
        db.saveShopSettings(guildId, s);
        return settings(guildId);
    }
    const needOn = guildId => { if (!settings(guildId).on) throw new UserError("This server's shop isn't open. A manager can turn it on from the Server shop page."); };

    /** Points from a manager (or taken away, with a negative amount). */
    function grant(guildId, userId, amount, { reason = null, by = null } = {}) {
        const n = int(amount, -1_000_000, 1_000_000);
        if (!n) throw new UserError("Give a whole number of points (negative takes points away).");
        if (n < 0 && db.wallet(guildId, userId).balance + n < 0) throw new UserError("That would leave them below zero.");
        db.addPoints(guildId, userId, n); db.addGrant(guildId, userId, n, reason ? String(reason).slice(0, 100) : null, by);
        return db.wallet(guildId, userId);
    }
    /** A few points for bumping the server up the directory, if the shop is on. */
    function bumpReward(guildId, userId) {
        const s = settings(guildId);
        if (!s.on || !s.bump_win) return 0;
        db.addPoints(guildId, userId, s.bump_win); db.addGrant(guildId, userId, s.bump_win, "Bumped the server", null);
        return s.bump_win;
    }
    /** A tournament champion's prize, if the server set one. */
    function award(guildId, userId, reason) {
        const s = settings(guildId);
        if (!s.on || !s.tourney_win) return 0;
        db.addPoints(guildId, userId, s.tourney_win); db.addGrant(guildId, userId, s.tourney_win, reason, null);
        return s.tourney_win;
    }

    function addItem(guildId, { kind, title, description, price, codes, roleId, stock }) {
        if (!KINDS[kind]) throw new UserError("Pick a game key, a role, or something else.");
        title = String(title ?? "").trim().slice(0, 80);
        if (!title) throw new UserError("Name the item.");
        const p = int(price, 1, 1_000_000);
        if (!p) throw new UserError("Set a price of at least 1 point.");
        if (db.countShopItems(guildId) >= MAX_ITEMS) throw new UserError(`A shop holds up to ${MAX_ITEMS} items. Take one down first.`);
        let encs = [];
        if (kind === "key") {
            if (!vault) throw new UserError("Game keys need the bot owner to set KEY_ENCRYPTION_SECRET, so keys are stored safely. Roles and other items still work.");
            const list = parseCodes(codes);
            if (!list.length) throw new UserError("Paste at least one key, one per line.");
            encs = list.map(c => vault.encrypt(c));
        }
        if (kind === "role" && !/^\d{15,25}$/.test(String(roleId ?? ""))) throw new UserError("Pick the role to give.");
        const st = kind === "key" ? null : stock === "" || stock === null || stock === undefined ? null : int(stock, 0, 100000);
        const id = db.addShopItem({ guild_id: guildId, kind, title, description: String(description ?? "").trim().slice(0, 200) || null, price: p, role_id: kind === "role" ? String(roleId) : null, stock: st });
        if (encs.length) db.addShopCodes(id, encs);
        return db.shopItem(id);
    }
    function restock(guildId, itemId, codes) {
        const it = db.shopItem(itemId);
        if (!it || it.guild_id !== guildId || it.kind !== "key") throw new UserError("That isn't a game key item in this shop.");
        if (!vault) throw new UserError("Game keys aren't available on this bot.");
        const list = parseCodes(codes);
        if (!list.length) throw new UserError("Paste at least one key.");
        db.addShopCodes(it.id, list.map(c => vault.encrypt(c)));
        return db.shopItem(it.id);
    }
    function editItem(guildId, itemId, patch) {
        const it = db.shopItem(itemId);
        if (!it || it.guild_id !== guildId) throw new UserError("That item isn't in this shop.");
        const price = patch.price === undefined ? undefined : int(patch.price, 1, 1_000_000);
        if (patch.price !== undefined && !price) throw new UserError("Set a price of at least 1 point.");
        db.updateShopItem(it.id, { price, active: patch.active, ...(patch.stock !== undefined && it.kind !== "key" ? { stock: patch.stock === null || patch.stock === "" ? null : int(patch.stock, 0, 100000) } : {}) });
        return db.shopItem(it.id);
    }
    const inStock = it => (it.kind === "key" ? it.codes_left > 0 : it.stock === null || it.stock > 0);

    /**
     * Buys an item. The points come off first and go back if delivery fails, so nobody pays for nothing.
     * Returns { order, code } where code is the key for a game key item (also sent by DM).
     */
    async function buy(guildId, userId, itemId) {
        needOn(guildId);
        const it = db.shopItem(itemId);
        if (!it || it.guild_id !== guildId || !it.active) throw new UserError("That item isn't for sale here.");
        if (!inStock(it)) throw new UserError("That one's sold out.");
        if (!db.spendPoints(guildId, userId, it.price)) throw new UserError(`You need ${it.price.toLocaleString()} points and have ${db.wallet(guildId, userId).balance.toLocaleString()}.`);
        const refund = why => { db.addPoints(guildId, userId, it.price); db.addGrant(guildId, userId, it.price, `Refund: ${why}`, null); };
        if (it.kind === "key") {
            const codeId = db.takeShopCode(it.id, userId);
            if (!codeId) { refund("sold out"); throw new UserError("Someone got the last one just before you. Your points are back."); }
            const code = vault?.decrypt(db.shopCodeEnc(codeId));
            if (!code) { db.returnShopCode(codeId); refund("couldn't read the key"); throw new UserError("I couldn't read that key, so your points are back. Let a manager know."); }
            const orderId = db.addShopOrder({ guild_id: guildId, item_id: it.id, title: it.title, kind: it.kind, discord_id: userId, price: it.price, code_id: codeId });
            await discord.dm(userId, { embeds: [{ color: 0x3ddc97, title: `🛍️ ${it.title}`, description: `Here's your key from the server shop:\n\`\`\`${code.replace(/`/g, "")}\`\`\`Redeem it soon. You can see it again under your orders on the Server shop page.` }] }).catch(() => {});
            return { order: db.shopOrder(orderId), code };
        }
        if (!db.takeShopStock(it.id)) { refund("sold out"); throw new UserError("That one's sold out. Your points are back."); }
        if (it.kind === "role") {
            try { await discord.addRole(guildId, userId, it.role_id); }
            catch (e) { db.returnShopStock(it.id); refund("couldn't give the role"); log(`role ${it.role_id} in ${guildId}: ${e.message}`); throw new UserError("I couldn't give you that role (my role needs to be above it), so your points are back."); }
            return { order: db.shopOrder(db.addShopOrder({ guild_id: guildId, item_id: it.id, title: it.title, kind: it.kind, discord_id: userId, price: it.price })), code: null };
        }
        const order = db.shopOrder(db.addShopOrder({ guild_id: guildId, item_id: it.id, title: it.title, kind: it.kind, discord_id: userId, price: it.price, status: "pending" }));
        await discord.notify(guildId, { embeds: [{ color: 0xf2b84b, title: "🛍️ Shop order to hand out", description: `<@${userId}> bought **${it.title}** for ${it.price.toLocaleString()} points. Mark it delivered on the Server shop page once you've sorted it out.` }] }).catch(() => {});
        return { order, code: null };
    }
    function deliver(guildId, orderId) {
        const o = db.shopOrder(orderId);
        if (!o || o.guild_id !== guildId || o.status !== "pending") throw new UserError("That order isn't waiting.");
        db.setShopOrderStatus(o.id, "delivered");
        return db.shopOrder(o.id);
    }
    /** A buyer looking at a key they bought before. */
    function myCode(guildId, userId, orderId) {
        const o = db.shopOrder(orderId);
        if (!o || o.guild_id !== guildId || o.discord_id !== userId || !o.code_id) throw new UserError("That isn't one of your keys.");
        return vault?.decrypt(db.shopCodeEnc(o.code_id)) ?? null;
    }
    /** Everything a page or card shows. Keys never leave here. */
    function view(guildId, userId) {
        const s = settings(guildId);
        return { settings: s, wallet: userId ? db.wallet(guildId, userId) : null,
            items: db.shopItems(guildId).map(it => ({ id: it.id, kind: it.kind, title: it.title, description: it.description, price: it.price, left: it.kind === "key" ? it.codes_left : it.stock, soldOut: !inStock(it) })),
            top: db.shopTop(guildId, 10).map(r => ({ id: r.discord_id, balance: r.balance, earned: r.earned })) };
    }
    return { settings, save, grant, award, bumpReward, addItem, restock, editItem, buy, deliver, myCode, view, inStock, canKeys: Boolean(vault) };
}

/** The shop card in Discord: balance, what's for sale, and a menu to buy. */
export function shopEmbed(v, userName = null) {
    const w = v.wallet;
    const lines = v.items.length ? v.items.map(it => `${it.soldOut ? "~~" : ""}**${it.title}** · ${it.price.toLocaleString()} pts${it.soldOut ? "~~ sold out" : it.left !== null && it.left !== undefined ? ` · ${it.left} left` : ""}${it.description ? `\n-# ${it.description}` : ""}`).join("\n") : "Nothing for sale yet. Managers stock the shop from the Server shop page.";
    return {
        embeds: [{ color: 0x7c6cff, title: `🛍️ ${v.settings.name}`, description: lines.slice(0, 3800),
            fields: w ? [{ name: "Your points", value: `**${w.balance.toLocaleString()}** to spend · ${w.earned.toLocaleString()} earned so far`, inline: false }] : [],
            footer: { text: `You earn a point for every ${v.settings.rate} XP${v.settings.bump_win ? `, ${v.settings.bump_win} for a /server bump` : ""}${v.settings.tourney_win ? `, and ${v.settings.tourney_win} for winning a tournament` : ""}.` } }],
        components: v.items.some(it => !it.soldOut) ? [{ type: 1, components: [{ type: 3, custom_id: SHOP.buy + "pick", placeholder: "Buy something…",
            options: v.items.filter(it => !it.soldOut).slice(0, 25).map(it => ({ label: it.title.slice(0, 100), value: String(it.id), description: `${it.price.toLocaleString()} points${w && w.balance < it.price ? " (not enough yet)" : ""}`.slice(0, 100) })) }] }] : []
    };
}
