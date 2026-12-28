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
/** SoundCloud's 1,800 loudness marks, squeezed into 600 and packed small. */
export function packWave(j) { const L = j?.samples, h = Number(j?.height) || 140; if (!Array.isArray(L) || L.length < 300 || L.length > 10_000) return null; const N = 600, out = Buffer.alloc(N), top = Math.max(1, ...L.map(v => Number(v) || 0)) || h; for (let i = 0; i < N; i++) out[i] = Math.max(0, Math.min(255, Math.round((Number(L[Math.floor(i / N * L.length)]) || 0) / top * 255))); return out.toString("base64"); }
/** A link to one SoundCloud track, tidied up, or null. Short on.soundcloud.com links are fine too. */
export function cloudLink(v) { let u; try { u = new URL(String(v ?? "").trim()); } catch { return null; } const h = u.hostname.toLowerCase().replace(/^(www|m)\./, ""); if (u.protocol !== "https:" || u.username || u.port || u.href.length > 300) return null; if (h === "on.soundcloud.com") return /^\/[A-Za-z0-9]{4,40}$/.test(u.pathname) ? `https://on.soundcloud.com${u.pathname}` : null; return h === "soundcloud.com" && /^\/[a-z0-9_-]+\/[a-z0-9_-]+(\/s-[A-Za-z0-9]+)?\/?$/i.test(u.pathname) ? `https://soundcloud.com${u.pathname.replace(/\/$/, "")}` : null; }

export function createBeats({ fetcher = fetch, decode = ffmpeg, log = () => {} } = {}) {
    const known = new Map(), busy = new Map(), get = (u, ms = 7000, more = {}) => fetcher(u, { signal: AbortSignal.timeout(ms), ...more }), keep = (k, v) => { known.set(k, v); if (known.size > 500) known.delete(known.keys().next().value); return v; }; let line = Promise.resolve();
    async function find(title) {
        const q = songIn(title); if (q.length < 3) return null; const r = await get(`https://api.deezer.com/search?limit=5&q=${encodeURIComponent(q)}`); if (!r.ok) return null; const words = q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2), hit = ((await r.json()).data ?? []).find(t => { const s = `${t.title} ${t.artist?.name}`.toLowerCase(); return words.filter(w => s.includes(w)).length >= Math.max(1, Math.ceil(words.length * 0.6)); }); if (!hit) return null;
        const t = await get(`https://api.deezer.com/track/${Number(hit.id)}`).then(r => (r.ok ? r.json() : null)).catch(() => null), b = Number(t?.bpm); if (b > 50 && b < 220) return b > 180 ? b / 2 : b; const p = String(hit.preview ?? ""); if (!/^https:\/\/[a-z0-9.-]+\.dzcdn\.net\//.test(p)) return null; const a = await get(p, 12_000); if (!a.ok || Number(a.headers.get("content-length") ?? 0) > 3e6) return null; return tempo(await decode(Buffer.from(await a.arrayBuffer())));
    }
    return {
        /** Beats per minute for a song by its name, or null. One at a time, and only looked up once. */
        tempoOf(title) { const k = songIn(title).toLowerCase(); if (!k) return Promise.resolve(null); if (known.has(k)) return Promise.resolve(known.get(k)); if (!busy.has(k)) { const p = line = line.then(() => find(title)).catch(e => { log(`tempo: ${e.message}`); return null; }).then(v => { busy.delete(k); return keep(k, v); }); busy.set(k, p); } return busy.get(k); },
        /** What a SoundCloud link is: { id, url, title, art }, or null if it can't be played. */
        async cloud(link) { const u = cloudLink(link); if (!u) return null; const r = await get(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(u)}`).catch(() => null); if (!r?.ok) return null; const j = await r.json().catch(() => null), n = /api\.soundcloud\.com(?:\/|%2F)tracks(?:\/|%2F)(?:soundcloud(?::|%3A|%253A)tracks(?::|%3A|%253A))?(\d+)/i.exec(String(j?.html ?? ""))?.[1]; if (!n) return null; const art = String(j.thumbnail_url ?? ""); return { id: `sc${n}`, title: clean(j.title).slice(0, 90), art: /^https:\/\/i1\.sndcdn\.com\/[\w-]+\.(jpg|png)$/.test(art) ? art : null }; },
        async wave(name) { if (!/^[A-Za-z0-9]{6,24}_m$/.test(name)) return null; const k = `w:${name}`; if (known.has(k)) return known.get(k); const r = await get(`https://wave.sndcdn.com/${name}.json`).catch(() => null); return keep(k, r?.ok ? packWave(await r.json().catch(() => null)) : null); }
    };
}
function ffmpeg(buf) {
    return new Promise((done, no) => { const p = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-t", "40", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "pipe:1"], { stdio: ["pipe", "pipe", "ignore"] }), out = []; let size = 0; const t = setTimeout(() => p.kill("SIGKILL"), 15_000);
        p.on("error", e => { clearTimeout(t); no(e); }); p.stdin.on("error", () => {}); p.stdout.on("data", c => { size += c.length; if (size < 4e6) out.push(c); }); p.on("close", () => { clearTimeout(t); const b = Buffer.concat(out), s = new Float32Array(b.length >> 1); for (let i = 0; i < s.length; i++) s[i] = b.readInt16LE(i * 2) / 32768; done(s); }); p.stdin.end(buf); });
}
