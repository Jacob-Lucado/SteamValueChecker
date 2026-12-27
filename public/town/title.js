// The main screen: the real island, drawn live behind the title, with a camera that drifts from place to place.
import * as T from "/activity/three-0.187-full.js";
import { $, icon } from "./kit.js";
import { loadIsland, makeView } from "./view.js";
import { loadOpts, PRESETS } from "./settings.js";
import { setBridges } from "./solid.js";
import { bridgeAt } from "./ground.js";
import { Person, fetchHero } from "./folk.js";
import { DEFAULT_LOOK } from "./wear.js";
import { height } from "./land.js";
const { sin, atan2, min, max, PI } = Math, ease = k => k * k * (3 - 2 * k);
/** name, icon, what's there, the time of day, then where the camera starts and ends and what it looks at. */
export const SHOTS = [
  { name: "Hometown Plaza", ic: "home", say: "Where everybody ends up", h: 15.6, a: [-0.8, 16.2, 22.9], b: [1, 16.35, 22.7], look: [0.25, 16.25, 17.4], fov: 46, crew: true },
  { name: "Boardwalk Bay", ic: "wheel", say: "Sun, sand and a big wheel", h: 20.6, a: [-84, 2.4, 420], b: [-112, 3.4, 408], look: [-104, 13, 334], fov: 46 },
  { name: "Neon Heights", ic: "city", say: "The city that doesn't sleep", h: 21.4, a: [166, 19, 27], b: [178, 25, 21], look: [226, 38, 20], fov: 58 },
  { name: "Cloudbreak", ic: "up", say: "Eleven rocks in the sky", h: 7.4, a: [-470, 104, 432], b: [-486, 112, 440], look: [-566, 112, 498], fov: 52 },
  { name: "Ember Isle", ic: "bolt", say: "The volcano's still on", h: 19.1, a: [470, 12, -404], b: [488, 20, -414], look: [575, 44, -520], fov: 54 },
  { name: "Coral Crown", ic: "fish", say: "Warm water, soft sand", h: 10.5, a: [100, 17, 728], b: [82, 21, 718], look: [88, 2, 640], fov: 54 }
];
const CREW = [[{ suit: "shark", suitColor: "#3f8fd8", suitColor2: "#eef6ff" }, -0.62, 17.35, "groove"], [{ suit: "rook" }, 0.32, 17.95, "wave"], [{ suit: "astro", suitColor: "#ff8a2b" }, 1.3, 17.75, "twist"], [{ suit: "wizard", suitColor: "#6a4be0", suitColor2: "#ffcf33" }, 2.3, 17.3, "cheer"]];

export async function liveTitle(host, rail) {
  setBridges(bridgeAt); const phone = matchMedia("(pointer: coarse)").matches, still = matchMedia("(prefers-reduced-motion: reduce)").matches, opts = loadOpts(phone); if (!phone && opts.preset === "best") Object.assign(opts.pic, PRESETS.best); Object.assign(opts.pic, { auto: true, dof: 1.4 });
  const D = await loadIsland(), canvas = $("canvas", { class: "live", "aria-hidden": "true" }); if (!host.isConnected) return; const view = makeView(canvas, D, { phone, opts }), { cam, scene, g } = view; host.append(canvas); const crew = [];
  for (const [look, x, z, pose] of CREW) { try { await fetchHero(look.suit); } catch { continue; } const p = new Person({ ...DEFAULT_LOOK, ...look }); p.root.position.set(x, height(x, z) + 0.06, z); p.root.rotation.y = atan2(-(0 - x), -(22.8 - z)); scene.add(p.root); crew.push({ p, pose }); }
  const size = () => view.size(host.clientWidth, host.clientHeight); new ResizeObserver(size).observe(host); size();
  let i = -1, t0 = 0, last = performance.now(), hold = 0, next = 0; const LONG = 11_000, V = new T.Vector3(), tabs = SHOTS.map((s, k) => $("button", { type: "button", onclick: () => go(k), "aria-label": `Show ${s.name}` }, icon(s.ic, 18), $("span", {}, $("b", { text: s.name }), $("small", { text: s.say })), $("u"))); rail.replaceChildren(...tabs);
  const pose = (s, k) => { const wide = cam.aspect > 1.15; V.set(...s.look); cam.position.set(s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k, s.a[2] + (s.b[2] - s.a[2]) * k); if (s.y) cam.position.y += s.y; cam.fov = wide ? s.fov : min(84, s.fov * 1.35); cam.lookAt(V); if (wide) cam.setViewOffset(1000, 1000, -170, 0, 1000, 1000); else cam.setViewOffset(1000, 1000, 0, 170, 1000, 1000); cam.updateMatrixWorld(); };
  const at = s => { const n = s.crew ? 5 : 0, dx = s.look[0] - cam.position.x, dz = s.look[2] - cam.position.z, l = Math.hypot(dx, dz) || 1; return { x: cam.position.x + dx / l * n, y: cam.position.y - 1.6, z: cam.position.z + dz / l * n, look: atan2(-dx, -dz) }; };
  const draw = (s, t, dt, force) => view.draw(at(s), t, Date.now(), dt, { hour: s.h, weather: "clear", focus: s.crew ? 5 : 40, spread: s.crew ? 0.3 : 0.05, force });
  /** Off to another place: dip to dark, get the ground and trees there ready, and fade back in. */
  function go(k) { if (hold) return; hold = 1; tabs.forEach((b, q) => b.classList.toggle("on", q === k)); tabs[k].scrollIntoView?.({ block: "nearest", inline: "center" }); canvas.classList.add("out"); setTimeout(() => { i = k; const s = SHOTS[i]; pose(s, 0); const real = g.draw; g.draw = () => {}; for (let q = 0; q < 26; q++) draw(s, 1 + q * 0.05, 1, true); g.draw = real; t0 = performance.now(); hold = 0; canvas.classList.remove("out"); }, i < 0 ? 0 : 520); next = 0; }
  go(0);
  function frame(now) { if (!host.isConnected) return; requestAnimationFrame(frame); const dt = min(0.05, (now - last) / 1000); last = now; if (i < 0) return; const s = SHOTS[i], k = max(0, (now - t0) / LONG), e = still ? 0.5 : ease(min(1, k * 0.5 + 0.25)) * 1.45 - 0.225; for (const c of crew) { c.p.root.visible = Boolean(s.crew); if (s.crew) c.p.update(dt, { pose: c.pose === "cheer" && now % 9000 > 3000 ? "idle" : c.pose === "wave" && now % 8000 > 3600 ? "idle" : c.pose, go: 0 }); } pose(s, e); if (!still) cam.rotateZ(sin(now / 5200) * 0.004); cam.updateMatrixWorld(); draw(s, now / 1000 % 3600, dt); tabs[i].lastChild.style.transform = `scaleX(${min(1, k)})`; if (k >= 1 && !next && !still) { next = 1; go((i + 1) % SHOTS.length); } }
  requestAnimationFrame(frame); host.classList.add("alive"); void PI;
}
