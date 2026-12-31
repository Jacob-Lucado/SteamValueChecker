// Our own ads: what they say, where and when they show, and how they did. The pictures and clips sit on disk, the rest is one small list.
import { randomBytes } from "node:crypto";

export const PLACES = { town: "Hometown", site: "The website", arcade: "The Arcade", junkies: "Game Junkies" };
export const KINDS = ["card", "image", "video", "youtube", "code"];
const DAY = 86_400_000, NEW_YORK = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
export const clockOf = t => { const p = Object.fromEntries(NEW_YORK.formatToParts(t).map(q => [q.type, q.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) }; };
const text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), num = (v, lo, hi, d) => { const n = Number(v); return v !== "" && v !== null && v !== undefined && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : d; };
export const youtubeId = v => { const s = String(v ?? "").trim(); return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : /(?:[?&]v=|youtu\.be\/|shorts\/|live\/|embed\/)([A-Za-z0-9_-]{11})/.exec(s)?.[1] ?? null; };
/** Links go to our own pages or to a normal web address, nothing else. */
export const linkOf = v => { const s = String(v ?? "").trim().slice(0, 600); if (!s) return ""; if (/^[/\\]/.test(s)) return /^\/(?![/\\])/.test(s) ? s : null; try { const u = new URL(/^[a-z]+:/i.test(s) ? s : `https://${s}`); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; } catch { return null; } };

const all = ["town", "site", "arcade", "junkies"], own = (id, title, words, button, url, colors, places = all) => ({ id, kind: "card", title, text: words, button, url, colors, image: `/ads/${id}.webp`, places, on: true, weight: 1, secs: 14, ours: true });
export const STARTERS = [
    own("bot", "Never overpay for a game again", "Add Steam Value Checker to your Discord. It's free.", "Add the bot", "/invite?src=ad", ["#0b1f5c", "#35c9ff"]),
    own("hometown", "An island that's all yours", "Explore, build, race and hang out. It runs in your browser.", "Play Hometown", "/town", ["#0d2350", "#3fa0ff"], ["site", "arcade", "junkies"]),
    own("follow", "Meet the guy who built this", "Jacob posts what's coming next on X.", "Follow on X", "https://x.com/intent/follow?screen_name=twit_user69", ["#04161d", "#1fb6c9"]),
    own("arcade", "More games in the Arcade", "Racers, shooters, dungeons and a very big stick.", "Play", "/#/arcade", ["#06302c", "#0fa08a"], ["town", "site", "junkies"]),
    own("junkies", "Your games deserve a page", "Game Junkies fills yours in by itself, trophies and all.", "Take a look", "/junkies", ["#1a0a3c", "#f060d0"], ["town", "site", "arcade"]),
    own("streamify", "Make your stream sing", "Song requests, now playing and overlays that move to the music.", "Get Streamify", "/streamify", ["#04210f", "#0f9a4c"]),
    own("booster", "Give your games some room", "Lucado Booster clears out what's slowing your PC down.", "Get the Booster", "/booster", ["#26080a", "#d8321f"]),
    own("wishlist", "Your wishlist, on sale", "Get a message the moment a game hits your price.", "Set an alert", "/#/wishlist", ["#101a4a", "#4b43d8"]),
    own("custom", "Want a custom made character?", "Tell us who you are and we'll build you, mask and all.", "Talk to a staff member", "/livechat?about=character", ["#2a0f3f", "#ff7a4d"]),
    own("vote", "Got a second to help?", "A vote on Top.gg helps other people find the bot.", "Vote", "/topgg", ["#5a0f45", "#e8316e"])
];
const RULES = { on: true, first: 4, every: 12, cap: 8, quiet: 60, supporters: true, tv: 0, signs: 25, places: { town: true, site: true, arcade: true, junkies: true }, google: { on: false, client: "", slot: "" } };

