// Stat Stick's music, written as it plays: every land has its own key, speed and band, and the drums come in when something's
// after you. In December the snowy land plays carols (both tunes are a good century out of copyright).
const JINGLE = [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
  [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]];
const HALLS = [[79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2], [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2],
  [74, 1.5], [76, 0.5], [77, 1], [74, 1], [76, 1.5], [77, 0.5], [79, 1], [74, 1], [76, 0.5], [78, 0.5], [79, 1], [81, 0.5], [83, 0.5], [84, 1], [83, 1], [81, 1], [79, 2], [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [81, 0.5], [81, 0.5], [81, 0.5], [81, 0.5], [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 2]];
const CAROLS = [{ line: JINGLE, chords: [0, 0, 0, 0, 5, 0, 7, 7, 0, 0, 0, 0, 5, 0, 7, 0] }, { line: HALLS, chords: [0, 0, 7, 0, 0, 0, 7, 0, 7, 0, 2, 7, 0, 0, 5, 0] }];
// root note, scale, four chords as scale steps, beats a minute, lead sound, how busy the lead is
const BANDS = [
  { root: 60, scale: [0, 2, 4, 7, 9], full: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 3, 4], bpm: 92, lead: "bell", busy: 0.5, pad: 0.05 },
  { root: 62, scale: [0, 2, 3, 5, 7, 9], full: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 4], bpm: 102, lead: "wood", busy: 0.68, pad: 0.045 },
  { root: 52, scale: [0, 1, 3, 5, 7, 8], full: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, 6], bpm: 108, lead: "pluck", busy: 0.46, pad: 0.06, toms: 1 },
  { root: 59, scale: [0, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], bpm: 82, lead: "glass", busy: 0.42, pad: 0.07, toms: 1 },
  { root: 57, scale: [0, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 6], bpm: 122, lead: "chip", busy: 0.8, pad: 0.04, run: 1 },
  { root: 65, scale: [0, 2, 4, 7, 9], full: [0, 2, 4, 5, 7, 9, 11], chords: [0, 3, 4, 3], bpm: 112, lead: "wood", busy: 0.72, pad: 0.04, skip: 1 },
  { root: 67, scale: [0, 2, 4, 5, 7, 9], full: [0, 2, 4, 5, 7, 9, 11], chords: [0, 5, 1, 4], bpm: 126, lead: "music", busy: 0.8, pad: 0.035, skip: 1 },
  { root: 57, scale: [0, 2, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 9, 10], chords: [0, 6, 3, 0], bpm: 96, lead: "pluck", busy: 0.5, pad: 0.05, toms: 1 },
  { root: 55, scale: [0, 2, 3, 7, 8], full: [0, 2, 3, 5, 7, 8, 11], chords: [0, 3, 4, 0], bpm: 78, lead: "organ", busy: 0.4, pad: 0.07 },
  { root: 67, scale: [0, 2, 4, 7, 9, 11], full: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 5, 0], bpm: 84, lead: "glass", busy: 0.5, pad: 0.075 },
  { root: 52, scale: [0, 3, 5, 6, 7, 10], full: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 5, 6], bpm: 116, lead: "chip", busy: 0.5, pad: 0.05, toms: 1, clank: 1 },
  { root: 62, scale: [0, 2, 5, 7, 9], full: [0, 2, 4, 5, 7, 9, 10], chords: [0, 4, 3, 0], bpm: 88, lead: "pluck", busy: 0.45, pad: 0.05 },
  { root: 58, scale: [0, 2, 3, 7, 10], full: [0, 2, 3, 5, 7, 9, 10], chords: [0, 5, 2, 3], bpm: 72, lead: "glass", busy: 0.36, pad: 0.085 },
  { root: 60, scale: [0, 2, 3, 5, 7, 8], full: [0, 2, 3, 5, 7, 8, 11], chords: [0, 5, 3, 4], bpm: 94, lead: "music", busy: 0.55, pad: 0.05 },
  { root: 50, scale: [0, 2, 3, 5, 7, 8], full: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], bpm: 128, lead: "organ", busy: 0.5, pad: 0.06, toms: 1, run: 1 },
  { root: 65, scale: [0, 2, 4, 5, 7, 9], full: [0, 2, 4, 5, 7, 9, 11], chords: [0, 4, 0, 4], bpm: 120, lead: "wood", busy: 0.85, pad: 0.03, skip: 1, march: 1 },
  { root: 54, scale: [0, 2, 4, 6, 9], full: [0, 2, 4, 6, 7, 9, 11], chords: [0, 1, 0, 6], bpm: 90, lead: "glass", busy: 0.55, pad: 0.08, run: 1 },
  { root: 57, scale: [0, 1, 4, 5, 7, 8], full: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 6], bpm: 104, lead: "pluck", busy: 0.62, pad: 0.05, toms: 1 },
  { root: 54, scale: [0, 3, 5, 7, 10], full: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 2, 6], bpm: 132, lead: "chip", busy: 0.82, pad: 0.045, run: 1 },
  { root: 60, scale: [0, 2, 4, 7, 9, 11], full: [0, 2, 4, 5, 7, 9, 11], chords: [5, 3, 0, 4], bpm: 98, lead: "bell", busy: 0.6, pad: 0.08, run: 1 }
];
const hz = n => 440 * 2 ** ((n - 69) / 12);

