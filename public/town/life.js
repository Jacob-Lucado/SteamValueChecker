// What makes the place feel lived in: cars on the roads, people on the sidewalks, animals on the farms, and fares for the cab.
// Everybody sees the same cars and animals in the same spots, because it all comes from the clock.
import * as T from "/activity/three-0.187-full.js";
import { $, icon, sound } from "./kit.js";
import { height, I } from "./land.js";
import { groundAt, push } from "./solid.js";
import { bridgeAt } from "./ground.js";
import { Beast } from "./beasts.js";
import { Person } from "./folk.js";
import { rideLook } from "./move.js";
import { wayTo } from "./route.js";
import { COLORS, DEFAULT_LOOK, KINDS } from "./wear.js";
import { HERD, ANIMAL, herdAt, WORK, workOf, FARE, LINES } from "./herd.js";
const { sin, cos, hypot, atan2, min, max, floor, abs, random, PI } = Math;
const LONG = [[632, -160], [656, 10], [640, 206], [626, 352], [594, 452], [522, 470], [398, 552], [330, 512], [246, 334], [160, 332], [-58, 314], [-126, 292], [-244, 512], [-256, 512], [-524, 506], [-574, 470], [-634, 366], [-634, 312], [-596, 232], [-588, 142], [-616, -86], [-640, -236], [-652, -352], [-640, -436], [-536, -540], [-386, -528], [-206, -604], [-122, -560], [92, -554], [286, -558], [374, -590], [468, -556], [556, -412], [632, -290]];
const RING = [[-56, -32], [-48, -40], [48, -40], [56, -32], [56, 32], [48, 40], [-48, 40], [-56, 32], [-56, -32]].map(([x, z]) => [632 + x, -215 + z]);
const SOUTH = [[316, 232], [308, 290], [222, 338], [96, 334], [-58, 314], [-10, 172], [66, 275], [254, 245], [316, 232]];
const CARS = ["cr_sedan", "cr_suv", "cr_taxi", "cr_van", "cr_hatchback_sports", "cr_delivery", "cr_sedan_sports", "cr_truck", "cr_suv_luxury", "cr_garbage_truck"], HUE = ["#e8413c", "#3a7bf0", "#ffcf33", "#3fae5a", "#8a5cf0", "#f7f7f4", "#25c2b0", "#ff8a2b", "#ff6fae"];
/** Walks: laps of the blocks in Uptown, the square, Neon Heights and the boardwalk. [points, how many people] */
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], WALKS = [[box(632 - 51, -215 - 35.4, 632 - 5.6, -215 - 4.6), 3], [box(632 + 5.6, -215 - 35.4, 632 + 51, -215 - 4.6), 3], [box(632 + 5.6, -215 + 4.6, 632 + 51, -215 + 35.6), 3], [box(632 - 51, -215 + 4.6, 632 - 5.6, -215 + 35.4), 3], [Array.from({ length: 25 }, (_, i) => [cos(i / 24 * 2 * PI) * 27, 10 + sin(i / 24 * 2 * PI) * 27]), 4], [Array.from({ length: 25 }, (_, i) => [226 + cos(i / 24 * 2 * PI) * 30, 24 + sin(i / 24 * 2 * PI) * 30]), 4], [[[-120, 343], [-20, 343], [-120, 343]], 3]];
const SAY = ["Nice day for it.", "Have you tried the pizza on the corner?", "I heard there's a train under Neon Heights.", "Mind the traffic.", "You've got a good face for this town.", "Somebody told me a dragon lives under that temple. Sure.", "My cousin moved to the backwards place. Says the rent's great.", "I'm only out here for the exercise.", "That mountain's further away than it looks.", "Dex tried to sell me a tugboat.", "If you see a floating coin, it's mine. Kidding. Unless.", "I've lived here my whole life. All three days of it."];
const line = p => { const S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, S, len: S.at(-1) }; };
function on(L, s) { s = (s % L.len + L.len) % L.len; let a = 0, b = L.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L.S[m] <= s) a = m; else b = m; } const k = (s - L.S[a]) / (L.S[b] - L.S[a] || 1), p = L.p[a], q = L.p[b], l = L.S[b] - L.S[a] || 1; return { x: p[0] + (q[0] - p[0]) * k, z: p[1] + (q[1] - p[1]) * k, dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, y: p[2] === undefined ? null : p[2] + (q[2] - p[2]) * k }; }