export function makeAds({ db, now = Date.now, log = () => {} }) {
    const read = (k, d) => { try { return JSON.parse(db.getMeta(k)) ?? d; } catch { return d; } }, write = (k, v) => db.setMeta(k, JSON.stringify(v));
    let list = read("ads", null), stats = read("adstats", {}), dirty = false, live = null, n = 0; const said = read("adrules", {}), rules = { ...RULES, ...said, places: { ...RULES.places, ...said.places }, google: { ...RULES.google, ...said.google } }, hooks = [];
    if (!list) list = STARTERS.map(a => ({ ...a, made: now() })); else { const had = new Set([...list.map(a => a.id), ...read("adsgone", [])]); for (const a of STARTERS) if (!had.has(a.id)) list.push({ ...a, made: now() }); }
    const keep = () => write("ads", list), find = id => list.find(a => a.id === id) ?? null;
    /** Whether an ad may show somewhere right now: switched on, inside its dates, and at the right time of day (Eastern). */
    function open(a, place, t = now()) { if (!a.on || (place && (!a.places.includes(place) || !rules.places[place]))) return false; if ((a.from && t < a.from) || (a.to && t > a.to)) return false; if (a.h0 !== undefined && a.h0 !== null && a.h1 !== null && a.h1 !== undefined && a.h0 !== a.h1) { const h = clockOf(t).hour; if (a.h0 < a.h1 ? h < a.h0 || h >= a.h1 : h < a.h0 && h >= a.h1) return false; } if (a.max && total(a.id).seen >= a.max) return false; return true; }
    const show = a => ({ id: a.id, kind: a.kind, title: a.title, text: a.text, button: a.button, link: Boolean(a.url), image: a.image ?? null, video: a.video ?? null, youtube: a.youtube ?? null, colors: a.colors, secs: a.secs, weight: a.weight, sponsor: a.sponsor || null, sound: Boolean(a.sound) });
    const total = id => { const s = { seen: 0, click: 0, close: 0, done: 0 }; for (const d of Object.values(stats)) for (const p of Object.values(d[id] ?? {})) for (const k of Object.keys(s)) s[k] += p[k] ?? 0; return s; };
    function count(id, place, what) { if (!find(id) || !PLACES[place] || !["seen", "click", "close", "done"].includes(what)) return false; const d = (stats[clockOf(now()).day] ??= {}), p = ((d[id] ??= {})[place] ??= {}); p[what] = (p[what] ?? 0) + 1; dirty = true; return true; }
    /** Puts an ad in front of everybody who's here right now. where: one place or all; screens: also on Hometown's big screens. */
    function play(id, { where = "all", screens = false } = {}) { const a = find(id); if (!a) return null; live = { n: `${now().toString(36)}${n++}`, at: now(), where, ad: show(a) }; for (const f of hooks) { try { f({ ad: show(a), raw: a, where, screens }); } catch (e) { log("ads", e); } } a.last = now(); keep(); return live; }
    return {
        /** Another process changed them: read them again. */ reload() { list = read("ads", null) ?? list; const r = read("adrules", null); if (r) Object.assign(rules, r, { places: { ...RULES.places, ...r.places }, google: { ...RULES.google, ...r.google } }); }, rules: () => rules, all: () => list, find, open, show, count, play, total, onPlay: f => hooks.push(f),
        /** Everything one place may show, for the browser to take turns with. */
        at: place => (rules.on && rules.places[place] ? list.filter(a => open(a, place)).map(show) : []),
        /** For the signs and quiet screens in Hometown: pictures only. */
        signs: () => list.filter(a => (a.kind === "card" || a.kind === "image") && a.places.includes("town") && open(a, null)).map(show),
        /** A clip for between two videos on the big screens. */
        clip: () => { const L = list.filter(a => (a.kind === "youtube" || a.kind === "video") && open(a, "town")); return L.length ? L[Math.floor(Math.random() * L.length)] : null; },
        pace: () => ({ on: rules.on, first: rules.first, every: rules.every, cap: rules.cap, quiet: rules.quiet }),
        live: place => (live && now() - live.at < 90_000 && (live.where === "all" || live.where === place) ? { n: live.n, ad: live.ad } : null),
        save(b) {
            const old = b.id ? find(String(b.id)) : null, kind = KINDS.includes(b.kind) ? b.kind : "card", url = linkOf(b.url); if (b.id && !old) return { error: "That ad isn't there anymore." }; if (url === null) return { error: "That link doesn't look right. Use a web address, or a page here like /town." };
            const yt = kind === "youtube" ? youtubeId(b.youtube) : null, file = v => (/^\/ads\/(m\/[a-f0-9]{24}\.[a-z0-9]{2,4}|[a-z]+\.webp)$/.test(v ?? "") ? v : null), hex = c => (/^#[0-9a-f]{6}$/i.test(c ?? "") ? c : null), date = v => { const t = Number(v); return Number.isFinite(t) && t > 0 ? t : null; };
            if (kind === "youtube" && !yt) return { error: "Paste a link to one YouTube video." }; if (kind === "image" && !file(b.image)) return { error: "Pick a picture first." }; if (kind === "video" && !file(b.video)) return { error: "Pick a clip first." }; if (kind === "code" && !String(b.code ?? "").trim()) return { error: "Paste the code the ad network gave you." }; if (kind === "card" && !text(b.title, 60)) return { error: "Give it a headline." };
            const a = { ...(old ?? { id: randomBytes(5).toString("hex"), made: now() }), kind, name: text(b.name, 60), title: text(b.title, 60), text: text(b.text, 140), button: text(b.button, 24), url, image: file(b.image), video: kind === "video" ? file(b.video) : null, youtube: yt, code: kind === "code" ? String(b.code).slice(0, 12_000) : null, colors: [hex(b.colors?.[0]) ?? "#1b1f4a", hex(b.colors?.[1]) ?? "#6d5cff"], places: Object.keys(PLACES).filter(p => (b.places ?? []).includes(p)), on: b.on !== false, weight: num(b.weight, 1, 10, 1), secs: num(b.secs, 5, 180, 14), sponsor: text(b.sponsor, 40), sound: b.sound === true, from: date(b.from), to: date(b.to), h0: num(b.h0, 0, 23, null), h1: num(b.h1, 0, 24, null), max: num(b.max, 0, 10_000_000, 0), repeat: num(b.repeat, 0, 1440, 0), playAt: date(b.playAt), playWhere: PLACES[b.playWhere] ? b.playWhere : "all", playScreens: b.playScreens === true };
            if (!a.places.length) return { error: "Pick at least one place for it." }; if (a.to && a.from && a.to < a.from) return { error: "It ends before it starts." }; if (a.repeat && a.repeat < 5) a.repeat = 5; if (a.repeat && !(a.last > 0)) a.last = now(); if (old) list[list.indexOf(old)] = a; else { if (list.length >= 100) return { error: "That's a hundred ads. Delete one first." }; list.push(a); } keep(); return { ad: a };
        },
        /** Brings back the ones that came with it. How many were missing. */
        restore() { const had = new Set(list.map(a => a.id)), L = STARTERS.filter(a => !had.has(a.id)); for (const a of L) list.push({ ...a, made: now() }); write("adsgone", []); keep(); return L.length; },
        turn(id, on) { const a = find(id); if (!a) return false; a.on = Boolean(on); keep(); return true; },
        remove(id) { const a = find(id); if (!a) return null; list = list.filter(q => q !== a); if (a.ours) write("adsgone", [...new Set([...read("adsgone", []), id])]); keep(); return a; },
        setRules(b) {
            Object.assign(rules, { on: b.on !== false, first: num(b.first, 0, 120, rules.first), every: num(b.every, 1, 240, rules.every), cap: num(b.cap, 0, 100, rules.cap), quiet: num(b.quiet, 0, 1440, rules.quiet), supporters: b.supporters !== false, tv: num(b.tv, 0, 50, rules.tv), signs: num(b.signs, 0, 600, rules.signs) }); for (const p of Object.keys(PLACES)) rules.places[p] = b.places?.[p] !== false;
            const g = b.google ?? {}, client = String(g.client ?? "").trim().replace(/^pub-/, "ca-pub-"), slot = String(g.slot ?? "").trim(); if (client && !/^ca-pub-\d{16}$/.test(client)) return { error: "The AdSense publisher ID looks like ca-pub- and then 16 digits." }; if (slot && !/^\d{6,14}$/.test(slot)) return { error: "The AdSense ad unit is a number, usually 10 digits." }; rules.google = { on: g.on === true && Boolean(client), client, slot }; write("adrules", rules); return { rules };
        },
        report(days = 30) { const t = now(), D = Array.from({ length: days }, (_, i) => clockOf(t - (days - 1 - i) * DAY).day); return D.map(d => { const o = { day: d, seen: 0, click: 0 }; for (const q of Object.values(stats[d] ?? {})) for (const p of Object.values(q)) { o.seen += p.seen ?? 0; o.click += p.click ?? 0; } return o; }); },
        byPlace(id) { const o = {}; for (const d of Object.values(stats)) for (const [k, p] of Object.entries(d[id] ?? {})) { const q = (o[k] ??= { seen: 0, click: 0 }); q.seen += p.seen ?? 0; q.click += p.click ?? 0; } return o; },
        /** Plays whatever's due, and writes the numbers down. */
        tick() { const t = now(); for (const a of list) if (a.on) { if (a.playAt && t >= a.playAt) { const late = t - a.playAt > 10 * 60_000; a.playAt = null; keep(); if (!late) play(a.id, { where: a.playWhere, screens: a.playScreens }); } else if (a.repeat && rules.on && t - (a.last ?? 0) >= a.repeat * 60_000 && open(a, null)) play(a.id, { where: a.playWhere, screens: a.playScreens }); } if (dirty) { dirty = false; const old = clockOf(t - 90 * DAY).day; for (const d of Object.keys(stats)) if (d < old) delete stats[d]; write("adstats", stats); } }
    };
}
