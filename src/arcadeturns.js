// Turn-based table games for Game Night Arcade: Blackjack, Connect Four and Liar's Dice. Play chips only.
// Each game is plain data plus four functions the room calls: create, step (bots, timers, dealing), act (a player's
// move: returns an error message or null), view (what one player may see) and ranked (the final order, or null).

import { derby } from "./arcadederby.js";
import { gpGame } from "./arcadegp.js";
import { stickGame } from "./arcadestick.js";
import { fpsGame } from "./arcadefps.js";
import { cryptGame } from "./arcadecrypt.js";
import { wildGame } from "./arcadewild.js";
import { realmGame } from "./arcaderealm.js";
import { iceGame } from "./arcadeice.js";

const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const seat = p => ({ id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.55 });
const say = (g, text) => { g.log.push(text); if (g.log.length > 6) g.log.shift(); };

// ======================= Blackjack =======================
const BJ_TURN = 20_000, BJ_HANDS = 8, BETS = [25, 50, 100, 250];
function bjValue(cards) {
    let v = 0, aces = 0;
    for (const c of cards) { const r = c[0]; if (r === "A") { aces++; v += 11; } else v += "TJQK".includes(r) ? 10 : Number(r); }
    while (v > 21 && aces) { v -= 10; aces--; }
    return { v, soft: aces > 0 };
}
const blackjack = {
    name: "Blackjack", min: 1, max: 6,
    create(players, { rand, now }) {
        return { kind: "blackjack", seats: players.slice(0, 6).map(p => ({ ...seat(p), stack: 1000, bet: 0, cards: [], done: false, result: null, out: false })),
            shoe: [], dealer: [], phase: "bet", hand: 1, toAct: -1, deadline: now + BJ_TURN, nextAt: 0, log: ["Place your bets."], over: false };
    },
    draw(g, rand) {
        if (g.shoe.length < 30) { g.shoe = []; for (let d = 0; d < 6; d++) for (const s of "shdc") for (const r of "23456789TJQKA") g.shoe.push(r + s); shuffle(g.shoe, rand); }
        return g.shoe.pop();
    },
    act(g, id, m, { now, rand }) {
        const i = g.seats.findIndex(s => s.id === id), s = g.seats[i];
        if (!s || s.out) return "You're not at the table.";
        if (g.phase === "bet") {
            if (s.bet) return "You've already bet.";
            const b = Number(m?.bet); if (!BETS.includes(b)) return "Pick a bet.";
            s.bet = Math.min(b, s.stack); say(g, `${s.name} bets ${s.bet}`);
            if (g.seats.every(x => x.out || x.bet)) blackjack.deal(g, now, rand);
            return null;
        }
        if (g.phase !== "play" || i !== g.toAct) return "It's not your turn.";
        if (m?.type === "hit") { s.cards.push(blackjack.draw(g, rand)); const v = bjValue(s.cards).v; if (v >= 21) { s.done = true; if (v > 21) say(g, `${s.name} busts`); } }
        else if (m?.type === "stand") { s.done = true; say(g, `${s.name} stands on ${bjValue(s.cards).v}`); }
        else if (m?.type === "double") {
            if (s.cards.length !== 2 || s.stack < s.bet * 2) return "You can only double on your first two cards, with chips to cover it.";
            s.bet *= 2; s.cards.push(blackjack.draw(g, rand)); s.done = true; say(g, `${s.name} doubles`);
        } else return "Pick hit, stand or double.";
        blackjack.next(g, now, rand);
        return null;
    },
    deal(g, now, rand) {
        g.dealer = [blackjack.draw(g, rand), blackjack.draw(g, rand)];
        for (const s of g.seats) if (!s.out) { s.cards = [blackjack.draw(g, rand), blackjack.draw(g, rand)]; s.done = bjValue(s.cards).v === 21; s.result = null; }
        g.phase = "play"; g.toAct = -1;
        if (bjValue(g.dealer).v === 21) return blackjack.settle(g, now, rand); // the dealer has blackjack
        blackjack.next(g, now, rand);
    },
    next(g, now, rand) {
        const i = g.seats.findIndex((s, k) => k > g.toAct && !s.out && !s.done);
        if (i >= 0) { g.toAct = i; g.deadline = now + BJ_TURN; return; }
        blackjack.settle(g, now, rand);
    },
    settle(g, now, rand) {
        g.phase = "dealer"; g.toAct = -1;
        const live = g.seats.some(s => !s.out && bjValue(s.cards).v <= 21 && !(s.cards.length === 2 && bjValue(s.cards).v === 21));
        while (live && bjValue(g.dealer).v < 17) g.dealer.push(blackjack.draw(g, rand));
        const d = bjValue(g.dealer).v, dbj = g.dealer.length === 2 && d === 21;
        for (const s of g.seats) {
            if (s.out) continue;
            const v = bjValue(s.cards).v, bj = s.cards.length === 2 && v === 21;
            let win = 0;
            if (v > 21) { win = -s.bet; s.result = "Bust"; }
            else if (bj && !dbj) { win = Math.floor(s.bet * 1.5); s.result = "Blackjack!"; }
            else if (dbj && !bj) { win = -s.bet; s.result = "Dealer blackjack"; }
            else if (d > 21 || v > d) { win = s.bet; s.result = "Win"; }
            else if (v === d) { win = 0; s.result = "Push"; }
            else { win = -s.bet; s.result = "Lose"; }
            s.stack += win; s.won = win;
        }
        say(g, `Dealer has ${d > 21 ? "busted" : d}`);
        g.phase = "done"; g.nextAt = now + 5000;
    },
    step(g, { now, rand, present }) {
        if (g.over) return false;
        if (g.phase === "done" && now >= g.nextAt) {
            for (const s of g.seats) if (!s.out && (s.stack <= 0 || (!s.bot && !present(s.id)))) s.out = true;
            if (g.hand >= BJ_HANDS || !g.seats.some(s => !s.out && !s.bot) || g.seats.every(s => s.out)) { g.over = true; return true; }
            g.hand++; g.phase = "bet"; g.dealer = []; g.deadline = now + BJ_TURN;
            for (const s of g.seats) { s.bet = 0; s.cards = []; s.done = false; s.result = null; s.won = null; }
            say(g, `Hand ${g.hand} of ${BJ_HANDS}: place your bets.`);
            return true;
        }
        if (g.phase === "bet") {
            let changed = false;
            for (const s of g.seats) if (!s.out && !s.bet && (s.bot || now >= g.deadline)) { blackjack.act(g, s.id, { bet: s.bot ? BETS[Math.min(3, Math.floor(rand() * 3) + (s.stack > 1200 ? 1 : 0))] : 50 }, { now, rand }); changed = true; if (g.phase !== "bet") break; }
            return changed;
        }
        if (g.phase === "play" && g.toAct >= 0) {
            const s = g.seats[g.toAct];
            if (s.bot) {
                if (!g.botAt) { g.botAt = now + 700 + rand() * 900; return false; }
                if (now < g.botAt) return false;
                g.botAt = 0;
                const { v, soft } = bjValue(s.cards), up = bjValue([g.dealer[0]]).v;
                let move = "stand";
                if (s.cards.length === 2 && (v === 11 || (v === 10 && up < 10)) && s.stack >= s.bet * 2) move = "double";
                else if (soft) move = v <= 17 ? "hit" : "stand";
                else if (v <= 11) move = "hit";
                else if (v <= 16) move = up >= 7 ? "hit" : "stand";
                blackjack.act(g, s.id, { type: move }, { now, rand });
                return true;
            }
            if (now >= g.deadline || !present(s.id)) { blackjack.act(g, s.id, { type: "stand" }, { now, rand }); return true; }
        }
        return false;
    },
    view(g, me) {
        const hide = g.phase === "play";
        return { kind: "blackjack", phase: g.phase, hand: g.hand, hands: BJ_HANDS, bets: BETS, deadline: g.deadline, log: g.log.slice(-4), toAct: g.toAct,
            dealer: { cards: hide ? [g.dealer[0], "??"] : g.dealer, value: hide ? bjValue([g.dealer[0]]).v : bjValue(g.dealer).v },
            seats: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, stack: s.stack, bet: s.bet, cards: s.cards, value: s.cards.length ? bjValue(s.cards).v : 0, result: s.result, won: s.won ?? null, out: s.out, me: s.id === me })),
            you: (() => { const s = g.seats.find(x => x.id === me); if (!s || s.out) return null; return { bet: s.bet, canBet: g.phase === "bet" && !s.bet, myTurn: g.phase === "play" && g.seats[g.toAct]?.id === me, canDouble: s.cards.length === 2 && s.stack >= s.bet * 2 }; })() };
    },
    ranked: g => (g.over ? [...g.seats].sort((a, b) => b.stack - a.stack).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: s.stack })) : null)
};

