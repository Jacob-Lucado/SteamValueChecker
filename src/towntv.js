// What's playing where. The plaza has its own line of videos, so does every other screen, and staff can put one on all of them at once.
import { SCREENS } from "../public/town/plan.js";

export const PLAZA = "plaza", SCREEN_NAMES = ["Plaza stage", "Neon Heights", "The beach", "The caves", "The speedway", "Undertown"];
const LINE = 25, EACH = 5, SETS = 60, clean = s => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
/** Which screen a key means: the plaza, another big screen, or a TV somebody put in a house (named by where it stands). */
export function screenOf(key) {
  if (key === PLAZA) return { key, x: SCREENS[0][1], z: SCREENS[0][2], plaza: true }; const s = /^s([1-9])$/.exec(key ?? ""); if (s && SCREENS[s[1]]) return { key, x: SCREENS[s[1]][1], z: SCREENS[s[1]][2] };
  const o = /^o(-?\d{1,3})_(-?\d{1,3})$/.exec(key ?? ""); return o ? { key, x: Number(o[1]), z: Number(o[2]), own: true } : null;
}
export function makeTv({ send, emit, rank, videoOf = () => null, progress = () => {}, clip = () => null, fetcher = fetch, beats = null, station = null }) {
  const fresh = () => ({ list: [], at: 0, skip: new Set(), cant: null }), all = T => (T.tvs ??= new Map()), chan = (T, key) => (key === "cast" ? T.cast : all(T).get(key)) ?? null;
  const show = c => ({ now: c.list[0] ?? null, at: c.at, next: c.list.slice(1) }), view = T => ({ t: Date.now(), cast: T.cast ? show(T.cast) : null, ch: Object.fromEntries([...all(T)].filter(([, c]) => c.list.length).map(([k, c]) => [k, show(c)])) });
  const tell = (T, say) => emit(T, { e: "tv", tv: view(T), ...(say ? { say } : {}) });
  const near = (T, key) => { const s = screenOf(key); return !s || s.plaza ? T.players.size : [...T.players.values()].filter(p => Math.hypot(p.x - s.x, p.z - s.z) < 60).length || 1; };
  const may = (T, p, key) => rank(T, p) > 0 || Boolean(key === PLAZA ? T.rules.plaza : T.rules.tv);
  /** The next one in line. When a video for every screen ends, each screen picks up where it was. */
  function next(T, key) {
    const c = chan(T, key); if (!c) return; const was = c.list.shift(), ad = c.list.length && !was?.ad ? clip(c) : null; if (ad) c.list.unshift(ad); Object.assign(c, { at: Date.now(), skip: new Set(), cant: null });
    if (!c.list.length) { if (key === "cast") { T.cast = null; for (const q of all(T).values()) q.at = Date.now() - (q.held ?? 0); } else all(T).delete(key); } tell(T);
  }
  function put(T, key, v, first = false) {
    if (key === "cast" && !T.cast) { T.cast = fresh(); for (const q of all(T).values()) q.held = Math.max(0, Date.now() - q.at); } if (key !== "cast" && !all(T).has(key)) all(T).set(key, fresh());
    const c = chan(T, key); if (first && c.list.length) c.list.splice(1, 0, v); else c.list.push(v); { const L = c.list; while (L.length > 1 && L[0].radio) { L.shift(); Object.assign(c, { at: Date.now(), skip: new Set(), cant: null }); } } /* a station never ends by itself, so whatever comes next takes over */ if (c.list.length === 1) { c.at = Date.now(); if (key !== "cast" && T.cast) c.held = 0; }
  }
  async function title(id) { // YouTube says what it's called, and whether it may play outside its own site
    try { const r = await fetcher(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(6000) }); if ([400, 401, 403, 404].includes(r.status)) return null; return r.ok ? clean((await r.json()).title).slice(0, 90) : ""; } catch { return ""; }
  }
  /** YouTube and SoundCloud won't say how fast a song is, so we look it up. Everybody's lights get it a moment later. */
  function pace(T, key, v) { if (!beats || v.ad || v.bpm || v.radio) return; void beats.tempoOf(v.title).then(b => { if (b && !v.bpm && chan(T, key)?.list.includes(v)) { v.bpm = b; v.off = 0; tell(T); } }); }
  /** What a link or a video's id plays: { id, title }, or null. */
  async function read(what) { const s = String(what ?? "").trim(), id = /^[A-Za-z0-9_-]{11}$/.test(s) ? s : /(?:[?&]v=|youtu\.be\/|shorts\/|live\/|embed\/|\/v\/)([A-Za-z0-9_-]{11})/.exec(s)?.[1]; if (id) { const t = await title(id); return t === null ? null : { id, title: t || "A video" }; } return beats ? beats.cloud(s) : null; }
  return {
    view, next, may, read,
    /** One song on every screen, for the prank that makes the island dance. */
    everywhere(T, v, p) { const q = { ...v, by: p.id, name: p.name, d: 0 }; if (T.cast) { T.cast.list.unshift(q); Object.assign(T.cast, { at: Date.now(), skip: new Set(), cant: null }); } else put(T, "cast", q); tell(T, null); pace(T, "cast", q); return q; },
    /** Takes one song off every screen, if it's still the one that's on. */
    off(T, id) { if (T.cast?.list[0]?.id === id) next(T, "cast"); },
    /** Stops one screen, or everything when no screen's named. */
    stop(T, key) { if (key) return next(T, key); T.cast = null; all(T).clear(); tell(T); },
    /** A video on every screen right now, put there by the site rather than by a person. */
    cast(T, v) { const was = T.cast; if (was?.list[0]) { was.list.unshift(v); was.at = Date.now(); } else put(T, "cast", v); tell(T, null); },
    tick(T, now) { for (const [k, c] of [["cast", T.cast], ...all(T)]) { const v = c?.list[0]; if (v && !v.radio && !(T.cast && k !== "cast") && now - c.at > ((v.d || 3600) + 20) * 1000) next(T, k); } },
    /** Something a player's TV said. slow: whether they're asking too fast. */
    async on(T, p, d, slow) {
      const no = text => send(p, { t: "toast", text }), now = Date.now(), staff = rank(T, p) > 0;
      if (d.add || d.mine || d.station !== undefined || d.url !== undefined) {
        const cast = Boolean(d.all) && staff, s = screenOf(d.on ?? PLAZA); if (!s) return; if (!cast && !may(T, p, s.key)) return no(s.plaza ? "The plaza screen is for staff. Any other screen's fair game." : "Only the staff can put videos on right now.");
        if (s.own && !cast && Math.hypot(p.x - s.x, p.z - s.z) > 25) return no("You're too far from that TV."); if (d.mine) { d.add = videoOf(p.id); if (!d.add) return no("Streamify hasn't told us which video that is. Paste its link instead."); }
        const key = cast ? "cast" : s.key; if (String(d.add ?? d.url ?? "").length > 400 || slow("lTv", 1500)) return; const L = chan(T, key)?.list ?? [];
        if (L.length >= LINE || (!staff && L.filter(v => v.by === p.id).length >= EACH)) return no("The line's full. Let a few play first."); if (s.own && !all(T).has(key) && all(T).size >= SETS) return no("Too many TVs are on at once. Try again in a bit.");
        const tuned = d.add ? null : await station?.(p, { i: d.station, ...(d.url ? { url: d.url } : {}), name: d.name }); if (!d.add && !tuned) return; const got = tuned ? { id: `rd${hash(tuned.url)}`, title: tuned.name, radio: { i: tuned.i, name: tuned.name, url: tuned.url, host: tuned.host ?? null, by: p.name, id: p.id } } : await read(d.add); if (!got) return no("That can't be played here. Try another link to a YouTube video or a SoundCloud song."); if (T.players.get(p.id) !== p) return;
        const name = got.title, q = { ...got, by: p.id, name: p.name, d: 0 }; put(T, key, q); pace(T, key, q); tell(T, cast ? `${p.name} put ${name || "a video"} on every screen` : s.plaza ? `${p.name} put on ${name || "a video"}` : null); if (!cast && !s.plaza) no(L.length > 1 ? "It's in line." : "It's on."); progress(T, p, "video", 1, true); return;
      }
      const key = String(d.ch ?? PLAZA), c = chan(T, key), v = c?.list[0]; if (!v) return; const half = Math.ceil(near(T, key === "cast" ? PLAZA : key) / 2);
      if (d.dur) { if (v.id === d.id && !v.d) v.d = Math.max(5, Math.min(6 * 3600, Math.round(Number(d.dur)) || 0)); }
      else if (d.wave) { if (v.id !== d.id || !v.id.startsWith("sc") || v.wave !== undefined || !beats) return; v.wave = null; const w = await beats.wave(String(d.wave)); if (w) { v.wave = w; tell(T); } const long = Number(d.ms) / 1000, f = long > 0 && !v.tapped ? await beats.first?.(v.title, String(d.wave), long).catch(() => null) : null; if (f && !v.tapped && chan(T, key)?.list.includes(v)) { Object.assign(v, f); tell(T); } }
      else if (d.tap) { if (v.id !== d.id) return; if (v.by !== p.id && !staff) return no("Only whoever put it on can set the beat."); const b = Number(d.tap), o = Number(d.off); if (b >= 50 && b <= 220 && Number.isFinite(o)) { v.bpm = Math.round(b * 100) / 100; v.off = Math.round(o * 1000) / 1000; v.tapped = true; tell(T); } }
      else if (d.end) { if (v.id === d.end && now - c.at > Math.max(4000, (v.d || 20) * 1000 - 6000)) next(T, key); }
      else if (d.bad) { if (v.id !== d.bad) return; (c.cant ??= new Set()).add(p.id); if (v.by === p.id || c.cant.size >= half) next(T, key); }
      else if (d.skip) { if (v.by === p.id || staff) return next(T, key); if (v.ad) return; if (key === "cast") return no("That one's from the staff, so only they can skip it."); c.skip.add(p.id); if (c.skip.size >= half) next(T, key); else emit(T, { e: "say", text: `${p.name} wants to skip this one (${c.skip.size} of ${half})` }); }
    }
  };
}
