// Texas Hold'em (No-Limit) for Game Night Arcade. Play chips only: nothing here is worth money.
// A table is plain data the Arcade room keeps; everything that changes it goes through these functions,
// so the whole game can be tested without a clock or Discord. The room calls step() on every check-in to
// run bots and turn timers and to deal the next hand.

export const START_STACK = 1000;
export const MAX_SEATS = 8;
export const TURN_MS = 25_000;
const BREAK_MS = 5_500; // how long a finished hand stays on screen
const RANKS = "23456789TJQKA";
const HAND_NAMES = ["High card", "One pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];

export function freshDeck(rand = Math.random) {
    const d = [];
    for (const s of "shdc") for (const r of RANKS) d.push(r + s);
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
}
const rv = c => RANKS.indexOf(c[0]) + 2;

/** Five cards -> a comparable score: [category, tiebreakers...]. */
export function score5(cards) {
    const vals = cards.map(rv).sort((a, b) => b - a);
    const flush = cards.every(c => c[1] === cards[0][1]);
    const uniq = [...new Set(vals)];
    let straightHigh = 0;
    if (uniq.length === 5) {
        if (vals[0] - vals[4] === 4) straightHigh = vals[0];
        else if (vals.join() === "14,5,4,3,2") straightHigh = 5; // the wheel
    }
    const counts = new Map(); for (const v of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
    const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const byCount = groups.map(g => g[0]);
    if (straightHigh && flush) return [8, straightHigh];
    if (groups[0][1] === 4) return [7, ...byCount];
    if (groups[0][1] === 3 && groups[1][1] === 2) return [6, ...byCount];
    if (flush) return [5, ...vals];
    if (straightHigh) return [4, straightHigh];
    if (groups[0][1] === 3) return [3, ...byCount];
    if (groups[0][1] === 2 && groups[1][1] === 2) return [2, ...byCount];
    if (groups[0][1] === 2) return [1, ...byCount];
    return [0, ...vals];
}
export const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); if (d) return d; } return 0; };
/** The best five of up to seven cards: { score, name, cards }. */
export function bestHand(cards) {
    let best = null;
    const n = cards.length;
    const pick = (start, chosen) => {
        if (chosen.length === 5) { const s = score5(chosen); if (!best || cmp(s, best.score) > 0) best = { score: s, cards: chosen.slice() }; return; }
        for (let i = start; i <= n - (5 - chosen.length); i++) { chosen.push(cards[i]); pick(i + 1, chosen); chosen.pop(); }
    };
    if (n >= 5) pick(0, []);
    if (!best) return null;
    return { ...best, name: HAND_NAMES[best.score[0]] };
}

/** A new table for these players. */
export function newTable(players, { rand = Math.random, now = Date.now() } = {}) {
    return {
        seats: players.slice(0, MAX_SEATS).map(p => ({ id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.5, stack: START_STACK, cards: [], bet: 0, put: 0, folded: true, allin: false, acted: false, out: false, last: null })),
        dealer: Math.floor(rand() * Math.min(players.length, MAX_SEATS)), hand: 0, sb: 10, bb: 20, board: [], deck: [], street: "idle",
        toAct: -1, current: 0, minRaise: 20, deadline: 0, nextAt: now + 1500, result: null, log: [], over: false, botAt: 0
    };
}

const live = t => t.seats.filter(s => !s.out);
const inHand = t => t.seats.filter(s => !s.folded);
const canAct = t => t.seats.filter(s => !s.folded && !s.allin);
const nextIdx = (t, from, pred) => { for (let k = 1; k <= t.seats.length; k++) { const i = (from + k) % t.seats.length; if (pred(t.seats[i])) return i; } return -1; };
const say = (t, text) => { t.log.push(text); if (t.log.length > 8) t.log.shift(); };

