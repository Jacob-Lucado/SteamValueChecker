// What a song's doing, so the lights can follow it: its tempo, how loud it is as it goes, and what a SoundCloud link points at.
// YouTube and SoundCloud play in their own players and don't hand over the sound, so the tempo comes from Deezer's public 30 second preview.
import { spawn } from "node:child_process";
const RATE = 11025, HOP = 128, clean = s => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

/** "Artist - Song (Official Video) [4K]" as something to search for. */
export const songIn = t => clean(String(t ?? "").replace(/[([{][^)\]}]*(official|video|audio|lyric|visuali[sz]er|remaster|hd|4k|hq|mv|m\/v|full|live|prod|out now|free)[^)\]}]*[)\]}]/gi, " ").replace(/\b(official|music video|lyric video|lyrics|audio|visuali[sz]er)\b/gi, " ").replace(/\s*[|\u2022].*$/, "").replace(/["\u201c\u201d]/g, "").replace(/\s[-\u2013\u2014]\s*$/, "")).slice(0, 90);

/** Beats per minute from raw sound (one channel, 11025 a second), or null when there's no steady beat. */
export function tempo(s) {
    const n = Math.floor(s.length / HOP), on = new Float32Array(n); let lp = 0, was = 0, all = 0, wasAll = 0; for (let i = 0; i < n; i++) { let e = 0, a = 0; for (let j = 0; j < HOP; j++) { const v = s[i * HOP + j]; lp += (v - lp) * 0.085; e += lp * lp; a += v * v; } const l = Math.log(1 + e / HOP * 4000), L = Math.log(1 + a / HOP * 1000); on[i] = Math.max(0, l - was) + 0.5 * Math.max(0, L - wasAll); was = l; wasAll = L; all += on[i]; }
    if (n < 600 || all < 1) return null; const mean = all / n; for (let i = 0; i < n; i++) on[i] -= mean; const fps = RATE / HOP, ac = lag => { const a = Math.floor(lag), f = lag - a; let t = 0; for (let i = a + 1; i < n; i++) t += on[i] * (on[i - a] * (1 - f) + on[i - a - 1] * f); return t / (n - a); }, zero = ac(0) || 1; let best = null, top = -1;
    for (let b = 66; b < 182; b += 0.25) { const lag = 60 / b * fps, w = Math.exp(-0.5 * (Math.log2(b / 122) / 0.75) ** 2), v = (ac(lag) + 0.6 * ac(lag * 2) + 0.5 * ac(lag * 4) + 0.25 * ac(lag * 8)) * w; if (v > top) { top = v; best = b; } } return top / zero > 0.12 ? Math.round(best * 4) / 4 : null;
}
/** How sharply the sound jumps, moment by moment (one every 11.6 ms), lows first. Kicks stand out. */
function jumps(s) { const n = Math.floor(s.length / HOP), on = new Float32Array(n); let lp = 0, was = 0, wasAll = 0, all = 0; for (let i = 0; i < n; i++) { let e = 0, a = 0; for (let j = 0; j < HOP; j++) { const v = s[i * HOP + j]; lp += (v - lp) * 0.085; e += lp * lp; a += v * v; } const l = Math.log(1 + e / HOP * 4000), L = Math.log(1 + a / HOP * 1000); on[i] = i ? Math.max(0, l - was) + 0.3 * Math.max(0, L - wasAll) : 0; was = l; wasAll = L; all += on[i]; } for (let i = 0; i < n; i++) on[i] -= all / n; return on; }
/** The exact tempo close to a guess, and when in the clip a beat lands: { bpm, at } with at in seconds. */
export function pinBeat(s, guess) {
    const on = jumps(s), T = HOP / RATE, score = b => { let x = 0, y = 0; const w = 2 * Math.PI * b / 60 * T; for (let i = 0; i < on.length; i++) { x += on[i] * Math.cos(w * i); y += on[i] * Math.sin(w * i); } return Math.hypot(x, y); };
    let bpm = guess, top = -1; for (let b = guess * 0.985; b <= guess * 1.015; b += 0.02) { const v = score(b); if (v > top) { top = v; bpm = b; } } for (const k of [1, 2]) { const q = Math.round(bpm * k) / k; if (Math.abs(q - bpm) < 0.09) { bpm = q; break; } }
    const per = 60 / bpm / T; let at = 0, best = -Infinity; for (let o = 0; o < per; o += 0.25) { let v = 0; for (let t = o; t < on.length - 1; t += per) { const i = Math.floor(t), f = t - i; v += on[i] * (1 - f) + on[i + 1] * f; } if (v > best) { best = v; at = o; } } return { bpm, at: at * T };
}
/** Loudness marks for a clip, as fine as `step` seconds, starting `from` seconds in. */
const marks = (s, step, from) => { const n = Math.floor((s.length / RATE - from) / step), o = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.floor((from + i * step) * RATE), b = Math.floor((from + (i + 1) * step) * RATE); let m = 0; for (let j = a; j < b; j++) m = Math.max(m, Math.abs(s[j])); o[i] = m; } return o; };
/** Finds where a 30 second clip sits inside the whole song by its loudness, in seconds, or null when it isn't clearly there. */
export function placeClip(s, wave, long) {
    const step = long / wave.length, parts = 4; let best = null, top = 0; for (let p = 0; p < parts; p++) {
        const m = marks(s, step, p / parts * step), n = m.length; if (n < 60 || n > wave.length) return null; let mm = 0; for (const v of m) mm += v / n; let ms = 0; for (let i = 0; i < n; i++) { m[i] -= mm; ms += m[i] * m[i]; }
        for (let k = 0; k + n <= wave.length; k++) { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const v = wave[k + i]; a += v; b += v * v; c += v * m[i]; } const r = c / Math.sqrt(Math.max(1e-9, ms * (b - a * a / n))); if (r > top) { top = r; best = k * step - p / parts * step; } }
    } return top > 0.62 ? best : null;
}
/** SoundCloud's 1,800 loudness marks, squeezed into 600 and packed small. */
export function packWave(j) { const L = j?.samples, h = Number(j?.height) || 140; if (!Array.isArray(L) || L.length < 300 || L.length > 10_000) return null; const N = 600, out = Buffer.alloc(N), top = Math.max(1, ...L.map(v => Number(v) || 0)) || h; for (let i = 0; i < N; i++) out[i] = Math.max(0, Math.min(255, Math.round((Number(L[Math.floor(i / N * L.length)]) || 0) / top * 255))); return out.toString("base64"); }
/** A link to one SoundCloud track, tidied up, or null. Short on.soundcloud.com links are fine too. */
export function cloudLink(v) { let u; try { u = new URL(String(v ?? "").trim()); } catch { return null; } const h = u.hostname.toLowerCase().replace(/^(www|m)\./, ""); if (u.protocol !== "https:" || u.username || u.port || u.href.length > 300) return null; if (h === "on.soundcloud.com") return /^\/[A-Za-z0-9]{4,40}$/.test(u.pathname) ? `https://on.soundcloud.com${u.pathname}` : null; return h === "soundcloud.com" && /^\/[a-z0-9_-]+\/[a-z0-9_-]+(\/s-[A-Za-z0-9]+)?\/?$/i.test(u.pathname) ? `https://soundcloud.com${u.pathname.replace(/\/$/, "")}` : null; }