/** Starts playing into `out`. `land(i, carols)` changes the tune at the next bar, `fight(0 to 1)` brings the drums in. */
export function playTunes(ac, out) {
  const main = ac.createGain(), drums = ac.createGain(), wet = ac.createGain(), echo = ac.createDelay(1), back = ac.createGain(), soft = ac.createBiquadFilter(); main.gain.value = 0.0001; main.gain.exponentialRampToValueAtTime(0.95, ac.currentTime + 3); drums.gain.value = 0; echo.delayTime.value = 0.36; back.gain.value = 0.34; wet.gain.value = 0.3; soft.type = "lowpass"; soft.frequency.value = 2600;
  drums.connect(main); wet.connect(echo); echo.connect(soft); soft.connect(back); back.connect(echo); soft.connect(main); main.connect(out);
  const hiss = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const osc = (t, f, type, peak, attack, decay, to, slide) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + decay * 0.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); o.connect(g); for (const x of to) g.connect(x); o.start(t); o.stop(t + attack + decay + 0.05); };
  const tick = (t, f, peak, decay, to, type = "highpass") => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay); s.connect(q); q.connect(g); g.connect(to); s.start(t, Math.random() * 0.2); s.stop(t + decay + 0.02); };
  const LEAD = {
    bell: (t, n, v) => { osc(t, hz(n + 12), "sine", 0.16 * v, 0.003, 1.1, [main, wet]); osc(t, hz(n + 12) * 2.76, "sine", 0.035 * v, 0.002, 0.35, [main, wet]); },
    wood: (t, n, v) => { osc(t, hz(n + 12), "sine", 0.2 * v, 0.003, 0.34, [main, wet]); osc(t, hz(n + 12) * 3.93, "sine", 0.05 * v, 0.001, 0.07, [main]); },
    pluck: (t, n, v) => { osc(t, hz(n + 12), "triangle", 0.2 * v, 0.004, 0.45, [main, wet]); osc(t, hz(n + 12) * 1.004, "sawtooth", 0.03 * v, 0.003, 0.22, [main]); },
    glass: (t, n, v) => { osc(t, hz(n + 12), "sine", 0.13 * v, 0.02, 1.9, [main, wet]); osc(t, hz(n + 19), "sine", 0.05 * v, 0.03, 1.5, [wet]); },
    music: (t, n, v) => { osc(t, hz(n + 24), "sine", 0.1 * v, 0.001, 0.7, [main, wet]); osc(t, hz(n + 24) * 3.01, "sine", 0.02 * v, 0.001, 0.18, [main]); osc(t, hz(n + 12), "sine", 0.04 * v, 0.002, 0.5, [wet]); },
    organ: (t, n, v) => { for (const [k, p] of [[1, 0.07], [2, 0.045], [3, 0.02], [4, 0.014]]) osc(t, hz(n) * k, "sine", p * v, 0.02, 0.6, [main, wet]); },
    chip: (t, n, v) => { osc(t, hz(n + 12), "square", 0.05 * v, 0.002, 0.16, [main, wet]); }
  };
  let on = 0, carols = false, want = [0, false], heat = 0, bar = 0, next = ac.currentTime + 0.15, theme = [], song = 0, walk = [], tuneAt = 0;
  const step = (b, i) => b.root + b.full[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
  /** A four bar tune: one idea, said again, turned around, brought home. */
  function write(b) { const idea = []; let at = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < 8; i++) { if (i === 0 || Math.random() < b.busy) { idea.push([i, at]); at += Math.floor(Math.random() * 5) - 2; at = Math.max(-1, Math.min(8, at)); } } const turn = idea.map(([i, n]) => [i, n + (i > 3 ? 1 : 0)]), home = [...idea.filter(([i]) => i < 4), [4, 1], [6, 0]]; return [idea, turn, idea, home]; }
  const note = (b, i) => b.root + b.scale[((i % b.scale.length) + b.scale.length) % b.scale.length] + 12 * Math.floor(i / b.scale.length);
  function play(t0) {
    if (want[0] !== on || want[1] !== carols) { [on, carols] = want; bar = 0; theme = []; walk = []; }
    const b = BANDS[on], xmas = carols && on === 0, beat = 60 / (xmas ? 104 : b.bpm), len = beat * 4;
    if (xmas) {
      const c = CAROLS[song % 2], k = bar % (c.chords.length + 4); if (k === 0) { let at = 0; walk = c.line.map(([n, l]) => { const v = [at, n]; at += l; return v; }); }
      if (k < c.chords.length) { for (const [at, n] of walk) if (at >= k * 4 && at < k * 4 + 4) LEAD.bell(t0 + (at - k * 4) * beat, n - 12, 0.95); } else if (k === c.chords.length + 3) song++;
      const r = 48 + (c.chords[k] ?? [0, 5, 7, 0][k - c.chords.length]); for (const q of [0, 2]) { osc(t0 + q * beat, hz(r - (q ? 5 : 0)), "triangle", 0.2, 0.01, beat * 0.9, [main]); for (const i of [4, 7, 12]) osc(t0 + (q + 1) * beat, hz(r + i + (r % 12 === 2 && i === 4 ? 0 : 0)), "sine", 0.05, 0.006, 0.3, [main, wet]); }
      for (let i = 0; i < 8; i++) tick(t0 + i * beat / 2, 7200, i % 2 ? 0.02 : 0.045, 0.09, main); // sleigh bells
    } else {
      if (bar % 16 === 0) theme = write(b); const ch = b.chords[bar % 4], rest = Math.floor(bar / 4) % 4 === 3; // every fourth time round the lead sits out
      if (!rest || heat > 0.5) for (const [i, n] of theme[bar % 4]) LEAD[b.lead](t0 + i * beat / 2 + (Math.random() - 0.5) * 0.012, note(b, n), 0.8 + Math.random() * 0.25);
      for (const i of [0, 2, 4]) { const f = hz(step(b, ch + i)); osc(t0, f, "sine", b.pad, len * 0.35, len * 0.8, [main, wet]); osc(t0, f * 1.005, "triangle", b.pad * 0.4, len * 0.4, len * 0.7, [main]); }
      const low = step(b, ch) - 24 + (b.root < 55 ? 12 : 0); osc(t0, hz(low), "triangle", 0.26, 0.012, beat * 1.7, [main]); osc(t0 + beat * 2.5, hz(low + 7), "triangle", 0.16, 0.012, beat, [main]);
      if (b.skip) for (let i = 1; i < 8; i += 2) for (const q of [2, 4]) osc(t0 + i * beat / 2, hz(step(b, ch + q)), "triangle", 0.035, 0.003, 0.11, [main]);
      if (b.march) for (let i = 0; i < 8; i++) tick(t0 + i * beat / 2 + (i % 4 === 3 ? 0 : 0), 2400, i % 2 ? 0.02 : 0.05, 0.06, main, "bandpass");
      if (b.clank) for (const i of [1, 2.5, 3]) osc(t0 + i * beat, 1240, "square", 0.012, 0.001, 0.1, [main, wet], 0, 1100);
      if (b.run) for (let i = 0; i < 16; i++) osc(t0 + i * beat / 4, hz(step(b, ch + [0, 2, 4, 7][i % 4]) - 12), "square", 0.018, 0.002, 0.08, [main]);
    }
    for (let i = 0; i < 8; i++) { const t = t0 + i * beat / 2; if (i % 4 === 0 || i === 3) osc(t, 130, "sine", 0.55, 0.002, 0.24, [drums], 42); if (i % 4 === 2) { tick(t, 1500, 0.24, 0.16, drums, "bandpass"); osc(t, 210, "triangle", 0.14, 0.002, 0.1, [drums], 130); } tick(t + (i % 2 ? beat * 0.04 : 0), 8200, i % 2 ? 0.05 : 0.085, 0.045, drums); }
    if (b.toms) for (const i of [1.5, 3.25, 3.5]) osc(t0 + i * beat, 95, "sine", 0.35, 0.002, 0.3, [drums], 60);
    bar++; return len;
  }
  const timer = setInterval(() => { if (ac.state !== "running") { next = Math.max(next, ac.currentTime + 0.15); return; } if (next < ac.currentTime) next = ac.currentTime + 0.05; while (next < ac.currentTime + 0.45) next += play(next); }, 120);
  return {
    land(i, xmas = false) { want = [Math.max(0, Math.min(BANDS.length - 1, i)), xmas]; },
    fight(v) { if (Math.abs(v - heat) < 0.05) return; heat = v; drums.gain.cancelScheduledValues(ac.currentTime); drums.gain.setTargetAtTime(v * 0.75, ac.currentTime, v > 0.3 ? 0.35 : 1.4); },
    stop() { clearInterval(timer); main.gain.cancelScheduledValues(ac.currentTime); main.gain.setTargetAtTime(0, ac.currentTime, 0.12); setTimeout(() => { try { main.disconnect(); } catch { /* gone */ } }, 900); }
  };
}
