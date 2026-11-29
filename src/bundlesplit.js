// Bundle split: one person buys a bundle, friends claim the games they want, and everyone pays their share.
// Shares follow each game's regular price when I can find it, so the big game costs more than the filler; the buyer
// keeps (and pays for) anything nobody claims. Money and keys change hands outside the bot: it only keeps the tally.
import { UserError } from "./errors.js";
import { money } from "./render.js";

export const SPLIT = { claim: "bs_claim:", drop: "bs_drop:", paid: "bs_paid:", bought: "bs_bought:", close: "bs_close:" };
export const MAX_GAMES = 25, MAX_OPEN_PER_SERVER = 10;

export const splitSchema = `
CREATE TABLE IF NOT EXISTS bundle_splits (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_id TEXT,
    buyer_id   TEXT NOT NULL,
    title      TEXT NOT NULL,
    url        TEXT,
    price      REAL NOT NULL,
    currency   TEXT NOT NULL DEFAULT 'USD',
    status     TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL,
    bought_at  INTEGER
);
CREATE INDEX IF NOT EXISTS bundle_splits_guild ON bundle_splits(guild_id, status);
CREATE TABLE IF NOT EXISTS bundle_split_games (
    split_id   INTEGER NOT NULL REFERENCES bundle_splits(id) ON DELETE CASCADE,
    pos        INTEGER NOT NULL,
    title      TEXT NOT NULL,
    weight     REAL NOT NULL DEFAULT 1,
    claimed_by TEXT,
    paid       INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (split_id, pos)
);`;

export function splitStore({ run, get, all, now }) {
    const getSplit = id => get("SELECT * FROM bundle_splits WHERE id = ?", Number(id)) ?? null;
    const createSplit = (s, games) => {
        const id = Number(run("INSERT INTO bundle_splits (guild_id, channel_id, buyer_id, title, url, price, currency, created_at) VALUES (?,?,?,?,?,?,?,?)",
            s.guild_id, s.channel_id, s.buyer_id, s.title, s.url ?? null, s.price, s.currency ?? "USD", now()).lastInsertRowid);
        games.forEach((g, i) => run("INSERT INTO bundle_split_games (split_id, pos, title, weight) VALUES (?,?,?,?)", id, i, g.title, g.weight ?? 1));
        return getSplit(id);
    };
    const splitGames = id => all("SELECT * FROM bundle_split_games WHERE split_id = ? ORDER BY pos", id);
    const setSplitMessage = (id, m) => run("UPDATE bundle_splits SET message_id = ? WHERE id = ?", m, id);
    const setSplitStatus = (id, status, at = null) => run("UPDATE bundle_splits SET status = ?, bought_at = COALESCE(?, bought_at) WHERE id = ?", status, at, id);
    /** Claims the free games among `positions` for a person. Returns the positions they got. */
    const claimGames = (id, userId, positions) => positions.filter(p => run("UPDATE bundle_split_games SET claimed_by = ? WHERE split_id = ? AND pos = ? AND claimed_by IS NULL", userId, id, p).changes > 0);
    const dropGames = (id, userId) => run("UPDATE bundle_split_games SET claimed_by = NULL, paid = 0 WHERE split_id = ? AND claimed_by = ?", id, userId).changes;
    const markPaid = (id, userId, paid = true) => run("UPDATE bundle_split_games SET paid = ? WHERE split_id = ? AND claimed_by = ?", paid ? 1 : 0, id, userId).changes;
    const listSplits = (guildId, limit = 20) => all("SELECT * FROM bundle_splits WHERE guild_id = ? ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'bought' THEN 1 ELSE 2 END, id DESC LIMIT ?", guildId, limit);
    const countOpenSplits = guildId => get("SELECT COUNT(*) AS n FROM bundle_splits WHERE guild_id = ? AND status = 'open'", guildId).n;
    const forgetSplitUser = userId => { run("UPDATE bundle_split_games SET claimed_by = NULL, paid = 0 WHERE claimed_by = ?", userId); run("UPDATE bundle_splits SET status = 'closed' WHERE buyer_id = ? AND status != 'closed'", userId); };
    return { getSplit, createSplit, splitGames, setSplitMessage, setSplitStatus, claimGames, dropGames, markPaid, listSplits, countOpenSplits, forgetSplitUser };
}

/** "A, B; C" or one per line -> titles, trimmed and de-duplicated. */
export function parseGames(text) {
    const seen = new Set(), out = [];
    for (const t of String(text ?? "").split(/[\n,;]+/).map(s => s.trim().replace(/\s+/g, " ")).filter(Boolean)) {
        const k = t.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k); out.push(t.slice(0, 80));
    }
    if (out.length < 2) throw new UserError("List at least two games, separated by commas or new lines.");
    if (out.length > MAX_GAMES) throw new UserError(`Up to ${MAX_GAMES} games per split.`);
    return out;
}