// ======================= Connect Four =======================
const C4_TURN = 30_000, ROWS = 6, COLS = 7;
function c4Drop(board, col, who) { for (let r = ROWS - 1; r >= 0; r--) if (!board[r][col]) { board[r][col] = who; return r; } return -1; }
function c4Win(board, r, c) {
    const who = board[r][c]; if (!who) return null;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const cells = [[r, c]];
        for (const s of [1, -1]) for (let k = 1; k < 4; k++) { const rr = r + dr * k * s, cc = c + dc * k * s; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS || board[rr][cc] !== who) break; cells.push([rr, cc]); }
        if (cells.length >= 4) return cells;
    }
    return null;
}
function c4Score(board, me) {
    // windows of four: favor ones with more of my pieces and none of theirs
    let s = 0; const them = 3 - me;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const w = []; for (let k = 0; k < 4; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) break; w.push(board[rr][cc]); }
        if (w.length < 4) continue;
        const m = w.filter(x => x === me).length, t = w.filter(x => x === them).length;
        if (t === 0) s += [0, 1, 6, 40, 10000][m]; if (m === 0) s -= [0, 1, 7, 60, 10000][t];
    }
    for (let r = 0; r < ROWS; r++) if (board[r][3] === me) s += 3; // the middle column is worth more
    return s;
}
function c4Best(board, me, depth, rand) {
    const order = [3, 2, 4, 1, 5, 0, 6];
    const search = (b, who, d, alpha, beta) => {
        let best = who === me ? -Infinity : Infinity, bestCol = -1;
        for (const c of order) {
            const r = c4Drop(b, c, who); if (r < 0) continue;
            let val;
            if (c4Win(b, r, c)) val = (who === me ? 1 : -1) * (100000 + d);
            else if (d === 0 || b[0].every(Boolean)) val = c4Score(b, me);
            else val = search(b, 3 - who, d - 1, alpha, beta).val;
            b[r][c] = 0;
            if (who === me ? val > best : val < best) { best = val; bestCol = c; }
            if (who === me) alpha = Math.max(alpha, val); else beta = Math.min(beta, val);
            if (beta <= alpha) break;
        }
        return { val: best, col: bestCol };
    };
    const r = search(board.map(x => x.slice()), me, depth, -Infinity, Infinity);
    return r.col >= 0 ? r.col : order.find(c => !board[0][c]) ?? Math.floor(rand() * COLS);
}
const connect4 = {
    name: "Connect Four", min: 2, max: 2,
    create(players, { rand, now }) {
        return { kind: "connect4", seats: players.slice(0, 2).map(seat), board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)), turn: Math.floor(rand() * 2), last: null, win: null, winner: null, over: false, deadline: now + C4_TURN, log: [], doneAt: 0 };
    },
    act(g, id, m, { now }) {
        if (g.winner !== null || g.over) return "The game is over.";
        const i = g.seats.findIndex(s => s.id === id);
        if (i !== g.turn) return "It's not your turn.";
        const col = Number(m?.col); if (!(col >= 0 && col < COLS)) return "Pick a column.";
        const r = c4Drop(g.board, col, i + 1); if (r < 0) return "That column is full.";
        g.last = [r, col];
        const w = c4Win(g.board, r, col);
        if (w) { g.win = w; g.winner = i; g.doneAt = now + 3500; say(g, `${g.seats[i].name} connects four!`); }
        else if (g.board[0].every(Boolean)) { g.winner = -1; g.doneAt = now + 3500; say(g, "The board is full: a draw."); }
        else { g.turn = 1 - g.turn; g.deadline = now + C4_TURN; }
        return null;
    },
    step(g, { now, rand, present }) {
        if (g.over) return false;
        if (g.winner !== null) { if (now >= g.doneAt) { g.over = true; return true; } return false; }
        const s = g.seats[g.turn];
        if (s.bot || now >= g.deadline || !present(s.id)) {
            if (s.bot) { if (!g.botAt) { g.botAt = now + 600 + rand() * 700; return false; } if (now < g.botAt) return false; g.botAt = 0; }
            if (!s.bot && !present(s.id)) { g.winner = 1 - g.turn; g.doneAt = now; say(g, `${s.name} left the game.`); return true; }
            const depth = s.bot ? (s.skill > 0.65 ? 5 : s.skill > 0.45 ? 4 : 2) : 2;
            let col = c4Best(g.board, g.turn + 1, depth, rand);
            if (s.bot && rand() > 0.55 + s.skill * 0.5) { const open = [0, 1, 2, 3, 4, 5, 6].filter(c => !g.board[0][c]); col = open[Math.floor(rand() * open.length)]; } // the odd slip
            connect4.act(g, s.id, { col }, { now });
            return true;
        }
        return false;
    },
    view(g, me) {
        const i = g.seats.findIndex(s => s.id === me);
        return { kind: "connect4", board: g.board, turn: g.turn, last: g.last, win: g.win, winner: g.winner, deadline: g.deadline, log: g.log.slice(-3),
            seats: g.seats.map((s, k) => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, color: k === 0 ? "red" : "yellow" })), myTurn: i === g.turn && g.winner === null, mine: i };
    },
    ranked: g => {
        if (!g.over) return null;
        const order = g.winner >= 0 ? [g.seats[g.winner], g.seats[1 - g.winner]] : g.seats;
        return order.map((s, k) => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: g.winner === -1 ? 1000 : k === 0 ? 2000 : 400 }));
    }
};

