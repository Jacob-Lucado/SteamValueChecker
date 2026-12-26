// Wildbound: a retro critter-catching adventure for the Arcade. Everyone picks a starter, then has eight minutes to roam
// a big shared world (towns, lakes, woods, snowfields, crags, dunes, caves and ruins), battling and charming wild critters. Then comes the
// Showdown: everyone's team of three battles everyone else's, a round at a time, and the server referees every turn.
// The browser runs the walking and the wild battles; it tells the server where you are and what's on your team.
import { SPECIES, SPECIES_LIST, STARTERS, MAX_TEAM, MAX_LEVEL, RIVALS as WR, nameAt, critter, stats, movesAt, useMove, first, bestMove } from "../public/activity/wildworld.js";

const PICK_MS = 20_000, EXPLORE_MS = 8 * 60_000, TURN_MS = 20_000, BREAK_MS = 7000, ROUND_CAP_MS = 4 * 60_000, MAX_TURNS = 16;
const RIVALS = ["Wren", "Juniper", "Ash", "Marlow", "Pip", "Rowan"];
const name = c => c.nick || nameAt(c.s, c.lv);
// Everybody's critter book lasts from one adventure to the next. The dashboard hands us somewhere to keep it.
let store = null;
export const keepBooksIn = db => { store = db; };
export const emptyBook = () => ({ c: {}, rivals: 0, runs: 0, wins: 0, crowns: 0 });
export function bookOf(id, db = store) { try { const b = JSON.parse(db?.getMeta(`wildbook:${id}`) || "null"); return b?.c ? { ...emptyBook(), ...b } : emptyBook(); } catch { return emptyBook(); } }
const write = (id, b) => { try { store?.setMeta(`wildbook:${id}`, JSON.stringify(b)); } catch { /* next time */ } };
/** n: how many caught, g: golden ones, a: raised to full size. A new kind of critter is worth 10 credits in Hometown. */
function note(s, sp, what) { if (s.bot || !SPECIES[sp]) return; const b = bookOf(s.id), e = b.c[sp] ??= { n: 0, g: 0, a: 0 }, fresh = !e.n && what === "n"; e[what]++; if (what === "g") e.n++; write(s.id, b); s.book = b; if (fresh || (what === "g" && e.n === 1)) try { store?.setMeta(`towncr:${s.id}`, String((Number(store.getMeta(`towncr:${s.id}`)) || 0) + 10)); } catch { /* fine */ } }
const tally = (s, k, n = 1) => { if (s.bot) return; const b = bookOf(s.id); b[k] += n; write(s.id, b); s.book = b; };
export const wildScore = s => s.wins * 500 + (s.rivals?.length ?? 0) * 60 + s.dex * 40 + s.catches * 20 + s.team.reduce((n, c) => n + c.lv * 10, 0);

function seat(p) { return { id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.55, starter: null, team: [], dex: 0, catches: 0, x: 96, y: 81, area: "world", ready: false, wins: 0, losses: 0, at: 0, gone: false }; }
const say = (g, line) => { g.log.push(line); if (g.log.length > 30) g.log.shift(); };

// a bot's team, near the level everyone else reached
function botTeam(g, rand) {
  const humans = g.seats.filter(s => !s.bot && s.team.length);
  const avg = humans.length ? humans.reduce((n, s) => n + s.team.reduce((a, c) => a + c.lv, 0) / s.team.length, 0) / humans.length : 9;
  const out = [], pool = [...SPECIES_LIST];
  while (out.length < MAX_TEAM) { const sp = pool.splice(Math.floor(rand() * pool.length), 1)[0]; out.push({ s: sp, lv: Math.max(3, Math.min(MAX_LEVEL, Math.round(avg + (rand() - 0.6) * 4))) }); }
  return out;
}

