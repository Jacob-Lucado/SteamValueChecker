// The beat of whatever's playing. A radio station or a clip of ours can be listened to directly. YouTube and SoundCloud keep the
// sound to themselves, so for those it goes by the song's tempo, how loud SoundCloud says each bit is, and where the song is right now.
import { sound } from "./kit.js";
import { world } from "./ground.js";
const { min, max, exp, floor, abs, pow, sin } = Math, N = 32, rnd = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - floor(v); };

/** Stations that come as a list of short pieces (links ending in .m3u8) need putting together. Safari does it alone, everything else gets help. */
export const inPieces = u => { try { return /\.m3u8$/i.test(new URL(u).pathname); } catch { return false; } };
export async function piece(el, url, bad) {
  const { default: Hls } = await import("./hls.js"); if (!Hls.isSupported()) { el.src = url; el.play().catch(() => {}); return () => {}; }
  const h = new Hls({ enableWorker: false, liveDurationInfinity: true, backBufferLength: 20, maxBufferLength: 20 }); let tries = 0; h.on(Hls.Events.ERROR, (_, e) => { if (!e.fatal) return; if (tries++ > 3 || e.details === "manifestLoadError" || e.details === "manifestParsingError") { h.destroy(); bad(); } else if (e.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); else h.startLoad(); });
  h.on(Hls.Events.FRAG_BUFFERED, () => { tries = 0; }); h.on(Hls.Events.MANIFEST_PARSED, () => el.play().catch(() => {})); h.loadSource(url); h.attachMedia(el); return () => h.destroy();
}
/** Something that plays a station. Asks for it in a way that lets us listen, and settles for just playing it when the station says no. */
export function makeEar() {
  const open = new Audio(), plain = new Audio(); open.crossOrigin = "anonymous"; open.preload = plain.preload = "none"; let el = open, url = "", an = null, vol = 0, bad = null, done = null, turn = 0; const quit = () => { turn++; done?.(); done = null; }, start = () => { if (!inPieces(url)) { el.src = url; el.play().catch(() => {}); return; } const my = ++turn; piece(el, url, () => { if (my === turn) { done = null; bad?.(); } }).then(f => { if (my === turn) done = f; else f(); }).catch(() => bad?.()); };
  open.addEventListener("error", () => { if (el === open && url && !inPieces(url)) { el = plain; plain.volume = vol; start(); } }); plain.addEventListener("error", () => { if (el === plain && url) bad?.(); });
  return {
    play(u) { quit(); url = u; plain.pause(); plain.removeAttribute("src"); el = open; el.volume = vol; start(); }, again() { if (url && el.paused) el.play().catch(() => {}); },
    stop() { quit(); url = ""; for (const a of [open, plain]) { a.pause(); a.removeAttribute("src"); a.load(); } }, pause() { open.pause(); plain.pause(); },
    get on() { return Boolean(url) && !el.paused; }, get url() { return url; }, get volume() { return vol; }, set volume(v) { vol = v; el.volume = v; }, onBad(f) { bad = f; },
    /** Only once there's sound to be had: hooking up too early would silence it. */
    listen() { const ac = sound.ac; if (!an && el === open && !open.paused && open.currentTime > 0.2 && ac?.state === "running") { try { const s = ac.createMediaElementSource(open); an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.55; s.connect(an); an.connect(ac.destination); } catch { an = null; } } if (an && ac.state !== "running") ac.resume?.().catch(() => {}); return el === open ? an : null; }
  };
}

