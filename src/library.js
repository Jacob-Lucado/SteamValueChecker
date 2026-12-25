// The member's library: games they own, what they paid, and what that adds up to.
import { currencyOfRegion, winsFor, winsSummary } from "./alertwins.js";
import { summarize } from "./report.js";
import { UserError } from "./errors.js";
import { money as marketMoney } from "./market.js";

const sum = (arr, f) => arr.reduce((t, x) => t + (Number.isFinite(f(x)) ? f(x) : 0), 0);

/** Totals from library rows. "Saved" only counts games that have a paid price. */
export function libraryTotals(rows) {
    const withPaid = rows.filter(r => r.paid !== null && !r.gifted); // a gift is shown at retail but was not paid for, so it stays out of spend and savings
    const paid = sum(withPaid, r => r.paid);
    const msrpPaid = sum(withPaid, r => r.msrp);
    // Steam never tells anyone what you paid, so games without a price get an honest floor: their all-time low, the least anyone could have paid.
    const guess = rows.filter(r => r.paid === null && !r.gifted && Number.isFinite(r.atl) && r.atl > 0);
    return {
        estGames: guess.length,
        estPaid: paid + sum(guess, r => r.atl),
        games: rows.length,
        paidGames: withPaid.length,
        paid,
        msrp: sum(rows, r => r.msrp),
        msrpPaid,
        cheapest: sum(rows, r => r.best?.price),
        atl: sum(rows, r => r.atl),
        saved: msrpPaid - paid,
        savedPct: msrpPaid > 0 ? ((msrpPaid - paid) / msrpPaid) * 100 : 0
    };
}

/** Rows, totals and history for one member. Also records today's snapshot so charts and leaderboards stay fresh. */
export async function libraryView(db, itad, user, { snapshot = true, quick = false } = {}) {
    const items = db.listLibrary(user.discord_id);
    const prices = items.length ? await itad.getPrices(items.map(i => i.itad_id), user.region, { quick }) : new Map();
    const rows = items.map(it => {
        const s = summarize(prices.get(it.itad_id), { majorOnly: user.stores === "major" });
        return {
            itad_id: it.itad_id, title: it.title, paid: it.paid, gifted: Boolean(it.gifted), currency: s.currency,
            msrp: s.msrp, best: s.best, atl: s.atl,
            saved: it.paid !== null && !it.gifted && s.msrp !== null ? s.msrp - it.paid : null,
            status: it.status ?? "backlog", minutes: it.minutes ?? 0, appid: it.appid ?? null, ach_done: it.ach_done ?? null, ach_total: it.ach_total ?? null
        };
    });
    const totals = { ...libraryTotals(rows), ...backlogStats(rows) };
    if (snapshot && rows.length) {
        db.upsertSnapshot(user.discord_id, { games: totals.games, paid: totals.paid, msrp: totals.msrp, msrp_paid: totals.msrpPaid, cheapest: totals.cheapest, backlog: totals.backlogGames, playing: totals.playing, finished: totals.finished });
    }
    return { rows, totals, currency: rows.find(r => r.currency)?.currency ?? "USD", snapshots: db.listSnapshots(user.discord_id) };
}

export class LibraryError extends UserError {}

/**
 * Adds games with what was paid. `entries` are { title, paid } (paid may be null).
 * Titles are matched through ITAD; approximate matches use the matched name.
 */
export async function importLibrary(db, itad, userId, entries) {
    const clean = entries.filter(e => e && String(e.title ?? "").trim());
    if (!clean.length) throw new LibraryError("Nothing to add.");
    const resolved = await itad.lookupTitles(clean.map(e => String(e.title).trim().slice(0, 120)));
    const games = [];
    const notFound = [];
    resolved.forEach((r, i) => {
        if (!r.id) { notFound.push(r.title); return; }
        const paid = clean[i].paid;
        games.push({ itad_id: r.id, title: r.approx ? r.matched : r.title, paid: Number.isFinite(paid) && paid >= 0 ? paid : null });
    });
    const res = games.length ? db.upsertLibrary(userId, games) : { added: 0, updated: 0, skippedForLimit: 0 };
    return { ...res, notFound };
}

/** Same game, different punctuation: "Call of Duty®: Modern Warfare® II" and "Call of Duty: Modern Warfare II" match. */
export const normTitle = t => String(t ?? "").toLowerCase().normalize("NFKD").replace(/[®™©]/g, "").replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Fills in what was paid for games already in the library (for example the ones a Steam sync brought in), without adding
 * anything. Entries are { title, paid }. Returns { filled, missing: [titles not in the library], unpriced: [library games still without a price] }.
 * A library with no Steam-synced games has nothing to fill, so those entries are added the normal way instead.
 */