/** Each game's share of the price, rounded to cents so the shares always add up to the price exactly. */
export function shares(price, games) {
    const total = games.reduce((a, g) => a + (g.weight > 0 ? g.weight : 1), 0) || 1;
    const cents = Math.round(price * 100);
    const raw = games.map(g => cents * (g.weight > 0 ? g.weight : 1) / total);
    const floor = raw.map(Math.floor);
    let left = cents - floor.reduce((a, b) => a + b, 0);
    const order = raw.map((r, i) => [r - floor[i], i]).sort((a, b) => b[0] - a[0]);
    for (const [, i] of order) { if (left <= 0) break; floor[i]++; left--; }
    return floor.map(c => c / 100);
}

/** Who owes what: claimers pay for their games, the buyer covers the rest. */
export function tally(split, games) {
    const s = shares(split.price, games), people = new Map();
    games.forEach((g, i) => {
        const who = g.claimed_by ?? split.buyer_id;
        const p = people.get(who) ?? { id: who, games: [], owe: 0, paid: true, buyer: who === split.buyer_id };
        p.games.push(g.title); p.owe = Math.round((p.owe + s[i]) * 100) / 100;
        if (who !== split.buyer_id && !g.paid) p.paid = false;
        people.set(who, p);
    });
    return { shares: s, people: [...people.values()].sort((a, b) => Number(a.buyer) - Number(b.buyer) || b.owe - a.owe) };
}

export function splitCard(split, games, { url = null } = {}) {
    const t = tally(split, games), cur = split.currency;
    const lines = games.map((g, i) => `${g.claimed_by ? "✅" : "⬜"} **${g.title}** · ${money(t.shares[i], cur)}${g.claimed_by ? ` · <@${g.claimed_by}>` : ""}`);
    const owe = t.people.filter(p => !p.buyer).map(p => `<@${p.id}> owes **${money(p.owe, cur)}**${p.paid ? " ✅ paid" : ""}`);
    const open = split.status === "open", bought = split.status === "bought";
    return {
        embeds: [{ color: open ? 0x4da3ff : bought ? 0x3ddc97 : 0x747f8d, title: `🧩 Bundle split: ${split.title}`, ...(split.url ? { url: split.url } : {}),
            description: [`<@${split.buyer_id}> is buying it for **${money(split.price, cur)}**. Claim the games you want and pay your share; the buyer keeps whatever is left.`,
                bought ? "🛒 **Bought!** The buyer will send your keys. Press **I've paid** once you have." : split.status === "closed" ? "This split is closed." : null].filter(Boolean).join("\n\n"),
            fields: [{ name: `Games · ${games.filter(g => g.claimed_by).length}/${games.length} claimed`, value: lines.join("\n").slice(0, 1024) },
                ...(owe.length ? [{ name: "Shares", value: owe.join("\n").slice(0, 1024) }] : [])],
            footer: { text: `Split #${split.id} · shares follow each game's regular price${url ? " · full view on the website" : ""}` } }],
        components: split.status === "closed" ? [] : [
            ...(open ? [{ type: 1, components: [{ type: 3, custom_id: SPLIT.claim + split.id, placeholder: "Claim games…", min_values: 1, max_values: Math.max(1, games.filter(g => !g.claimed_by).length), disabled: !games.some(g => !g.claimed_by),
                options: (games.some(g => !g.claimed_by) ? games.filter(g => !g.claimed_by) : games.slice(0, 1)).map(g => ({ label: g.title.slice(0, 100), value: String(g.pos) })) }] }] : []),
            { type: 1, components: [
                ...(open ? [{ type: 2, style: 2, label: "Drop my claims", custom_id: SPLIT.drop + split.id }] : [{ type: 2, style: 3, label: "I've paid", custom_id: SPLIT.paid + split.id }]),
                ...(open ? [{ type: 2, style: 1, label: "Bought it (buyer)", custom_id: SPLIT.bought + split.id }] : []),
                { type: 2, style: 4, label: "Close (buyer)", custom_id: SPLIT.close + split.id },
                ...(url ? [{ type: 2, style: 5, label: "Open on the website", url }] : [])] }],
        allowedMentions: { parse: [] }
    };
}

/** Looks up each game's regular price to weight the shares. Anything not found counts as an average game. */
export async function weighGames(itad, titles) {
    try {
        const found = await itad.lookupTitles(titles);
        const ids = found.map(f => f.id).filter(Boolean);
        const prices = ids.length ? await itad.getPrices(ids) : new Map();
        const reg = found.map(f => { const d = f.id ? prices.get(f.id)?.deals ?? [] : []; const r = Math.max(0, ...d.map(x => x.regular?.amount ?? x.regular ?? 0)); return r > 0 ? r : null; });
        const known = reg.filter(Boolean), avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1;
        return titles.map((t, i) => ({ title: t, weight: reg[i] ?? avg }));
    } catch { return titles.map(t => ({ title: t, weight: 1 })); }
}