function startHand(t, now, rand) {
    if (live(t).length < 2) { t.over = true; t.street = "over"; return; }
    t.hand++;
    if (t.hand > 1 && (t.hand - 1) % 10 === 0) { t.sb *= 2; t.bb *= 2; say(t, `Blinds up: ${t.sb} / ${t.bb}`); }
    t.deck = freshDeck(rand); t.board = []; t.result = null; t.current = 0; t.minRaise = t.bb;
    for (const s of t.seats) Object.assign(s, { cards: [], bet: 0, put: 0, folded: s.out, allin: false, acted: false, last: null });
    t.dealer = nextIdx(t, t.dealer, s => !s.out);
    const heads = live(t).length === 2;
    const sbI = heads ? t.dealer : nextIdx(t, t.dealer, s => !s.out);
    const bbI = nextIdx(t, sbI, s => !s.out);
    for (let r = 0; r < 2; r++) for (let k = 1; k <= t.seats.length; k++) { const s = t.seats[(t.dealer + k) % t.seats.length]; if (!s.out) s.cards.push(t.deck.pop()); }
    post(t, sbI, t.sb); post(t, bbI, t.bb);
    t.current = t.bb; t.street = "preflop";
    t.toAct = nextIdx(t, bbI, s => !s.folded && !s.allin);
    if (t.toAct < 0 || canAct(t).length === 0 || (canAct(t).length === 1 && t.seats[t.toAct].bet >= t.current)) return runOut(t, now);
    t.deadline = now + TURN_MS;
}
function post(t, i, amt) {
    const s = t.seats[i], a = Math.min(amt, s.stack);
    s.stack -= a; s.bet += a; s.put += a; if (s.stack === 0) s.allin = true;
}

/** What the player whose turn it is may do. */
export function options(t, id) {
    const i = t.seats.findIndex(s => s.id === id), s = t.seats[i];
    if (!s || i !== t.toAct || t.street === "idle" || t.street === "showdown" || t.street === "over") return null;
    const toCall = Math.min(s.stack, t.current - s.bet);
    const minTo = Math.min(s.stack + s.bet, t.current + t.minRaise);
    return { check: toCall === 0, call: toCall, minTo, maxTo: s.stack + s.bet, canRaise: s.stack > toCall };
}

/** A move: fold, check, call, raise (to a total bet) or all in. Returns an error message or null. */
export function act(t, id, move, { now = Date.now(), rand = Math.random } = {}) {
    const o = options(t, id);
    if (!o) return "It's not your turn.";
    const s = t.seats[t.toAct];
    const type = move?.type;
    if (type === "fold") { s.folded = true; s.last = "Fold"; say(t, `${s.name} folds`); }
    else if (type === "check") { if (!o.check) return "You can't check: there's a bet to call."; s.last = "Check"; say(t, `${s.name} checks`); }
    else if (type === "call") { if (o.check) { s.last = "Check"; } else { post(t, t.toAct, o.call); s.last = s.allin ? "All in" : `Call ${o.call}`; say(t, `${s.name} calls ${o.call}`); } }
    else if (type === "raise" || type === "allin") {
        let to = type === "allin" ? o.maxTo : Math.round(Number(move.to));
        if (!o.canRaise) return "You can only call.";
        if (!(to >= o.minTo) && to !== o.maxTo) return `Raise to at least ${o.minTo}.`;
        to = Math.min(to, o.maxTo);
        const raiseBy = to - t.current;
        post(t, t.toAct, to - s.bet);
        if (raiseBy > 0) {
            if (raiseBy >= t.minRaise) t.minRaise = raiseBy;
            t.current = to;
            for (const x of t.seats) if (x !== s && !x.folded && !x.allin) x.acted = false; // everyone gets to answer the raise
        }
        s.last = s.allin ? "All in" : `Raise to ${to}`; say(t, `${s.name} ${s.allin ? "goes all in" : `raises to ${to}`}`);
    } else return "Pick a move.";
    s.acted = true;
    advance(t, now, rand);
    return null;
}

