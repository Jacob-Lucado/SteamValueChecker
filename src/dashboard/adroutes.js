// Ads: what the pages ask for, where a click goes, the uploads, and the owner's controls.
import { createReadStream, mkdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { HttpError } from "./http.js";
import { PLACES } from "../ads.js";

const MAX = { image: 8_000_000, video: 40_000_000 }, TYPES = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp4: "video/mp4", mov: "video/mp4", webm: "video/webm" };
export function createAdRoutes({ ads, dir, session, softSession, isOwner, isSupporter, sniff, limiter, clientIp, origins }) {
    const owner = req => { if (!isOwner(session(req))) throw new HttpError(403, "Only the bot owner can see this."); }, path = f => join(dir, f), hits = limiter({ windowMs: 60_000, max: 60 });
    const none = req => { const s = softSession(req); return Boolean(ads.rules().supporters && s?.userId && isSupporter(s.userId) && !isOwner(s)); };
    const desk = () => ({ rules: ads.rules(), places: PLACES, ads: ads.all().map(a => ({ ...a, open: ads.open(a, null), stats: ads.total(a.id), by: ads.byPlace(a.id) })), days: ads.report(30) }), done = r => { if (r?.error) throw new HttpError(400, r.error); return desk(); };
    const drop = ads.sweep = v => { const f = /^\/ads\/m\/([a-f0-9]{24}\.[a-z0-9]{2,4})$/.exec(v ?? "")?.[1]; if (f && !ads.all().some(a => a.image === v || a.video === v)) try { unlinkSync(path(f)); } catch { /* gone already */ } };
    return {
        routes: {
            "GET /api/ads": async (req, _b, url) => { const at = url.searchParams.get("at"); if (!PLACES[at]) throw new HttpError(400, "Bad request."); if (none(req)) return { off: true }; const g = ads.rules().google; return { ...ads.pace(), ads: ads.at(at), ...(at === "site" && g.on && g.slot ? { google: { client: g.client, slot: g.slot } } : {}) }; },
            "GET /api/ads/live": async (req, _b, url) => (none(req) ? {} : ads.live(url.searchParams.get("at")) ?? {}),
            "POST /api/ads/hit": async (req, b) => { if (hits.hit(clientIp(req)).ok && ["seen", "close", "done"].includes(b?.what)) ads.count(String(b.id), String(b.at), b.what); return { ok: true }; },
            "GET /api/admin/ads": async req => { owner(req); return desk(); },
            "POST /api/admin/ads/save": async (req, b) => { owner(req); const was = b.id ? { ...ads.find(String(b.id)) } : {}, r = ads.save(b); if (!r.error) { drop(was.image); drop(was.video); } return { ...done(r), saved: r.ad.id }; },
            "POST /api/admin/ads/turn": async (req, b) => { owner(req); return done(ads.turn(String(b.id), b.on === true) ? {} : { error: "That ad isn't there anymore." }); },
            "POST /api/admin/ads/remove": async (req, b) => { owner(req); const a = ads.remove(String(b.id)); if (a) { drop(a.image); drop(a.video); } return desk(); },
            "POST /api/admin/ads/play": async (req, b) => { owner(req); return done(ads.play(String(b.id), { where: PLACES[b.where] ? b.where : "all", screens: b.screens === true }) ? {} : { error: "That ad isn't there anymore." }); },
            "POST /api/admin/ads/rules": async (req, b) => { owner(req); return done(ads.setRules(b)); }
        },
        /** The ones that aren't plain questions and answers. True when it took care of it. */
        async raw(req, res, url, send) {
            const p = url.pathname, get = req.method === "GET" || req.method === "HEAD"; let m;
            if (get && (m = /^\/ads\/go\/([a-z0-9]{2,20})$/.exec(p))) { const a = ads.find(m[1]); if (a?.url && hits.hit(clientIp(req)).ok) ads.count(a.id, url.searchParams.get("at") ?? "site", "click"); send(res, 302, "", { Location: a?.url || "/", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }); return true; }
            if (get && (m = /^\/ads\/frame\/([a-z0-9]{2,20})$/.exec(p))) { // somebody else's code, shut in a box of its own: it can't see the page, the sign-in or anything we keep
                const a = ads.find(m[1]); if (a?.kind !== "code") { send(res, 404, "Not found", { "Content-Type": "text/plain" }); return true; }
                send(res, 200, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>html,body{margin:0;height:100%;overflow:hidden;background:#10142c;color:#fff;font:14px sans-serif}body{display:grid;place-items:center}</style></head><body>${a.code}</body></html>`, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Frame-Options": "SAMEORIGIN", "Content-Security-Policy": "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; default-src https: data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'" }); return true;
            }
            if (get && (m = /^\/ads\/m\/([a-f0-9]{24}\.([a-z0-9]{2,4}))$/.exec(p))) {
                let total; try { total = statSync(path(m[1])).size; } catch { send(res, 404, "Not found", { "Content-Type": "text/plain" }); return true; } const r = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? "")); let start = 0, end = total - 1, code = 200;
                if (r && (r[1] || r[2])) { if (r[1]) { start = Number(r[1]); end = r[2] ? Math.min(Number(r[2]), total - 1) : total - 1; } else start = Math.max(0, total - Number(r[2])); code = 206; } if (start > end || start >= total) { res.writeHead(416, { "Content-Range": `bytes */${total}` }); res.end(); return true; }
                res.writeHead(code, { "Content-Type": TYPES[m[2]] ?? "application/octet-stream", "Content-Length": end - start + 1, "Accept-Ranges": "bytes", ...(code === 206 ? { "Content-Range": `bytes ${start}-${end}/${total}` } : {}), "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=604800, immutable", "Content-Security-Policy": "sandbox; default-src 'none'" }); if (req.method === "HEAD") res.end(); else createReadStream(path(m[1]), { start, end }).pipe(res); return true;
            }
            if (get && p === "/ads.txt") { const g = ads.rules().google; send(res, g.client ? 200 : 404, g.client ? `google.com, ${g.client.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n` : "Not found", { "Content-Type": "text/plain; charset=utf-8" }); return true; }
            if (req.method === "POST" && p === "/api/admin/ads/upload") {
                owner(req); if (req.headers["x-requested-with"] !== "dashboard" || (req.headers.origin && !origins.includes(req.headers.origin))) throw new HttpError(403, "Request blocked."); const C = []; let size = 0; for await (const c of req) { size += c.length; if (size > MAX.video) throw new HttpError(413, "That file's too big. Pictures can be 8 MB and clips 40 MB."); C.push(c); }
                const buf = Buffer.concat(C), k = sniff(buf); if (!k || !TYPES[k.ext]) throw new HttpError(400, "Use a PNG, JPG, GIF, WebP, MP4 or WebM."); if (buf.length > MAX[k.kind]) throw new HttpError(413, "That picture's over 8 MB."); mkdirSync(dir, { recursive: true }); const f = `${randomBytes(12).toString("hex")}.${k.ext}`; writeFileSync(path(f), buf); send(res, 200, JSON.stringify({ kind: k.kind, url: `/ads/m/${f}` }), { "Content-Type": "application/json" }); return true;
            }
            return false;
        }
    };
}
/** Google's ads need their own scripts and frames let in. Only used on the site's pages, and only while they're switched on. */
export const googleCsp = csp => { const G = "https://*.googlesyndication.com https://*.google.com https://*.doubleclick.net https://*.googleadservices.com https://*.adtrafficquality.google https://*.gstatic.com https://*.googletagservices.com"; return csp.replace("script-src 'self'", `script-src 'self' ${G}`).replace("style-src 'self'", "style-src 'self' 'unsafe-inline'").replace("connect-src 'self'", `connect-src 'self' ${G}`).replace("frame-src 'self'", `frame-src 'self' ${G}`); };