export async function fillPrices(db, itad, userId, entries) {
    const clean = entries.filter(e => e && String(e.title ?? "").trim() && Number.isFinite(e.paid) && e.paid >= 0);
    if (!clean.length) throw new LibraryError("Nothing to fill in.");
    const rows = db.listLibrary(userId);
    if (!rows.some(r => r.appid)) {
        const r = await importLibrary(db, itad, userId, clean);
        return { mode: "added", added: r.added, filled: r.updated, missing: r.notFound, unpriced: [] };
    }
    const byTitle = new Map(rows.map(r => [normTitle(r.title), r]));
    const byId = new Map(rows.map(r => [r.itad_id, r]));
    const filledIds = new Set();
    const pending = [];
    let filled = 0;
    const apply = (row, paid) => { if (filledIds.has(row.id) || row.gifted) return; db.setLibraryPaid(userId, row.id, paid); filledIds.add(row.id); filled++; };
    for (const e of clean) {
        const row = byTitle.get(normTitle(e.title));
        if (row) apply(row, e.paid); else pending.push(e);
    }
    const missing = [];
    if (pending.length) {
        let resolved = [];
        try { resolved = await itad.lookupTitles(pending.map(e => String(e.title).trim().slice(0, 120))); } catch { resolved = []; }
        pending.forEach((e, i) => {
            const row = resolved[i]?.id ? byId.get(resolved[i].id) : null;
            if (row) apply(row, e.paid); else missing.push(String(e.title).trim());
        });
    }
    const unpriced = rows.filter(r => r.appid && r.paid === null && !filledIds.has(r.id)).map(r => r.title);
    return { mode: "filled", added: 0, filled, missing, unpriced };
}

/**
 * Key activations have no price on Steam, so they get the retail (MSRP) price instead. Only games already in the library,
 * and only ones without a price: a real amount paid is never replaced. Returns { filled, alreadyPriced, noRetail, missing }.
 */
export async function fillRetail(db, itad, user, titles) {
    const wanted = [...new Set(titles.map(t => String(t ?? "").trim()).filter(Boolean))].slice(0, 500);
    if (!wanted.length) throw new LibraryError("Nothing to fill in.");
    const rows = db.listLibrary(user.discord_id);
    const byTitle = new Map(rows.map(r => [normTitle(r.title), r]));
    const byId = new Map(rows.map(r => [r.itad_id, r]));
    const matched = new Map(); // row id -> row
    const pending = [];
    for (const t of wanted) { const row = byTitle.get(normTitle(t)); if (row) matched.set(row.id, row); else pending.push(t); }
    const missing = [];
    if (pending.length) {
        let resolved = [];
        try { resolved = await itad.lookupTitles(pending.map(t => t.slice(0, 120))); } catch { resolved = []; }
        pending.forEach((t, i) => { const row = resolved[i]?.id ? byId.get(resolved[i].id) : null; if (row) matched.set(row.id, row); else missing.push(t); });
    }
    const todo = [...matched.values()].filter(r => r.paid === null);
    const alreadyPriced = matched.size - todo.length;
    const noRetail = [];
    let filled = 0;
    if (todo.length) {
        const prices = await itad.getPrices(todo.map(r => r.itad_id), user.region);
        for (const r of todo) {
            const msrp = summarize(prices.get(r.itad_id), { majorOnly: user.stores === "major" }).msrp;
            if (msrp !== null && msrp > 0) { db.setLibraryPaid(user.discord_id, r.id, msrp); filled++; } else noRetail.push(r.title);
        }
    }
    return { filled, alreadyPriced, noRetail, missing };
}

/**
 * Games someone gave you. Each is recorded at its retail price and marked gifted, so the Paid column shows the retail and the
 * dashboard says "Gifted" on hover, while spend and savings totals leave it out. A game that is not in the library yet is added.
 * Returns { filled, added, noRetail, missing }.
 */
