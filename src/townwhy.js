// What each planet's for: the one thing you do there, what it gives you for good, the sunsuit, the bad nights on Hush and the things standing on worlds further out.
import { BITES, COOL, NIGHTS, flareAt, gazeAt, nightAt } from "../public/town/farplan.js";
import { HOLD_S, WIRE, inWire, siegeAt, siegeSpot } from "../public/town/quarplan.js";
import { CHAIN, COOL_MAX, EGG_MS, LEAP, PRESS, SUIT, WHY, day, giftSpot, guideAt, heaps, nests, sparks, stones, suited, GIFTS } from "../public/town/purpose.js";
import { FLARES, PORT_, SUNK, THUMPERS } from "../public/town/bigplan.js";
import { STARS, far, starOf, system } from "../public/town/galaxy.js";
import { byDim, byId, planetHeight } from "../public/town/planets.js";
import { boxesNear } from "../public/town/solid.js";
const { min, max, hypot, floor, random, sin, cos } = Math; void starOf;
const HUSH = 7, SOL = 40, own = (o, k) => Object.hasOwn(o, k);

export function makeWhy({ did = () => {}, send, emit, person, give, addCredits, addXp, progress, hurt, spawn, tell, dragon, cosmos, feed }) {
  const book = P => { const w = P.why ??= {}; w.n ??= {}; w.perk ??= {}; w.suit ??= {}; return w; }, mine = (T, p) => book(person(T, p.id)), say = (p, text) => send(p, { t: "toast", text }), pay = (T, p, n) => send(p, { t: "paid", credits: addCredits(p.id, n) });
  const has = (T, p, k) => Boolean(p && !p.bot && person(T, p.id).why?.perk?.[k]);
  const view = (T, p, more = {}) => { const w = mine(T, p); send(p, { t: "why", n: w.n, perk: w.perk, suit: w.suit, all: Boolean(w.all), scrap: w.scrap ?? 0, bites: w.bites ?? [], deep: w.deep ?? [], titan: w.titan ?? [], best: T.why?.leap ?? null, gifts: w.g ?? {}, ...more }); };
  /** One more done. When that's enough, the planet's thing is yours, and maybe a piece of the suit. */
  function done(T, p, id, n = 1, xp = 40) {
    const w = mine(T, p), W = WHY[id], was = w.n[id] ?? 0; w.n[id] = was + n; T.dirty = true; addXp(T, p, xp); progress(T, p, `why_${id}`); let won = null, piece = null; if (SUIT[id] && !w.suit[SUIT[id][0]]) { w.suit[SUIT[id][0]] = 1; piece = id; if (suited(w)) progress(T, p, "sunsuit"); }
    if (!w.perk[id] && w.n[id] >= W.goal) { w.perk[id] = 1; won = id; did(p, "planet", id, byId(id).name, { perk: W.perk }); pay(T, p, 200); addXp(T, p, 200); progress(T, p, "perks", Object.keys(w.perk).length, true); emit(T, { e: "say", text: `${p.name} finished ${W.title.toLowerCase()} on ${byId(id).name}` }); if (id === "cinder") dragon(T, p); } view(T, p, { did: id, won, piece });
  }
  const near = (p, q, r) => hypot(p.x - q[0], p.z - q[2]) < r && Math.abs(p.y - q[1]) < 9, wait = (p, k, ms) => { const L = p.whyT ??= new Map(), now = Date.now(); if ((L.get(k) ?? 0) > now) return true; L.set(k, now + ms); return false; };
  const roofed = p => boxesNear(p.x, p.z, 0.3).some(o => o.t === 0 && o.y0 > p.y + 1.6 && o.y0 < p.y + 26);

  function act(T, p, d) {
    const P = byDim(p.dim), now = Date.now(), w = mine(T, p); if (!P || p.dead) return; const i = floor(Number(d.i));
    switch (d.do) {
      case "leap": { const m = Number(d.d), [x, z] = [Number(d.x), Number(d.z)]; if (P.id !== "pebble" || !(m > 6 && m < 220) || !Number.isFinite(x + z) || Math.abs(hypot(p.x - x, p.z - z) - m) > 14 || wait(p, "leap", 1200)) return; const S = T.why ??= {}, best = S.leap?.[1] ?? 0; w.leap = max(w.leap ?? 0, m); if (m > best + 0.05) { S.leap = [p.name, Math.round(m * 10) / 10]; T.dirty = true; if (best) emit(T, { e: "say", text: `${p.name} jumped ${m.toFixed(1)} meters on Pebble. Nobody's gone further` }); } if (m >= LEAP) return done(T, p, "pebble", 1, w.n.pebble ? 5 : 60); return view(T, p, { leap: m }); }
      case "egg": { const q = nests()[i]; if (P.id !== "cinder" || !q || p.egg || !near(p, q, 5) || wait(p, "egg", 4000)) return; p.egg = now + EGG_MS; send(p, { t: "why", egg: EGG_MS }); if (spawn) for (let k = 0; k < 2; k++) spawn(T, "whelp", q[0] + sin(k * 3 + 1) * 12, q[2] + cos(k * 3 + 1) * 12, P.dim, "egg"); return; }
      case "hatch": { const [x, z] = guideAt(P); if (P.id !== "cinder" || !p.egg || hypot(p.x - x, p.z - z) > 6) return; p.egg = 0; send(p, { t: "why", egg: 0 }); give(T, p, { ember: 3, gold: 2 }); return done(T, p, "cinder", 1, 90); }
      case "song": { if (P.id !== "glimmer" || !near(p, stones()[0], 5) || wait(p, "song", 1500)) return; const n = min(8, 3 + (p.song?.lv ?? 0)); p.song = { seq: Array.from({ length: n }, () => floor(random() * 5)), at: 0, lv: p.song?.lv ?? 0 }; return send(p, { t: "why", song: p.song.seq }); }
      case "note": { const S = p.song; if (P.id !== "glimmer" || !S?.seq || !(i >= 0 && i < 5) || !near(p, stones()[i + 1], 5)) return; if (S.seq[S.at] !== i) { S.seq = null; S.lv = 0; return send(p, { t: "why", off: i }); } S.at++; if (S.at < S.seq.length) return send(p, { t: "why", note: i, left: S.seq.length - S.at }); const n = S.seq.length; S.seq = null; S.lv++; send(p, { t: "why", tune: n }); give(T, p, { crystal: n }); if ((w.songD ?? 0) !== day(now)) { w.songD = day(now); w.songs = 0; } if (w.songs < 6) { w.songs++; cosmos.gain(T, p, { glass: 1 }); } return done(T, p, "glimmer", 1, 20 + n * 6); }
      case "chain": { const n = floor(Number(d.n)); if (P.id !== "spore" || !(n >= CHAIN && n < 400) || wait(p, "chain", 5000)) return; w.chain = max(w.chain ?? 0, n); give(T, p, { herb: 2, slime: 2 }); return done(T, p, "spore", 1, 40); }
      case "heap": { const q = heaps()[i]; if (P.id !== "scrap" || !q || !near(p, q, 6) || wait(p, `heap${i}`, 90_000)) return; const n = 2 + floor(random() * 3); w.scrap = min(200, (w.scrap ?? 0) + n); T.dirty = true; addXp(T, p, 6); if (random() < 0.5) give(T, p, { iron: 2 }); return view(T, p, { heap: i, got: n }); }
      case "press": { const [x, z] = guideAt(P); if (P.id !== "scrap" || hypot(p.x - x, p.z - z) > 7 || wait(p, "press", 1500)) return; if ((w.scrap ?? 0) < PRESS) return say(p, `The machine wants ${PRESS} bits of scrap. You've got ${w.scrap ?? 0}.`); w.scrap -= PRESS; const n = random(); let out; if (n < 0.3) { const k = 40 + floor(random() * 90); pay(T, p, k); out = `${k} credits, slightly bent`; } else if (n < 0.55) { cosmos.gain(T, p, { glass: 2 }); out = "Two pieces of voidglass"; } else if (n < 0.8) { cosmos.gain(T, p, { dust: 25 }); out = "A jar of stardust"; } else if (n < 0.95) { give(T, p, { iron: 15, gold: 6 }); out = "A lot of good metal"; } else { pay(T, p, 400); out = "A solid gold hubcap. 400 credits"; } send(p, { t: "why", press: out }); return done(T, p, "scrap", 1, 30); }
      case "bite": { const b = BITES[i]; if (P.id !== "sugar" || !b || hypot(p.x - P.x - b[1], p.z - b[2]) > b[3] * 0.5 + 6 || wait(p, `bite${i}`, 20_000)) return; feed(T, p); p.munch = { k: i, until: now + 120_000 }; w.bites ??= []; const new_ = !w.bites.includes(i); if (new_) { w.bites.push(i); T.dirty = true; } send(p, { t: "why", buff: [b[4], 120_000], bite: i }); if (new_) return done(T, p, "sugar", 1, 25); return view(T, p); }
      case "spark": { const q = sparks()[i]; if (P.id !== "sol" || !q || !near(p, q, 5) || wait(p, `spark${i}`, 150_000)) return; give(T, p, { ember: 2 }); send(p, { t: "why", spark: i }); return done(T, p, "sol", 1, 25); }
      case "crate": { const N = siegeAt(now), q = siegeSpot(N.i); if (P.id !== "quar" || !N.on || N.n.id !== "drop" || N.t < 7 || p.crateI === N.i || !near(p, [P.x + q[0], planetHeight(P.x + q[0], q[1]), q[1]], 7)) return; p.crateI = N.i; const n = 50 + floor(random() * 70); pay(T, p, n); give(T, p, { iron: 6 + floor(random() * 8), gold: 1 + floor(random() * 4), ember: 2 }); p.hp = 100; tell(T, p); addXp(T, p, 40); progress(T, p, "drops"); return send(p, { t: "why", crate: N.i, loot: `${n} credits, good metal and a clean bandage` }); }
      case "patch": { const o = PORT_.S.find(q => q[0] === "heal"); if (P.id !== "port" || !near(p, [P.x + o[1], planetHeight(P.x + o[1], o[2]), o[2]], 12) || wait(p, "patch", 4000)) return; if (p.hp >= 100) return say(p, "Nothing wrong with you. Off you go."); p.hp = 100; tell(T, p); return say(p, "Good as new."); }
      case "thump": { const q = THUMPERS[i]; if (P.id !== "dune" || !q || !near(p, [P.x + q[0], planetHeight(P.x + q[0], q[1]), q[1]], 7)) return; if (wait(p, "thump", 9000)) return; let best = null, bd = 420; for (const m of T.mobs) if (m.dim === P.dim && m.st === 10 && m.k !== "oldmother") { const d = hypot(m.x - p.x, m.z - p.z) + (m.k === "goldworm" ? 160 : 0); if (d < bd) { bd = d; best = m; } } emit(T, { e: "thump", i, d: P.dim }); if (!best) return say(p, "Nothing's listening. Give it a minute."); const a = random() * 6.283, r = q[2] + 7; setTimeout(() => { if (best.st !== 10) return; const x = P.x + q[0] + sin(a) * r, z = q[1] + cos(a) * r; Object.assign(best, { x, z, y: planetHeight(x, z), st: 11, hit: Date.now() + 1500, on: p.id, yaw: a }); emit(T, { e: "warn", x, y: best.y, z, r: 7, ms: 1500, d: P.dim }); }, 2600); return; }
      case "power": case "flare": { const deep = d.do === "power", L = deep ? SUNK : FLARES, id = deep ? "deep" : "titan", q = L[i]; if (P.id !== id || !q || !near(p, [P.x + q[0], planetHeight(P.x + q[0], q[1]), q[1]], deep ? 9 : 7)) return; const S = w[id] ??= []; if (S.includes(i)) return; S.push(i); emit(T, { e: d.do, i, d: P.dim, by: p.name }); if (S.length >= L.length && w.perk[id]) w[id] = []; give(T, p, deep ? { crystal: 3, gold: 2 } : { iron: 6, gold: 2 }); return done(T, p, id, 1, 70); }
      case "gift": return gift(T, p, P, now); default:
    }
  }
  /** The one useful thing on a world nobody lives on. Once a day on each. */
  function gift(T, p, P, now) {
    const G = P.wild && GIFTS[P.biome], w = mine(T, p); if (!G || !near(p, giftSpot(P), 7) || wait(p, "gift", 1200)) return; w.g ??= {}; if (w.g[P.id] === day(now)) return say(p, "Once a day. Come back tomorrow, or find another one."); let out = "", stay = false; const r = random;
    if (P.biome === "meadow") { feed(T, p); p.hp = 100; p.munch = { k: 0, until: now + 240_000 }; send(p, { t: "why", buff: ["You heal faster", 240_000] }); out = "Cheese and pickle. Somebody knew you were coming"; }
    else if (P.biome === "dunes") { const n = 60 + floor(r() * 120); pay(T, p, n); give(T, p, { gold: 3 + floor(r() * 5) }); out = `${n} credits, and some of it's gold`; }
    else if (P.biome === "frost") { const n = 14 + floor(r() * 16); cosmos.gain(T, p, { dust: n }); out = "They said thank you, gave you a jar of stardust and walked off north"; }
    else if (P.biome === "scorch") { const n = cosmos.melt(T, p, "slag", 6); if (n) { cosmos.gain(T, p, { glass: 2 }); out = "Two pieces of voidglass, still hot"; } else { stay = true; out = "It wants 6 star slag. You can dig some up right here"; } }
    else if (P.biome === "mire") { send(p, { t: "why", buff: ["You run faster", 300_000] }); setTimeout(() => send(p, { t: "why", buff: ["You jump higher", 300_000] }), 50); out = "Tastes like pennies. Your legs feel amazing"; }
    else if (P.biome === "prism") { cosmos.free(T, p); out = "Your ship's humming. The next jump's on the house"; }
    else if (P.biome === "husk") { const c = cosmos.wrecks(T, p); let best = null; for (let t = 0; t < 500 && !best; t++) { const s = 1 + floor(r() * (STARS - 1)); if (far(P.s, s) < 260 && system(s).wreck && !c.includes(s)) best = s; } out = best ? `It said "${system(best).name}", over and over. There's a wreck there` : "Just static today"; cosmos.gain(T, p, { dust: 8 }); }
    else if (P.biome === "myco") { addXp(T, p, 180); out = "You dreamed the whole thing again, and got better at it"; }
    else if (P.biome === "atoll") { pay(T, p, 90); give(T, p, { crystal: 3 }); out = "A pearl the size of a plum. The station takes it off your hands for 90"; }
    else { const win = r() < 0.5; cosmos.double(T, p, win); out = win ? "It doubled your stardust" : "It took half your stardust. It's still smiling"; }
    if (!stay) { const L = Object.keys(w.g); if (L.length > 120) delete w.g[L[0]]; w.g[P.id] = day(now); T.dirty = true; progress(T, p, "gifts"); addXp(T, p, 20); } view(T, p, { gift: out });
  }

  // ----- the bad nights -----
  const SENT = { march: [["risen", 3], ["sheet", 2]], siren: [["hollowhound", 2], ["stray", 2]], dark: [["doll", 1]], guests: [["meatghost", 1]] };
  function hush(T, now) {
    const L = [...T.players.values()].filter(p => p.dim === HUSH), S = T.hush ??= { i: -1, on: false }; if (!L.length) { if (S.on) { clear(T); S.on = false; } return; } const N = nightAt(now);
    if (N.on && !S.on) { S.on = true; S.i = N.i; S.in = new Set(L.filter(p => !p.dead).map(p => p.id)); S.sent = 0; }
    if (!N.on && S.on) { S.on = false; clear(T); for (const p of L) if (S.in.has(p.id) && !p.dead) { pay(T, p, 35); give(T, p, { void: 1 }); progress(T, p, "nights"); done(T, p, "hush", 1, 60); } }
    if (!N.on) return; for (const p of L) if (p.dead) S.in.delete(p.id); const id = N.n.id, alive = L.filter(p => !p.dead && !p.god);
    if (SENT[id] && S.sent < 2 && N.t > 4 + S.sent * 20) { S.sent++; for (const p of alive.slice(0, 8)) for (const [k, n] of SENT[id]) for (let i = 0; i < n; i++) { const a = random() * 6.28, r = 24 + random() * 14; spawn(T, k, p.x + sin(a) * r, p.z + cos(a) * r, HUSH, "night"); } }
    if (id === "still") { const g = gazeAt(N.t); for (const p of alive) { const s = p.seen_; if (g === 2 && s && !roofed(p) && hypot(p.x - s[0], p.z - s[1]) > 0.55 && now > (p.safe ?? 0)) { hurt(T, p, 13, null, "the eye"); send(p, { t: "why", seen: 1 }); } p.seen_ = g === 2 ? [p.x, p.z] : null; } }
    if (id === "rain" && N.t > 6) for (const p of alive) if (!roofed(p) && p.y > planetHeight(p.x, p.z) - 1.5) hurt(T, p, 3.5, null, "the rain");
    if (id === "fair") { const F = byId("hush"); for (const p of alive) if (hypot(p.x - F.x + 205, p.z + 130) < 60 && !wait(p, "fair", 9000)) { pay(T, p, 8); } }
  }
  // ----- what comes out of the city on Quarantine -----
  const DEAD = { horde: [["zed", 3], ["zold", 2], ["zsol", 1], ["zcrawl", 1]], drop: [["zed", 3], ["zhaz", 1]], fast: [["zcop", 3], ["zsol", 1]], radio: [["zed", 2], ["zcop", 1], ["zcrawl", 1]], dark: [["zcrawl", 3], ["zold", 2]], big: [["zed", 2]] }, GAP = { horde: 9, drop: 16, fast: 11, radio: 14, dark: 12, big: 18 };
  function quar(T, now, dt) {
    const L = [...T.players.values()].filter(p => p.dim === WIRE.dim && !p.bot), S = T.siege ??= { on: false }; if (!L.length) { if (S.on) { clear(T, "siege"); S.on = false; } return; } const N = siegeAt(now), id = N.n.id;
    if (N.on && !S.on) { S.on = true; S.in = new Map(L.filter(p => !p.dead).map(p => [p.id, 0])); S.next = N.t + 3; S.big = false; S.held = 0; S.saved = false; }
    if (!N.on && S.on) { S.on = false; clear(T, "siege"); for (const p of L) if (!p.dead && (S.in.get(p.id) ?? 0) > 20) { pay(T, p, 45); give(T, p, { iron: 3 }); progress(T, p, "sieges"); done(T, p, "quar", 1, 70); } }
    if (!N.on) return; const out = []; for (const p of L) { if (p.dead) { S.in.delete(p.id); continue; } if (inWire(p.x, p.z)) continue; if (S.in.has(p.id)) S.in.set(p.id, S.in.get(p.id) + dt); else if (N.t < 25) S.in.set(p.id, 0); if (!p.god) out.push(p); }
    const P = byId("quar"), room = () => T.mobs.filter(m => m.brought === "siege" && m.st !== 3).length < min(34, 12 + out.length * 9), put = (k, x, z) => { if (room() && !inWire(x, z, WIRE.r + 5)) spawn(T, k, x, z, WIRE.dim, "siege"); };
    if (N.t > S.next) { S.next = N.t + GAP[id]; for (const p of out.slice(0, 6)) { const a0 = random() * 6.283; for (const [k, n] of DEAD[id]) for (let i = 0; i < n; i++) { const a = a0 + (random() - 0.5) * 2.2, r = 26 + random() * 16; put(k, p.x + sin(a) * r, p.z + cos(a) * r); } } if (["drop", "radio"].includes(id) && out.length) { const [u, v] = siegeSpot(N.i); for (let i = 0; i < 3; i++) put("zed", P.x + u + (random() - 0.5) * 20, v + (random() - 0.5) * 20); } }
    if (id === "big" && !S.big && out.length) { S.big = true; const p = out[floor(random() * out.length)], a = random() * 6.283; spawn(T, "zbig", p.x + sin(a) * 36, p.z + cos(a) * 36, WIRE.dim, "siege"); }
    if (id === "radio" && !S.saved) { const [u, v] = siegeSpot(N.i), here = out.filter(p => hypot(p.x - P.x - u, p.z - v) < 8); if (here.length) { S.held += dt; const k = min(1, S.held / HOLD_S); for (const p of here) send(p, { t: "why", hold: Math.round(k * 100) / 100 }); if (k >= 1) { S.saved = true; for (const p of here) { pay(T, p, 80); addXp(T, p, 60); progress(T, p, "rescues"); } emit(T, { e: "say", text: `${here.map(p => p.name).slice(0, 3).join(" and ")} got somebody out of Quarantine` }); } } }
  }
  const clear = (T, tag = "night") => { for (let i = T.mobs.length; i--;) if (T.mobs[i].brought === tag) T.mobs.splice(i, 1); };
  // ----- standing on the sun -----
  function sun(T, now, dt) {
    const L = [...T.players.values()].filter(p => p.dim === SOL && !p.dead && !p.bot); if (!L.length) return; const P = byId("sol"), f = flareAt(now); for (const p of L) { const cold = COOL.some(([u, v]) => hypot(p.x - P.x - u, p.z - v) < 5); p.cool ??= COOL_MAX; p.cool = cold ? min(COOL_MAX, p.cool + 22 * dt) : max(0, p.cool - (f === 2 ? 14 : 1.15) * dt); if (p.cool <= 0 && now > (p.safe ?? 0)) hurt(T, p, 7 * dt, null, "the sun"); if (now - (p.coolAt ?? 0) > 900) { p.coolAt = now; send(p, { t: "why", cool: Math.round(p.cool) }); } }
  }
  return {
    act, view, has, done, suited: (T, p) => suited(person(T, p.id).why), book: P => book(P),
    /** What a planet does to you while you're on it. Called about twice a second. */
    tick(T, now, dt) {
      hush(T, now); quar(T, now, dt); sun(T, now, dt); for (const p of T.players.values()) { if (p.egg && (now > p.egg || p.dead || p.dim !== 4)) { p.egg = 0; send(p, { t: "why", egg: 0, cold: 1 }); } if (p.dim !== SOL) p.cool = undefined; if (p.munch) { if (now > p.munch.until) p.munch = null; else if (BITES[p.munch.k]?.[4] === "You heal faster" && !p.dead && p.hp < 100 && now - (p.hurt || 0) > 1500) { p.hp = min(100, p.hp + 4 * dt); tell(T, p); } } }
      if (T.mobs.length) for (let i = T.mobs.length; i--;) { const m = T.mobs[i]; if (m.brought === "egg" && now > m.until) T.mobs.splice(i, 1); }
    },
    command(T, p, text, rank) { const m = /^\/(sunsuit|perks|night|siege)(?:\s+(\w+))?$/i.exec(text); if (!m || rank < 3) return false; const w = mine(T, p); if (m[1].toLowerCase() === "sunsuit") { w.all = !w.all; T.dirty = true; view(T, p); say(p, w.all ? "Suited up. The sun's all yours." : "Suit's back in the closet."); } else if (m[1].toLowerCase() === "perks") { const on = Object.keys(w.perk).length < Object.keys(WHY).length; for (const k of Object.keys(WHY)) if (on) w.perk[k] = 1; else delete w.perk[k]; T.dirty = true; view(T, p); say(p, on ? "You've got every one." : "All put back."); } else if (m[1].toLowerCase() === "siege") say(p, siegeAt(Date.now()).on ? siegeAt(Date.now()).n.name : `Quiet for another ${Math.ceil(siegeAt(Date.now()).next)} seconds.`); else say(p, `${NIGHTS.map(n => n.name).join(", ")}. Right now: ${nightAt(Date.now()).on ? nightAt(Date.now()).n.name : "nothing"}.`); return true; }
  };
}
void own;
