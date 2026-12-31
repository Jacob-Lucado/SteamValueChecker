// The shops in Hometown: buying and selling, meals that do something, the animal at your side, and shifts behind the counter.
import { PORT, PORT_ } from "../public/town/bigplan.js";
import { byId } from "../public/town/planets.js";
import { OUTER_SHOPS, OTHER } from "../public/town/outer.js";
import { CITY_SHOPS } from "../public/town/undercity.js";
import { shopModels } from "../public/town/uses.js";
import * as M from "../public/town/market.js";
import * as G from "../public/town/gear.js";
import { STANDS } from "../public/town/plan.js";
const today = () => new Date().toISOString().slice(0, 10);

export function makeMarket({ placed = () => [], stand = (T, id, at) => at, emit, send, person, credits, addCredits, give, bagOf, bagView, tell, progress, plain, hurtMob = () => {}, rand = Math.random }) {
    const shifts = T => (T.shifts ??= new Map()), by = (T, p, s, r = 9) => { const nid = M.SHOPS[s]?.npc, q = STANDS[nid] && stand(T, nid, STANDS[nid]); if (p.dim === PORT) { const k = { noodles: "food", bits: "gear" }[s], W = byId("port"), o = k && PORT_.S.find(e => e[0] === k); return Boolean(o) && Math.hypot(p.x - W.x - o[1], p.z - o[2]) < 14; } if (p.dim === 1) return s === "bits" && Math.hypot(p.x - OTHER.shop[0], p.z - OTHER.shop[1]) < r; if (!q || p.dim && q[0] < 900) return false; if (Math.hypot(p.x - q[0], p.z - q[1]) < r) return true; const K = shopModels(s); return [...OUTER_SHOPS, ...CITY_SHOPS, ...placed(T)].some(e => K.includes(e[1]) && Math.hypot(p.x - e[2], p.z - e[4]) < Math.max(r, 11 * e[6])); }, kindOf = p => (p.look?.pet && p.look.pet !== "none" ? p.look.pet : null);
    const pal = (T, p) => { const k = kindOf(p); if (!k || p.bot || !M.PALS[k]) return null; const P = person(T, p.id); P.pals ??= {}; return P.pals[k] ??= { x: 0, fed: Date.now() }; }, power = (T, p, k) => (kindOf(p) === k && !p.pit && !p.run ? M.palPower(pal(T, p)) : 0);
    const buff = (p, k) => (!p.pit && !p.run && p.buff?.k === k && p.buff.until > Date.now() ? M.BUFFS[k][2] : 0);
    const mine = (T, p) => { const P = person(T, p.id); pal(T, p); return { t: "pals", L: Object.fromEntries(Object.entries(P.pals ?? {}).map(([k, q]) => [k, { x: q.x, n: q.n ?? null, fed: q.fed }])), treats: P.treats ?? 0, buff: p.buff && p.buff.until > Date.now() ? p.buff : null, sold: P.sold?.day === today() ? P.sold.n : 0, shifts: P.shift?.day === today() ? P.shift.n : 0 }; }, show = (T, p) => send(p, mine(T, p));

    // ----- what food and animals change -----
    const boost = (T, p) => (buff(p, "dmg") || 1), soft = (T, p) => (buff(p, "tough") || 1) * (power(T, p, "slime") ? 1 - (5 + power(T, p, "slime")) / 100 : 1), xp = (T, p) => (buff(p, "xp") || 1) * (power(T, p, "pug") ? 1.05 + power(T, p, "pug") * 0.02 : 1);
    /** A llama carries a bit more wood and stone home. */
    const loads = (T, p, what) => { const l = power(T, p, "llama"); if (!l || !(what.wood > 0 || what.stone > 0)) return what; const w = { ...what }; for (const k of ["wood", "stone"]) if (w[k] > 0) { const n = w[k] * (0.1 + l * 0.03); w[k] += Math.floor(n) + (rand() < n % 1 ? 1 : 0); } return w; };
    /** Whether something you picked up counts twice. */
    const twice = (T, p) => rand() < (buff(p, "luck") || 0) + (power(T, p, "robot") ? (8 + power(T, p, "robot") * 2) / 100 : 0);
    const bugs = (T, p) => { const l = power(T, p, "frog"); return l ? 1 + Math.ceil(l / 2) : 0; };
    /** A cat gets one go at saving you. */
    function saved(T, p, now = Date.now()) { const l = power(T, p, "cat"); if (!l || now < (p.catAt ?? 0)) return false; p.catAt = now + (6 - l * 0.35) * 60_000; emit(T, { e: "pal", id: p.id, k: "save" }); return true; }
    function grew(T, p, n) { const q = pal(T, p); if (!q || p.pit) return; const was = M.palLevel(q.x).l; q.x += n * 0.3 * (Date.now() - q.fed < M.FED_MS ? 1 : 0.4); T.dirty = true; if (M.palLevel(q.x).l > was) { emit(T, { e: "pal", id: p.id, k: "up", l: M.palLevel(q.x).l }); if (M.palLevel(q.x).l === M.PAL_TOP) progress(T, p, "paltop", 1, true); show(T, p); } }
    const fights = (T, p, m) => { p.palOn = { i: m.i, at: Date.now() }; };
    function pals(T, now) {
        for (const p of T.players.values()) { if (p.dead || p.bot || p.pit || p.run) continue; const k = kindOf(p), heal = (buff(p, "regen") || 0) + (now - p.hurt > 4000 && k === "capybara" ? 0.6 + power(T, p, k) * 0.15 : 0); if (heal && p.hp < G.HP) { p.healed = (p.healed ?? 0) + heal * 0.32; if (p.healed >= 2) { p.hp = Math.min(G.HP, p.hp + p.healed); p.healed = 0; tell(T, p); } }
            if (k === "sheep" && now - p.hurt > 5000) { const top = 15 + power(T, p, k) * 3; if ((p.sh ?? 0) < top) { p.wool = (p.wool ?? 0) + 0.5; if (p.wool >= 2) { p.sh = Math.min(top, (p.sh ?? 0) + p.wool); p.wool = 0; tell(T, p); } } }
            if (k !== "dog" && k !== "dragon") continue; const on = p.palOn; if (!on || now - on.at > 9000 || now < (p.palAt ?? 0)) continue; const m = T.mobs.find(q => q.i === on.i); if (!m || m.st === 3 || Math.hypot(m.x - p.x, m.z - p.z) > (k === "dog" ? 13 : 20)) continue; const l = power(T, p, k); p.palAt = now + (k === "dog" ? 1700 : 3000); emit(T, { e: "pal", id: p.id, k: k === "dog" ? "bite" : "fire", i: m.i }); const at = on.at; hurtMob(T, p, m, k === "dog" ? 6 + l * 2 : 12 + l * 3, { pal: true }); p.palOn = { i: m.i, at }; }
    }

    // ----- shifts -----
    const board = (T, s) => { const S = shifts(T).get(s); if (!S) return; const v = { s, end: S.end, orders: S.orders.map(o => [o.id, o.want, o.at]), crew: [...S.crew].map(([id, c]) => [id, c.name, c.n, c.pts]) }; for (const id of S.crew.keys()) { const p = T.players.get(id); if (p) send(p, { t: "shift", v }); } };
    const order = (S, now) => { S.orders.push({ id: ++S.n, want: M.newOrder(S.s, rand, Math.min(8, S.made)), at: now }); S.next = now + Math.max(2600, 7600 - S.made * 260) / Math.sqrt(Math.max(1, S.crew.size)); };
    function finish(T, S) { shifts(T).delete(S.s); const all = [...S.crew.values()].reduce((a, c) => a + c.pts, 0); for (const [id, c] of S.crew) { const p = T.players.get(id); if (!p) continue; const P = person(T, id), d = today(); if (P.shift?.day !== d) P.shift = { day: d, n: 0 }; const paid = P.shift.n < M.SHIFT.day && c.n > 0, pay = paid ? Math.min(M.SHIFT.most, Math.round(c.pts + (all - c.pts) * 0.25)) : 0; if (paid) P.shift.n++; P.bestShift = Math.max(P.bestShift ?? 0, c.n); T.dirty = true; if (c.n) progress(T, p, "shifts"); if (c.n >= 12) progress(T, p, "bigshift", 1, true); send(p, { t: "shift", v: null, done: { s: S.s, n: c.n, all: [...S.crew.values()].reduce((a, q) => a + q.n, 0), pay, left: M.SHIFT.day - P.shift.n, credits: pay ? addCredits(id, pay) : credits(id) } }); } }
    function out(T, p) { for (const S of [...shifts(T).values()]) if (S.crew.delete(p.id)) { if (!S.crew.size) shifts(T).delete(S.s); else board(T, S.s); send(p, { t: "shift", v: null }); } }
    function step(T, now) {
        if (T.beat % 4 === 0) pals(T, now); if (!T.shifts?.size) return;
        for (const S of [...T.shifts.values()]) { for (const id of [...S.crew.keys()]) { const p = T.players.get(id); if (!p || !by(T, p, S.s, 16)) out(T, p ?? { id }); } if (!T.shifts.has(S.s)) continue; if (now > S.end) { finish(T, S); continue; } const n = S.orders.length; S.orders = S.orders.filter(o => now - o.at < M.SHIFT.late); if (S.orders.length < M.SHIFT.open && now > S.next && now < S.end - 4000) order(S, now); else if (!S.orders.length && now < S.end - 4000) order(S, now); if (S.orders.length !== n) board(T, S.s); }
    }

    function act(T, p, d) {
        const now = Date.now(), P = person(T, p.id), s = String(d.s ?? "");
        if (d.t === "pal") {
            const k = kindOf(p), q = pal(T, p); if (d.do === "see") return show(T, p); if (!q) return;
            if (d.do === "feed") { if (!(P.treats > 0)) return send(p, { t: "toast", text: "You're out of treats. Good Company on the Market Pier sells them." }); if (now - q.fed < 60_000) return send(p, { t: "toast", text: "Too full to eat right now." }); P.treats--; q.fed = now; q.x += 6; T.dirty = true; emit(T, { e: "pal", id: p.id, k: "yum" }); progress(T, p, "treats"); return show(T, p); }
            if (d.do === "pat") { if (now - (p.patAt ?? 0) < 1200) return; p.patAt = now; emit(T, { e: "pal", id: p.id, k: "love" }); if (now - (q.pat ?? 0) > 20 * 60_000) { q.pat = now; q.x += 5; T.dirty = true; show(T, p); } return; }
            if (d.do === "name") { q.n = plain(String(d.n ?? "")).slice(0, 16) || null; T.dirty = true; emit(T, { e: "palname", id: p.id, n: q.n }); return show(T, p); } return void k;
        }
        if (d.t === "shift") {
            if (d.do === "leave") return out(T, p); if (d.do === "join") { if (!M.JOBS[s] || !by(T, p, s) || p.pit || p.run) return; out(T, p); let S = shifts(T).get(s); if (!S) { S = { s, end: now + M.SHIFT.ms + 2500, orders: [], crew: new Map(), n: 0, made: 0, next: 0 }; shifts(T).set(s, S); order(S, now); order(S, now); S.next = now + 7000; } S.crew.set(p.id, { name: p.name, n: 0, pts: 0 }); return board(T, s); }
            if (d.do === "serve") { const S = [...shifts(T).values()].find(q => q.crew.has(p.id)); if (!S) return; const make = (Array.isArray(d.make) ? d.make : []).slice(0, 10).map(String).join(), i = S.orders.findIndex(o => o.want.join() === make); if (i < 0) return send(p, { t: "shiftno" }); const [o] = S.orders.splice(i, 1), c = S.crew.get(p.id), quick = now - o.at < 11_000; c.n++; c.pts += 1 + o.want.length * 0.35 + (quick ? 0.8 : 0); S.made++; send(p, { t: "shiftyes", quick }); return board(T, S.s); } return;
        }
        // the counter
        const shop = M.SHOPS[s]; if (!shop) return; if (!by(T, p, s)) return send(p, { t: "toast", text: `You'll have to go to ${shop.name} for that.` });
        if (d.do === "buy") {
            const id = String(d.i), price = M.priceOf(id, today()); if (!shop.sells.includes(id) || price === null) return; if (credits(p.id) < price) return send(p, { t: "toast", text: `That's ${price} credits, and you're a bit short.` }); if (now - (p.boughtAt ?? 0) < 250) return; p.boughtAt = now; const total = addCredits(p.id, -price), meal = M.MEALS[id], q = M.GOODS[id]; progress(T, p, "spent", price);
            if (meal) { const ms = Math.round(meal.mins * 60_000 * (power(T, p, "pig") ? 1.1 + power(T, p, "pig") * 0.04 : 1)); p.buff = { k: meal.buff, n: meal.name, until: now + ms, ms }; p.hp = Math.min(G.HP, p.hp + (P.why?.perk?.crumb ? 70 : 35)); tell(T, p); P.food = Math.min(100, (P.food ?? 70) + (["coffee", "cone", "shake"].includes(id) ? 25 : 55)); send(p, { t: "food", n: Math.round(P.food) }); emit(T, { e: "eat", id: p.id, m: meal.model }); P.ate = [...new Set([...(P.ate ?? []), id])]; progress(T, p, "meals"); if (P.ate.length >= Object.keys(M.MEALS).length) progress(T, p, "foodie", 1, true); send(p, { t: "paid", credits: total }); return show(T, p); }
            if (q.treats) { P.treats = (P.treats ?? 0) + q.treats; T.dirty = true; send(p, { t: "paid", credits: total }); return show(T, p); } give(T, p, q.give, "shop", { credits: total }); return;
        }
        if (d.do === "sell" && shop.buys) {
            const k = String(d.k), per = M.SELLS[k], B = bagOf(T, p), have = B.inv[k] ?? 0; if (!per || p.kit) return; const day = today(); if (P.sold?.day !== day) P.sold = { day, n: 0 }; const room = M.SELL_MOST - P.sold.n; if (room <= 0) return send(p, { t: "toast", text: "Bitsy's out of coins for today. Try again tomorrow." }); const c = Math.min(room, Math.floor(Math.min(have, Math.max(1, Number(d.n) || 1)) / per)); if (c < 1) return send(p, { t: "toast", text: `It takes at least ${Math.ceil(per)} to make a credit.` }); B.inv[k] = have - Math.ceil(c * per); P.sold.n += c; T.dirty = true; send(p, { t: "bag", bag: bagView(B), credits: addCredits(p.id, c) }); send(p, { t: "toast", text: `Sold for ${c} credit${c === 1 ? "" : "s"}. She can take ${room - c} more today.` }); return show(T, p);
        }
    }
    return { act, step, show, boost, soft, xp, twice, loads, bugs, saved, grew, fights, out, pal, nameOf: (T, p) => { const k = kindOf(p); return k ? T.people[p.id]?.pals?.[k]?.n ?? null : null; } };
}