function advance(t, now, rand) {
    if (inHand(t).length === 1) return award(t, now, false);
    const waiting = canAct(t).filter(s => !s.acted || s.bet < t.current);
    if (waiting.length && !(canAct(t).length === 1 && canAct(t)[0].bet >= t.current)) {
        t.toAct = nextIdx(t, t.toAct, s => !s.folded && !s.allin && (!s.acted || s.bet < t.current));
        t.deadline = now + TURN_MS;
        return;
    }
    // the street is done
    for (const s of t.seats) { s.bet = 0; s.acted = false; }
    t.current = 0; t.minRaise = t.bb;
    if (canAct(t).length <= 1) return runOut(t, now);
    nextStreet(t);
    if (t.street === "showdown") return award(t, now, true); // the river's betting is done
    t.toAct = nextIdx(t, t.dealer, s => !s.folded && !s.allin);
    t.deadline = now + TURN_MS;
}
function nextStreet(t) {
    if (t.street === "preflop") { t.board.push(t.deck.pop(), t.deck.pop(), t.deck.pop()); t.street = "flop"; }
    else if (t.street === "flop") { t.board.push(t.deck.pop()); t.street = "turn"; }
    else if (t.street === "turn") { t.board.push(t.deck.pop()); t.street = "river"; }
    else t.street = "showdown";
    for (const s of t.seats) if (!s.folded) s.last = s.allin ? "All in" : null;
}
function runOut(t, now) {
    for (const s of t.seats) { s.bet = 0; }
    while (t.board.length < 5) nextStreet(t);
    award(t, now, true);
}

/** Splits the pot (and side pots) between the best hands still in. */
function award(t, now, showdown) {
    t.street = "showdown"; t.toAct = -1;
    const contenders = inHand(t);
    const total = t.seats.reduce((a, s) => a + s.put, 0);
    const winners = new Map();
    let hands = null;
    if (!showdown || contenders.length === 1) {
        const w = contenders[0]; w.stack += total; winners.set(w.id, total);
        say(t, `${w.name} wins ${total}`);
    } else {
        hands = new Map(contenders.map(s => [s.id, bestHand([...s.cards, ...t.board])]));
        const levels = [...new Set(t.seats.map(s => s.put).filter(x => x > 0))].sort((a, b) => a - b);
        let prev = 0;
        for (const lv of levels) {
            const pot = t.seats.reduce((a, s) => a + Math.max(0, Math.min(s.put, lv) - prev), 0);
            const eligible = contenders.filter(s => s.put >= lv);
            if (!pot) { prev = lv; continue; }
            if (!eligible.length) { // only folded money at this level: it goes to the best hand overall
                const best = contenders.reduce((a, s) => (cmp(hands.get(s.id).score, hands.get(a.id).score) > 0 ? s : a));
                best.stack += pot; winners.set(best.id, (winners.get(best.id) ?? 0) + pot); prev = lv; continue;
            }
            let top = [];
            for (const s of eligible) { const c = top.length ? cmp(hands.get(s.id).score, hands.get(top[0].id).score) : 1; if (c > 0) top = [s]; else if (c === 0) top.push(s); }
            const share = Math.floor(pot / top.length); let odd = pot - share * top.length;
            // odd chips go to the first winner after the dealer
            const order = [...top].sort((a, b) => ((t.seats.indexOf(a) - t.dealer + t.seats.length) % t.seats.length) - ((t.seats.indexOf(b) - t.dealer + t.seats.length) % t.seats.length));
            for (const s of order) { const amt = share + (odd-- > 0 ? 1 : 0); s.stack += amt; winners.set(s.id, (winners.get(s.id) ?? 0) + amt); }
            prev = lv;
        }
        for (const [id, amt] of winners) { const s = t.seats.find(x => x.id === id); say(t, `${s.name} wins ${amt} with ${hands.get(id).name.toLowerCase()}`); }
    }
    t.result = { winners: [...winners].map(([id, amount]) => ({ id, amount, hand: hands?.get(id)?.name ?? null, cards: hands?.get(id)?.cards ?? null })), showdown: Boolean(showdown && contenders.length > 1), pot: total };
    for (const s of t.seats) if (s.stack <= 0) s.out = true;
    t.nextAt = now + BREAK_MS + (t.result.showdown ? 2000 : 0);
    if (live(t).length < 2) t.overAt = t.nextAt;
}