export function makePulse({ screens, home, real }) {
  const P = { on: false, bass: 0, mid: 0, high: 0, level: 0, beat: 0, count: 0, phase: 0, title: "", src: "", song: 0, bars: new Float32Array(N), kick: false, beats: 0, bpm: 118, nudge: 0 }, raw = new Float32Array(N); let bins = null, avg = 0.2, top = 0.4, last = 0, wave = null, waveId = "", clipAn = null, clipEl = null, gap = 0.5, lastKick = 0, held = 0;
  const pack = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  /** From real sound: 32 bands, quietest to highest notes, evened out so quiet stations still move. */
  function heard(an, quiet, dt, t) {
    bins ??= new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(bins); const hz = sound.ac.sampleRate / 2 / bins.length; let all = 0; for (let i = 0; i < N; i++) { const a = max(1, floor(36 * pow(340, i / N) / hz)), b = max(a + 1, floor(36 * pow(340, (i + 1) / N) / hz)); let m = 0; for (let j = a; j < b && j < bins.length; j++) m = max(m, bins[j]); raw[i] = pow(m / 255 / max(0.12, quiet), 1.5); all += raw[i]; } all /= N;
    top = max(all, top * exp(-dt * 0.12), 0.02); const g = 0.42 / top; for (let i = 0; i < N; i++) raw[i] = min(1, raw[i] * g); const low = (raw[0] + raw[1] + raw[2] + raw[3] + raw[4]) / 5; avg += (low - avg) * min(1, dt * 2.2); P.kick = low > avg * 1.22 + 0.04 && t - last > 0.24; if (P.kick) { const d = t - last; last = t; if (d < 1.1) gap += (d - gap) * 0.15; P.beat = 1; P.count++; } else P.beat *= exp(-dt * 5.5); P.phase = min(0.999, (t - last) / max(0.3, gap)); P.beats = P.count + P.phase; P.bpm = 60 / max(0.3, gap); return all > 0.004;
  }
  /** From the tempo: a kick on every beat, something on the off beat, and notes that change with the bar. */
  function reckoned(at, bpm, off, dt, seed) {
    const b = max(0, (at - off) * bpm / 60), n = floor(b), f = b - n; P.kick = n !== last; last = n; P.count = n; P.phase = f; let loud = 0.74 + 0.26 * rnd(floor(n / 16), seed); if (wave) loud = 0.18 + 0.82 * pow(wave[min(wave.length - 1, floor(at / max(1, P.long) * wave.length))] / 255, 1.3);
    const k = exp(-f * 4.6), h = f > 0.5 ? exp(-(f - 0.5) * 9) : 0, e8 = b * 2, i8 = floor(e8), d8 = exp(-(e8 - i8) * 2.6), e16 = b * 4, i16 = floor(e16), d16 = exp(-(e16 - i16) * 3); P.beats = b; P.beat = k * (n % 4 ? 0.85 : 1) * (0.4 + 0.6 * loud);
    for (let i = 0; i < N; i++) { const u = i / (N - 1), low = max(0, 1 - u * 4.2) * (k * 0.95 + 0.06), mid = max(0, 1 - abs(u - 0.42) * 3) * (0.25 + 0.75 * rnd(i8 + seed, i)) * d8 * 0.85, hi = max(0, (u - 0.5) * 2) * ((0.2 + 0.8 * rnd(i16 + seed, i + 40)) * d16 * 0.45 + h * 0.4), sway = 0.09 + 0.07 * sin(at * 1.7 + i * 0.6); raw[i] = min(1, (low + mid + hi + sway) * loud * 1.15); } void dt;
  }
  /** The player only says where it is a few times a second, and not evenly. This runs on by itself and leans toward what it says. */
  let clockAt = 0, clockId = ""; const steady = (id, at, dt) => { clockAt += dt; const e = at - clockAt; if (id !== clockId || abs(e) > 0.4) { clockId = id; clockAt = at; } else clockAt += e * min(1, dt * 1.5); return clockAt; };
  P.step = dt => {
    const t = performance.now() / 1000, now = screens.playing(), H = home(); let on = false; P.long = 0; const seedOf = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
    if (now) {
      const v = now.v; P.src = now.key; P.title = v.title; P.long = now.long || v.d || 240; if (waveId !== `${v.id}${v.wave ? 1 : 0}`) { waveId = `${v.id}${v.wave ? 1 : 0}`; wave = v.wave ? pack(v.wave) : null; last = 0; } let done = false;
      if (now.el) { const ac = sound.ac; if (clipEl !== now.el && ac?.state === "running" && !now.el.paused) { clipEl = now.el; try { const s = ac.createMediaElementSource(now.el); clipAn = ac.createAnalyser(); clipAn.fftSize = 2048; clipAn.smoothingTimeConstant = 0.55; s.connect(clipAn); clipAn.connect(ac.destination); } catch { clipAn = null; } } if (clipEl === now.el && clipAn) done = heard(clipAn, now.el.volume, dt, t); }
      if (now.ear) { const an = now.ear.on ? now.ear.listen() : null; done = Boolean(an) && heard(an, now.ear.volume, dt, t); }
      if (!done) { P.bpm = v.bpm || 118; reckoned((now.ear ? real() / 1000 % 86400 : steady(v.id, now.at, dt)) + P.nudge, P.bpm, v.off || 0, dt, seedOf(v.id)); } on = !now.ear || now.ear.on;
    } else {
      waveId = ""; wave = null; const E = H?.near > 0.02 ? H : screens.ear?.on && screens.ear.volume > 0.004 ? { ear: screens.ear, name: screens.radio?.name } : null;
      if (E) { P.src = "radio"; P.title = E.name ?? "Radio"; const an = E.ear.listen(); if (!an || !heard(an, E.ear.volume, dt, t)) reckoned(real() / 1000 % 86400, 118, 0, dt, seedOf(P.title)); on = true; }
    }
    P.on = on; held += ((on ? 1 : 0) - held) * min(1, dt * 2.5); if (!on) { raw.fill(0); P.beat *= exp(-dt * 4); P.kick = false; } let b = 0, m = 0, h = 0; for (let i = 0; i < N; i++) { const w = raw[i] > P.bars[i] ? 22 : 7; P.bars[i] += (raw[i] - P.bars[i]) * min(1, dt * w); if (i < 7) b += P.bars[i] / 7; else if (i < 20) m += P.bars[i] / 13; else h += P.bars[i] / 12; }
    P.bass = b; P.mid = m; P.high = h; P.level = (b + m + h) / 3; P.song += dt * (0.4 + P.level * 1.6); P.held = held; const u = world.pulse.value; u.set(b, m, h, P.beat); world.song.value = P.song;
  };
  return P;
}
