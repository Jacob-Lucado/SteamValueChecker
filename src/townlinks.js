// Links people paste in the game's chat: a short link in place of the long one, a small card saying what it is, and a list of songs and videos to keep.
import { randomBytes } from "node:crypto";
import https from "node:https";
import { isPrivateIp, safeLookup } from "./musicradio.js";
import { safeFetchImage } from "./emojisource.js";
import { isPhishHost } from "./phishlinks.js";
const URLS = /https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]/gi, EACH = 2, KEEP = 100, HOUR = 3600_000;
const clean = (s, n) => String(s ?? "").replace(/&#x([0-9a-f]{1,6});/gi, (_, h) => point(parseInt(h, 16))).replace(/&#(\d{1,7});/g, (_, d) => point(Number(d))).replace(/&quot;/g, "\"").replace(/&(apos|#39);/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const point = c => { try { return c > 31 ? String.fromCodePoint(c) : " "; } catch { return " "; } };
/** Sites everybody knows, fine even where other links are switched off. */
const KNOWN = /(^|\.)(youtube\.com|youtu\.be|soundcloud\.com|twitch\.tv|spotify\.com|steampowered\.com|steamcommunity\.com|steamvaluechecker\.com)$/i;
export const knownSite = url => { try { const u = new URL(url); return u.protocol === "https:" && KNOWN.test(u.hostname); } catch { return false; } };
export const linksIn = t => String(t ?? "").match(URLS) ?? [];
/** A YouTube video's id, from any of the ways they write their links. */
export const youtubeId = url => { try { const u = new URL(url), h = u.hostname.replace(/^(www|m|music)\./, ""), id = h === "youtu.be" ? u.pathname.slice(1, 12) : h === "youtube.com" ? u.searchParams.get("v") ?? /^\/(?:shorts|live|embed|v)\/([\w-]{11})/.exec(u.pathname)?.[1] : null; return /^[\w-]{11}$/.test(id ?? "") ? id : null; } catch { return null; } };

/** Reads the top of a public web page. Inside addresses are refused as it connects, and only the first part is ever read. */
export function readPage(address, { max = 400_000, hops = 3, ms = 7000, mod = https, lookupImpl } = {}) {
  return new Promise((ok, no) => {
    const go = (to, left) => {
      let u; try { u = new URL(to); } catch { return no(new Error("not a link")); } const host = u.hostname.replace(/^\[|\]$/g, ""); if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443") || !/[.:]/.test(host) || /\.(local|internal|lan|home|arpa)$/i.test(host) || ((/^[\d.]+$/.test(host) || host.includes(":")) && isPrivateIp(host))) return no(new Error("not allowed"));
      const q = mod.get(u, { lookup: safeLookup(false, lookupImpl), headers: { "user-agent": "Mozilla/5.0 (compatible; SteamValueChecker/1.0; link preview)", accept: "text/html,audio/*;q=0.8,*/*;q=0.5", "accept-language": "en-US,en;q=0.8" }, timeout: ms }, r => {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); if (left <= 0) return no(new Error("too many redirects")); let n; try { n = new URL(r.headers.location, u).href; } catch { return no(new Error("bad redirect")); } return go(n, left - 1); }
        const type = String(r.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase(), done = body => { r.destroy(); ok({ url: u.href, type, body, name: clean(r.headers["icy-name"], 80) }); }; if (r.statusCode !== 200) { r.resume(); return no(new Error(`HTTP ${r.statusCode}`)); } if (!/html|mpegurl/.test(type)) return done("");
        const C = []; let n = 0, over = false; r.on("data", c => { if (over) return; C.push(c); n += c.length; if (n > max || /<\/head>/i.test(c.toString("latin1"))) { over = true; done(Buffer.concat(C).toString("utf8")); } }); r.on("end", () => { if (!over) { over = true; done(Buffer.concat(C).toString("utf8")); } }); r.on("error", e => { if (!over) no(e); });
      }); const t = setTimeout(() => q.destroy(new Error("too slow")), ms + 2000); q.on("close", () => clearTimeout(t)); q.on("timeout", () => q.destroy(new Error("too slow"))); q.on("error", no);
    }; go(address, hops);
  });
}
/** What a page says about itself, for sharing. */
export function metaOf(html, at) {
  const M = new Map(); for (const m of String(html).matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) { const k = /\b(?:property|name)\s*=\s*["']?([\w:.-]+)/i.exec(m[0])?.[1]?.toLowerCase(), q = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[0]); if (k && q && !M.has(k)) M.set(k, q[1] ?? q[2]); }
  const pick = (...K) => K.map(k => M.get(k)).find(Boolean); let pic = null; try { const u = new URL(clean(pick("og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"), 1500), at); if (u.protocol === "https:") pic = u.href; } catch { /* no picture */ }
  return { title: clean(pick("og:title", "twitter:title") ?? /<title[^>]*>([^<]{1,400})/i.exec(html)?.[1], 110), text: clean(pick("og:description", "twitter:description", "description"), 180), site: clean(pick("og:site_name"), 40), pic };
}

export function makeLinks({ db, shorten = null, tv, beats = null, page = readPage, picture = safeFetchImage, now = Date.now, log = () => {} }) {
  const known = new Map(), pics = new Map(), held = new Map(), hash = () => randomBytes(9).toString("hex");
  const picOf = url => { if (!url) return null; for (const [k, v] of pics) if (v === url) return k; const k = hash(); pics.set(k, url); if (pics.size > 500) pics.delete(pics.keys().next().value); return k; };
  /** Everything a card needs. `play` is what a TV or a radio can do with it. */
  async function look(url) {
    const old = known.get(url); if (old && now() - old.at < 6 * HOUR) return old.card; let host = ""; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { return null; } let card = null; const yt = youtubeId(url);
    try {
      if (yt) { const v = await tv.read(yt); card = v ? { kind: "video", src: `https://www.youtube.com/watch?v=${yt}`, title: v.title, site: "YouTube", pic: picOf(`https://i.ytimg.com/vi/${yt}/mqdefault.jpg`) } : null; }
      else if (/(^|\.)soundcloud\.com$/.test(host) && beats) { const v = await beats.cloud(url); if (v) card = { kind: "song", src: url, title: v.title, site: "SoundCloud", pic: picOf(v.art) }; }
      if (!card) {
        const r = await page(url), path = new URL(r.url).pathname; if (/^audio\/|mpegurl|ogg/.test(r.type) || /\.(m3u8?|pls|aac|mp3)$/i.test(path)) card = { kind: "radio", src: url, title: r.name || host, site: "Radio station or sound", pic: null };
        else if (/^image\//.test(r.type)) card = { kind: "page", title: clean(decodeURIComponent(path.split("/").pop() ?? ""), 80) || "A picture", site: host, pic: picOf(r.url) };
        else { const m = metaOf(r.body, r.url); if (m.title || m.pic) card = { kind: "page", title: m.title || host, text: m.text, site: m.site || host, pic: picOf(m.pic) }; }
      }
    } catch (e) { log(`link card: ${e.message}`); }
    if (card) card.host = host; known.set(url, { at: now(), card }); if (known.size > 400) known.delete(known.keys().next().value); return card;
  }
  const mixOf = id => { try { const L = JSON.parse(db.getMeta(`townmix:${id}`) ?? "[]"); return Array.isArray(L) ? L : []; } catch { return []; } }, keep = (id, L) => db.setMeta(`townmix:${id}`, JSON.stringify(L.slice(-KEEP)));
  return {
    look, mixOf,
    /** Swaps the links in a message for short ones. Says why not when one of them is a known scam. */
    swap(text, max) {
      const L = [...new Set(linksIn(text))], out = []; for (const u of L) { let h; try { h = new URL(u).hostname; } catch { continue; } if (isPhishHost(h)) return { why: "That link is a known scam, so it wasn't sent." }; }
      let t = text; for (const u of L.slice(0, EACH)) { let short = u; if (shorten && u.length > 30 && u.length < 1900) try { short = shorten(u); } catch { /* the long one's fine */ } out.push({ url: u, short: short.replace(/^https?:\/\//, "") }); t = t.split(u).join(`\u0001${out.length - 1}\u0001`); }
      for (const u of L.slice(EACH)) t = t.split(u).join("(link)"); let rest = max; t = t.split(/(\u0001\d\u0001)/).map(s => { if (/^\u0001/.test(s)) return s; const q = s.slice(0, Math.max(0, rest)); rest -= q.length; return q; }).join("");
      return { text: t.replace(/\u0001(\d)\u0001/g, (_, i) => out[i].short), links: out.map(q => ({ s: q.short, h: new URL(q.url).hostname.replace(/^www\./, "") })), urls: out.map(q => q.url) };
    },
    /** Looks the links up after the message is out, and sends a card for each. */
    async cards(T, n, urls, short, emit) { for (const [i, u] of urls.entries()) { if (T.cardsAt > now() - 60_000 ? (T.cardsN = (T.cardsN ?? 0) + 1) > 40 : ((T.cardsAt = now()), (T.cardsN = 1), false)) return; const c = await look(u); if (!c) continue; const id = `${n}_${i}`; held.set(`${T.gid}:${id}`, c); if (held.size > 600) held.delete(held.keys().next().value); emit(T, { e: "card", n, id, s: short[i].s, c }); } },
    pic: async k => { const u = pics.get(k); if (!u) return null; if (typeof u === "object") return u; try { const r = await picture(u, { maxBytes: 3 * 1024 * 1024, timeoutMs: 8000 }); return r; } catch { return null; } },
    /** Somebody's own list: { get }, { add: card }, { url }, { del: number }, { on, all } or { on, one }. */
    async mix(T, p, d, send) {
      const say = text => send(p, { t: "toast", text }), L = mixOf(p.id), back = () => send(p, { t: "mix", L: mixOf(p.id) });
      if (d.add !== undefined || d.url !== undefined) { const c = d.add !== undefined ? held.get(`${T.gid}:${String(d.add)}`) : await look(String(d.url).slice(0, 1500)); if (!c?.src) return say("That can't be kept in a playlist. Videos, songs and stations can."); const M = mixOf(p.id); if (M.some(q => q.src === c.src)) return say("It's already in your playlist."); if (M.length >= KEEP) return say(`That's ${KEEP}, a full playlist. Take something out first.`); M.push({ kind: c.kind, src: c.src, title: c.title, id: youtubeId(c.src) ?? undefined }); keep(p.id, M); say("Saved to your playlist."); return back(); }
      if (d.del !== undefined) { const i = Number(d.del); if (L[i] && L[i].src === d.src) { L.splice(i, 1); keep(p.id, L); } return back(); }
      if (d.on !== undefined) { const some = d.all ? L.filter(q => q.kind !== "radio").slice(0, 5) : [L[Number(d.one)]].filter(Boolean); for (const q of some) await tv.on(T, p, q.kind === "radio" ? { url: q.src, name: q.title, on: d.on } : { add: q.src, on: d.on }, () => false); return; } back();
    }
  };
}