export async function fillGifted(db, itad, user, titles) {
    const wanted = [...new Set(titles.map(t => String(t ?? "").trim()).filter(Boolean))].slice(0, 500);
    if (!wanted.length) throw new LibraryError("Nothing to fill in.");
    const rows = db.listLibrary(user.discord_id);
    const byTitle = new Map(rows.map(r => [normTitle(r.title), r]));
    const byId = new Map(rows.map(r => [r.itad_id, r]));
    const targets = []; // { row, itad_id, title }
    const unknown = [];
    for (const t of wanted) { const row = byTitle.get(normTitle(t)); if (row) targets.push({ row, itad_id: row.itad_id, title: row.title }); else unknown.push(t); }
    const missing = [];
    if (unknown.length) {
        let resolved = [];
        try { resolved = await itad.lookupTitles(unknown.map(t => t.slice(0, 120))); } catch { resolved = []; }
        unknown.forEach((t, i) => {
            const r = resolved[i];
            if (!r?.id) { missing.push(t); return; }
            const row = byId.get(r.id);
            targets.push(row ? { row, itad_id: r.id, title: row.title } : { row: null, itad_id: r.id, title: r.approx ? r.matched : r.title });
        });
    }
    const seen = new Set();
    const uniq = targets.filter(x => (seen.has(x.itad_id) ? false : (seen.add(x.itad_id), true)));
    const prices = uniq.length ? await itad.getPrices(uniq.map(x => x.itad_id), user.region) : new Map();
    const noRetail = [];
    let filled = 0, added = 0;
    for (const x of uniq) {
        const msrp = summarize(prices.get(x.itad_id), { majorOnly: user.stores === "major" }).msrp;
        if (msrp === null || !(msrp > 0)) { noRetail.push(x.title); continue; }
        let row = x.row;
        if (!row) {
            const r = db.upsertLibrary(user.discord_id, [{ itad_id: x.itad_id, title: x.title, paid: msrp }]);
            if (!r.added) { noRetail.push(x.title); continue; }
            row = db.listLibrary(user.discord_id).find(l => l.itad_id === x.itad_id);
            added++;
        }
        if (row) { db.setLibraryPaid(user.discord_id, row.id, msrp, true); filled++; }
    }
    return { filled, added, noRetail, missing };
}

/**
 * Who has saved the most of their MSRP, among members who opted in. Ranked by percent, because members
 * shop in different currencies. Returns [{ discord_id, savedPct, games }].
 */
export function leaderboard(db, guildId, { limit = 10 } = {}) {
    return db.sharedLeaderboard(guildId)
        .filter(r => r.msrp_paid > 0 && r.paid > 0)
        .map(r => ({ discord_id: r.discord_id, savedPct: ((r.msrp_paid - r.paid) / r.msrp_paid) * 100, games: r.games }))
        .sort((a, b) => b.savedPct - a.savedPct)
        .slice(0, limit);
}

/** Backlog league: who in the server finished the most games this month (opted-in members only). */
export function finishedLeague(db, guildId, nowMs = Date.now(), { limit = 10 } = {}) {
    const d = new Date(nowMs);
    const from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), to = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    return db.sharedFinished(guildId, from, to).slice(0, limit).map(r => ({ discord_id: r.discord_id, done: r.done }));
}

/**
 * The extra server boards, for members who opted in. "hours" is time tracked this year (since they linked Steam),
 * "games" is how many games are in their library. Both are plain counts, so they are fair across currencies.
 * Returns [{ discord_id, score, label }], biggest first.
 */
export const EXTRA_BOARDS = { inventory: "Richest CS2 inventories", hours: "Hours played this year", games: "Biggest library", completed: "Most games finished (all time)", wins: "Alert wins: games caught on sale" };
export function extraBoard(db, guildId, board, nowMs = Date.now(), { limit = 10, cur = null } = {}) {
    if (board === "hours") {
        const from = new Date(Date.UTC(new Date(nowMs).getUTCFullYear(), 0, 1)).toISOString().slice(0, 10);
        return db.sharedHours(guildId, from).slice(0, limit).map(r => ({ discord_id: r.discord_id, score: r.minutes, label: `${Math.round(r.minutes / 60).toLocaleString("en-US")} hours` }));
    }
    if (board === "completed") {
        return db.sharedFinished(guildId, 0, Number.MAX_SAFE_INTEGER).slice(0, limit).map(r => ({ discord_id: r.discord_id, score: r.done, label: `${r.done.toLocaleString("en-US")} finished` }));
    }
    if (board === "wins") {
        // ranked by how many games, since members shop in different currencies
        return db.sharedUsers(guildId).map(u => ({ id: u.discord_id, region: u.region, sum: winsSummary(winsFor(db, u.discord_id)) })).filter(r => r.sum.count > 0)
            .sort((a, b) => b.sum.count - a.sum.count || b.sum.saved - a.sum.saved).slice(0, limit)
            .map(r => { const cur = currencyOfRegion(r.region); let money; try { money = new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(r.sum.saved); } catch { money = r.sum.saved.toFixed(2); } return { discord_id: r.id, score: r.sum.count, label: `${r.sum.count} win${r.sum.count === 1 ? "" : "s"}, ${money} saved` }; });
    }
    if (board === "inventory") {
        // CS2 inventories people already looked up with /me steam inventory, valued at today's shared Market prices
        const snaps = db.inventoriesFor(730, db.sharedUsers(guildId).map(u => u.discord_id));
        const names = [...new Set(snaps.flatMap(s => s.items.map(it => it.name)))];
        const prices = names.length ? db.marketPricesFor(730, names) : new Map();
        return snaps.map(s => ({ discord_id: s.discord_id, score: s.items.reduce((t, it) => t + (prices.get(it.name)?.cents ?? 0) * it.count, 0) }))
            .filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit)
            .map(r => ({ ...r, label: marketMoney(r.score, cur) })); // in the viewer's currency
    }
    if (board === "games") {
        return db.sharedLeaderboard(guildId).filter(r => r.games > 0).sort((a, b) => b.games - a.games).slice(0, limit).map(r => ({ discord_id: r.discord_id, score: r.games, label: `${r.games.toLocaleString("en-US")} games` }));
    }
    return [];
}

