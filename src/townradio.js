// What's on the radio: the town's, and the one at everybody's place. A station from our list, or a link to any other one.
import { readPlaylist } from "./musicradio.js";
const { max, min } = Math;
/** A link that's safe to hand to everybody's browser: https, a real website, no name or password in it. */
export function streamLink(v) {
    let u; try { u = new URL(String(v ?? "").trim()); } catch { return { error: "That doesn't look like a link." }; } const h = u.hostname.toLowerCase();
    if (u.protocol === "http:") return { error: "Links have to start with https. Most stations have one that does." }; if (u.protocol !== "https:" || u.href.length > 400 || u.username || u.password) return { error: "That link won't work here." };
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(h)) return { error: "That link won't work here." };
    if (/(^|\.)(youtube\.com|youtu\.be|twitch\.tv|spotify\.com|soundcloud\.com)$/.test(h)) return { error: "That's a page, not a station. Radio links go straight to the sound, and often end in .mp3 or /stream." };
    if (/\.(m3u|pls|xspf|asx)(\?|$)/i.test(u.pathname)) return /\.(m3u|pls)$/i.test(u.pathname) ? { url: u.href, host: h.replace(/^www\./, ""), list: true } : { error: "That's a playlist file. Open it and paste the https link that's inside." }; return { url: u.href, host: h.replace(/^www\./, "") };
}
export function makeRadio({ emit, send, rank, plotOf, stations, foul, plain, progress = () => {}, playlist = readPlaylist }) {
    const say = (p, text) => send(p, { t: "toast", text }), view = r => r ?? null, all = T => Object.fromEntries(Object.entries(T.plots).filter(([, P]) => P.radio).map(([s, P]) => [s, P.radio]));
    /** Turns what somebody picked into a station. null is off, undefined is no good and they've been told. */
    async function read(p, d) {
        if (d.url !== undefined) { let q = streamLink(d.url); if (q.list) { let inside; try { inside = await playlist(q.url); } catch (e) { say(p, String(e.message)); return undefined; } q = streamLink(inside.replace(/^http:/i, "https:")); if (q.list) q = { error: "That playlist only points to another playlist." }; } if (q.error) { say(p, q.error); return undefined; } const name = plain(String(d.name ?? "")).slice(0, 40); return { i: -2, name: name && !foul(name) ? name : q.host, url: q.url, host: q.host, by: p.name, id: p.id }; }
        const s = stations[max(-1, min(stations.length, Math.floor(Number(d.i))))]; return s ? { i: stations.indexOf(s), name: s.name, url: s.url, by: p.name, id: p.id } : null;
    }
    async function town(T, p, d) { if (!T.rules.radio && !rank(T, p)) return say(p, "Only the staff can change the radio here."); const r = await read(p, d); if (r === undefined) return; T.radio = r; emit(T, { e: "radio", radio: view(r) }); }
    async function home(T, p, d) { const slot = d.slot === undefined ? plotOf(T, p.id) : Number(d.slot), P = T.plots[slot]; if (!P) return; if (P.owner !== p.id && !rank(T, p)) return say(p, `Only ${P.name} can change the music here.`); const r = await read(p, d); if (r === undefined) return; if (r) P.radio = r; else delete P.radio; T.dirty = true; emit(T, { e: "hradio", slot, radio: view(r) }); if (r) progress(T, p, "homeradio"); }
    return { town, home, all, read };
}