export function createBeats({ fetcher = fetch, decode = ffmpeg, log = () => {} } = {}) {
    const clips = new Map(), full = new Map(), known = new Map(), busy = new Map(), get = (u, ms = 7000, more = {}) => fetcher(u, { signal: AbortSignal.timeout(ms), ...more }), keep = (k, v) => { known.set(k, v); if (known.size > 500) known.delete(known.keys().next().value); return v; }; let line = Promise.resolve();
    async function find(title) {
        const q = songIn(title); if (q.length < 3) return null; const r = await get(`https://api.deezer.com/search?limit=5&q=${encodeURIComponent(q)}`); if (!r.ok) return null; const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2), hit = ((await r.json()).data ?? []).find(t => { const s = `${t.title} ${t.artist?.name}`.toLowerCase(); return words.filter(w => s.includes(w)).length >= Math.max(1, Math.ceil(words.length * 0.6)); }); if (!hit) return null;
        const t = await get(`https://api.deezer.com/track/${Number(hit.id)}`).then(r => (r.ok ? r.json() : null)).catch(() => null), told = Number(t?.bpm); let b = told > 50 && told < 220 ? (told > 180 ? told / 2 : told) : null; const p = String(hit.preview ?? ""); if (!/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//.test(p)) return b; const a = await get(p, 12_000).catch(() => null); if (!a?.ok || Number(a.headers.get("content-length") ?? 0) > 3e6) return b;
        const s = await a.arrayBuffer().then(v => decode(Buffer.from(v))).catch(() => null); if (!s?.length) return b; b = b ?? tempo(s); if (!b) return null; const pin = pinBeat(s, b); clips.set(q.toLowerCase(), { s, ...pin }); if (clips.size > 8) clips.delete(clips.keys().next().value); return Math.round(pin.bpm * 1000) / 1000;
    }
    return {
        /** Beats per minute for a song by its name, or null. One at a time, and only looked up once. */
        tempoOf(title) { const k = songIn(title).toLowerCase(); if (!k) return Promise.resolve(null); if (known.has(k)) return Promise.resolve(known.get(k)); if (!busy.has(k)) { const p = line = line.then(() => find(title)).catch(e => { log(`tempo: ${e.message}`); return null; }).then(v => { busy.delete(k); return keep(k, v); }); busy.set(k, p); } return busy.get(k); },
        /** What a SoundCloud link is: { id, url, title, art }, or null if it can't be played. */
        async cloud(link) { const u = cloudLink(link); if (!u) return null; const r = await get(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(u)}`).catch(() => null); if (!r?.ok) return null; const j = await r.json().catch(() => null), n = /api\.soundcloud\.com(?:\/|%2F)tracks(?:\/|%2F)(?:soundcloud(?::|%3A|%253A)tracks(?::|%3A|%253A))?(\d+)/i.exec(String(j?.html ?? ""))?.[1]; if (!n) return null; const art = String(j.thumbnail_url ?? ""); return { id: `sc${n}`, title: clean(j.title).slice(0, 90), art: /^https:\/\/i1\.sndcdn\.com\/[\w-]+\.(jpg|png)$/.test(art) ? art : null }; },
        async wave(name) { if (!/^[A-Za-z0-9]{6,24}_m$/.test(name)) return null; const k = `w:${name}`; if (known.has(k)) return known.get(k); const r = await get(`https://wave.sndcdn.com/${name}.json`).catch(() => null); const j = r?.ok ? await r.json().catch(() => null) : null; if (Array.isArray(j?.samples) && j.samples.length <= 10_000) { full.set(name, j.samples.map(Number)); if (full.size > 40) full.delete(full.keys().next().value); } return keep(k, packWave(j)); },
        /** When the first beat of a whole SoundCloud song lands: { bpm, off }, or null when we can't tell. long is in seconds. */
        async first(title, name, long) { if (!(long > 45 && long < 1500)) return null; await this.tempoOf(title); const c = clips.get(songIn(title).toLowerCase()), w = full.get(name); if (!c || !w) return null; const at = placeClip(c.s, w, long); if (at === null) return null; const gap = 60 / c.bpm; return { bpm: Math.round(c.bpm * 1000) / 1000, off: Math.round(((at + c.at) % gap + gap) % gap * 1000) / 1000 }; }
    };
}
function ffmpeg(buf) {
    return new Promise((done, no) => { const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-t", "40", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"], { stdio: ["pipe", "pipe", "ignore"] }), out = []; let size = 0; const t = setTimeout(() => p.kill("SIGKILL"), 15_000);
        p.on("error", e => { clearTimeout(t); no(e); }); p.stdin.on("error", () => {}); p.stdout.on("data", c => { size += c.length; if (size < 4e6) out.push(c); }); p.on("close", () => { clearTimeout(t); const b = Buffer.concat(out), s = new Float32Array(b.length >> 1); for (let i = 0; i < s.length; i++) s[i] = b.readInt16LE(i * 2) / 32768; done(s); }); p.stdin.end(buf); });
}