export const STATUSES = [["backlog", "Backlog"], ["playing", "Playing"], ["played", "Played"], ["finished", "Finished"], ["dropped", "Dropped"]];

/** How much is sitting unplayed. Only games with a known price count toward the money. */
export function backlogStats(rows) {
    const open = rows.filter(r => r.status === "backlog");
    const priced = open.filter(r => r.paid !== null);
    return { backlogGames: open.length, backlogPaid: priced.reduce((t, r) => t + r.paid, 0), playing: rows.filter(r => r.status === "playing").length, finished: rows.filter(r => r.status === "finished").length };
}

/**
 * What to play next. There is no game-length data here, so this goes by what you are already playing, then by the games
 * you spent the most on (the money is already spent, so those are worth getting your use from). Returns { pick, others, why }.
 */
export function playNext(rows, { rand = Math.random, skip = [] } = {}) {
    const skipped = new Set(skip);
    const fresh = r => !skipped.has(r.itad_id);
    const playing = rows.filter(r => r.status === "playing" && fresh(r));
    // Each press moves on: games you are playing come first, then the backlog by what you spent, and nothing is offered twice.
    if (playing.length) return { pick: playing[0], others: playing.slice(1, 3), remaining: Math.max(0, rows.filter(r => ["playing", "backlog"].includes(r.status) && fresh(r)).length - 1), why: "You are already playing this one. Finish it, or press Pick another to look at something new." };
    const open = rows.filter(r => r.status === "backlog" && fresh(r)).sort((a, b) => (b.paid ?? -1) - (a.paid ?? -1) || (b.msrp ?? 0) - (a.msrp ?? 0) || a.title.localeCompare(b.title));
    if (!open.length) return null;
    const top = open.slice(0, Math.min(3, open.length));
    const pick = top[Math.floor(rand() * top.length)];
    return { pick, others: open.filter(r => r !== pick).slice(0, 2), remaining: open.length - 1, why: pick.paid && !pick.gifted ? `You paid ${pick.paid.toFixed(2)} for it and have not started it, the biggest unplayed spend in your library.` : pick.msrp ? `It has been waiting in your backlog, and it is worth ${pick.msrp.toFixed(2)} at full price.` : "It has been waiting in your backlog." };
}

/** Aggregate server numbers for members who opted in. Counts and totals only. */
export function serverStats(db, guildId) {
    const base = db.guildStats(guildId);
    const snaps = db.sharedLeaderboard(guildId);
    const games = snaps.reduce((t, r) => t + r.games, 0);
    const saved = snaps.reduce((t, r) => t + Math.max(0, (r.msrp_paid ?? 0) - (r.paid ?? 0)), 0);
    const top = leaderboard(db, guildId, { limit: 3 });
    const shared = db.listServerGames(guildId).slice(0, 3);
    return { ...base, games, saved, top, sharedList: shared.map(g => ({ title: g.title, votes: g.votes ?? 0 })) };
}


/** How a library moved over time, from its daily snapshots: since the first one and over the last 30 days. Null with fewer than two days of data. */
export function trendSummary(snaps) {
    const list = (snaps ?? []).filter(Boolean);
    if (list.length < 2) return null;
    const last = list[list.length - 1], first = list[0];
    const cutoff = Date.parse(last.day) - 30 * 86400_000;
    const month = list.find(x => Date.parse(x.day) >= cutoff) ?? first;
    const diff = (a, b, k) => (a[k] === null || a[k] === undefined || b[k] === null || b[k] === undefined ? null : b[k] - a[k]);
    const delta = from => ({ days: Math.round((Date.parse(last.day) - Date.parse(from.day)) / 86400_000), games: diff(from, last, "games"), msrp: diff(from, last, "msrp"), cheapest: diff(from, last, "cheapest"), backlog: diff(from, last, "backlog"), finished: diff(from, last, "finished") });
    return { last, first: delta(first), month: month === first ? null : delta(month), points: list.length };
}