// ---- the Showdown ----
function pairings(ids, round) {
  // the circle method: everyone meets someone new each round
  const list = [...ids]; if (list.length % 2) list.push(null);
  const n = list.length, fixed = list[0], rest = list.slice(1);
  for (let i = 0; i < round; i++) rest.unshift(rest.pop());
  const order = [fixed, ...rest], pairs = [];
  for (let i = 0; i < n / 2; i++) { const a = order[i], b = order[n - 1 - i]; if (a && b) pairs.push([a, b]); }
  return pairs;
}
function side(s) { return { team: s.team.map(c => ({ ...critter(c.s, c.lv), nick: c.nick ?? null, ...(c.g ? { g: 1 } : {}) })), act: 0, st: { atk: 0, def: 0 }, pick: null }; }
function startRound(g, now, rand) {
  const ids = g.seats.filter(s => s.team.length).map(s => s.id);
  g.battles = pairings(ids, g.round).map(([a, b], i) => ({ id: `${g.round}-${i}`, a, b, sides: { [a]: side(g.seats.find(s => s.id === a)), [b]: side(g.seats.find(s => s.id === b)) }, turn: 0, deadline: now + TURN_MS + 3000, lines: [`${seatOf(g, a).name} and ${seatOf(g, b).name} face off!`], over: false, winner: null }));
  g.roundEnds = now + ROUND_CAP_MS;
  const bye = ids.find(id => !g.battles.some(b => b.a === id || b.b === id));
  g.bye = bye ?? null;
  if (bye) say(g, `${seatOf(g, bye).name} sits this round out.`);
  for (const b of g.battles) botPicks(g, b, rand);
}
const seatOf = (g, id) => g.seats.find(s => s.id === id);
const fighter = sd => ({ c: sd.team[sd.act], st: sd.st });
const alive = sd => sd.team.filter(c => c.hp > 0).length;
function botPicks(g, b, rand) {
  for (const id of [b.a, b.b]) {
    if (!seatOf(g, id).bot) continue;
    const me = b.sides[id], foe = b.sides[id === b.a ? b.b : b.a];
    me.pick = { mv: bestMove(fighter(me), fighter(foe), rand) };
  }
}
function nextAlive(sd) { const i = sd.team.findIndex(c => c.hp > 0); if (i >= 0 && i !== sd.act) { sd.act = i; sd.st = { atk: 0, def: 0 }; return true; } return false; }
function resolve(g, b, now, rand) {
  const A = b.sides[b.a], B = b.sides[b.b], lines = [];
  for (const [sd, other] of [[A, B], [B, A]]) if (!sd.pick) sd.pick = { mv: bestMove(fighter(sd), fighter(other), rand), auto: true };
  // swaps happen before anyone moves
  for (const [id, sd] of [[b.a, A], [b.b, B]]) {
    const p = sd.pick;
    if (p.swap !== undefined && sd.team[p.swap]?.hp > 0 && p.swap !== sd.act) { lines.push(`${seatOf(g, id).name} called back ${name(sd.team[sd.act])} and sent out ${name(sd.team[p.swap])}!`); sd.act = p.swap; sd.st = { atk: 0, def: 0 }; }
  }
  const order = first(fighter(A), fighter(B), rand) ? [[b.a, A, B], [b.b, B, A]] : [[b.b, B, A], [b.a, A, B]];
  for (const [, sd, other] of order) {
    if (sd.pick.mv === undefined || sd.team[sd.act].hp <= 0 || other.team[other.act].hp <= 0) continue;
    const mv = movesAt(sd.team[sd.act].s, sd.team[sd.act].lv).includes(sd.pick.mv) ? sd.pick.mv : bestMove(fighter(sd), fighter(other), rand);
    const r = useMove(fighter(sd), fighter(other), mv, rand);
    lines.push(...r.lines);
  }
  // whoever fainted sends out the next one
  for (const [id, sd] of [[b.a, A], [b.b, B]]) if (sd.team[sd.act].hp <= 0 && alive(sd)) { nextAlive(sd); lines.push(`${seatOf(g, id).name} sent out ${name(sd.team[sd.act])}!`); }
  A.pick = B.pick = null; b.turn++;
  const la = alive(A), lb = alive(B);
  if (!la || !lb || b.turn >= MAX_TURNS) {
    const share = sd => sd.team.reduce((n, c) => n + c.hp / stats(c.s, c.lv).hp, 0);
    const winner = !la && !lb ? null : !lb ? b.a : !la ? b.b : share(A) === share(B) ? null : share(A) > share(B) ? b.a : b.b;
    b.over = true; b.winner = winner;
    if (winner) { const w = seatOf(g, winner), l = seatOf(g, winner === b.a ? b.b : b.a); w.wins++; l.losses++; lines.push(`${w.name} wins the battle!`); say(g, `🏆 ${w.name} beat ${l.name}.`); }
    else { lines.push("It's a draw!"); say(g, `${seatOf(g, b.a).name} and ${seatOf(g, b.b).name} battled to a draw.`); }
  } else b.deadline = now + TURN_MS;
  b.lines = lines;
  if (!b.over) botPicks(g, b, rand);
}