export function makeLife({ scene, me, bits, send, toast, banner, chatLine, X, play, phone, real, flip, tag, place, setCredits, bubble }) {
  const cars = [], folk = [], beasts = []; let ready = false, fare = null, person = null, fareT = 0, asked = 0, was = 0;
  function build() {
    ready = true; const join = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const w = wayTo(...P[i], ...P[i + 1]).p; o.push(...(i ? w.slice(1) : w)); } return o; }, up = p => line(p.map(([x, z]) => [x, z, max(height(x, z), bridgeAt(x, z))])), fine = p => { const L = line(p), n = max(2, floor(L.len / 3)); return Array.from({ length: n + 1 }, (_, i) => { const q = on(L, min(L.len - 0.001, i / n * L.len)); return [q.x, q.z]; }); };
    const long = up(fine(join([...LONG, LONG[0]]))), ring = up(fine(RING)), south = up(fine(join(SOUTH))); let n = 0;
    for (const [L, count, v] of [[long, phone ? 14 : 26, 13], [ring, phone ? 2 : 5, 7], [south, phone ? 4 : 8, 12]]) for (let i = 0; i < count; i++) { const way = L !== ring && i % 2 ? -1 : 1; cars.push({ L, way, v: v * (0.9 + (i * 7 % 5) * 0.05), at: i / count * L.len, m: CARS[n % CARS.length], c: HUE[(n * 5) % HUE.length], lag: 0, sp: 1, o: null, n: n++ }); }
    let k = 0; for (const [p, count] of WALKS) { const L = line(p); for (let i = 0; i < count; i++) folk.push({ L, way: i % 2 ? -1 : 1, v: 1.25 + (k * 3 % 5) * 0.1, at: i / count * L.len + 7, k: k++, b: null, stop: 0, side: i % 2 ? 0.8 : -0.8, name: ["Nell", "Arlo", "Bea", "Cass", "Dov", "Etta", "Finn", "Gigi", "Hank", "Iris", "Jude", "Kit", "Lou", "Mabel", "Ned", "Opal", "Pete", "Quinn", "Remy", "Saul", "Tess", "Uma", "Vic", "Wren"][k % 24] }); }
    HERD.forEach(([kind], i) => beasts.push({ i, kind, b: null, love: 0 }));
  }
  const pickOf = (L, k) => L[(k * 7919 + 13) % L.length], lookFor = k => ({ ...DEFAULT_LOOK, frame: k % 2 ? "b" : "a", skin: pickOf(COLORS.skin.slice(0, 9), k), hair: pickOf(KINDS.hair.list.filter(h => h !== "none"), k * 3 + 1), hairColor: pickOf(COLORS.hairColor, k + 2), shirt: pickOf(KINDS.shirt.list, k * 5 + 2), shirtColor: pickOf(HUE, k * 3), pants: pickOf(KINDS.pants.list, k + 4), pantsColor: pickOf(["#3b4a6b", "#2b2f45", "#6a5a48", "#4a6a5a", "#8a5a34"], k), hat: k % 3 ? "none" : pickOf(["cap", "beanie", "bucket", "beret", "straw"], k), hatColor: pickOf(HUE, k + 5), suit: "none", pet: "none" });

  // ----- driving -----
  function drive(dt, now) {
    for (const c of cars) {
      const s = c.way * (now / 1000 % 1e6 * c.v) + c.at - c.way * c.lag, q = on(c.L, s), side = 1.4, x = q.x - q.dz * side * c.way, z = q.z + q.dx * side * c.way, d = hypot(x - me.x, z - me.z);
      if (d > (phone ? 170 : 290) || flip.on) { if (c.o) c.o.visible = false; c.lag = max(0, c.lag - dt * 3); continue; }
      if (!c.o) { c.o = rideLook("buggy", `m:${c.m}:1`, c.c); scene.add(c.o); } c.o.visible = true;
      // they wait for you, and they're not quiet about it
      const fx = q.dx * c.way, fz = q.dz * c.way, ax = me.x - x, az = me.z - z, ahead = ax * fx + az * fz, off = abs(ax * fz - az * fx), blocked = ahead > 0 && ahead < 10 && off < 2.4 && abs(me.y - c.o.position.y) < 3; c.sp += ((blocked ? 0 : 1) - c.sp) * min(1, dt * (blocked ? 7 : 2)); c.lag += (1 - c.sp) * c.v * dt; if (!blocked && c.lag > 0) c.lag = max(0, c.lag - dt * 2.2);
      if (blocked && now > (c.horn ?? 0) && c.sp < 0.2) { c.horn = now + 3500 + random() * 4000; sound.play(/truck|van|delivery/.test(c.m) ? "horn_truck" : "horn_car", 0.35, { at: { x, y: 1, z }, far: 70 }); }
      if (off < 1.5 && abs(ahead) < 2.6 && c.sp > 0.25 && me.mode === "foot" && abs(me.y - c.o.position.y) < 1.6) { const k = ax * fz - az * fx > 0 ? 1 : -1; me.vx += (fz * k * 5 + fx * 3) * 0.6; me.vz += (-fx * k * 5 + fz * 3) * 0.6; me.vy = max(me.vy, 3); me.on = false; if (now > was) { was = now + 1500; sound.play("harsh_thud", 0.5); } }
      const y = (q.y ?? height(x, z)) + 0.07, yaw = atan2(-fx, -fz); c.o.position.set(x, c.y === undefined || abs(c.y - y) > 3 ? (c.y = y) : (c.y += (y - c.y) * min(1, dt * 8)), z); const e = on(c.L, s + 3 * c.way); c.p = (c.p ?? 0) + ((e.y !== null ? atan2(e.y - q.y, 3) : 0) - (c.p ?? 0)) * min(1, dt * 6); c.o.rotation.set(c.p, c.yaw === undefined ? (c.yaw = yaw) : (c.yaw += atan2(sin(yaw - c.yaw), cos(yaw - c.yaw)) * min(1, dt * 6)), 0, "YXZ");
      if (d < 34 && c.sp > 0.5 && now > (c.hum ?? 0)) { c.hum = now + 2200; sound.play("whoosh_1", 0.14, { at: { x, y, z }, far: 36, rate: 0.55 }); }
    }
  }
  // ----- walking -----
  function walk(dt, now) {
    let shown = 0; const cap = phone ? 5 : 12; for (const f of folk) {
      const s = f.way * (now / 1000 % 1e6 * f.v) + f.at - f.way * f.stop, q = on(f.L, s), x0 = q.x - q.dz * f.side, z0 = q.z + q.dx * f.side, x = x0 + (f.ox ?? 0), z = z0 + (f.oz ?? 0), d = hypot(x - me.x, z - me.z), want = d < 85 && !flip.on && !me.pit && shown < cap && abs(me.y - height(x, z)) < 40; if (!want) { if (f.b) { f.b.root.visible = false; f.t.style.display = "none"; } continue; } shown++;
      if (!f.b) { f.b = new Person(lookFor(f.k + 3)); f.t = tag("npc", f.name); scene.add(f.b.root); } f.b.root.visible = true; const y = groundAt(x, z, height(x, z) + 1, 0.2), near = d < 2.6 && abs(me.y - y) < 3, fx = q.dx * f.way, fz = q.dz * f.way; if (near || f.busy > now) f.stop += f.v * dt;
      { const p = { x: x0, z: z0 }; push(p, y, 0.4, 1.7); const k = min(1, dt * 3); f.ox = (f.ox ?? 0) + (p.x - x0 - (f.ox ?? 0)) * k; f.oz = (f.oz ?? 0) + (p.z - z0 - (f.oz ?? 0)) * k; } f.b.root.position.set(x, y, z); const yaw = near ? atan2(-(me.x - x), -(me.z - z)) : atan2(-fx, -fz); f.yaw = f.yaw === undefined ? yaw : f.yaw + atan2(sin(yaw - f.yaw), cos(yaw - f.yaw)) * min(1, dt * 6); f.b.root.rotation.y = f.yaw; f.b.update(dt, { pose: near ? (X.dancing ? "disco" : "idle") : "move", go: near ? 0 : f.v }); f.x = x; f.y = y; f.z = z; f.d = d; place(f.t, x, y + 2.25, z, 12);
    }
  }
  // ----- the farms -----
  function graze(dt, now) { for (const a of beasts) { const q = herdAt(a.i, now), d = hypot(q.x - me.x, q.z - me.z); if (d > 120 || flip.on) { if (a.b) a.b.root.visible = false; a.d = 1e9; continue; } if (!a.b) { a.b = new Beast(a.kind); a.b.root.scale.setScalar(ANIMAL[a.kind][3]); scene.add(a.b.root); } const y = height(q.x, q.z), r = a.b.root; r.visible = true; r.position.set(q.x, y + (a.love > 0 ? abs(sin(a.love * 9)) * 0.35 : 0), q.z); r.rotation.y = a.yaw = a.yaw === undefined ? q.yaw : a.yaw + atan2(sin(q.yaw - a.yaw), cos(q.yaw - a.yaw)) * min(1, dt * 3); a.love = max(0, a.love - dt); if (q.go > 0.05 && a.b.has("walk")) a.b.run("walk", dt, 0.6 + q.go * 0.4); else if (q.go > 0.05) a.b.run("jump", dt, 0.7); else a.b.run("idle", dt); a.x = q.x; a.y = y; a.z = q.z; a.d = d; if (d < 30 && random() < dt * 0.05) sound.play({ cow: "moo", sheep: "baa", pig: "oink", llama: "baa", pug: "yap" }[a.kind], 0.3, { at: { x: q.x, y, z: q.z }, far: 40, rate: 0.9 + random() * 0.2 }); } }

  // ----- the cab -----
  const say = (t, f) => t.replace("{n}", f.name), away = () => { if (!person) return; person.root.removeFromParent(); person.dispose?.(); person = null; };
  function setFare(f, why) {
    fare = f; away(); if (!f) { play.mark("fare", null); if (why) toast(why); return; } const W = WORK[f.w];
    if (f.st === 1) {
      const y = groundAt(f.x, f.z, height(f.x, f.z) + 1); if (f.w === "taxi" || f.w === "ambulance") { person = new Person(lookFor(f.name.length * 5 + floor(abs(f.x)))); person.root.position.set(f.x, y, f.z); scene.add(person.root); }
      else if (f.w === "haul") { const g = new T.Group(), m = new T.MeshStandardMaterial({ color: "#c98a4e", roughness: 0.8 }), b = new T.MeshStandardMaterial({ color: "#7a4e29", roughness: 0.8 }); for (const [a, h, c, k] of [[-0.6, 0.5, 0, 1], [0.55, 0.45, 0.2, 0.9], [0, 1.32, 0.1, 0.8]]) for (const [q, mt] of [[1, m], [1.04, b]]) { const o = new T.Mesh(new T.BoxGeometry(k * q, k * (q > 1 ? 0.16 : 1), k * q), mt); o.position.set(a, h, c); o.castShadow = true; g.add(o); } g.position.set(f.x, y, f.z); scene.add(g); person = { root: g, update() {} }; }
      play.mark("fare", { x: f.x, z: f.z, icon: W.icon, c: f.w === "firetruck" ? "#ff5a2a" : "#ffcf33", name: say(W.wait, f), beam: true }); X.panels.mark?.(f.x, f.z); toast(say(W.call, f)); if (f.w === "firetruck" || f.w === "ambulance") sound.play("siren", 0.25);
    } else if (W.hold) { banner("Hold it there", "Keep the truck close until it's out"); sound.play("splash_quick", 0.5); }
    else { play.mark("fare", { x: f.tx, z: f.tz, icon: "flag", c: "#7ccf3f", name: say(W.drop, f), beam: true }); X.panels.mark?.(f.tx, f.tz); banner(f.w === "haul" ? "Loaded up" : f.name, f.w === "taxi" ? `To ${f.to}. "${LINES[floor(random() * LINES.length)]}"` : `To ${f.to}`); sound.play("door_close", 0.6); }
  }
  function cab(dt, now) {
    const r = me.mode === "ride" ? me.ride : null, w = r && r.by === X.H.you ? workOf(r.k, r.c) : null; if (!w) { if (fare) { send({ t: "fare", do: "off" }); setFare(null); } return; } if (!fare || fare.w !== w) { if (now > asked) { asked = now + 4000; send({ t: "fare" }); } return; }
    if (person) { person.root.rotation.y = atan2(-(me.x - fare.x), -(me.z - fare.z)); person.update(dt, { pose: fare.w === "ambulance" ? "floor" : "wave" }); } const [x, z] = fare.st === 1 ? [fare.x, fare.z] : [fare.tx, fare.tz], d = hypot(me.x - x, me.z - z), v = abs(r.speed ?? 0), left = (fare.end - now) / 1000;
    if (fare.w === "firetruck" && d < 160) { const y = height(x, z), hot = fare.st === 2 ? max(0.15, left / WORK.firetruck.hold) : 1; if (random() < dt * 60 * hot) bits.add({ x: x + (random() - 0.5) * 2.6, y: y + 0.2, z: z + (random() - 0.5) * 2.6, vx: 0, vy: 2.4 + random() * 3, vz: 0, l: 0.8, s0: 0.75 * hot, s1: 0.1, c: random() < 0.5 ? [7, 2.2, 0.3] : [7, 4, 0.7], a: 0.9 }); if (random() < dt * 9) bits.puff({ x, y: y + 3, z }, "#3a3438", { n: 1, s: 1.6, up: 2.6, l: 2.4 }); if (fare.st === 2) for (let i = 0; i < 3; i++) { const k = 13; bits.add({ x: me.x, y: me.y + 2.2, z: me.z, vx: (x - me.x) / d * k * (0.8 + random() * 0.4) || 0, vy: 4 + random() * 1.4, vz: (z - me.z) / d * k * (0.8 + random() * 0.4) || 0, g: 11, l: 0.95, s0: 0.2, s1: 0.1, c: [0.7, 0.95, 1.2], a: 0.75, floor: y }); } }
    if (d < FARE.near && v < FARE.slow && now > fareT && (fare.st === 1 || !WORK[w].hold || left <= 0)) { fareT = now + 900; send({ t: "fare", do: fare.st === 1 ? "in" : "out" }); }
    const e = play.marks.get("fare")?.e?.querySelector("small"); if (e) { const l = Math.ceil(left); if (fare.st === 2) e.textContent = WORK[w].hold ? `${max(0, l)}` : l > 0 ? `${w === "haul" ? "The load" : fare.name}, ${floor(l / 60)}:${String(l % 60).padStart(2, "0")}` : "Running late"; else if (d < 16 && v >= FARE.slow) e.textContent = "Slow down"; }
  }
  return {
    /** For the checks: every sidewalk people use. */
    walks: () => [...new Map(folk.map(f => [`${folk.indexOf(f)}`, { len: f.L.len, at: s => { const q = on(f.L, s); return [q.x - q.dz * f.side, q.z + q.dx * f.side]; } }])).values()],
    step(dt) { if (!ready) { if (X.rail) build(); return; } const now = real(); drive(dt, now); walk(dt, now); graze(dt, now); cab(dt, now); },
    around(add, near) { if (flip.on) return; for (const a of beasts) if (a.d < 6) add(near(a.x, a.y, a.z, a.kind === "cow" ? 3 : 2.4) - 0.2, ANIMAL[a.kind][0], () => send({ t: "herd", i: a.i }), "paw"); for (const f of folk) if (f.b?.root.visible && f.d < 4) add(near(f.x, f.y, f.z, 2.6) + 0.8, `Talk to ${f.name}`, () => { f.busy = real() + 5000; chatLine(f.name, SAY[floor(random() * SAY.length)]); bubble?.(f); sound.play("ui_ask", 0.3); }, "chat"); },
    on(m) {
      if (m.t === "fare") { setFare(m.f, m.why); return true; }
      if (m.t === "farepaid") { setCredits(m.credits); banner(m.late ? "Late, but there" : m.tip && m.w === "taxi" ? `${m.tip} credit tip!` : WORK[m.w].done, `${m.pay} credits${m.n > 1 ? `. ${m.n} in a row` : ""}`); sound.play("coin_collect", 0.6); return true; }
      if (m.t === "herded") { setCredits(m.credits); toast(m.text, "good"); sound.play("coin_collect", 0.4); return true; }
      if (m.e === "herd") { const a = beasts[m.i]; if (a) { a.love = 1.4; if (a.b) sound.play({ cow: "moo", sheep: "baa", pig: "oink", llama: "baa", pug: "yap" }[a.kind], 0.5, { at: { x: a.x, y: a.y, z: a.z } }); X.hearts?.(a.x, a.y + 1.4, a.z); } return true; }
      return false;
    }
  };
}
void $; void icon; void T;