/** A rough 0..1 strength for a bot: preflop from the two cards, later from the made hand. */
function strength(t, s) {
    const [a, b] = s.cards.map(rv).sort((x, y) => y - x);
    if (!t.board.length) {
        let v = (a + b) / 28; if (a === b) v += 0.35 + a / 40; if (s.cards[0][1] === s.cards[1][1]) v += 0.06; if (a - b === 1) v += 0.04; if (a >= 13) v += 0.08;
        return Math.min(1, v * 0.85);
    }
    const h = bestHand([...s.cards, ...t.board]);
    const boardOnly = t.board.length >= 5 ? bestHand(t.board) : null;
    let v = [0.12, 0.42, 0.62, 0.74, 0.82, 0.86, 0.93, 0.98, 1][h.score[0]];
    if (h.score[0] === 1 && h.score[1] >= 11) v += 0.1; // a good pair
    if (boardOnly && cmp(h.score, boardOnly.score) === 0) v = Math.min(v, 0.3); // playing the board
    // a flush or straight draw keeps a bot interested
    const all = [...s.cards, ...t.board];
    if (t.board.length < 5 && h.score[0] < 4) { const suits = {}; for (const c of all) suits[c[1]] = (suits[c[1]] ?? 0) + 1; if (Math.max(...Object.values(suits)) === 4) v += 0.15; }
    return Math.min(1, v);
}
function botMove(t, s, rand) {
    const o = options(t, s.id); if (!o) return null;
    const pot = t.seats.reduce((a, x) => a + x.put, 0);
    const st = strength(t, s) + (rand() - 0.5) * 0.18 * (1.2 - s.skill);
    const price = o.call / Math.max(1, pot + o.call);
    if (st > 0.8 && o.canRaise && rand() < 0.75) return { type: "raise", to: Math.max(o.minTo, Math.min(o.maxTo, t.current + Math.round(pot * (0.6 + rand() * 0.6)))) };
    if (st > 0.6 && o.canRaise && rand() < 0.3 + s.skill * 0.2) return { type: "raise", to: Math.max(o.minTo, Math.min(o.maxTo, t.current + Math.round(pot * 0.5))) };
    if (o.check) return rand() < 0.08 * (1 - s.skill) && o.canRaise ? { type: "raise", to: o.minTo } : { type: "check" }; // the odd bluff
    if (st > price + 0.15 || (o.call <= t.bb && st > 0.25)) return { type: "call" };
    return { type: "fold" };
}

/** Runs the table along: deals hands when it's time, plays bots and folds (or checks) for anyone whose timer ran out. */
export function step(t, { now = Date.now(), rand = Math.random, present = () => true } = {}) {
    let changed = false;
    if (t.over) return false;
    if (t.street === "idle" || t.street === "showdown") {
        if (now >= t.nextAt) {
            if (t.overAt) { t.over = true; t.street = "over"; return true; }
            // people who left are sat out
            for (const s of t.seats) if (!s.bot && !present(s.id) && !s.out) { s.out = true; say(t, `${s.name} left the table`); }
            startHand(t, now, rand); changed = true;
        }
        return changed;
    }
    for (let guard = 0; guard < 20 && t.toAct >= 0; guard++) {
        const s = t.seats[t.toAct];
        if (s.bot) {
            if (!t.botAt) { t.botAt = now + 700 + rand() * 1300; changed = true; break; }
            if (now < t.botAt) break;
            t.botAt = 0;
            act(t, s.id, botMove(t, s, rand), { now, rand }); changed = true;
            continue;
        }
        if (now >= t.deadline || !present(s.id)) {
            const o = options(t, s.id);
            act(t, s.id, { type: o?.check ? "check" : "fold" }, { now, rand }); s.last = (s.last ?? "") + " (time)"; changed = true;
            continue;
        }
        break;
    }
    return changed;
}

/** What one player sees: their own cards, and everyone's cards only at a showdown they reached. */
export function tableView(t, me) {
    const showAll = t.result?.showdown;
    return {
        hand: t.hand, street: t.street, board: t.board, sb: t.sb, bb: t.bb, dealer: t.dealer, toAct: t.toAct, deadline: t.deadline, nextAt: t.nextAt, over: t.over,
        pot: t.seats.reduce((a, s) => a + s.put, 0), current: t.current, log: t.log.slice(-5),
        seats: t.seats.map((s, i) => ({ i, id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, stack: s.stack, bet: s.bet, folded: s.folded, allin: s.allin, out: s.out, last: s.last,
            cards: s.id === me || (showAll && !s.folded) ? s.cards : s.cards.length ? ["??", "??"] : [] })),
        you: options(t, me), mine: t.seats.find(s => s.id === me)?.cards.length && t.board.length >= 3 ? bestHand([...t.seats.find(s => s.id === me).cards, ...t.board])?.name ?? null : null,
        result: t.result
    };
}
