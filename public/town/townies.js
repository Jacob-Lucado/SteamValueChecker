// The people who live here. Everybody has somewhere to be: they find their own way round, sit on the benches, stop to talk, take calls,
// queue at the carts and dance by the stage. Where they are comes from the clock, so everyone playing sees the same person in the same spot.
// What happens to them after that (somebody in the way, a bang, a car) is up to them, and then they go back to what they were doing.
import * as T from "/activity/three-0.187-full.js";
import { sound } from "./kit.js";
import { height, I } from "./land.js";
import { groundAt, push } from "./solid.js";
import { Person, bodySoon } from "./folk.js";
import { footMap } from "./waypaths.js";
import { flop, gaze } from "./flop.js";
import { CITY } from "./undercity.js";
import { COLORS, DEFAULT_LOOK, KINDS } from "./wear.js";
const { sin, cos, hypot, atan2, min, max, floor, abs, random, PI } = Math, TAU = PI * 2;
/** Where people live: middle, how far they roam, how many groups of them, and the floor if it's underground. */
export const QUARTERS = [{ id: "plaza", x: 0, z: 10, r: 62, n: 15 }, { id: "neon", x: 226, z: 24, r: 64, n: 13 }, { id: "uptown", x: 632, z: -215, r: 54, n: 12 }, { id: "boardwalk", x: -70, z: 340, r: 52, n: 9 }, { id: "city", x: CITY.x, z: CITY.z, r: 44, n: 10, y: CITY.y }];
const HUE = ["#e8413c", "#3a7bf0", "#ffcf33", "#3fae5a", "#8a5cf0", "#f7f7f4", "#25c2b0", "#ff8a2b", "#ff6fae"], NAMES = ["Nell", "Arlo", "Bea", "Cass", "Dov", "Etta", "Finn", "Gigi", "Hank", "Iris", "Jude", "Kit", "Lou", "Mabel", "Ned", "Opal", "Pete", "Quinn", "Remy", "Saul", "Tess", "Uma", "Vic", "Wren", "Abel", "Birdie", "Cole", "Dot", "Ezra", "Faye", "Gus", "Hattie", "Ivan", "Joss", "Kaya", "Leo", "Mina", "Nico", "Olive", "Perry", "Rae", "Sid", "Thea", "Ugo", "Vera", "Walt", "Yara", "Zeke"];
const SAY = {
  any: ["Nice day for it.", "Have you tried the pizza on the corner?", "I heard there's a train under Neon Heights.", "Mind the traffic.", "You've got a good face for this town.", "Somebody told me a dragon lives under that temple. Sure.", "My cousin moved to the backwards place. Says the rent's great.", "That mountain's further away than it looks.", "Dex tried to sell me a tugboat.", "If you see a floating coin, it's mine. Kidding. Unless.", "I've lived here my whole life. All three days of it.", "Did you know there's a city under here? A whole city."],
  plaza: ["Nothing bad ever happens in the plaza. That's the rule.", "I could sit by this fountain all day. I have, actually."], neon: ["I only came for one drink. That was Tuesday.", "The sign's been buzzing since I moved in."], uptown: ["I've got a meeting. I've always got a meeting.", "Rent's fine if you don't look at it."], boardwalk: ["Seagull took my lunch. Respect.", "The wheel's best at sunset."], city: ["No weather down here. That's the dream.", "You get used to the ceiling."],
  hurt: ["Hey! Watch it!", "Ow. I'm fine. I'm fine.", "I've had worse landings.", "Did anybody see that?", "My good shirt!", "That's going in my diary."], night: ["Something's not right tonight."]
}, FLED = ["What was THAT?", "Nope. Nope nope nope.", "Run!", "Not again!"];
const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, wrap = a => atan2(sin(a), cos(a));

