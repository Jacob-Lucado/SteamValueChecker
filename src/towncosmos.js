// Everything past the four planets: your ship, jumping between stars, landing on worlds nobody's seen, and who found what first.
import { GOODS, HULLS, ORIGIN, PAINTS, PAY, POST, REACH, RINGS, dugUp, middle, stormAt, SPACE, STARS, START, TOP, UPS, beastAt, board, far, fuel, isSpace, price, starOf, stats, system, upCost, worldOf } from "../public/town/galaxy.js";
import { FAR, PLOTS, berth, postSpot, byDim, landing, layout, worldIn } from "../public/town/planets.js";
import { landWorld } from "../public/town/solid.js";
const { min, max, sin, cos, hypot, floor, round, random, atan2, abs } = Math, r1 = n => Math.round(n * 10) / 10, clean = s => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 24), wrap = a => atan2(sin(a), cos(a));
const UP = 3300, DOWN = 1900, JUMP = 3000, ROCK_BACK = 240_000, DUG_BACK = 600_000;

export function makeCosmos({ send, emit, flip, put, home, person, progress, credits, addCredits, addXp, leaveRide, foul, settle, strike, say: shout, rank }) {
  const plots = Array.from({ length: PLOTS }, () => ({ id: null, at: 0 })), dug = new Map();
  const book = P => { const c = P.cosmos ??= { ...START, hull: "dart", own: ["dart"], paint: 0, trim: 1, up: {}, hold: {}, been: [0], sc: {}, sys: 0, n: 0 }; return c; };
  const atlas = T => { const A = T.cosmos ??= { s: {}, w: {}, l: {} }; A.o ??= {}; return A; }, load = c => Object.values(c.hold).reduce((a, n) => a + n, 0), sky = (T, s) => { T.sky_ ??= new Map(); return T.sky_.get(s) ?? T.sky_.set(s, { rocks: new Map(), pir: [], next: Date.now() + 25_000 + random() * 30_000, id: 1 }).get(s); };
  const here = (T, s) => [...T.players.values()].filter(p => p.dim === SPACE + s), all = (T, s, m) => { for (const p of here(T, s)) send(p, m); };
  /** What the ship and the logbook look like to the one flying it. */
  const mine = P => { const c = book(P); return { dust: c.dust, glass: c.glass, hull: c.hull, own: c.own, paint: c.paint, trim: c.trim, up: c.up, hold: c.hold, sys: c.sys, been: c.been, job: c.job ?? null, n: c.n, seen: c.seen ?? 0, worlds: c.worlds ?? 0, rings: c.bc?.length ?? 0, mid: Boolean(c.mid), posts: c.posts ?? [], wr: c.wr ?? [] }; };
  const tell = (T, p, more = {}) => send(p, { t: "cosmos", me: mine(person(T, p.id)), ...more });
  const known = (T, S) => { const A = atlas(T), w = {}, l = {}; for (const q of S.worlds) { if (A.w[q.id]) w[q.id] = A.w[q.id].slice(0, 3); if (q.wild) for (const k of kinds(q)) if (A.l[`${q.id}:${k}`]) l[`${q.id}:${k}`] = A.l[`${q.id}:${k}`].slice(0, 3); } return { s: A.s[S.s]?.slice(0, 3) ?? null, w, l }; };
  const kinds = W => [...W.fauna.map(a => a.k), ...Object.keys(W.plants).map(k => `p:${k}`)];
  const ship = (T, p) => { const c = book(person(T, p.id)); return [p.id, c.hull, c.paint, c.trim, p.sp?.dock ? 1 : 0]; }, shown = (T, p) => { if (isSpace(p.dim)) for (const q of here(T, starOf(p.dim))) if (q !== p) send(q, { t: "cosmos", ship: ship(T, p) }); };
  const pay = (T, p, n) => { if (n) send(p, { t: "paid", credits: addCredits(p.id, round(n)) }); }, say = (p, text) => send(p, { t: "toast", text });
  function bump(T, p, on, n = 1) { const c = book(person(T, p.id)), j = c.job; T.dirty = true; if (!j || j.on !== on) return; j.have += n; if (j.have < j.n) return; c.job = null; pay(T, p, j.pay); addXp(T, p, 90); c.glass++; progress(T, p, "cosjobs"); send(p, { t: "cosmos", done: { text: j.text, pay: j.pay } }); }
  const fit = (T, p) => { const s = stats(book(person(T, p.id))); p.sp ??= {}; p.sp.hull = s.hull; p.sp.sh = s.shield; return p.sp; };

  // ----- getting about -----
  function enter(T, p, s, at, yaw) {
    const S = system(s), P = person(T, p.id), c = book(P), A = atlas(T), now = Date.now(), first = !A.s[s]; if (!S) return; if (p.dim !== SPACE + s) flip(T, p, SPACE + s); fit(T, p); Object.assign(p.sp, { dock: false, hit: 0, to: null }); const [x, y, z] = [ORIGIN.x + at[0], ORIGIN.y + at[1], ORIGIN.z + at[2]]; Object.assign(p, { x, y, z, yaw, lastIn: 0, going: { x, y, z, until: now + 2500 } });
    c.sys = s; if (!c.been.includes(s)) { c.been.push(s); if (c.been.length > 900) c.been.splice(1, 1); c.n++; addXp(T, p, 40); progress(T, p, "cosstars", c.n, true); } let found = false; if (first && s) { found = true; A.s[s] = [null, p.id, p.name, now]; pay(T, p, PAY.star); progress(T, p, "cosfirst"); } T.dirty = true;
    const K = sky(T, s); for (const [i, r] of K.rocks) if (r.back && r.back < now) K.rocks.delete(i); K.next = max(K.next, now + 14_000);
    tell(T, p, { in: { s, at, yaw, found }, known: known(T, S), gone: [...K.rocks].filter(q => q[1].back).map(q => q[0]), ships: here(T, s).filter(q => q !== p).map(q => ship(T, q)), hull: p.sp.hull, sh: p.sp.sh }); shown(T, p);
  }
  /** Outside a planet, with it behind you and the star off to one side. */
  const above = w => { const l = hypot(w.at[0], w.at[2]) || 1, d = w.radius * 1.7 + 130, u = w.at[0] / l, v = w.at[2] / l; return [[w.at[0] + v * d, w.at[1] + 50, w.at[2] - u * d], atan2(-v, u)]; };
  function launch(T, p) {
    const c = book(person(T, p.id)), P = byDim(p.dim), now = Date.now(); if (p.dead || p.fly || p.sp?.to || p.run || p.pit || p.heat || p.duel || p.shift || p.keep || p.hunt || p.wob || p.bot || p.dim && !P) return; const at = berth(P); if (hypot(p.x - at[0], p.z - at[2]) > 16) return; if (now - (p.hurt || 0) < 3000 && now - (p.storm ?? 0) > 3000) return say(p, "Not in the middle of a fight.");
    leaveRide(T, p); let s = 0, w = 0; if (P?.wild) { s = P.s; w = P.i; } else if (P) w = system(0).worlds.findIndex(q => q.id === P.id); p.sp ??= {}; p.sp.to = { at: now + UP, go: "up", s, w }; p.safe = max(p.safe ?? 0, now + UP + 4000); emit(T, { e: "cosup", id: p.id, d: p.dim ?? 0, h: c.hull, c: c.paint, k: c.trim });
  }
  /** Finds a far plot for a world, and puts its monsters on it. */
  function plotFor(T, W) {
    const now = Date.now(); let n = plots.findIndex(q => q.id === W.id); if (n < 0) { n = plots.findIndex(q => !q.id); if (n < 0) { let best = now - 40_000; plots.forEach((q, i) => { if (q.at < best) { best = q.at; n = i; } }); } if (n < 0) return -1; landWorld(n, W); plots[n].id = W.id; } plots[n].at = now + 15_000;
    T.far ??= []; if (T.far[n] !== W.id) { T.far[n] = W.id; const Q = worldIn(n); settle(T, FAR + n, Q.dens.map(([k, m, u, v, r]) => [k, m, Q.x + u, v, null, r])); } return n;
  }
  function land(T, p, i) {
    const s = starOf(p.dim), S = system(s), W = S?.worlds[i], now = Date.now(); if (!W || p.sp?.to || p.sp?.dock) return; if (hypot(p.x - ORIGIN.x - W.at[0], p.y - ORIGIN.y - W.at[1], p.z - W.at[2]) > W.radius + 420) return; let n = null; if (W.wild) { n = plotFor(T, W); if (n < 0) return say(p, "Every landing beacon's busy. Give it a minute."); }
    p.sp.to = { at: now + DOWN, go: "down", s, w: i, n }; p.safe = max(p.safe ?? 0, now + 9000); send(p, { t: "cosmos", down: { s, w: i, n } });
  }
  function down(T, p, { s, w, n }) {
    const W = system(s).worlds[w], P = person(T, p.id), c = book(P), A = atlas(T), now = Date.now(); if (W.id === "home") { flip(T, p, 0); const [x, y, z] = berth(null); return put(T, p, [x + 7, y + 0.5, z + 3], 1.2); }
    const Q = W.wild ? worldIn(n) : byDim(W.dim); if (!Q || W.wild && Q.id !== W.id) return enter(T, p, s, ...above(W)); if (W.wild) plots[n].at = now; flip(T, p, Q.dim); const a = berth(Q); put(T, p, W.wild ? landing(Q) : [a[0], a[1] + 0.4, a[2] - 7], 0);
    if (!W.wild) { P.planets ??= []; if (!P.planets.includes(W.id)) { P.planets.push(W.id); addXp(T, p, 120); progress(T, p, "planets", P.planets.length, true); T.dirty = true; } }
    if (W.wild) { const new_ = !c.sc[W.id]; if (new_) { c.sc[W.id] = []; const L = Object.keys(c.sc); if (L.length > 240) delete c.sc[L[0]]; c.worlds = (c.worlds ?? 0) + 1; addXp(T, p, 50); progress(T, p, "cosworlds", c.worlds, true); bump(T, p, "land"); } let found = false; if (!A.w[W.id]) { A.w[W.id] = [null, p.id, p.name, now]; found = true; pay(T, p, PAY.land); progress(T, p, "cosfirst"); } T.dirty = true; tell(T, p, { on: { id: W.id, n, found, sc: c.sc[W.id], beacon: Boolean(c.bc?.includes(W.id)), dug: digs(Q, now), posts: posts(T, W.id) }, known: known(T, system(s)) }); }
  }
  /** Outposts on a world, the way everybody sees them: [who, their name, which plot, when it was last emptied]. */
  const posts = (T, id) => (atlas(T).o[id] ?? []).map(q => [q.u, q.n, q.i, q.at]), toWorld = (T, dim, m) => { for (const q of T.players.values()) if (q.dim === dim) send(q, { t: "cosmos", ...m }); };
  const digs = (Q, now) => layout(Q).ore.map((_, i) => i).filter(i => (dug.get(`${Q.id}:${i}`) ?? 0) > now);
  function jump(T, p, to) {
    const s = starOf(p.dim), c = book(person(T, p.id)), now = Date.now(), S = system(s); if (p.sp?.to || now - (p.sp?.hit ?? 0) < 1800) return p.sp?.to ? null : say(p, "You can't jump while somebody's shooting at you."); let d = 0;
    if (to === "hole") { if (S.kind !== "hole" || hypot(p.x - ORIGIN.x, p.y - ORIGIN.y, p.z) > S.size * 4 + 260) return; do to = 1 + floor(random() * (STARS - 1)); while (to === s || to === middle() || far(s, to) < 200); }
    else { to = floor(Number(to)); if (!(to >= 0 && to < STARS) || to === s) return; if (to === middle() && !c.mid) return say(p, `Nobody knows the way in. The old rings might: you've read ${c.bc?.length ?? 0} of ${RINGS}.`); const mate = [...T.players.values()].some(q => q !== p && q.dim === SPACE + to), old = c.been.includes(to); d = to ? fuel(far(s, to)) : 0; if (old || mate || to === middle()) d = min(d, 12); else if (to && far(s, to) > stats(c).range) return say(p, "That one's too far. A better warp drive would reach it."); if (c.dust < d) return say(p, `That jump takes ${d} stardust and you have ${c.dust}. Break up some space rocks.`); }
    c.dust -= d; T.dirty = true; p.sp.dock = false; p.sp.to = { at: now + JUMP, go: "jump", s: to }; send(p, { t: "cosmos", jump: to }); tell(T, p); progress(T, p, "cosjumps");
  }

  // ----- on the ground -----
  function scan(T, p, k, n) {
    const W = byDim(p.dim); if (!W?.wild || p.dead) return; const L = kinds(W), at = L.indexOf(k), c = book(person(T, p.id)), got = c.sc[W.id] ??= []; if (at < 0 || got.includes(at)) return;
    if (k[0] === "a") { const A_ = W.fauna.find(a => a.k === k), b = beastAt(W, A_, max(0, min(A_.n - 1, n | 0)), Date.now()); if (hypot(b.x - p.x, b.z - p.z) > 46) return; } else { const q = k.slice(2); if (!layout(W).items.some(o => o[0] === q && hypot(o[1] - p.x, o[3] - p.z) < 14)) return; }
    got.push(at); c.seen = (c.seen ?? 0) + 1; const A = atlas(T), id = `${W.id}:${k}`, first = !A.l[id], full = got.length === L.length, m = stats(c).scan, gain = round((PAY.scan + (first ? PAY.first : 0)) * m + (full ? PAY.full * m : 0)); if (first) A.l[id] = [null, p.id, p.name, Date.now()]; pay(T, p, gain); addXp(T, p, full ? 150 : first ? 18 : 8); progress(T, p, "coslife", c.seen, true); bump(T, p, "scan"); if (full) progress(T, p, "cosfull");
    for (const q of T.players.values()) if (q.dim === p.dim && first) send(q, { t: "cosmos", named: ["l", id, A.l[id].slice(0, 3)] }); tell(T, p, { scanned: { k, first, gain, full, sc: got } });
  }
  function mine_(T, p, i) {
    const W = byDim(p.dim), o = W?.wild && layout(W).ore[i], now = Date.now(); if (!o || p.dead || hypot(o[0] - p.x, o[2] - p.z) > 6) return; const key = `${W.id}:${i}`, c = book(person(T, p.id)); if ((dug.get(key) ?? 0) > now) return; const room = stats(c).hold - load(c); if (room <= 0) return say(p, "Your hold's full. Sell something at a station.");
    if (dug.size > 3000) for (const [k, t] of dug) if (t < now) dug.delete(k); dug.set(key, now + DUG_BACK); const n = min(room, 3 + floor(random() * 4)); c.hold[W.good] = (c.hold[W.good] ?? 0) + n; const glass = random() < 0.12 ? 1 : 0; c.glass += glass; c.dust += 1; addXp(T, p, 6); progress(T, p, "cosmine"); bump(T, p, "mine"); for (const q of T.players.values()) if (q.dim === p.dim) send(q, { t: "cosmos", dug: i, by: p.id }); tell(T, p, { got: { [W.good]: n, ...(glass ? { glass } : {}), dust: 1 } });
  }
  function beacon(T, p) { const W = byDim(p.dim), c = book(person(T, p.id)); if (!W?.wild || hypot(p.x - W.x, p.z + 98) > 9) return; c.bc ??= []; if (c.bc.includes(W.id)) return; c.bc.push(W.id); if (c.bc.length > 400) c.bc.shift(); T.dirty = true; c.glass++; c.dust += 8; pay(T, p, PAY.beacon); addXp(T, p, 40); progress(T, p, "cosbeacon"); const n = c.bc.length, open = n >= RINGS && !c.mid; if (open) c.mid = true; tell(T, p, { got: { glass: 1, dust: 8 }, read: n, ...(open ? { way: middle() } : {}) }); }
  // ----- outposts -----
  function build(T, p) {
    const W = byDim(p.dim), P = person(T, p.id), c = book(P); if (!W?.wild || p.dead) return; const A = atlas(T), L = A.o[W.id] ??= []; if (L.some(q => q.u === p.id)) return say(p, "You've already got one here."); const i = [0, 1, 2].find(n => !L.some(q => q.i === n)), s = i === undefined ? null : postSpot(W, i); if (!s) return say(p, "There's no room left here. Three's the most a planet takes."); if ((c.posts ??= []).length >= POST.max) return say(p, `You've got ${POST.max} outposts already. Take one down first.`); if (hypot(p.x - W.x, p.z - 112) > 48) return;
    if (credits(p.id) < POST.credits || c.glass < POST.glass || (c.hold[W.good] ?? 0) < POST.goods) return say(p, `An outpost takes ${POST.credits} credits, ${POST.glass} voidglass and ${POST.goods} ${GOODS[W.good].name.toLowerCase()} from right here.`);
    pay(T, p, -POST.credits); c.glass -= POST.glass; c.hold[W.good] -= POST.goods; if (!c.hold[W.good]) delete c.hold[W.good]; L.push({ u: p.id, n: p.name, i, at: Date.now() }); c.posts.push(W.id); T.dirty = true; addXp(T, p, 80); progress(T, p, "cosposts", c.posts.length, true); toWorld(T, p.dim, { posts: posts(T, W.id), up: i }); tell(T, p);
  }
  /** Empties an outpost: by hand if you're there, or from a station, where they keep a fifth for the trouble. */
  function empty(T, p, id, remote) { const q = atlas(T).o[id]?.find(o => o.u === p.id), c = book(person(T, p.id)), W = worldOf(id), now = Date.now(); if (!q || !W) return; const have = dugUp(q, now), room = stats(c).hold - load(c); if (!have) return say(p, "Nothing yet. It digs up one every five minutes."); if (room <= 0) return say(p, "Your hold's full."); const n = min(have, room), got = remote ? max(1, floor(n * 0.8)) : n; q.at = have >= POST.cap ? now - (have - n) * POST.every : q.at + n * POST.every; c.hold[W.good] = (c.hold[W.good] ?? 0) + got; T.dirty = true; progress(T, p, "coshaul", got); if (!remote) toWorld(T, p.dim, { posts: posts(T, id) }); tell(T, p, { got: { [W.good]: got }, sold: 1, ...yards(T, p) }); }
  function pull(T, p, id) { const A = atlas(T), L = A.o[id], c = book(person(T, p.id)); if (!L?.some(q => q.u === p.id)) return; A.o[id] = L.filter(q => q.u !== p.id); if (!A.o[id].length) delete A.o[id]; c.posts = (c.posts ?? []).filter(q => q !== id); c.glass += 2; T.dirty = true; if (byDim(p.dim)?.id === id) toWorld(T, p.dim, { posts: posts(T, id) }); tell(T, p, yards(T, p)); }
  const yards = (T, p) => ({ yards: (book(person(T, p.id)).posts ?? []).map(id => { const q = atlas(T).o[id]?.find(o => o.u === p.id); return q ? [id, q.at, atlas(T).w[id]?.[0] ?? null] : null; }).filter(Boolean) });
  // ----- wrecks -----
  function salvage(T, p) {
    const s = starOf(p.dim), S = system(s), c = book(person(T, p.id)), w = S.wreck; if (!w || hypot(p.x - ORIGIN.x - w.at[0], p.y - ORIGIN.y - w.at[1], p.z - w.at[2]) > 150) return; c.wr ??= []; if (c.wr.includes(s)) return; c.wr.push(s); if (c.wr.length > 300) c.wr.shift(); const G = Object.keys(GOODS), g = G[floor(random() * G.length)], n = max(0, min(stats(c).hold - load(c), 4 + floor(random() * 6))), dust = 10 + floor(random() * 16), glass = 1 + floor(random() * 3); c.dust += dust; c.glass += glass; if (n) c.hold[g] = (c.hold[g] ?? 0) + n; T.dirty = true; addXp(T, p, 45); progress(T, p, "coswreck"); tell(T, p, { got: { dust, glass, ...(n ? { [g]: n } : {}) }, wreck: w.say }); const K = sky(T, s); if (!K.pir.length && random() < 0.22 + S.danger * 0.1) setTimeout(() => { if (p.dim === SPACE + s && !K.pir.length && !p.sp?.to) raid(T, s, K, p, max(1, S.danger), Date.now()); }, 2600);
  }


  // ----- a station -----
  function trade(T, p, d) {
    const S = system(starOf(p.dim)), c = book(person(T, p.id)), now = Date.now(), n = max(1, min(200, floor(Number(d.n)) || 1)), g = String(d.g); if (!Object.hasOwn(GOODS, g)) return; const q = price(S, g, now), have = c.hold[g] ?? 0;
    if (d.do === "sell") { const m = min(n, have); if (!m) return; c.hold[g] = have - m; if (!c.hold[g]) delete c.hold[g]; pay(T, p, m * q.sell); progress(T, p, "cossold", m); T.dirty = true; return tell(T, p, { sold: 1 }); }
    if (!q.buy) return; p.sp.bought ??= {}; const k = `${S.s}:${g}`, b = p.sp.bought[k]; if (!b || b.until < now) p.sp.bought[k] = { n: 0, until: now + 900_000 }; const L = p.sp.bought[k], m = min(n, stats(c).hold - load(c), 60 - L.n, floor(credits(p.id) / q.buy)); if (m <= 0) return say(p, stats(c).hold <= load(c) ? "Your hold's full." : L.n >= 60 ? "They're out. More comes in every 15 minutes." : "You can't afford that."); L.n += m; c.hold[g] = have + m; pay(T, p, -m * q.buy); T.dirty = true; tell(T, p, { sold: 1 });
  }
  function shop(T, p, d) {
    const c = book(person(T, p.id));
    if (d.do === "up" && Object.hasOwn(UPS, d.k)) { const lv = c.up[d.k] ?? 0; if (lv >= TOP) return; const q = upCost(lv); if (credits(p.id) < q.credits || c.dust < q.dust || c.glass < q.glass) return say(p, `That takes ${q.credits} credits, ${q.dust} stardust and ${q.glass} voidglass.`); pay(T, p, -q.credits); c.dust -= q.dust; c.glass -= q.glass; c.up[d.k] = lv + 1; fit(T, p); progress(T, p, "cosups"); }
    else if (d.do === "hull" && Object.hasOwn(HULLS, d.k)) { if (!c.own.includes(d.k)) { const H = HULLS[d.k]; if (H.price === null) return say(p, "That one isn't for sale. You have to go and get it."); if (credits(p.id) < H.price) return say(p, `The ${H.name} costs ${H.price} credits.`); pay(T, p, -H.price); c.own.push(d.k); progress(T, p, "coshulls", c.own.length, true); } c.hull = d.k; if (load(c) > stats(c).hold) say(p, "You're carrying more than this one holds. Sell some before you pick anything else up."); fit(T, p); shown(T, p); }
    else if (d.do === "paint") { const i = floor(Number(d.i)); if (!(i >= 0 && i < PAINTS.length)) return; c[d.k === "trim" ? "trim" : "paint"] = i; shown(T, p); }
    else if (d.do === "job") { const j = board(starOf(p.dim), Date.now()).find(q => q.id === d.id); if (!j || c.job || c.done === j.id) return; c.done = j.id; c.job = { ...j, have: 0 }; } else if (d.do === "drop") c.job = null; else return; T.dirty = true; tell(T, p, { hull: p.sp.hull, sh: p.sp.sh, bought: d.do });
  }
  function rename(T, p, d) {
    const A = atlas(T), L = A[d.w], id = String(d.id), q = ["s", "w", "l"].includes(d.w) && Object.hasOwn(L, id) ? L[id] : null; if (!q || q[1] !== p.id) return say(p, "Only whoever found it first gets to name it."); const text = clean(d.text); if (text && (text.length < 2 || foul(text))) return say(p, "Try a different name."); q[0] = text || null; T.dirty = true; progress(T, p, "cosnamed"); for (const o of T.players.values()) if ((o.dim ?? 0) >= FAR) send(o, { t: "cosmos", named: [d.w, id, q.slice(0, 3)] }); say(p, text ? `It's called ${text} now.` : "It has its old name back.");
  }

  // ----- a fight -----
  function shoot(T, p, d) {
    const now = Date.now(), s = starOf(p.dim), S = system(s), K = sky(T, s), c = book(person(T, p.id)), st = stats(c), g = p.sp.gun ??= { n: 14, at: now }; g.n = min(14, g.n + (now - g.at) * 0.011); g.at = now; if (g.n < 1 || p.sp.to || p.sp.dock) return; g.n--;
    if (d.r !== undefined) { const i = floor(Number(d.r)), R = S.rocks[i]; if (!R || hypot(p.x - ORIGIN.x - R[0], p.y - ORIGIN.y - R[1], p.z - R[2]) > 900) return; const q = K.rocks.get(i) ?? { hp: 16 + R[3] * 2.6 }; if (q.back) { if (q.back > now) return; q.hp = 16 + R[3] * 2.6; q.back = 0; } q.hp -= st.gun; K.rocks.set(i, q); if (q.hp > 0) return; q.back = now + ROCK_BACK; const dust = R[4] === 1 ? 6 + floor(random() * 6) : 1 + floor(R[3] / 9 + random() * 2), glass = R[4] === 2 ? 1 + (random() < 0.4 ? 1 : 0) : random() < 0.025 ? 1 : 0; c.dust += dust; c.glass += glass; addXp(T, p, 3); progress(T, p, "cosrocks"); bump(T, p, "rock"); all(T, s, { t: "cosmos", broke: i, by: p.id }); return tell(T, p, { got: { dust, ...(glass ? { glass } : {}) } }); }
    const m = K.pir.find(q => q.i === d.i); if (!m || hypot(m.x - p.x, m.y - p.y, m.z - p.z) > 1000) return; m.hp -= st.gun; m.on = p.id; m.by ??= new Set(); m.by.add(p.id); if (m.hp > 0) return; K.pir.splice(K.pir.indexOf(m), 1); if (m.big === 2) { K.bossNext = now + 600_000; for (const q of [...K.pir]) if (q.of === m.i) { K.pir.splice(K.pir.indexOf(q), 1); all(T, s, { t: "cosmos", bang: [q.i, r1(q.x), r1(q.y), r1(q.z)] }); } shout(T, `${p.name} beat the Caretaker, right in the middle of everything`); } all(T, s, { t: "cosmos", bang: [m.i, r1(m.x), r1(m.y), r1(m.z)] });
    for (const id of m.by) { const q = T.players.get(id); if (!q || q.dim !== p.dim) continue; const b = book(person(T, id)), dust = 3 + floor(random() * 4), glass = random() < (m.big ? 1 : 0.35) ? 1 + (m.big ? 1 : 0) : 0; b.dust += dust; b.glass += glass; pay(T, q, m.big === 2 ? 400 : m.big === 3 ? 120 : PAY.pirate * (m.big ? 3 : 1)); if (m.big === 2) { b.glass += 8; const new_ = !b.own.includes("lantern"); if (new_) b.own.push("lantern"); progress(T, q, "cosboss"); addXp(T, q, 500); send(q, { t: "cosmos", won: new_ ? 2 : 1 }); } else if (m.big === 3) { b.glass += 2; progress(T, q, "cosflag"); addXp(T, q, 120); } addXp(T, q, m.big ? 70 : 22); progress(T, q, "cospir"); bump(T, q, "kill"); tell(T, q, { got: { dust, ...(glass ? { glass } : {}) } }); }
    if (!K.pir.length) all(T, s, { t: "cosmos", clear: 1 });
  }
  function hurt(T, p, n, m) {
    const S = p.sp, now = Date.now(); if (S.to || S.dock) return; S.hit = now; const k = min(S.sh, n); S.sh -= k; S.hull -= n - k; if (S.hull > 0) return send(p, { t: "cosmos", hull: round(S.hull), sh: round(S.sh), ow: m.i }); const c = book(person(T, p.id)), s = starOf(p.dim), D = system(s); let lost = 0; for (const g of Object.keys(c.hold)) { const q = Math.ceil(c.hold[g] / 3); lost += q; c.hold[g] -= q; if (!c.hold[g]) delete c.hold[g]; } send(p, { t: "cosmos", dead: { lost } }); progress(T, p, "cosboom"); for (const q of sky(T, s).pir) if (q.on === p.id) q.on = null; enter(T, p, s, D.station ? [D.station.at[0] + 120, D.station.at[1] + 40, D.station.at[2] + 150] : D.door, D.face);
  }
  function raid(T, s, K, p, n, now, flag = false) { const S = system(s), a = random() * 6.283, x = p.x + sin(a) * 900, z = p.z + cos(a) * 900; for (let i = 0; i < n; i++) { const big = flag && !i ? 3 : S.danger === 3 && !i ? 1 : 0, hp = big === 3 ? 900 : big ? 260 : 62; K.pir.push({ i: K.id++, big, x: x + random() * 120, y: p.y + 60 + random() * 80, z: z + random() * 120, yaw: a, pit: 0, hp, top: hp, on: p.id, st: 0, till: 0, gun: now + 2500, born: now, v: big === 3 ? 58 : big ? 105 : 128 + random() * 30, off: random() * 6 }); } all(T, s, { t: "cosmos", raid: n, ...(flag ? { flag: 1 } : {}) }); }
  /** What keeps the last ring. It hardly moves, and it doesn't need to. */
  function keeper(T, s, K, S, P, now) {
    let m = K.pir.find(q => q.big === 2); const G = [ORIGIN.x + S.gate[0], ORIGIN.y + S.gate[1], S.gate[2]], close = P.filter(p => hypot(p.x - G[0], p.y - G[1], p.z - G[2]) < 1500);
    if (!m) { if (!close.length || now < (K.bossNext ?? 0)) return; const hp = 3400 * (1 + 0.6 * (close.length - 1)); m = { i: K.id++, big: 2, x: G[0], y: G[1] + 70, z: G[2], yaw: 0, pit: 0, hp, top: hp, on: null, st: 0, gun: now + 4000, beam: now + 8000, call: 2, v: 0, off: 0 }; K.pir.push(m); return all(T, s, { t: "cosmos", keeper: 1 }); }
    if (!close.length) { m.lost ??= now; if (now - m.lost > 20_000) { K.pir.length = 0; all(T, s, { t: "cosmos", left: m.i }); } return; } m.lost = undefined; const a = now / 1000 * 0.11; m.x = G[0] + sin(a) * 210; m.z = G[2] + cos(a) * 210; m.y = G[1] + 60 + sin(a * 2.3) * 50; const t = close[floor(random() * close.length)]; m.on = t.id; const want = atan2(-(close[0].x - m.x), -(close[0].z - m.z)); m.yaw += wrap(want - m.yaw) * 0.08;
    if (now > m.gun) { m.gun = now + (m.hp < m.top * 0.4 ? 1500 : 2300); for (const p of close.slice(0, 6)) for (let i = 0; i < 2; i++) { const hit = random() < 0.5 - min(1, (p.go ?? 0) / 40) * 0.34; setTimeout(() => { if (p.dim !== SPACE + s) return; all(T, s, { t: "cosmos", pew: [m.i, p.id, hit ? 1 : 0] }); if (hit) hurt(T, p, 9, m); }, i * 260); } }
    if (now > m.beam) { m.beam = now + (m.hp < m.top * 0.4 ? 5200 : 8000); const x = t.x, y = t.y, z = t.z; all(T, s, { t: "cosmos", beam: [m.i, r1(x), r1(y), r1(z), 1900] }); setTimeout(() => { if (!K.pir.includes(m)) return; for (const p of here(T, s)) if (hypot(p.x - x, p.y - y, p.z - z) < 85) hurt(T, p, 46, m); }, 1900); }
    if (m.call && m.hp < m.top * m.call / 3) { m.call--; for (let i = 0; i < 2 + min(3, close.length); i++) K.pir.push({ i: K.id++, big: 0, of: m.i, x: m.x + random() * 90, y: m.y + 40, z: m.z + random() * 90, yaw: random() * 6, pit: 0, hp: 62, top: 62, on: t.id, st: 0, till: 0, gun: now + 2500, v: 130 + random() * 25, off: random() * 6 }); all(T, s, { t: "cosmos", raid: 3, calls: 1 }); }
  }
  /** Pirates turn up, make a run at you, peel off and come round again. */
  function fight(T, s, K, now, dt) {
    const S = system(s), P = here(T, s).filter(p => !p.sp?.dock && !p.sp?.to), st = S.station, safe = p => st && hypot(p.x - ORIGIN.x - st.at[0], p.y - ORIGIN.y - st.at[1], p.z - st.at[2]) < 620;
    if (S.danger && now > K.next && !K.pir.length) { const L = P.filter(p => !safe(p) && !p.newIn), p = L[floor(random() * L.length)]; K.next = now + (p ? (150_000 + random() * 150_000) / S.danger : 12_000); if (p) raid(T, s, K, p, min(6, S.danger + (random() < 0.3 ? 1 : 0) + max(0, L.length - 1)), now, S.danger === 3 && random() < 0.22); } if (S.gate) keeper(T, s, K, S, P, now);
    if (!K.pir.length) return; for (const m of [...K.pir]) { if (m.big === 2) continue;
      let t = P.find(p => p.id === m.on && !safe(p)); if (!t) { t = P.filter(p => !safe(p)).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0]; m.on = t?.id ?? null; } if (!t || hypot(t.x - m.x, t.y - m.y, t.z - m.z) > 2600) { m.lost = (m.lost ?? now); if (now - m.lost > 9000 || !P.length) { K.pir.splice(K.pir.indexOf(m), 1); all(T, s, { t: "cosmos", left: m.i }); continue; } } else m.lost = undefined;
      const d = t ? hypot(t.x - m.x, t.y - m.y, t.z - m.z) : 1e9; if (!m.st && d < 95) { m.st = 1; m.till = now + 2200 + random() * 1500; m.ax = random() * 6.283; } if (m.st && now > m.till) m.st = 0; let gx, gy, gz; if (t && !m.st) { gx = t.x + sin(m.off) * 24; gy = t.y + cos(m.off) * 14; gz = t.z + sin(m.off * 2) * 24; } else { gx = m.x + sin(m.ax ?? m.yaw) * 400; gy = m.y + sin((m.ax ?? 0) * 3) * 160; gz = m.z + cos(m.ax ?? m.yaw) * 400; }
      const yaw = atan2(-(gx - m.x), -(gz - m.z)), pit = atan2(gy - m.y, hypot(gx - m.x, gz - m.z)), q = (m.big === 3 ? 0.5 : m.big ? 0.9 : 1.5) * dt, dy = wrap(yaw - m.yaw); m.yaw += max(-q, min(q, dy)); m.pit += max(-q, min(q, pit - m.pit)); m.x -= sin(m.yaw) * cos(m.pit) * m.v * dt; m.y += sin(m.pit) * m.v * dt; m.z -= cos(m.yaw) * cos(m.pit) * m.v * dt;
      if (t && !m.st && d < 560 && now > m.gun && abs(dy) < 0.24) { m.gun = now + (m.big === 3 ? 420 : m.big ? 620 : 950) + random() * 500; const quick = min(1, (t.go ?? 0) / 40), hit = random() < 0.62 - quick * 0.36; all(T, s, { t: "cosmos", pew: [m.i, t.id, hit ? 1 : 0] }); if (hit) hurt(T, t, (m.big ? 11 : 5) + S.danger * 1.3, m); }
    }
    all(T, s, { t: "cosmos", pir: K.pir.map(m => [m.i, r1(m.x), r1(m.y), r1(m.z), round(m.yaw * 100) / 100, round(m.pit * 100) / 100, round(m.hp / m.top * 100) / 100, m.big || 0]) });
  }
  /** Who's found the most, counting a star for five and a planet for three. */
  function ranking(A) { const M = new Map(); for (const [k, w] of [["s", 5], ["w", 3], ["l", 1]]) for (const q of Object.values(A[k])) { const m = M.get(q[1]) ?? M.set(q[1], { n: q[2], s: 0, w: 0, l: 0, k: 0 }).get(q[1]); m[k]++; m.k += w; m.n = q[2]; } return [...M.values()].sort((a, b) => b.k - a.k).slice(0, 10).map(m => [m.n, m.s, m.w, m.l]); }
  /** Two for the staff: /star a name, to go there, and /stardust, to fill the tank. */
  function command(T, p, text) {
    const m = /^\/(stardust|star)(?:\s+(.*))?$/i.exec(text); if (!m || rank(T, p) < 3) return false; const c = book(person(T, p.id)), q = (m[2] ?? "").trim().toLowerCase(); if (m[1].toLowerCase() === "stardust") { const n = min(9999, floor(Number(q)) || 500); c.dust += n; c.glass += max(5, floor(n / 25)); T.dirty = true; tell(T, p); say(p, `${n} stardust, and some voidglass to go with it.`); return true; }
    let s = null; for (let i = 0; i < STARS && s === null; i++) if ((atlas(T).s[i]?.[0] ?? system(i).name).toLowerCase().startsWith(q)) s = i; if (s === null || !q) { say(p, "Which star? Any name on the star map works, like /star the middle."); return true; } if (p.dead || p.run || p.pit || p.dim === 2) return true; leaveRide(T, p); enter(T, p, s, system(s).door, system(s).face); return true;
  }
  return {
    command, isSpace, view: (T, p) => tell(T, p), spawn: d => { const P = byDim(d); return P ? landing(P) : home(); },
    /** Where somebody is while they're flying. Nothing on the ground applies out there. */
    moved(p, d, now) { const x = Number(d.x), y = Number(d.y), z = Number(d.z); if (![x, y, z].every(Number.isFinite)) return; if (p.going) { const g = p.going; if (hypot(x - g.x, y - g.y, z - g.z) < 700 || now > g.until) p.going = null; else return; } if (p.sp?.dock) return; p.x = max(ORIGIN.x - REACH, min(ORIGIN.x + REACH, x)); p.y = max(ORIGIN.y - 2400, min(ORIGIN.y + 2400, y)); p.z = max(-REACH, min(REACH, z)); p.yaw = Number(d.yaw) || 0; p.pitch = max(-1.6, min(1.6, Number(d.p) || 0)); p.go = max(0, min(60, Number(d.g) || 0)); p.anim = 0; p.lastIn = now; },
    act(T, p, d) {
      const now = Date.now(); if (d.do === "shot") return isSpace(p.dim) && p.sp ? shoot(T, p, d) : null; if (now - (p.lastCos ?? 0) < 90) return; p.lastCos = now; const out = isSpace(p.dim) && p.sp;
      switch (d.do) {
        case "launch": return launch(T, p); case "scan": return scan(T, p, String(d.k), Number(d.n)); case "mine": return mine_(T, p, floor(Number(d.i))); case "beacon": return beacon(T, p); case "post": return build(T, p); case "collect": { const W = byDim(p.dim); return W?.wild ? empty(T, p, W.id) : null; } case "gather": return out && p.sp.dock ? empty(T, p, String(d.id), true) : null; case "unpost": return pull(T, p, String(d.id)); case "yards": return tell(T, p, yards(T, p)); case "salvage": return out && !p.sp.to ? salvage(T, p) : null; case "name": return rename(T, p, d);
        case "map": { const A = atlas(T); return send(p, { t: "cosmos", chart: Object.entries(A.s).map(([s, q]) => [Number(s), q[0], q[2]]), folk: [...T.players.values()].filter(q => q !== p && !q.bot && !q.hid && (isSpace(q.dim) || byDim(q.dim)?.wild)).map(q => [isSpace(q.dim) ? starOf(q.dim) : byDim(q.dim).s, q.name]), top: ranking(A) }); }
        case "land": return out && land(T, p, floor(Number(d.i))); case "jump": return out && jump(T, p, d.to); case "zap": return out && all(T, starOf(p.dim), { t: "cosmos", zap: p.id });
        case "dock": { const st = out && system(starOf(p.dim)).station; if (!st || p.sp.to || p.sp.dock || hypot(p.x - ORIGIN.x - st.at[0], p.y - ORIGIN.y - st.at[1], p.z - st.at[2]) > 330) return; if (now - (p.sp.hit ?? 0) < 3000) return say(p, "They won't open the doors while you're being shot at."); p.sp.dock = true; fit(T, p); progress(T, p, "cosdock"); shown(T, p); return tell(T, p, { docked: 1, hull: p.sp.hull, sh: p.sp.sh }); }
        case "undock": if (out && p.sp.dock) { p.sp.dock = false; shown(T, p); send(p, { t: "cosmos", docked: 0 }); } return;
        case "sell": case "buy": return out && p.sp.dock ? trade(T, p, d) : null; default: return out && p.sp.dock ? shop(T, p, d) : null;
      }
    },
    tick(T, now) {
      const seen = new Set(); for (const p of T.players.values()) {
        const to = p.sp?.to; if (p.dim >= FAR && p.dim < SPACE) { const n = p.dim - FAR; plots[n].at = now; const W = worldIn(n); if (!W) { flip(T, p, 0); put(T, p, home(), 0); } else if (!p.dead && now - (p.storm ?? 0) > 2600) { const S = stormAt(W, now); if (S.k > 0.7) { const a = berth(W), safe = hypot(p.x - a[0], p.z - a[2]) < 9 || (atlas(T).o[W.id] ?? []).some(q => { const o = postSpot(W, q.i); return hypot(p.x - o[0], p.z - o[2]) < 8; }); p.storm = now; if (!safe && !(p.safe > now)) strike(T, p, 5, null, "the storm"); } } }
        if (to && now > to.at) { p.sp.to = null; if (p.dead) continue; if (to.go === "up") { const [at, yaw] = above(system(to.s).worlds[to.w]); enter(T, p, to.s, at, yaw); } else if (to.go === "jump") enter(T, p, to.s, system(to.s).door, system(to.s).face); else down(T, p, to); }
        if (isSpace(p.dim)) { seen.add(starOf(p.dim)); if (p.sp && now - (p.sp.hit ?? 0) > 4500) { const s = stats(book(person(T, p.id))); if (p.sp.sh < s.shield) { p.sp.sh = min(s.shield, p.sp.sh + 1.6); if (T.beat % 8 === 0 || p.sp.sh >= s.shield) send(p, { t: "cosmos", hull: round(p.sp.hull), sh: round(p.sp.sh) }); } } }
      }
      const dt = min(0.6, (now - (T.skyAt ?? now)) / 1000); T.skyAt = now; for (const s of seen) fight(T, s, sky(T, s), now, dt); if (T.sky_) for (const [s, K] of T.sky_) if (!seen.has(s)) { K.pir.length = 0; if (K.rocks.size === 0 && T.sky_.size > 60) T.sky_.delete(s); }
    }
  };
}