// ======================= Liar's Dice =======================
const LD_TURN = 30_000;
const liars = {
    name: "Liar's Dice", min: 2, max: 6,
    create(players, { rand, now }) {
        const g = { kind: "liars", seats: players.slice(0, 6).map(p => ({ ...seat(p), dice: [], count: 5, place: null })), bid: null, bidder: -1, turn: Math.floor(rand() * Math.min(players.length, 6)), reveal: null, nextAt: 0, deadline: now + LD_TURN, log: [], over: false, out: [] };
        liars.roll(g, rand);
        return g;
    },
    roll(g, rand) { for (const s of g.seats) s.dice = Array.from({ length: s.count }, () => 1 + Math.floor(rand() * 6)); g.bid = null; g.bidder = -1; },
    total: g => g.seats.reduce((a, s) => a + s.count, 0),
    act(g, id, m, { now, rand }) {
        if (g.reveal || g.over) return "Wait for the next round.";
        const i = g.seats.findIndex(s => s.id === id);
        if (i !== g.turn) return "It's not your turn.";
        if (m?.type === "liar") {
            if (!g.bid) return "There's no bid to call yet.";
            const face = g.bid.f, actual = g.seats.reduce((a, s) => a + s.dice.filter(d => d === face || d === 1).length, 0);
            const loser = actual >= g.bid.q ? i : g.bidder;
            g.reveal = { bid: g.bid, actual, caller: i, bidder: g.bidder, loser, dice: g.seats.map(s => s.dice) };
            say(g, `${g.seats[i].name} calls liar! There were ${actual} × ${face}s. ${g.seats[loser].name} loses a die.`);
            g.seats[loser].count--;
            if (g.seats[loser].count === 0) { g.out.push(loser); say(g, `${g.seats[loser].name} is out.`); }
            g.nextAt = now + 6000; g.turn = loser;
            return null;
        }
        const q = Math.round(Number(m?.q)), f = Math.round(Number(m?.f));
        if (!(f >= 2 && f <= 6)) return "Bid on a face from 2 to 6 (ones are wild).";
        if (!(q >= 1 && q <= liars.total(g))) return "That's more dice than there are.";
        if (g.bid && !(q > g.bid.q || (q === g.bid.q && f > g.bid.f))) return `Raise it: more dice, or ${g.bid.q} of a higher face.`;
        g.bid = { q, f }; g.bidder = i; say(g, `${g.seats[i].name} bids ${q} × ${f}s`);
        g.turn = liars.nextSeat(g, i); g.deadline = now + LD_TURN;
        return null;
    },
    nextSeat(g, i) { for (let k = 1; k <= g.seats.length; k++) { const j = (i + k) % g.seats.length; if (g.seats[j].count > 0) return j; } return i; },
    step(g, { now, rand, present }) {
        if (g.over) return false;
        if (g.reveal) {
            if (now < g.nextAt) return false;
            g.reveal = null;
            if (g.seats.filter(s => s.count > 0).length <= 1) { g.over = true; return true; }
            if (g.seats[g.turn].count === 0) g.turn = liars.nextSeat(g, g.turn);
            liars.roll(g, rand); g.deadline = now + LD_TURN; say(g, "New round: everyone rolls.");
            return true;
        }
        const s = g.seats[g.turn];
        if (!s.bot && present(s.id) && now < g.deadline) return false;
        if (s.bot) { if (!g.botAt) { g.botAt = now + 900 + rand() * 1200; return false; } if (now < g.botAt) return false; g.botAt = 0; }
        // a bot (or someone whose time ran out) weighs the bid against the odds
        const others = liars.total(g) - s.count;
        const have = f => s.dice.filter(d => d === f || d === 1).length;
        const expect = f => have(f) + others / 3;
        if (g.bid && g.bid.q > expect(g.bid.f) + (s.bot ? 0.6 + (1 - s.skill) * 1.2 : 0.5)) { liars.act(g, s.id, { type: "liar" }, { now, rand }); return true; }
        let best = null;
        for (let f = 2; f <= 6; f++) {
            const q = g.bid ? (f > g.bid.f ? g.bid.q : g.bid.q + 1) : Math.max(1, Math.floor(expect(f)) - 1);
            const margin = expect(f) - q;
            if (!best || margin > best.margin) best = { q, f, margin };
        }
        if (g.bid && best.margin < -1.2) liars.act(g, s.id, { type: "liar" }, { now, rand });
        else liars.act(g, s.id, { q: best.q, f: best.f }, { now, rand });
        return true;
    },
    view(g, me) {
        const showAll = Boolean(g.reveal);
        return { kind: "liars", bid: g.bid, bidder: g.bidder, turn: g.turn, deadline: g.deadline, total: liars.total(g), reveal: g.reveal, log: g.log.slice(-4),
            seats: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, count: s.count, dice: s.id === me || showAll ? s.dice : null, me: s.id === me })),
            myTurn: g.seats[g.turn]?.id === me && !g.reveal && !g.over };
    },
    ranked: g => {
        if (!g.over) return null;
        const alive = g.seats.map((s, i) => [s, i]).filter(([s]) => s.count > 0).map(([, i]) => i);
        const order = [...alive, ...[...g.out].reverse()];
        return order.map((i, k) => { const s = g.seats[i]; return { id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: Math.max(200, (g.seats.length - k) * 500) }; });
    }
};