export const wildGame = {
  name: "Wildbound", min: 1, max: 8,
  create(players, { rand, now }) {
    const g = { kind: "wild", seed: Math.floor(rand() * 2 ** 31), phase: "pick", pickUntil: now + PICK_MS, startAt: 0, exploreUntil: 0, seats: players.slice(0, 8).map(seat), log: [],
      round: 0, rounds: 0, battles: [], bye: null, breakUntil: 0, roundEnds: 0, over: false };
    for (const s of g.seats) if (s.bot) s.starter = STARTERS[Math.floor(rand() * 3)];
    return g;
  },
  act(g, id, m, { now }) {
    const s = g.seats.find(x => x.id === id);
    if (!s) return "You're not in this game. You'll be in the next one.";
    if (g.over || !m) return null;
    s.at = now; s.gone = false;
    if (m.type === "wb-pick" && g.phase === "pick") {
      const sp = STARTERS[Math.floor(Number(m.q))]; if (!sp) return null;
      s.starter = sp; s.team = [{ s: sp, lv: 5 }]; s.dex = 1;
      if (g.seats.every(x => x.bot || x.starter)) g.pickUntil = Math.min(g.pickUntil, now + 1500);
      return null;
    }
    if (m.type === "wb-pos" && g.phase === "explore") {
      const x = Number(m.x), y = Number(m.y);
      if (Number.isFinite(x) && Number.isFinite(y)) { s.x = Math.max(0, Math.min(191, Math.round(x))); s.y = Math.max(0, Math.min(143, Math.round(y))); }
      if (typeof m.a === "string" && /^[a-z]{2,12}$/.test(m.a)) s.area = m.a;
      return null;
    }
    if (m.type === "wb-team" && (g.phase === "explore" || g.phase === "pick")) {
      // levels can't run ahead of the clock, and nobody catches faster than the battles allow
      const secs = Math.max(0, (now - (g.startAt || now)) / 1000), cap = Math.min(MAX_LEVEL, 6 + Math.floor(secs / 8));
      const team = Array.isArray(m.team) ? m.team.slice(0, MAX_TEAM).filter(c => SPECIES[c?.s]).map(c => ({ s: c.s, lv: Math.max(1, Math.min(cap, Math.floor(Number(c.lv)) || 1)), nick: null, ...(c.g ? { g: 1 } : {}) })) : [];
      if (team.length) s.team = team;
      const catches = Math.floor(Number(m.catches)); if (Number.isFinite(catches)) s.catches = Math.max(s.catches, Math.min(catches, Math.floor(secs / 6) + 1));
      const dex = Math.floor(Number(m.dex)); if (Number.isFinite(dex)) s.dex = Math.max(s.dex, Math.min(dex, s.catches + 1, SPECIES_LIST.length));
      return null;
    }
    if (m.type === "wb-caught" && g.phase === "explore" && SPECIES[m.s] && now - (s.caughtAt ?? 0) > 5000) { s.caughtAt = now; note(s, m.s, m.g ? "g" : "n"); if (m.g) say(g, `✨ ${s.name} caught a golden ${SPECIES[m.s].name}!`); return null; }
    if (m.type === "wb-grew" && g.phase === "explore" && SPECIES[m.s] && s.team.some(c => c.s === m.s) && now - (s.grewAt ?? 0) > 3000) { s.grewAt = now; note(s, m.s, "a"); say(g, `🌟 ${s.name}'s ${SPECIES[m.s].name} grew into ${nameAt(m.s, 99)}!`); return null; }
    if (m.type === "wb-rival" && g.phase === "explore") { const i = Math.floor(Number(m.i)); s.rivals ??= []; if (!WR[i] || s.rivals.includes(i) || now - (s.rivalAt ?? 0) < 15_000) return null; s.rivalAt = now; s.rivals.push(i); tally(s, "rivals"); say(g, `${s.name} beat ${WR[i][0]}.`); return null; }
    if (m.type === "wb-ready" && g.phase === "explore") {
      s.ready = true; say(g, `${s.name} is ready for the Showdown.`);
      if (g.seats.every(x => x.bot || x.ready || x.gone)) g.exploreUntil = Math.min(g.exploreUntil, now + 3000);
      return null;
    }
    if ((m.type === "wb-move" || m.type === "wb-swap") && g.phase === "showdown") {
      const b = g.battles.find(x => !x.over && (x.a === id || x.b === id)); if (!b) return null;
      const sd = b.sides[id]; if (sd.pick) return null;
      if (m.type === "wb-move") { const mv = String(m.mv ?? ""); if (!movesAt(sd.team[sd.act].s, sd.team[sd.act].lv).includes(mv)) return "Your critter doesn't know that move."; sd.pick = { mv }; }
      else { const q = Math.floor(Number(m.q)); if (!(sd.team[q]?.hp > 0) || q === sd.act) return "That critter can't battle right now."; sd.pick = { swap: q }; }
      return null;
    }
    return null;
  },
  step(g, { now, present, rand }) {
    if (g.over) return false;
    let changed = false;
    for (const s of g.seats) if (!s.bot && !s.gone && !present(s.id) && now - s.at > 20_000) { s.gone = true; changed = true; }
    if (g.phase === "pick" && now >= g.pickUntil) {
      for (const s of g.seats) if (!s.starter) { s.starter = STARTERS[Math.floor(rand() * 3)]; }
      for (const s of g.seats) if (!s.team.length) { s.team = [{ s: s.starter, lv: 5 }]; s.dex = 1; }
      g.phase = "explore"; g.startAt = now; g.exploreUntil = now + EXPLORE_MS; say(g, "The world is open. Go explore!");
      return true;
    }
    if (g.phase === "explore") {
      if (now >= g.exploreUntil || g.seats.filter(s => !s.bot).every(s => s.gone)) {
        if (g.seats.filter(s => !s.bot).every(s => s.gone)) { g.over = true; return true; }
        // bots get their teams now, and there's always someone to battle
        if (g.seats.length < 2) g.seats.push({ ...seat({ id: `bot-wild-${RIVALS[0].toLowerCase()}`, name: `${RIVALS[Math.floor(rand() * RIVALS.length)]} 🤖`, bot: true }), starter: "snapjaw" });
        for (const s of g.seats) if (s.bot) { s.team = botTeam(g, rand); s.dex = 3 + Math.floor(rand() * 4); s.catches = s.dex + Math.floor(rand() * 3); }
        const n = g.seats.length; g.rounds = Math.min(3, n - 1 + (n % 2)); g.round = 0; g.phase = "showdown";
        say(g, "⚔️ The Showdown begins!"); startRound(g, now, rand);
        return true;
      }
      return false;
    }
    if (g.phase === "showdown") {
      if (g.breakUntil) {
        if (now < g.breakUntil) return false;
        g.breakUntil = 0; g.round++;
        if (g.round >= g.rounds) { for (const s of g.seats) if (!s.bot && !s.gone) { tally(s, "runs"); if (s.wins) tally(s, "wins", s.wins); if (s.wins >= g.rounds) tally(s, "crowns"); } g.over = true; g.phase = "over"; return true; }
        startRound(g, now, rand); return true;
      }
      for (const b of g.battles) {
        if (b.over) continue;
        const A = b.sides[b.a], B = b.sides[b.b];
        if ((A.pick && B.pick) || now >= b.deadline || now >= g.roundEnds) { resolve(g, b, now, rand); changed = true; }
      }
      if (g.battles.every(b => b.over)) { g.breakUntil = now + BREAK_MS; changed = true; }
    }
    return changed;
  },
  view(g, me) {
    const mine = g.battles.find(b => b.a === me || b.b === me);
    let battle = null;
    if (mine) {
      const sd = mine.sides[me], foeId = mine.a === me ? mine.b : mine.a, fd = mine.sides[foeId], fc = fd.team[fd.act];
      battle = { id: mine.id, turn: mine.turn, deadline: mine.deadline, over: mine.over, won: mine.over ? (mine.winner === me ? true : mine.winner ? false : null) : null, waiting: Boolean(sd.pick),
        foeName: seatOf(g, foeId).name, foeBot: seatOf(g, foeId).bot, act: sd.act, lines: mine.lines,
        mine: sd.team.map(c => ({ s: c.s, lv: c.lv, hp: c.hp, max: stats(c.s, c.lv).hp, nick: c.nick, g: c.g })),
        foe: { s: fc.s, lv: fc.lv, hp: fc.hp, max: stats(fc.s, fc.lv).hp, g: fc.g }, foeLeft: alive(fd), foeTotal: fd.team.length };
    }
    return { kind: "wild", seed: g.seed, phase: g.phase, pickUntil: g.pickUntil, startAt: g.startAt, exploreUntil: g.exploreUntil, over: g.over, log: g.log.slice(-5),
      round: g.round, rounds: g.rounds, breakUntil: g.breakUntil, bye: g.bye === me, battle, book: (q => (q && !q.bot ? q.book ??= bookOf(me) : null))(seatOf(g, me)),
      fights: g.battles.map(b => ({ a: seatOf(g, b.a).name, b: seatOf(g, b.b).name, over: b.over, winner: b.winner ? seatOf(g, b.winner).name : null })),
      players: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, x: s.x, y: s.y, area: s.area, starter: s.starter, lead: s.team[0]?.s ?? s.starter, lv: s.team[0]?.lv ?? 5,
        team: s.team.map(c => ({ s: c.s, lv: c.lv, g: c.g })), rivals: s.rivals?.length ?? 0, dex: s.dex, catches: s.catches, wins: s.wins, losses: s.losses, ready: s.ready, gone: s.gone, score: wildScore(s), me: s.id === me })) };
  },
  ranked: g => (g.over ? [...g.seats].sort((a, b) => wildScore(b) - wildScore(a)).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: wildScore(s), wins: s.wins, dex: s.dex })) : null)
};