export function createSplitService({ db, itad, discord, publicUrl = null, now = () => Date.now(), log = () => {} }) {
    const must = id => { const s = db.getSplit(id); if (!s) throw new UserError("That split doesn't exist."); return s; };
    const pageUrl = s => (publicUrl ? `${publicUrl}/bundle-split?split=${s.id}` : null);
    const redraw = async s => { if (s.message_id) try { await discord.edit(s.channel_id, s.message_id, splitCard(s, db.splitGames(s.id), { url: pageUrl(s) })); } catch (e) { log(`split ${s.id} card: ${e.message}`); } };

    async function create({ guildId, channelId, buyerId, title, price, games, url = null, currency = "USD" }) {
        title = String(title ?? "").trim().slice(0, 80);
        if (!title) throw new UserError("Name the bundle.");
        price = Math.round(Number(price) * 100) / 100;
        if (!(price > 0 && price <= 1000)) throw new UserError("The price should be between 0.01 and 1000.");
        if (url && !/^https:\/\//i.test(url)) throw new UserError("The link must start with https://.");
        const titles = parseGames(games);
        if (db.countOpenSplits(guildId) >= MAX_OPEN_PER_SERVER) throw new UserError(`This server already has ${MAX_OPEN_PER_SERVER} open splits. Close one first.`);
        const weighed = await weighGames(itad, titles);
        const s = db.createSplit({ guild_id: guildId, channel_id: channelId, buyer_id: buyerId, title, url: url || null, price, currency }, weighed);
        const m = await discord.post(channelId, splitCard(s, db.splitGames(s.id), { url: pageUrl(s) }));
        db.setSplitMessage(s.id, m.id);
        return db.getSplit(s.id);
    }

    async function claim(id, userId, positions) {
        const s = must(id);
        if (s.status !== "open") throw new UserError("Claims are closed: the bundle was already bought.");
        if (userId === s.buyer_id) throw new UserError("You're the buyer, so you keep whatever nobody claims.");
        const got = db.claimGames(s.id, userId, positions.map(Number).filter(Number.isInteger));
        if (!got.length) throw new UserError("Someone beat you to it. Pick from the games still free.");
        await redraw(s);
        return { got: db.splitGames(s.id).filter(g => got.includes(g.pos)).map(g => g.title) };
    }
    async function drop(id, userId) {
        const s = must(id);
        if (s.status !== "open") throw new UserError("The bundle was already bought, so claims are locked in. Talk to the buyer.");
        if (!db.dropGames(s.id, userId)) throw new UserError("You haven't claimed anything here.");
        await redraw(s);
    }
    async function paid(id, userId, isPaid = true) {
        const s = must(id);
        if (s.status !== "bought") throw new UserError("Pay once the buyer says it's bought.");
        if (!db.markPaid(s.id, userId, isPaid)) throw new UserError("You don't owe anything on this one.");
        await redraw(s);
    }
    /** The buyer bought it: claims lock, and everyone who claimed gets a message with what they owe. */
    async function bought(id, userId) {
        const s = must(id);
        if (s.buyer_id !== userId) throw new UserError("Only the buyer can mark it bought.");
        if (s.status !== "open") throw new UserError("It's already marked bought.");
        db.setSplitStatus(s.id, "bought", now());
        const fresh = must(id), t = tally(fresh, db.splitGames(fresh.id));
        for (const p of t.people.filter(p => !p.buyer)) {
            if (!discord.dm) break;
            await discord.dm(p.id, { embeds: [{ color: 0x3ddc97, title: `🧩 ${fresh.title} is bought`, description: `<@${fresh.buyer_id}> bought the bundle. Your games: ${p.games.join(", ")}.\nYour share is **${money(p.owe, fresh.currency)}**. Pay them the way you agreed, then press **I've paid** on the split.` }], allowedMentions: { parse: [] } }).catch(() => {});
        }
        await redraw(fresh);
        return t;
    }
    async function close(id, userId, { canManage = false } = {}) {
        const s = must(id);
        if (s.buyer_id !== userId && !canManage) throw new UserError("Only the buyer (or a server manager) can close it.");
        db.setSplitStatus(s.id, "closed");
        await redraw(must(id));
    }
    /** For the website: the split with shares, and what the viewer has. */
    function view(id, viewerId) {
        const s = must(id), games = db.splitGames(s.id), t = tally(s, games);
        return { id: s.id, guild_id: s.guild_id, title: s.title, url: s.url, price: s.price, currency: s.currency, status: s.status, buyer: s.buyer_id === viewerId,
            games: games.map((g, i) => ({ pos: g.pos, title: g.title, share: t.shares[i], claimed: Boolean(g.claimed_by), mine: g.claimed_by === viewerId, paid: Boolean(g.paid) })),
            mine: t.people.find(p => p.id === viewerId) ?? null, claimers: t.people.filter(p => !p.buyer).length };
    }
    return { create, claim, drop, paid, bought, close, view, card: (s, g) => splitCard(s, g, { url: pageUrl(s) }) };
}