// ---------- Relic Rush: an endless runner race ----------
// Everyone runs the same course (built in each browser from one shared seed) at the same moment. The server only keeps
// the race: how far each runner got, their relics, and when they fell. Score = metres run + 5 per relic.
// the race lasts until the last runner falls; the hour is only a safety net for a race nobody ends
const RUN_LEAD = 4000, RUN_LIMIT = 60 * 60_000, RUN_SILENT = 12_000;
/** The farthest anyone can have run after t seconds: 9 m/s, speeding up 0.12 m/s every second, up to 22 m/s. */
export function runMax(t) { if (t <= 0) return 0; const tc = (22 - 9) / 0.12; return t <= tc ? 9 * t + 0.06 * t * t : 9 * tc + 0.06 * tc * tc + 22 * (t - tc); }
export const runScore = s => Math.floor(s.dist) + s.coins * 5;
const runner = {
    name: "Relic Rush", min: 1, max: 8,
    create(players, { rand, now }) {
        return { kind: "runner", seed: Math.floor(rand() * 2 ** 31), startAt: now + RUN_LEAD, limit: now + RUN_LEAD + RUN_LIMIT, over: false, log: [],
            seats: players.slice(0, 8).map(p => ({ ...seat(p), dist: 0, coins: 0, dead: false, why: null, at: now + RUN_LEAD, fallAt: p.bot ? 200 + rand() * 1500 * (0.5 + (p.skill ?? 0.55)) : null })) };
    },
    act(g, id, m, { now }) {
        const s = g.seats.find(x => x.id === id);
        if (!s) return "You're not in this race.";
        if (s.dead || g.over) return null;
        const t = (now - g.startAt) / 1000; if (t < 0) return null;
        const d = Number(m.dist);
        if (Number.isFinite(d)) s.dist = Math.max(s.dist, Math.min(d, runMax(t) + 25)); // no running faster than the course allows
        const c = Math.floor(Number(m.coins));
        if (Number.isFinite(c)) s.coins = Math.max(s.coins, Math.min(c, Math.ceil(s.dist / 1.4)));
        s.at = now;
        if (m.type === "dead") { s.dead = true; s.why = String(m.why ?? "").slice(0, 40) || "fell"; g.log.push(`${s.name} ${s.why} at ${Math.floor(s.dist).toLocaleString("en-US")} m.`); }
        return null;
    },
    step(g, { now, present }) {
        if (g.over) return false;
        const t = (now - g.startAt) / 1000; let changed = false;
        if (t < 0) return false;
        for (const s of g.seats) {
            if (s.dead) continue;
            if (s.bot) {
                s.dist = Math.min(runMax(t) * (0.9 + 0.1 * s.skill), s.fallAt); s.coins = Math.floor(s.dist / 11 * (0.6 + s.skill)); changed = true;
                if (s.dist >= s.fallAt) { s.dead = true; s.why = ["ran into the ruins", "missed a turn", "tripped over a fallen column", "fell into the abyss"][Math.floor(s.fallAt) % 4]; g.log.push(`${s.name} ${s.why} at ${Math.floor(s.dist).toLocaleString("en-US")} m.`); }
            } else if (!present(s.id) || now - s.at > RUN_SILENT) { s.dead = true; s.why = "left the race"; g.log.push(`${s.name} left the race.`); changed = true; }
        }
        if (g.seats.every(s => s.dead) || now >= g.limit) { g.over = true; changed = true; }
        return changed;
    },
    view(g, me) {
        return { kind: "runner", seed: g.seed, startAt: g.startAt, limit: g.limit, over: g.over, log: g.log.slice(-4),
            players: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, dist: Math.floor(s.dist), coins: s.coins, dead: s.dead, why: s.why, score: runScore(s), me: s.id === me })) };
    },
    ranked: g => (g.over ? [...g.seats].sort((a, b) => runScore(b) - runScore(a)).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: runScore(s), dist: Math.floor(s.dist) })) : null)
};

