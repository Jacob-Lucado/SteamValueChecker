// GIFs in the game's chat: a GIPHY or Tenor link turns into the picture itself, and nothing else does.
import { metaOf, readPage } from "./townlinks.js";
const HOST = /^(media\d*|c|i)\.(giphy|tenor)\.com$/i, ID = /^[A-Za-z0-9]{8,40}$/;
/** The picture at the end of a link, when it's one that can be worked out from the link alone. */
export function gifOf(url) {
    let u; try { u = new URL(url); } catch { return null; } if (u.protocol !== "https:" || u.username || u.port) return null; const h = u.hostname.replace(/^www\./, "").toLowerCase(), P = u.pathname.split("/").filter(Boolean);
    if (/(^|\.)giphy\.com$/.test(h)) { const last = (P.at(-1) ?? "").replace(/\.(gif|webp|mp4)$/i, ""), id = h === "giphy.com" ? (["gifs", "stickers", "embed", "clips", "media"].includes(P[0]) ? (P[0] === "media" || P[0] === "embed" ? P[1] : P.at(-1))?.split("-").pop() : null) : [...P].reverse().find(q => ID.test(q) && !/^(giphy|media)$/i.test(q) && !/^v1/.test(q)) ?? last; return ID.test(id ?? "") ? `https://media.giphy.com/media/${id}/200.gif` : null; }
    if (HOST.test(h) && /tenor/.test(h) && /^[\w-]{6,60}$/.test(P.find(q => q !== "m") ?? "") && /^[\w.%-]{1,160}\.(gif|webp)$/i.test(P.at(-1))) return `https://${h}/${P.join("/")}`;
    return null;
}
/** Tenor's own pages don't say which file it is until you read them. */
export const isGifPage = url => /^https:\/\/(www\.)?tenor\.com\/([a-z]{2}(-[A-Z]{2})?\/)?view\/[\w%.-]{1,200}$/.test(url);
export async function readGif(url, page = readPage) { const r = await page(url); return /(^|\.)tenor\.com$/i.test(new URL(r.url).hostname) ? gifOf(metaOf(r.body, r.url).pic ?? "") : null; }
/** Looks GIFs up by name. It only works once there's a GIPHY key. */
export async function findGifs(q, key, get = fetch) {
    const u = new URL(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}`); u.searchParams.set("api_key", key); u.searchParams.set("limit", "24"); u.searchParams.set("rating", "pg-13"); if (q) u.searchParams.set("q", q);
    const r = await get(u, { signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error(`GIPHY said ${r.status}`); const j = await r.json();
    return (j.data ?? []).filter(g => ID.test(g.id)).map(g => ({ url: `https://media.giphy.com/media/${g.id}/200.gif`, small: `https://media.giphy.com/media/${g.id}/100.gif`, name: String(g.title ?? "").slice(0, 80) }));
}
