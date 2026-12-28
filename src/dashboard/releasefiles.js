// App downloads, handed out from our own address. The file is passed straight through, so nothing is kept on our disk.
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { HttpError } from "./http.js";

const APPS = { streamify: "Streamify", booster: "LucadoBooster" };
const TAG = /^v?\d+(\.\d+){1,3}$/, FILE = /^(Streamify|LucadoBooster)[\w.-]{0,60}\.(exe|zip|dmg|sha256)$/;

/** Where a release file lives on our side. null stays null. */
export const ownUrl = (origin, app, tag, file) => (file ? `${origin}/${app}/get/${tag}/${file}` : null);

export function createReleaseFiles({ fetchImpl, clientIp, limit }) {
    /** Handles /<app>/get/<tag>/<file>. Returns false when the address isn't one of these. */
    return async function get(req, res, path) {
        const m = /^\/(streamify|booster)\/get\/([^/]+)\/([^/]+)$/.exec(path); if (!m || !["GET", "HEAD"].includes(req.method)) return false;
        const [, app, tag, file] = m, source = app === "streamify" && file === "Streamify-source.zip";
        if (!TAG.test(tag) || !(source || (FILE.test(file) && file.startsWith(APPS[app])))) throw new HttpError(404, "Not found.");
        const lim = limit.hit(clientIp(req)); if (!lim.ok) throw new HttpError(429, `Too many downloads. Try again in ${lim.retryAfterS}s.`);
        const from = `https://github.com/Jacob-Lucado/${APPS[app]}/${source ? `archive/refs/tags/${tag}.zip` : `releases/download/${tag}/${file}`}`;
        const stop = new AbortController(); res.on("close", () => stop.abort());
        let r; try { r = await fetchImpl(from, { method: req.method, headers: req.headers.range ? { Range: req.headers.range } : {}, signal: stop.signal }); } catch { if (res.destroyed) return true; throw new HttpError(503, "The download isn't available right now. Try again in a minute."); }
        if (![200, 206, 416].includes(r.status)) { r.body?.cancel?.().catch(() => {}); throw new HttpError(r.status === 404 ? 404 : 503, r.status === 404 ? "Not found." : "The download isn't available right now. Try again in a minute."); }
        const h = { "Content-Type": file.endsWith(".sha256") ? "text/plain; charset=utf-8" : "application/octet-stream", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" };
        for (const k of ["content-length", "content-range", "accept-ranges"]) { const v = r.headers?.get?.(k); if (v && !(k === "content-length" && r.headers.get("content-encoding"))) h[k] = v; }
        res.writeHead(r.status, h); if (req.method === "HEAD" || !r.body) { res.end(); return true; }
        try { await pipeline(Readable.fromWeb(r.body), res); } catch { res.destroy(); } // they closed it, or the line dropped: their browser can resume
        return true;
    };
}