export function makeTownies({ scene, me, X, F, rides, people, places, phone, real, flip, tag, place, chatLine }) {
  const roads = I.roads.filter(r => r.k === "road"), towns = QUARTERS.map((q, i) => ({ ...q, i, map: null, crews: null, todo: null })), bodies = []; let madeAt = 0, frights = [], clock = 0;
  const lookFor = k => { const p = (L, a) => L[(a * 7919 + 13) % L.length]; return { ...DEFAULT_LOOK, frame: k % 2 ? "b" : "a", tall: 0.92 + (k * 37 % 10) * 0.018, skin: p(COLORS.skin.slice(0, 9), k), hair: p(KINDS.hair.list.filter(h => h !== "none"), k * 3 + 1), hairColor: p(COLORS.hairColor, k + 2), shirt: p(KINDS.shirt.list, k * 5 + 2), shirtColor: p(HUE, k * 3), pants: p(KINDS.pants.list, k + 4), pantsColor: p(["#3b4a6b", "#2b2f45", "#6a5a48", "#4a6a5a", "#8a5a34"], k), hat: k % 3 ? "none" : p(["cap", "beanie", "bucket", "beret", "straw"], k), hatColor: p(HUE, k + 5), suit: "none", pet: "none" }; };
  // ----- drawing a map of each quarter, a bit at a time, then giving everybody a round to walk -----
  function chart(q) {
    const floor_ = (x, z) => q.y ?? height(x, z), near = roads.map(r => r.p.filter(([x, z]) => hypot(x - q.x, z - q.z) < q.r + 12)).filter(p => p.length), onRoad = (x, z) => near.some(p => p.some(([a, b]) => hypot(a - x, b - z) < 4.6));
    q.map = footMap(q.x, q.z, q.r, (x, z) => { const b = floor_(x, z), y = groundAt(x, z, b + 1.1, 0.25); if (q.y === undefined && y < 0.5 || abs(y - b) > 2.6) return null; const p = { x, z }; push(p, y, 0.42, 1.7); return hypot(p.x - x, p.z - z) > 0.14 ? null : y; }, (x, z) => (q.y === undefined && onRoad(x, z) ? 14 : 0));
  }
  /** Everywhere worth stopping: benches to sit on, counters to lean at, things to look at. do: what they do there. */
  function stops(q) {
    const L = [], live = places.live, inn = o => hypot(o.x - q.x, o.z - q.z) < q.r - 3 && (q.y === undefined ? o.y > height(o.x, o.z) - 3 : abs(o.y - q.y) < 4), put = (o, x, z, yaw, act, more = {}) => { const k = q.map.near(x, z, 3); if (k >= 0 && !L.some(s => hypot(s.x - x, s.z - z) < 0.9)) L.push({ k, x, z, yaw, act, ...more }); };
    for (const o of live.bench ?? []) if (inn(o)) { const yaw = o.q * PI / 2, s = o.s ?? 1; put(o, o.x - sin(yaw) * 1.05, o.z - cos(yaw) * 1.05, yaw, "sit", { seat: [o.x, o.y + 0.5 * s - 0.5, o.z], wide: [cos(yaw) * 0.48, -sin(yaw) * 0.48] }); }
    for (const k of ["stall", "foodcart", "icecream", "kiosk", "vending", "bar"]) for (const o of live[k] ?? []) if (inn(o)) { const yaw = o.q * PI / 2, d = k === "vending" ? 1.1 : 2; put(o, o.x - sin(yaw) * d, o.z - cos(yaw) * d, yaw + PI, k === "vending" ? "press" : "order"); }
    for (const k of ["fountain", "statue", "poster", "billboard", "raceboard", "carousel", "xmastree", "holo"]) for (const o of live[k] ?? []) if (inn(o)) { const R = { fountain: 5.6, carousel: 7, billboard: 5, xmastree: 5 }[k] ?? 2.4; for (let i = 0; i < (R > 4 ? 6 : 2); i++) { const a = i / (R > 4 ? 6 : 2) * TAU + 0.5; put(o, o.x + sin(a) * R, o.z + cos(a) * R, a, k === "fountain" && i % 2 ? "phone" : "gawk"); } }
    for (const o of live.stage ?? []) if (inn(o)) { const yaw = o.q * PI / 2; for (let i = 0; i < 6; i++) { const a = (i % 3 - 1) * 2.4, d = 11 + floor(i / 3) * 2.6; put(o, o.x - sin(yaw) * d + cos(yaw) * a, o.z - cos(yaw) * d - sin(yaw) * a, yaw + PI, "dance"); } }
    for (const o of live.lamp ?? []) if (inn(o)) put(o, o.x + 0.9, o.z + 0.4, atan2(-(q.x - o.x), -(q.z - o.z)), "phone"); const r = rng(q.i * 97 + 41); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (q.r - 8), x = q.x + sin(a) * d, z = q.z + cos(a) * d; const k = q.map.near(x, z, 2); if (k >= 0) { const [u, v] = q.map.at(k); put(null, u, v, r() * TAU, ["chat", "chat", "gawk", "phone", "wait", "rest", "rest", "gym", "fix"][floor(r() * 9)]); } } return L;
  }
  function settle(q) {
    const r = rng(q.i * 7331 + 17), S = stops(q), deck = S.map((_, i) => i).map(i => [r(), i]).sort((a, b) => a[0] - b[0]).map(v => v[1]), by = act => deck.filter(i => (act === "sit") === (S[i].act === "sit")); const sits = by("sit"), rest = by("other"); q.todo = []; q.crews = [];
    for (let c = 0; c < q.n; c++) { const L = [], jog = c % 7 === 5, want = jog ? 6 : 4 + floor(r() * 3); for (let i = 0; i < want; i++) { const from = i % 3 === 1 && sits.length ? sits : rest; if (from.length) L.push(S[from.pop()]); } if (L.length < 2) break; const crew = { L, jog, two: !jog && r() < 0.42, legs: [], v: jog ? 3.7 : 1.25 + r() * 0.4, stay: L.map(s => (jog ? 3 : s.act === "sit" ? 26 + r() * 30 : 12 + r() * 20)), at: r() * 400, n: q.i * 20 + c }; q.todo.push(crew); }
  }
  function plot(q) { // one stretch of somebody's round
    const c = q.todo[0]; if (!c) { q.todo = null; return; } const i = c.legs.length, p = q.map.path(c.L[i].k, c.L[(i + 1) % c.L.length].k); if (!p) { c.L.splice((i + 1) % c.L.length, 1); c.legs.length = 0; if (c.L.length < 2) q.todo.shift(); return; }
    const S = [0]; for (let j = 1; j < p.length; j++) S.push(S[j - 1] + hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1])); c.legs.push({ p, S, len: S.at(-1) }); if (c.legs.length < c.L.length) return; c.round = c.legs.reduce((a, l, k) => a + l.len / c.v + c.stay[k], 0); q.todo.shift(); q.crews.push(c); for (let m = 0; m < (c.two ? 2 : 1); m++) bodies.push({ q, c, m, k: c.n * 2 + m, name: NAMES[(c.n * 2 + m) % NAMES.length], b: null, tag: null, s: {}, x: 0, y: 0, z: 0, yaw: 0, set: false, mood: null, till: 0, ox: 0, oz: 0, talk: 0 });
  }
  /** Where a crew should be right now: standing at stop i for u seconds, or part way along the walk to the next one. */
  function due(c, now) { let t = (now / 1000 + c.at) % c.round; for (let i = 0; i < c.L.length; i++) { if (t < c.stay[i]) return { i, u: t, left: c.stay[i] - t }; t -= c.stay[i]; const l = c.legs[i], d = l.len / c.v; if (t < d) { const s = t * c.v; let j = 1; while (j < l.S.length - 1 && l.S[j] < s) j++; const k = min(1, max(0, (s - l.S[j - 1]) / (l.S[j] - l.S[j - 1] || 1))), [ax, az] = l.p[j - 1], [bx, bz] = l.p[j], n = hypot(bx - ax, bz - az) || 1; return { i, go: c.v, x: ax + (bx - ax) * k, z: az + (bz - az) * k, dx: (bx - ax) / n, dz: (bz - az) / n }; } t -= d; } return { i: 0, u: 0, left: 1 }; }

  const say = (p, L) => { const t = L[floor(random() * L.length)]; chatLine(p.name, t); p.talk = 2.4; };
  /** Knocks somebody over. */
  function over(p, vx, vy, vz, loud = true) { if (p.f || !p.b) return; p.b.mover.now = null; p.f = flop(() => F.phys, p.b, new T.Vector3(vx, vy, vz), { secs: 1.5 + random() * 1.2 }); p.mood = p.f ? "over" : "daze"; p.till = real() + 1800; sound.play("harsh_thud", 0.55, { at: p, far: 50 }); if (loud) setTimeout(() => { if (p.b && p.d < 30) say(p, SAY.hurt); }, 2600); for (const o of bodies) if (o !== p && o.b && o.d < 60 && !o.f && hypot(o.x - p.x, o.z - p.z) < 9) { o.stare = { p, till: real() + 4500 }; } }
  function fright(x, z, r, hard = 0) { frights.push([x, z, r, hard]); }

  function act(p, w, now, dt) { // what they're doing with themselves
    const c = p.c, s = c.L[w.i], turn = floor(now / 3600) + c.n, mine = turn % 2 === p.m, st = { pose: "idle", go: 0 };
    if (w.go) return { pose: "move", go: w.go }; const T0 = w.u, late = w.left; if (s.act === "sit") { if (T0 < 1.25) return { pose: "sitdown", clip: "Sitting_Enter", once: true }; if (late < 0.95) return { pose: "situp", clip: "Sitting_Exit", once: true }; if (c.two && mine) { p.talk = max(p.talk, 0.3); return { pose: "sit", clip: "Sitting_Talking_Loop" }; } return { pose: "sit", clip: "Sitting_Idle_Loop" }; }
    if (X.dancing) return { pose: ["street", "sidestep", "lowdown", "twist", "sweep", "shuffle", "afterparty", "change"][(p.k + floor(now / 16000)) % 8] };
    if (c.two) { if (mine) { p.talk = max(p.talk, 0.3); return { ...st, pose: "talking", clip: "Idle_Talking_Loop" }; } return turn % 7 === 3 ? { pose: "nod", clip: "Yes" } : turn % 5 === 1 ? { pose: "laugh" } : turn % 11 === 4 ? { pose: "shrug" } : turn % 6 === 2 ? { pose: "proud" } : { pose: "listen", clip: "Idle_FoldArms_Loop" }; }
    switch (s.act) { case "phone": return { pose: "call", clip: "Idle_TalkingPhone_Loop" }; case "press": return T0 % 7 < 2 ? { pose: "press", clip: "Interact" } : T0 % 7 > 4 ? { pose: "drink" } : st; case "order": return T0 < 4 ? { pose: "order", clip: "Idle_Talking_Loop" } : T0 % 5 < 2.2 ? { pose: "drink" } : st; case "dance": return { pose: ["street", "clap", "easy", "pump", "change", "cheer", "afterparty", "lowdown"][(p.k + floor(now / 16000)) % 8] }; case "rest": return T0 < 1 ? { pose: "sitfloor", clip: "kk_Sit_Floor_Down", once: true } : late < 1.1 ? { pose: "upfloor", clip: "kk_Sit_Floor_StandUp", once: true } : { pose: "onfloor", clip: "kk_Sit_Floor_Idle" }; case "gym": return { pose: ["pushups", "situps", "jacks", "puffed"][floor(T0 / 6 + p.k) % 4] }; case "fix": return T0 % 12 > 9.5 ? { pose: "inspect" } : { pose: "fixing", clip: ["kk_Working_A", "kk_Working_B", "kk_Working_C"][p.k % 3] }; case "gawk": return T0 % 13 > 10.5 ? { pose: ["point", "think", "clap"][p.k % 3] } : { pose: "arms", clip: "Idle_FoldArms_Loop" }; case "wait": return T0 % 17 > 14 ? { pose: ["think", "shrug", "fedup"][floor(T0 / 17 + p.k) % 3] } : T0 % 17 > 8 ? { pose: "lookout" } : st; default: return c.jog ? { pose: "puffed" } : st; }
  }
  function live(p, dt, now) {
    const c = p.c, w = due(c, now), s = c.L[w.i], q = p.q; let tx, tz, ty = null, yaw, sit = false;
    if (w.go) { const side = c.two ? (p.m ? 0.48 : -0.48) : 0.35; tx = w.x - w.dz * side; tz = w.z + w.dx * side; yaw = atan2(-w.dx, -w.dz); }
    else { const u = p.m ? 1 : -1; if (s.act === "sit") { const e = c.two ? u : 0; tx = s.seat[0] + s.wide[0] * e; tz = s.seat[2] + s.wide[1] * e; ty = s.seat[1]; yaw = s.yaw; sit = true; } else if (c.two) { tx = s.x + cos(s.yaw) * 0.62 * u; tz = s.z - sin(s.yaw) * 0.62 * u; yaw = atan2(-(s.x - tx), -(s.z - tz)); } else { tx = s.x; tz = s.z; yaw = s.yaw; } }
    if (!p.set || hypot(tx - p.x, tz - p.z) > 34) { p.x = tx; p.z = tz; p.yaw = yaw; p.set = true; p.y = ty ?? groundAt(tx, tz, (q.y ?? height(tx, tz)) + 1.1, 0.25); p.f?.stop(); p.f = null; p.mood = null; }
    const b = p.b, base = q.y ?? height(p.x, p.z);
    // flat on their back, or getting up
    if (p.f) { p.f.step(dt); Object.assign(p, { x: p.f.at.x, y: p.f.at.y, z: p.f.at.z }); if (p.f.phase === "up") { p.yaw = p.f.yaw; b.root.position.set(p.x, p.y, p.z); b.root.rotation.set(0, p.yaw, 0); b.update(dt, { pose: "getup", clip: "LayToIdle", once: true }); p.f.blend(); } if (!p.f.phase) { p.f = null; p.mood = "dust"; p.till = now + 1300; } return; }
    if (p.mood && now > p.till) p.mood = null; let st = null, v = 0; const dx0 = p.x - me.x, dz0 = p.z - me.z, dm = hypot(dx0, dz0), face = dm < 6.5 && abs(me.y - p.y) < 3 && me.mode !== "ride";
    if (p.mood === "daze") st = { pose: "down" }; else if (p.mood === "dust") st = { pose: "dust", clip: "md_REACT_STAGGER_RECOVERY", once: true };
    else if (p.mood === "run") { v = 5.2; p.yaw += wrap(p.away - p.yaw) * min(1, dt * 7); if (now > p.till - 1500) { v = 0; st = { pose: "nervous", go: 0 }; } }
    else if (p.mood === "chat") { st = { pose: "talking", clip: "Idle_Talking_Loop" }; p.yaw += wrap(atan2(-(me.x - p.x), -(me.z - p.z)) - p.yaw) * min(1, dt * 6); if (p.talk <= 0) st = { pose: "idle", go: 0 }; }
    else { // off to wherever the clock says
      const ex = tx - p.x, ez = tz - p.z, d = hypot(ex, ez), settled = d < (p.there ? 0.4 : 0.09); p.there = settled;
      if (settled) { const k = min(1, dt * 8); p.x += ex * k; p.z += ez * k; p.yaw += wrap(yaw - p.yaw) * min(1, dt * 7); st = act(p, w, now, dt); if (w.go) { v = 0; st.go = w.go; } }
      else { v = min(c.jog ? 5 : 3.1, (w.go ?? 0) + 0.5 + d * 0.9); let a = atan2(-ex, -ez); if (d < 1.2 && !w.go) v = min(v, 0.7 + d); p.yaw += wrap(a - p.yaw) * min(1, dt * 9); }
    }
    if (v > 0) {
      let nx = p.x - sin(p.yaw) * v * dt, nz = p.z - cos(p.yaw) * v * dt; const o = { x: nx, z: nz }; if (!sit || hypot(tx - nx, tz - nz) > 1.4) push(o, p.y, 0.32, 1.6); const got = hypot(o.x - p.x, o.z - p.z); p.stuck = got < v * dt * 0.3 ? (p.stuck ?? 0) + dt : 0; if (p.stuck > 1.6) { p.stuck = 0; const k = q.map.near(p.x, p.z, 5); if (k >= 0 && p.mood !== "run") { const P = q.map.path(k, q.map.near(tx, tz, 4)); if (P?.[1]) { o.x += (P[1][0] - o.x) * 0.2; o.z += (P[1][1] - o.z) * 0.2; } } p.yaw += 1.2; } p.x = o.x; p.z = o.z; st ??= { pose: "move", go: max(0.6, got / dt) };
    }
    // a step to the side for whoever's coming the other way
    let sx = 0, sz = 0; if (st.pose === "move" || p.there && w.go) { const fx = -sin(p.yaw), fz = -cos(p.yaw), dodge = (x, z, y) => { const ax = x - p.x, az = z - p.z, f = ax * fx + az * fz, l = ax * fz - az * fx; if (f > -0.3 && f < 2.4 && abs(l) < 0.95 && abs(y - p.y) < 2) { const k = (0.95 - abs(l)) * (1 - max(0, f) / 2.4) * (l > 0 ? -1 : 1); sx += fz * k * 1.3; sz += -fx * k * 1.3; } }; dodge(me.x, me.z, me.y); for (const o of bodies) if (o !== p && o.b?.root.visible && o.c !== c && !o.f) dodge(o.x, o.z, o.y); }
    { const k = min(1, dt * 4); p.ox += (sx - p.ox) * k; p.oz += (sz - p.oz) * k; }
    const X_ = p.x + p.ox, Z_ = p.z + p.oz, gy = sit && p.there ? ty : groundAt(X_, Z_, max(p.y, base) + 0.9, 0.2); p.y = abs(gy - p.y) > 2.5 ? gy : p.y + (gy - p.y) * min(1, dt * 12); b.root.position.set(X_, p.y, Z_); b.root.rotation.set(0, p.yaw, 0);
    // a wave for somebody new
    if (face && dm < 4.5 && !p.waved && !p.mood && p.there && !sit && !w.go) { p.waved = now + 70_000; p.hi = 1.6; } if (p.waved && now > p.waved) p.waved = 0; if (p.hi > 0) { p.hi -= dt; st = { pose: "wave" }; } if (p.talk > 0) { p.talk -= dt; b.talk = max(b.talk, 0.15); } b.update(dt, st);
    const L = p.stare && now < p.stare.till ? p.stare.p : face ? me : null; if (L) gaze(b, p.s, L.x, (L.y ?? p.y) + (L === me ? 1.45 : 0.4), L.z, dt); else gaze(b, p.s, 0, 0, 0, dt, false);
    // cars don't always stop
    for (const r of rides) { if (!r.by || r.off || r.gone) continue; const ax = p.x - r.x, az = p.z - r.z, d = hypot(ax, az); if (d > 13 || abs(r.y - p.y) > 2.5) continue; const vx = r.vx ?? ((r.x - (r.lx0 ?? r.x)) / max(dt, 0.004)), vz = r.vz ?? ((r.z - (r.lz0 ?? r.z)) / max(dt, 0.004)), sp = hypot(vx, vz); if (sp < 4.5) continue; if (d < 1.9) { over(p, vx * 0.75 + ax / d * 2, 3 + sp * 0.22, vz * 0.75 + az / d * 2); break; } const toward = (ax * vx + az * vz) / (d * sp), side = az * vx - ax * vz > 0 ? 1 : -1; if (toward > 0.86 && d < 3.5 + sp * 0.45 && p.mood !== "run") { p.away = atan2(vz * side, -vx * side); p.mood = "run"; p.till = now + 2100; p.yaw = p.away; } }
    // and neither do you
    if (dm < 0.85 && abs(me.y - p.y) < 1.4 && me.mode === "foot" && !me.stunned) { const mv = hypot(me.vx, me.vz); if (mv > 10.5 || me.moves === "slide" && mv > 7) over(p, me.vx * 0.55, 2.6, me.vz * 0.55); }
  }
  return {
    fright, over, get list() { return bodies; }, get towns() { return towns; }, due,
    /** Somebody swung at them, or something went off next to them. */
    blast(x, y, z, r) { for (const p of bodies) if (p.b?.root.visible && !p.f) { const dx = p.x - x, dz = p.z - z, d = hypot(dx, dz, p.y - y) || 0.1; if (d < r * 1.5) { const k = 11 * (1 - d / (r * 1.7)); over(p, dx / d * k, 3 + k * 0.5, dz / d * k); } } fright(x, z, 34, 1); },
    around(add, near) { if (flip.on) return; for (const p of bodies) if (p.b?.root.visible && p.d < 4 && !p.f && !p.mood) add(near(p.x, p.y, p.z, 2.6) + 0.8, `Talk to ${p.name}`, () => { p.mood = "chat"; p.till = real() + 5200; say(p, random() < 0.4 ? SAY[p.q.id] : SAY.any); sound.play("ui_ask", 0.3); }, "chat"); },
    step(dt) {
      const now = real(); clock += dt; for (const q of towns) { const d = hypot(me.x - q.x, me.z - q.z); if (d > q.r + 130) continue; if (!q.map) { if (clock < 3) continue; chart(q); break; } if (!q.map.ready) { { const t = performance.now(); do q.map.scan(40); while (!q.map.ready && performance.now() - t < 2.5); } break; } if (!q.crews) { settle(q); break; } if (q.todo) { plot(q); break; } }
      const shut = flip.on || X.nightmare?.k > 0.35 || Boolean(me.pit), deep = me.y < height(me.x, me.z) - 12, L = []; for (const p of bodies) { const w = p.f ? p : (p.b?.root.visible ? p : (() => { const a = due(p.c, now), s = p.c.L[a.i]; return a.go ? a : s; })()); p.d = hypot(w.x - me.x, w.z - me.z); if (!shut && !X.who?.isGone(p.k) && p.d < 88 && (p.q.y !== undefined) === deep) L.push(p); else if (p.b) { p.b.root.visible = false; p.tag.style.display = "none"; p.set = false; p.f?.stop(); p.f = null; p.mood = null; } }
      L.sort((a, b) => a.d - b.d); let worked = false; const cap = phone ? 8 : 26; for (let i = 0; i < L.length; i++) { const p = L[i]; if (i >= cap) { if (p.b) { p.b.root.visible = false; p.tag.style.display = "none"; p.set = false; } continue; } if (!p.b) { if (clock - madeAt < 0.22 || worked) continue; const look = p.look ??= lookFor(p.k * 5 + 3); worked = true; if (!(p.make ??= bodySoon(look))(2)) continue; madeAt = clock; p.make = null; p.b = new Person(look); p.tag = tag("npc", p.name); scene.add(p.b.root); } p.b.root.visible = true; for (const [x, z, r, hard] of frights) if (!p.f && hypot(p.x - x, p.z - z) < r && p.mood !== "run") { p.away = atan2(-(p.x - x), -(p.z - z)) + (random() - 0.5) * 0.9; p.mood = "run"; p.till = now + 3400 + random() * 2400; if (hard && p.d < 14 && random() < 0.3) say(p, FLED); } live(p, dt, now); place(p.tag, p.x, p.y + 2.25, p.z, 11); }
      frights.length = 0; for (const r of rides) { r.lx0 = r.x; r.lz0 = r.z; } void people;
    }
  };
}