// ---------- Hop Heroes: a side-scrolling platformer race ----------
// Everyone gets the same level from one seed and races to the flag. The browser runs the jumping; the server keeps how far
// each hero got, their gems and stomps, hearts left, and when they reached the flag. Finishing first is worth the most.
const HOP_LEAD = 5000, HOP_LIMIT = 4 * 60_000, HOP_SILENT = 15_000;
export const HOP_LEN = 360, HOP_WORLDS = 6; // the worlds are in platformer.js
export const hopScore = s => (s.done ? 2000 + Math.max(0, Math.round((HOP_LIMIT / 1000 - s.time) * 8)) : Math.floor(s.best) * 3) + s.gems * 10 + s.stomps * 25;
const hop = {
    name: "Hop Heroes", min: 1, max: 8,
    create(players, { rand, now }) {
        return { kind: "hop", world: Math.floor(rand() * HOP_WORLDS) % HOP_WORLDS, seed: Math.floor(rand() * 2 ** 31), startAt: now + HOP_LEAD, limit: now + HOP_LEAD + HOP_LIMIT, over: false, log: [], len: HOP_LEN,
            seats: players.slice(0, 8).map(p => ({ ...seat(p), x: 0, y: 0, best: 0, gems: 0, stomps: 0, hearts: 3, done: false, out: false, time: 0, at: now + HOP_LEAD,
                // bots: when they'd reach the flag (seconds) if they make it, and where they'd run out of hearts if not
                botFinish: p.bot ? 55 + rand() * 60 * (1.3 - (p.skill ?? 0.55)) : null, botFall: p.bot && rand() < 0.35 ? 60 + rand() * (HOP_LEN - 100) : null })) };
    },
    act(g, id, m, { now }) {
        const s = g.seats.find(x => x.id === id);
        if (!s) return "You're not in this race.";
        if (s.done || s.out || g.over) return null;
        const t = (now - g.startAt) / 1000; if (t < 0) return null;
        const x = Number(m.x), y = Number(m.y);
        if (Number.isFinite(x)) { s.x = Math.max(0, Math.min(x, 11 * t + 20, HOP_LEN + 6)); s.best = Math.max(s.best, s.x); } // no outrunning the level
        if (Number.isFinite(y)) s.y = Math.max(-20, Math.min(40, y));
        const gems = Math.floor(Number(m.gems)); if (Number.isFinite(gems)) s.gems = Math.max(s.gems, Math.min(gems, Math.ceil(s.best / 2.5) + 5));
        const st = Math.floor(Number(m.stomps)); if (Number.isFinite(st)) s.stomps = Math.max(s.stomps, Math.min(st, 40));
        const hp = Math.floor(Number(m.hearts)); if (Number.isFinite(hp)) s.hearts = Math.max(0, Math.min(5, hp));
        s.at = now;
        if (m.type === "finish" && s.best >= HOP_LEN - 10 && t >= 15) { s.done = true; s.time = Math.round(t * 10) / 10; say(g, `🏁 ${s.name} reached the flag in ${s.time.toFixed(1)}s!`); }
        if (m.type === "out") { s.out = true; say(g, `💀 ${s.name} ran out of hearts at ${Math.floor(s.best)} m.`); }
        return null;
    },
    step(g, { now, present }) {
        if (g.over) return false;
        const t = (now - g.startAt) / 1000; let changed = false;
        if (t < 0) return false;
        for (const s of g.seats) {
            if (s.done || s.out) continue;
            if (s.bot) {
                s.x = s.best = Math.min(HOP_LEN, (t / s.botFinish) * HOP_LEN); s.gems = Math.floor(s.best / 9 * (0.5 + s.skill)); s.stomps = Math.floor(s.best / 60 * s.skill * 3); changed = true;
                if (s.botFall && s.best >= s.botFall) { s.out = true; s.hearts = 0; say(g, `💀 ${s.name} ran out of hearts at ${Math.floor(s.best)} m.`); }
                else if (t >= s.botFinish) { s.done = true; s.time = Math.round(t * 10) / 10; say(g, `🏁 ${s.name} reached the flag in ${s.time.toFixed(1)}s!`); }
            } else if (!present(s.id) || now - s.at > HOP_SILENT) { s.out = true; say(g, `${s.name} left the race.`); changed = true; }
        }
        if (g.seats.every(s => s.done || s.out) || now >= g.limit) { g.over = true; changed = true; }
        return changed;
    },
    view(g, me) {
        return { kind: "hop", world: g.world ?? 0, seed: g.seed, startAt: g.startAt, limit: g.limit, over: g.over, len: g.len, log: g.log.slice(-4),
            players: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, best: Math.floor(s.best), gems: s.gems, stomps: s.stomps, hearts: s.hearts, done: s.done, out: s.out, time: s.time, score: hopScore(s), me: s.id === me })) };
    },
    ranked: g => (g.over ? [...g.seats].sort((a, b) => hopScore(b) - hopScore(a)).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: hopScore(s), done: s.done, time: s.time })) : null)
};

export const TURN_GAMES = { blackjack, connect4, liars, runner, fps: fpsGame, hop, crypt: cryptGame, realm: realmGame, wild: wildGame, ice: iceGame, derby, gp: gpGame, stick: stickGame };
export { bjValue, c4Win, c4Best };
