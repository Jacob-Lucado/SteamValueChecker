// The Grindstone while you're in it: the wave you're on, what's left, and the record to beat.
import { ARENA } from "./arenadata.js";
import { height } from "./land.js";
export function makeArena({ $, icon, me, send, wrap, sound, banner, real }) {
  let S = null, was = -1; const big = $("b"), small = $("span"), strip = $("div", { class: "arstrip", hidden: true, role: "status" }, icon("g_sword", 22), $("div", {}, big, small)); wrap.append(strip); const off = () => Math.hypot(me.x - ARENA.x, me.z - ARENA.z);
  const line = () => { if (!S) return; const wait = Math.max(0, Math.ceil((S.next - real()) / 1000)); big.textContent = S.on ? (S.wave ? `Wave ${S.wave}` : "Get ready") : "The Grindstone"; small.textContent = S.on ? S.left ? `${S.left} left` : wait ? `Next one in ${wait}` : "Here they come" : S.best?.n ? `Record: ${S.best.n} waves, ${S.best.who}` : "Nobody's set a record yet"; };
  return {
    on_(m) { const old = S; S = m; if (m.on && m.wave !== was && m.wave && off() < ARENA.out) { banner(m.wave % 5 ? `Wave ${m.wave}` : `Wave ${m.wave}: a big one`, `${m.left} of them`); sound.play(m.wave % 5 ? "jump_roll" : "horror_sting", 0.4); } if (old?.on && m.on && old.left && !m.left && off() < ARENA.out) sound.play("vibraphone_level_complete", 0.4); was = m.wave; line(); },
    around(add, near) { if (S && !S.on && off() < 5) add(near(ARENA.x, height(ARENA.x, ARENA.z), ARENA.z, 4.4) - 1, "Start the fight", () => send({ t: "arena" }), "g_sword"); },
    step() { const show = Boolean(S) && off() < ARENA.out && !me.under; if (strip.hidden === show) strip.hidden = !show; if (show) line(); }
  };
}
