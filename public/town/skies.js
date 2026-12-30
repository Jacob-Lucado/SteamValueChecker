// Skies from pictures, laid over the ones we draw: dawns, sunsets, starry nights, storms, and the places with a sky of their own.
// Cloudy skies by Screaming Brain Studios, night and space skies by Kenney (both CC0).
import * as T from "/activity/three-0.187-full.js";
const { min, max, atan2, PI, floor } = Math, ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Where the sun is across the picture, how bright to show it, and the color along the horizon. */
export const SKIES = {
  dawna: [0.75, 1.25, "#d9bfa0"], dawnb: [0.75, 1.35, "#c9a89a"], duska: [0.744, 1.2, "#d2bbd7"], duskb: [0.75, 1.3, "#c0683c"], duskc: [0.75, 1.35, "#b25c69"],
  nighta: [0.1, 1.15, "#2c2a66"], nightb: [0.45, 1.2, "#2a2a6a"], nightc: [0.3, 0.8, "#38347a"], storm: [0.751, 1, "#8b8f9a"], moor: [0.749, 0.62, "#59685f"], other: [0.75, 1, "#a8402c"],
  ember: [0.75, 1.1, "#a04e4d"], alien: [0.914, 1, "#e0b8e6"], frost: [0.75, 1.1, "#b8b8ea"]
};
/** How high the sun was when each of the ones with a sun in it was painted. The picture gets stretched so it lands right on the real one. */
const HIGH = { dawna: 0.227, dawnb: 0.094, duska: 0.15, duskb: 0.115, duskc: 0.148 };
export function makeSkies(sky) {
  const u = sky.u, got = new Map(), at = [{ k: null, w: 0 }, { k: null, w: 0 }], hor = new T.Color(), c = new T.Color(); let on = 0, turn = 0;
  const pic = k => { let t = got.get(k); if (!t) { t = new T.TextureLoader().load(`/town/sky/${k}.webp`, () => { t.userData.here = true; }); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; got.set(k, t); } return t; };
  function pick({ hour, day, wet, moor, neg, dread, night, plain }) {
    if (dread > 0.05 || plain) return [null, 0]; if (neg) return ["other", 0.92]; if (moor > 0.05) return ["moor", moor * 0.9]; if (wet > 0.3) return ["storm", ease(0.3, 0.8, wet) * 0.85];
    if (hour < 5 || hour > 20.9) return [["nighta", "nightb", "nightc"][day % 3], 0.9]; const dawn = ease(4.8, 5.8, hour) * ease(9, 7.4, hour), dusk = ease(16.8, 18.4, hour) * ease(21, 20.4, hour); return dawn > 0.01 ? [["dawna", "dawnb"][day % 2], dawn * 0.88] : dusk > 0.01 ? [["duska", "duskb", "duskc"][day % 3], dusk * 0.92] : [null, 0];
  }
  return {
    hor, get k() { return max(at[0].w, at[1].w); },
    /** q.pic: a sky that's wanted whatever the time is. sun: which way the light's coming from. */
    step(dt, q, sun) {
      const [k, w] = q.plain || q.pic === "none" ? [null, 0] : q.pic ? [q.pic, 1] : pick(q), rate = q.pic || q.neg || q.plain ? 2.5 : 0.45; if (k && at[on].k !== k) { if (pic(k).userData.here && at[1 - on].w < 0.02) { on = 1 - on; at[on].k = k; at[on].w = 0; u[on ? "picB" : "picA"].value = pic(k); } }
      for (let i = 0; i < 2; i++) { const s = at[i], want = i === on && s.k === k ? w : 0, d = want - s.w; s.w += Math.sign(d) * min(Math.abs(d), dt * rate); if (!s.k) continue; const S = SKIES[s.k], dim = s.k === "storm" ? 1 - q.night * 0.8 : s.k === "moor" ? 1 - q.night * 0.7 : 1; if (i === on || s.w > 0) { const P = HIGH[s.k] ?? 0.5; u[i ? "upB" : "upA"].value.set(HIGH[s.k] ? min(P * 1.45, max(P * 0.7, Math.asin(max(0, min(1, sun.y))) / (PI / 2))) : 0.5, P); } u[i ? "pinB" : "pinA"].value.set(S[0] - (atan2(sun.z, sun.x) / (2 * PI) + 0.5), S[1] * dim, s.w); }
      hor.set(0, 0, 0); const a = at[0].w, b = at[1].w, n = a + b; if (n > 0.001) { for (const s of at) if (s.k && s.w) hor.add(c.set(SKIES[s.k][2]).multiplyScalar(s.w / n * (s.k === "storm" || s.k === "moor" ? 1 - q.night * 0.75 : 1))); } void floor; void turn; return min(1, n);
    }
  };
}
