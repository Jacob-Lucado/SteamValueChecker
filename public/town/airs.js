// The sound of wherever you are: sea on the shore, birds by day and crickets by night, fires, falls, the lava lake,
// a crowd at the Grindstone when somebody's fighting. Everything eases in and out as you walk.
import { height, I } from "./land.js";
import { kindAt } from "./ground.js";
import { sound } from "./kit.js";
import { BUILT, DEEP } from "./plan.js";
import { ROCKS, LAVA } from "./far.js";
import { ARENA } from "./arenadata.js";
import { AIRS, OVER } from "./soundbook.js";
import { byDim } from "./planets.js";
const { max, min, abs, cos, sin, hypot, random, PI } = Math;
const FIRE = new Set(["campfire", "torchpost", "forge", "bonfire", "firepit", "fireplace"]);
const WATER = { fountain: 40 };

export function makeAirs({ me, view, flip, X }) {
  const spots = []; for (const [m, x, z, , , lift] of [...BUILT, ...DEEP]) if (FIRE.has(m) || WATER[m]) spots.push([FIRE.has(m) ? "fire" : "fountain", x, height(x, z) + (typeof lift === "number" && lift < 0 ? lift : 1), z, FIRE.has(m) ? 16 : WATER[m], 1]);
  for (const i of [0, 4, 6, 1, 10]) { const [, x, z, y] = ROCKS[i]; spots.push(["falls", x, y - 8, z, 80, 0.8]); } spots.push(["lava", LAVA[0], LAVA[3], LAVA[1], 95, 1]);
  const harbor = I.places.find(p => p.id === "harbor" || p.id === "bay" || p.id === "boardwalk"), plaza = I.places.find(p => p.id === "plaza");
  const HOME = ["sea", "cave", "other", "birds", "crickets", "leaves", "wind", "gale", "rain", "town", "crowd", "fire", "fountain", "falls", "lava"], gone = new Map(); let next = 6, hour = -1; const light = BUILT.find(b => b[0] === "lighthouse"), SPOT = ["fire", "fountain", "falls", "lava"];
  /** How near the sea is, and which side it's on. */
  const shore = () => { let k = 0, x = 0, z = 0; for (let a = 0; a < 8; a++) for (const d of [6, 18, 38, 62]) { const dx = cos(a * PI / 4) * d, dz = sin(a * PI / 4) * d; if (height(me.x + dx, me.z + dz) < -0.4) { const w = 1 - d / 74; k = max(k, w); x += dx / d * w; z += dz / d * w; break; } } return [k * k, x, z]; };
  return function tick(dt, { air = false, fighting = false, indoors = false } = {}) {
    const P = me.dim > 2 && me.dim < 100 ? byDim(me.dim) : null, far = P ? AIRS.includes(P.id) ? P.id : { scorch: "cinder", atoll: "deep" }[P.biome] ?? P.biome : X.keep?.on ? X.keep.look?.air ?? null : null; for (const k of AIRS) { const n = `air_${k}`; if (k === far && !X.hush?.mode) { gone.set(k, 9); const wet = P?.sea !== undefined && me.y < P.sea - 1.1; sound.bed(n, (indoors ? 0.35 : 1) * (wet ? 0.3 : 1)); } else if (gone.has(k)) { const s = gone.get(k) - dt; sound.bed(n, 0); if (s < 0) { gone.delete(k); sound.drop(n); } else gone.set(k, s); } }
    if (!P && X.keep?.on) { sound.space("cave"); for (const n of HOME) sound.bed(n, n === "fire" ? 0.12 : 0); sound.bed("under", 0); return; } // the Underkeep: no sea, no wind, only what's down there
    if (me.dim === 2) { sound.space("in"); for (const n of HOME) sound.bed(n, 0); sound.bed("under", 0); return; } // the yellow rooms only hum
    if (P) { const O = OVER[P.wild ? P.biome : P.id] ?? {}, wet = P.sea !== undefined && me.y < P.sea - 1.1, storm = P.storm ?? 0; sound.space(indoors ? "in" : "out"); for (const n of HOME) sound.bed(n, (O[n] ?? 0) * (wet ? 0.1 : indoors ? 0.35 : 1) + (n === "gale" ? storm * 0.8 : 0)); sound.bed("under", wet ? 1 : 0); return; }
    if (me.dim >= 100) { sound.space("out"); for (const n of HOME) sound.bed(n, 0); sound.bed("under", 0); return; } // no air, no weather. Just the hum of space, and the ship
    const m = view.mood, deep = m.deep > 0.5, wet = me.mode === "swim" && me.y < -1.1, thin = 1 - min(1, max(0, (me.y - 380) / 320)), out = deep || wet ? 0 : thin, roof = indoors ? 0.35 : 1, day = 1 - m.night, high = me.y - max(0, height(me.x, me.z)), odd = flip.on;
    sound.space(deep ? "cave" : indoors ? "in" : hypot(me.x - ARENA.x, me.z - ARENA.z) < 46 ? "big" : "out");
    const [sea, sx, sz] = high < 45 ? shore() : [0, 0, 0], yaw = me.yaw ?? 0, pan = sea ? max(-0.6, min(0.6, (sx * cos(yaw) - sz * sin(yaw)) / 4)) : 0;
    sound.bed("sea", sea * out * roof * max(0, 1 - high / 45), null, pan); sound.bed("under", wet ? 1 : 0); sound.bed("cave", deep ? 1 : 0); sound.bed("other", odd ? 0.9 : 0);
    const wild = kindAt(me.x, me.z, 0) < 0.5 && me.y > 1.5 && height(me.x, me.z) > 1.5 ? 1 : 0.25, cold = kindAt(me.x, me.z, 2) > 0.5;
    sound.bed("birds", odd || cold ? 0 : day * out * roof * wild * (1 - m.rain * 0.9) * max(0, 1 - high / 60)); sound.bed("crickets", odd || cold ? 0 : m.night * out * roof * wild * (1 - m.rain) * max(0, 1 - high / 40)); sound.bed("leaves", out * roof * wild * 0.9);
    sound.bed("wind", out * roof * (cold ? 0.55 : 0.16)); sound.bed("gale", thin * max((X.gale ?? 0) * 0.9, out * (air ? 0.8 : min(0.55, max(0, me.y - 40) / 70)))); sound.bed("rain", m.rain * (deep || wet ? 0.05 : indoors ? 0.5 : 1));
    if (plaza) sound.bed("town", out * roof * max(0, 1 - hypot(me.x - plaza.x, me.z - plaza.z) / 130) * (odd ? 0 : 1));
    const near = sound.around(spots.filter(s => (s[0] === "fire") || !deep)); for (const n of SPOT) sound.bed(n, (near[n]?.[0] ?? 0) * (wet ? 0.2 : 1), null, near[n]?.[1] ?? 0);
    sound.bed("crowd", fighting ? max(0, 1 - hypot(me.x - ARENA.x, me.z - ARENA.z) / 90) : 0);
    // now and then: a ship out at sea, thunder in the rain, the foghorn, the town bell on the hour
    next -= dt; if (next < 0) { next = 14 + random() * 26; if (!deep && !odd) { if (m.rain > 0.5) sound.play("thunder", 0.2 + random() * 0.45, { rate: 0.8 + random() * 0.3 }); else if (light && m.night > 0.4 && hypot(me.x - light[1], me.z - light[2]) < 210) sound.play("horn_fog", 0.35, { at: { x: light[1], y: 20, z: light[2] }, far: 260 }); else if (harbor && hypot(me.x - harbor.x, me.z - harbor.z) < 170 && random() < 0.5) sound.play("horn_ship", 0.22, { at: { x: harbor.x, y: 3, z: harbor.z + 60 }, far: 260 }); } }
    const h = Math.floor(m.hour); if (hour >= 0 && h !== hour && [6, 12, 18, 0].includes(h) && !deep && !odd) for (let i = 0; i < 3; i++) setTimeout(() => sound.play("bell", 0.4, { at: { x: 0, y: 14, z: 61 }, far: 190 }), i * 1500); hour = h;
  };
}
