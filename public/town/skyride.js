// The ride in: whatever's flying over the island today. You stand on it, look around and jump when you like.
import { SHIPS, along, spotOn } from "./skylist.js";
import { loadSet } from "/activity/stickart.js";
const { sin, cos, max, min, ceil } = Math;

export function makeSkyride({ $, T, scene, solo, geo, me, bits, sound, real, hud, keyName, phone, X, out }) {
  const all = new Map(); let mine = null, ready = false, propS = 0; loadSet("town12").then(() => { ready = true; }).catch(() => {});
  const card = $("div", { class: "flybar", hidden: true }), fill = $("u"), left = $("small"), name = $("b"); card.append(name, $("span", { class: "bar" }, fill), left); hud.append(card);
  function build(k) {
    const S = SHIPS[k] ?? SHIPS.whale, model = geo(S.model) ? S.model : "whale", W = model === "whale" ? SHIPS.whale : S, g = new T.Group(), body = solo(model, S.color); body.castShadow = false; body.scale.setScalar(W.s ?? 1); body.position.y = W.up ?? 0; g.add(body);
    g.userData = { S: W, body, k: model === "whale" ? "whale" : k, props: (W.props ?? []).map(([x, y, z, s, flat]) => { const p = solo("s_prop"); p.castShadow = false; p.scale.setScalar(s); p.position.set(x, y, z); if (flat) p.rotation.x = -Math.PI / 2; g.add(p); return p; }) }; return g;
  }
  function add(id, f) { drop(id); all.set(id, { f, o: null }); }
  function drop(id) { const q = all.get(id); if (q) { q.o?.removeFromParent(); all.delete(id); } }
  const seat = (f, S, i = 0) => { const [sx, sz] = S.stand ?? [0, 0], x = sx + ((i % 3) - (i % 3 === 2 ? 3 : 0)) * 0.9, z = sz + Math.floor(i / 3) * 0.8, c = cos(f.a), s = sin(f.a); return [x * c + z * s, z * c - x * s]; };
  return {
    get on() { return Boolean(mine); }, get cam() { return SHIPS[mine?.k]?.cam ?? 22; }, get pose() { return SHIPS[mine?.k]?.pose ?? "idle"; }, add, drop, seats: null,
    /** You're aboard. */
    board(id, f, seat_ = 0) { if (all.get(id)?.f.at !== f.at) add(id, f); mine = { ...f, id, seat: seat_ }; name.textContent = SHIPS[f.k]?.name ?? ""; card.hidden = false; hud.classList.add("aboard"); },
    off() { mine = null; card.hidden = true; hud.classList.remove("aboard"); },
    step(dt, t) {
      const now = real(); propS += dt * 22;
      for (const [id, q] of all) {
        const f = q.f, d = along(f, now); if (d > f.len + 260 || !ready && !mine && now - f.at < 4000) { if (d > f.len + 260) drop(id); continue; } if (!q.o || (ready && q.o.userData.k !== f.k && geo(SHIPS[f.k]?.model))) { q.o?.removeFromParent(); q.o = build(f.k); scene.add(q.o); }
        const [x, y, z] = spotOn(f, d), { S, body, props } = q.o.userData, away = max(0, d - f.len), sway = (S.sway ?? 0.7) * 0.02; q.o.position.set(x, y + sin(t * 0.8) * 0.22 + away * 0.12, z); q.o.rotation.set(sin(t * 0.5) * sway * 0.6 + (S.bump ? sin(t * 9) * 0.004 : 0), f.a, sin(t * 0.7) * sway, "YXZ"); if (S.turn) body.rotation.y = t * S.turn; for (const p of props) p.rotation.z = propS;
        const near = Math.hypot(x - me.x, z - me.z) < 160; if (near && Math.random() < dt * (S.jet ? 26 : 9)) { const w = S.jet ? 4.4 : (props[0]?.position.x ?? 1.4), s = Math.random() < 0.5 ? -1 : 1, zz = S.jet ? 2 : 4; bits.puff({ x: x + cos(f.a) * w * s + sin(f.a) * zz, y: y - 1.2, z: z - sin(f.a) * w * s + cos(f.a) * zz }, S.jet ? "#ffe2a0" : "#ffffff", { n: 1, s: 0.9, a: 0.35, v: 0.6, l: 1.4 }); }
      }
      if (!mine) return; const d = along(mine, now), [x, , z] = spotOn(mine, d), o = all.get(mine.id)?.o, S = o?.userData.S ?? SHIPS.whale, [a, b] = seat(mine, S, mine.seat); me.x = x + a; me.y = (o?.position.y ?? mine.y) + 0.02; me.z = z + b; me.vx = me.vy = me.vz = 0; me.go = 0;
      const secs = ceil((mine.len - d) / mine.v); fill.style.width = `${min(100, d / mine.len * 100)}%`; left.textContent = secs < 6 ? `Off you go in ${max(0, secs)}` : `${phone ? "Tap jump" : X.pad ? "Press A" : `Press ${keyName("Space")}`} to jump. ${secs} seconds to the edge of the map.`; card.classList.toggle("soon", secs < 6); if (d >= mine.len) out();
    },
    /** The way out: you leave with a bit of its speed. */
    leave() { if (!mine) return null; const f = mine; mine = null; card.hidden = true; hud.classList.remove("aboard"); sound.play("whoosh_1", 0.6, { rate: 0.7 }); return [-sin(f.a) * f.v * 0.45, -cos(f.a) * f.v * 0.45]; }
  };
}
