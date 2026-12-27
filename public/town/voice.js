// Voice chat. What you say goes to the server and out to whoever's close by. It never goes straight from one player to another,
// so nobody sees anyone's address, and nothing is recorded or kept.
import { $, icon, sound, store } from "./kit.js";
const { min, max, hypot, sin, cos, abs } = Math, NEAR = 42;
const MU = 255, squash = x => { const s = x < 0 ? -1 : 1, m = Math.log(1 + MU * min(1, abs(x))) / Math.log(1 + MU); return Math.round((s * m + 1) * 127.5); }, open_ = b => { const m = b / 127.5 - 1, s = m < 0 ? -1 : 1; return s * ((1 + MU) ** abs(m) - 1) / MU; };
const loudness = a => { let s = 0; for (let i = 0; i < a.length; i += 2) s += a[i] * a[i]; return Math.sqrt(s / (a.length / 2)); };

/** ws: the game's connection. out: { people, me, ear(), opts, save(), toast, keyName, inside(p) } */
export function makeVoice(ws, send, out) {
  const { people, opts, toast } = out, said = new Map(), prefs = store.get("voices", {});
  let stream = null, mctx = null, node = null, enc = null, codec = -1, bus = null, live = false, muted = store.get("micmuted", false), held = false, tail = 0, level = 0, pack = [], pre = [], stampT = 0, talking = false, loop = 0, devices = [], busy = false, encodes = null;
  const has = id => prefs[id] ?? { v: 1, off: false }, keep = () => store.set("voices", prefs);

  // ----- out: your microphone -----
  async function canOpus() { if (encodes !== null) return encodes; try { encodes = typeof AudioEncoder === "function" && typeof AudioDecoder === "function" && (await AudioEncoder.isConfigSupported({ codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 28000 })).supported; } catch { encodes = false; } return encodes; }
  async function start() {
    if (live || busy) return live; busy = true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) { toast("This browser can't use a microphone."); return false; }
      const ask = id => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: opts.micEcho, noiseSuppression: opts.micClean, autoGainControl: opts.micAuto, ...(id ? { deviceId: { exact: id } } : {}) } });
      try { stream = await ask(opts.micId); } catch (e) { if (!opts.micId || e.name === "NotAllowedError") throw e; opts.micId = ""; out.save(); stream = await ask(""); }
      codec = (await canOpus()) ? 0 : 1; mctx = new AudioContext(); await mctx.audioWorklet.addModule("/town/mic.js"); const src = mctx.createMediaStreamSource(stream), hp = mctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 90; node = new AudioWorkletNode(mctx, "mic", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, processorOptions: { rate: codec ? 16000 : 48000 } }); src.connect(hp).connect(node); node.port.onmessage = e => heardMe(e.data);
      if (!codec) { enc = new AudioEncoder({ output: c => { const b = new Uint8Array(c.byteLength); c.copyTo(b); pack.push(b); if (pack.length >= 3) flush(); }, error: () => { enc = null; } }); enc.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 28000 }); }
      stream.getAudioTracks()[0].addEventListener("ended", () => { stop(); toast("Your microphone was unplugged."); }); live = true; store.set("voice", true); tell(); listDevices(); draw(); return true;
    } catch (e) { stop(true); toast(e.name === "NotAllowedError" ? "Your browser is blocking the microphone. Allow it with the icon by the address bar, then try again." : e.name === "NotFoundError" ? "No microphone found." : "Couldn't start your microphone. Something else may be using it."); return false; } finally { busy = false; draw(); }
  }
  function stop(quiet) { stream?.getTracks().forEach(t => t.stop()); stream = null; mctx?.close().catch(() => {}); mctx = node = null; try { enc?.close(); } catch { /* already closed */ } enc = null; pack = []; pre = []; level = 0; talking = false; if (live) { live = false; if (!quiet) store.set("voice", false); tell(); } draw(); }
  const tell = () => send({ t: "vc", on: live, mute: muted, ears: opts.voiceHear });
  function heardMe(a) {
    const g = opts.micGain; if (g !== 1) for (let i = 0; i < a.length; i++) a[i] = max(-1, min(1, a[i] * g)); const l = loudness(a); level = max(l, level * 0.86); const now = performance.now();
    const want = !muted && (opts.voiceMode === "hold" ? held : l > 0.0025 + opts.micGate * 0.06); if (want) tail = now + (opts.voiceMode === "hold" ? 220 : 520); const on = (want || (now < tail && !muted)) || (loop > now && !muted);
    if (on) { if (!talking) { talking = true; for (const p of pre) put(p); draw(); } put(a); } else if (talking) { talking = false; setTimeout(flush, 60); draw(); } pre.push(a); if (pre.length > 3) pre.shift(); if (on) out.mine(l);
  }
  function put(a) { if (codec === 0) { if (!enc || enc.encodeQueueSize > 12) return; const d = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: a.length, numberOfChannels: 1, timestamp: stampT, data: a }); stampT += 20_000; enc.encode(d); d.close(); } else { const b = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) b[i] = squash(a[i]); pack.push(b); if (pack.length >= 3) flush(); } }
  function flush() { if (!pack.length) return; const n = pack.reduce((s, b) => s + b.length + 2, 3), m = new Uint8Array(n); m[0] = 1; m[1] = codec; m[2] = opts.voiceTo === "town" ? 1 : 0; let i = 3; for (const b of pack) { m[i] = b.length >> 8; m[i + 1] = b.length & 255; m.set(b, i + 2); i += b.length + 2; } pack = []; if (loop > performance.now()) got("me", m, true); else if (ws.readyState === 1 && ws.bufferedAmount < 60_000) ws.send(m); }

  // ----- in: everybody else -----
  function ears(id) {
    let s = said.get(id); if (s) return s; const ac = sound.ctx(); if (!ac) return null; if (!bus) { bus = ac.createGain(); const c = ac.createDynamicsCompressor(); c.threshold.value = -20; c.ratio.value = 6; bus.connect(c).connect(ac.destination); }
    const low = ac.createBiquadFilter(), g = ac.createGain(), pan = ac.createPanner(), flat = ac.createGain(); low.type = "lowpass"; low.frequency.value = 9000; pan.panningModel = "HRTF"; pan.distanceModel = "linear"; pan.refDistance = 3; pan.maxDistance = NEAR + 4; pan.rolloffFactor = 1; low.connect(g); g.connect(pan).connect(bus); g.connect(flat); flat.gain.value = 0; flat.connect(bus);
    s = { id, ac, low, g, pan, flat, next: 0, at: 0, level: 0, dec: null, t: 0 }; said.set(id, s); return s;
  }
  function sound_(s, a, rate) { const ac = s.ac, b = ac.createBuffer(1, a.length, rate), now = ac.currentTime; b.copyToChannel(a, 0); if (s.next < now + 0.015) s.next = now + 0.1; if (s.next > now + 0.6) return; const n = ac.createBufferSource(); n.buffer = b; n.connect(s.low); n.start(s.next); s.next += b.duration; s.level = max(loudness(a), s.level * 0.7); s.at = performance.now(); }
  function got(id, m, mine) {
    if (!mine && (!opts.voiceHear || has(id).off)) return; const s = ears(id); if (!s) return; s.town = m[2] === 1 || mine; let i = 3;
    while (i + 2 < m.length) { const n = m[i] << 8 | m[i + 1], b = m.subarray(i + 2, i + 2 + n); i += n + 2; if (b.length !== n || !n) break;
      if (m[1] === 1) { const a = new Float32Array(n); for (let k = 0; k < n; k++) a[k] = open_(b[k]); sound_(s, a, 16000); continue; }
      if (typeof AudioDecoder !== "function") { if (!s.told) { s.told = true; toast("This browser can't play voice chat. Chrome, Edge or a newer Safari or Firefox can."); } return; }
      if (!s.dec || s.dec.state === "closed") { s.dec = new AudioDecoder({ output: d => { const a = new Float32Array(d.numberOfFrames); d.copyTo(a, { planeIndex: 0, format: "f32-planar" }); sound_(s, a, d.sampleRate); d.close(); }, error: () => { s.dec = null; } }); s.dec.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1 }); }
      try { s.dec.decode(new EncodedAudioChunk({ type: "key", timestamp: s.t, data: b })); s.t += 20_000; } catch { s.dec = null; }
    }
  }
  const text = new TextDecoder();
  /** A voice packet: whose it is, then the sound. */
  function hear(buf) { const m = new Uint8Array(buf); if (m[0] !== 1) return; const n = m[1], id = text.decode(m.subarray(2, 2 + n)), rest = new Uint8Array(m.length - 1 - n); rest[0] = 1; rest.set(m.subarray(2 + n), 1); got(id, rest); }

  // ----- the button, and who's talking -----
  const btn = $("button", { class: "ib mic", type: "button", onclick: () => { if (byHand) { byHand = false; return; } toggle(); } }), list = $("div", { class: "talkers", "aria-live": "off" }); let shown = "";
  function draw() { btn.className = "ib mic" + (!live ? " off" : muted ? " muted" : talking ? " talk" : " on"); btn.replaceChildren(icon(live && !muted ? "mic" : "micoff", 20)); btn.setAttribute("aria-label", !live ? "Turn on voice chat" : muted ? "Unmute your microphone" : "Mute your microphone"); btn.title = out.phone ? "" : `${btn.getAttribute("aria-label")} (${out.keyName("KeyU")})`; }
  async function toggle() { if (!live) { if (muted) { muted = false; store.set("micmuted", false); } if (await start()) toast(opts.voiceMode === "hold" ? out.phone ? "Voice is on. Hold the microphone button to talk." : `Voice is on. Hold ${out.keyName("KeyU")} to talk.` : "Voice is on. People near you can hear you.", "good"); return; } muted = !muted; store.set("micmuted", muted); tell(); draw(); sound.beep(muted ? 420 : 620, { to: muted ? 300 : 840, vol: 0.12, len: 0.1 }); }
  async function listDevices() { try { devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "audioinput"); } catch { devices = []; } out.changed?.(); } navigator.mediaDevices?.addEventListener?.("devicechange", listDevices);
  // holding the button works like holding the key
  let byHand = false; btn.addEventListener("pointerdown", e => { if (opts.voiceMode === "hold" && live && !muted) { byHand = true; try { btn.setPointerCapture(e.pointerId); } catch { /* fine */ } hold(true); } }); for (const k of ["pointerup", "pointercancel"]) btn.addEventListener(k, () => { if (byHand) hold(false); }); btn.addEventListener("contextmenu", e => e.preventDefault());
  const hold = down => { if (held !== down) { held = down; sound.beep(down ? 700 : 480, { to: down ? 820 : 420, vol: 0.05, len: 0.05 }); } };
  draw();
  return { btn, list, hear, start, stop, toggle, tell, listDevices, get live() { return live; }, get muted() { return muted; }, get talking() { return talking; }, get level() { return level; }, get devices() { return devices; }, get opus() { return codec === 0; },
    /** The talk key: held down to talk, or a tap to mute. */
    press(down) { if (opts.voiceMode === "hold" && live && !muted) hold(down); else if (!down) held = false; else toggle(); },
    async restart() { if (!live) return; stop(true); await start(); }, echo() { if (!live) return; loop = performance.now() + 6000; },
    pref: has, setPref(id, v) { prefs[id] = { ...has(id), ...v }; keep(); }, gone(id) { const s = said.get(id); if (s) { try { s.dec?.close(); } catch { /* fine */ } s.pan.disconnect(); s.flat.disconnect(); said.delete(id); } }, levelOf: id => { const s = said.get(id); return s && performance.now() - s.at < 260 ? s.level : 0; },
    /** Once a frame: put every voice where its person is standing. Returns how much to turn everything else down. */
    step() {
      let any = 0; const now = performance.now(), e = out.ear(), names = [];
      for (const s of said.values()) { const p = people.get(s.id), mine = s.id === "me", on = now - s.at < 260, t = s.ac.currentTime; if (!on) { s.level *= 0.8; continue; } if (!p && !mine) continue;
        const town = s.town, dx = mine ? 0 : p.x - e.x, dy = mine ? 0 : p.y + 1.5 - e.y, dz = mine ? 0 : p.z - e.z, d = hypot(dx, dy, dz), wall = !town && !mine && out.apart(p); s.g.gain.setTargetAtTime((mine ? 1 : has(s.id).v) * opts.voiceVol * 1.5 * max(0.3, sound.vol), t, 0.05); s.flat.gain.setTargetAtTime(town ? 0.8 : 0, t, 0.03);
        const c = cos(e.yaw), q = sin(e.yaw), far = town ? 999 : 1; s.pan.positionX.value = (dx * c - dz * q) * far; s.pan.positionY.value = dy; s.pan.positionZ.value = (dx * q + dz * c) * far + (d < 0.3 ? -0.3 : 0); s.low.frequency.setTargetAtTime(town ? 5200 : wall ? 900 : max(1800, 12000 - d * 230), t, 0.1);
        if (p) { p.body.talk = 0.18; const k = town ? 1 : max(0, 1 - d / NEAR); any = max(any, k); names.push([s.id, p.name, town]); } }
      for (const p of people.values()) if (p.tag) { const on = p.mine ? talking : this.levelOf(p.id) > 0.004; if (p.saying !== on) { p.saying = on; p.tag.classList.toggle("says", on); } }
      const key = names.map(n => n.join()).join("|"); if (key !== shown) { shown = key; list.replaceChildren(...names.slice(0, 5).map(([, n, town]) => $("span", {}, icon("mic", 13), n, town ? $("small", { text: "to everyone" }) : null))); }
      return opts.voiceDuck ? any : 0;
    }
  };
}
