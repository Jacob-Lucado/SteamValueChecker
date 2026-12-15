// Short links: steamvaluechecker.com/s/CODE (or CODE on a short domain, when SHORT_URL is set) redirects to any web address.
// Members make and manage their own on the dashboard; the site also shortens what it shares (giveaway region pages).
import { createHash } from "node:crypto";
import { HttpError } from "./http.js";
import { isSupporter } from "../supporters.js";
import { SHORT_MAX_PER_USER, validShortCode } from "../shortlinkstore.js";

const DAY_MS = 86400_000, FREE_PER_DAY = 2, SUPPORTER_PER_DAY = 200;
const BOTS = /bot|crawl|spider|preview|discord|slack|telegram|whatsapp|facebookexternalhit|twitter|embedly|skype/i;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function createShortLinks({ db, session, send, origin, shortUrl = null, limiter, clientIp, ownerId = null, now = () => Date.now() }) {
    const shortBase = (shortUrl || `${origin}/s`).replace(/\/+$/, "");
    const shortHost = shortUrl ? new URL(shortUrl).host.toLowerCase() : null;
    const linkFor = code => `${shortBase}/${code}`;

    /** Checks an address before it's shortened: a plain http(s) link that doesn't point back at a short link. */
    function cleanTarget(raw) {
        const text = String(raw ?? "").trim();
        if (!text) throw new HttpError(400, "Paste the link you want to shorten.");
        let u;
        try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`); } catch { throw new HttpError(400, "That doesn't look like a web address."); }
        if (u.protocol !== "https:" && u.protocol !== "http:") throw new HttpError(400, "Only web links (http or https) can be shortened.");
        if (u.username || u.password) throw new HttpError(400, "Links with a username or password in them can't be shortened.");
        if (!u.hostname.includes(".")) throw new HttpError(400, "That doesn't look like a web address.");
        if (u.href.length > 2000) throw new HttpError(400, "That link is too long (2,000 characters at most).");
        const host = u.host.toLowerCase();
        if ((shortHost && host === shortHost) || (host === new URL(origin).host.toLowerCase() && /^\/s\//.test(u.pathname))) throw new HttpError(400, "That's already a short link.");
        return u.href;
    }

    const view = r => ({ code: r.code, short: linkFor(r.code), url: r.url, note: r.note ?? "", created: r.created, expires: r.expires ?? null, clicks: r.clicks, lastClick: r.last_click ?? null });

    /** For the site's own sharing: the same address gets the same short link while it's live. */
    function shorten(url, { expires = null } = {}) {
        const same = db.existingShortLink(url, "site");
        return linkFor((same ?? db.createShortLink({ url, expires, maker: "site" })).code);
    }

    const missing = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link not found</title><meta name="robots" content="noindex"></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1724;color:#cdd9e8;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px">
<div><h1 style="color:#eef4fb;font-size:24px;margin:0 0 8px">This link doesn't go anywhere</h1><p style="color:#8396ad;margin:0 0 18px">It may have expired or been deleted.</p>
<a href="${esc(origin)}/" style="color:#4da3ff">Go to Steam Value Checker</a></div></body></html>`;

    function preview(link) {
        const dest = new URL(link.url);
        return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>You're leaving for ${esc(dest.hostname)}</title><meta name="robots" content="noindex"></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(900px 500px at 15% -10%,#17304d,transparent 60%),#0f1724;color:#cdd9e8;font:16px/1.6 system-ui,sans-serif;padding:24px">
<div style="max-width:560px;width:100%;background:#162134;border:1px solid rgba(148,176,214,.16);border-radius:18px;padding:28px">
<div style="font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#4da3ff">Short link</div>
<h1 style="margin:6px 0 10px;color:#eef4fb;font-size:24px;line-height:1.25">This link goes to <span style="color:#4da3ff">${esc(dest.hostname)}</span></h1>
<p style="margin:0 0 16px;color:#8396ad;font-size:14px;word-break:break-all">${esc(link.url.length > 300 ? link.url.slice(0, 300) + "…" : link.url)}</p>
<p style="margin:0 0 20px;font-size:14px">Someone made this short link without an account. Only continue if you trust where it goes.</p>
<a href="${esc(linkFor(link.code))}?go=1" style="display:inline-block;padding:11px 20px;border-radius:999px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#4da3ff,#7c6cff)">Continue to ${esc(dest.hostname)}</a>
<a href="${esc(origin)}/" style="display:inline-block;margin-left:12px;color:#8396ad;font-size:14px">Go back to safety</a>
<div style="margin-top:24px;padding-top:16px;border-top:1px solid rgba(148,176,214,.16);font-size:13px;color:#8396ad">Make your own short links free at <a href="${esc(origin)}/links" style="color:#4da3ff">steamvaluechecker.com/links</a></div>
</div></body></html>`;
    }

    function redirect(req, res, code) {
        const link = db.shortLink(code);
        if (!link) { send(res, 404, missing(), { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" }); return true; }
        const bot = BOTS.test(String(req.headers["user-agent"] ?? ""));
        // Links made by someone who wasn't signed in get a quick "you're going to ..." stop, so they're no use for disguising a bad site
        if (link.anon && !bot && !/^1$/.test(new URL(req.url, origin).searchParams.get("go") ?? "")) { send(res, 200, preview(link), { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }); return true; }
        if (!bot) db.countShortClick(link.code);
        send(res, 302, "", { Location: link.url, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "strict-origin-when-cross-origin" });
        return true;
    }

    /** Answers short link visits. Returns true when it handled the request. */
    function handle(req, res, url) {
        if (req.method !== "GET" && req.method !== "HEAD") return false;
        const onShortHost = shortHost && String(req.headers.host ?? "").toLowerCase() === shortHost;
        if (onShortHost) {
            const m = url.pathname.match(/^\/([A-Za-z0-9_-]{1,32})\/?$/);
            if (m) return redirect(req, res, m[1]);
            send(res, 302, "", { Location: `${origin}/links`, "Cache-Control": "no-store" }); // the bare short domain goes to the short links page
            return true;
        }
        const m = url.pathname.match(/^\/s\/([A-Za-z0-9_-]{1,32})\/?$/);
        return m ? redirect(req, res, m[1]) : false;
    }

    // Who's making a link, for the daily limit: the account when signed in, else a hash of the address they came from (never stored raw)
    const signedIn = req => { try { return session(req)?.userId ?? null; } catch { return null; } };
    const makerOf = (req, userId) => (userId ? `u:${userId}` : `ip:${createHash("sha256").update("svc-short:" + clientIp(req)).digest("hex").slice(0, 32)}`);
    const unlimited = userId => Boolean(userId) && (String(userId) === String(ownerId) || isSupporter(db, userId, now()));
    function quota(req, userId) {
        const maker = makerOf(req, userId), since = now() - DAY_MS, premium = unlimited(userId);
        const used = db.shortLinksMadeSince(maker, since), limit = premium ? SUPPORTER_PER_DAY : FREE_PER_DAY;
        const oldest = used >= limit ? db.oldestShortLinkSince(maker, since) : null;
        return { maker, premium, used, limit, left: Math.max(0, limit - used), nextAt: oldest ? oldest + DAY_MS : null };
    }

    const routes = {
        // Open to everyone: the short link page works signed out (2 a day), and shows your links when signed in
        "GET /api/shortlinks": async req => {
            const userId = signedIn(req), q = quota(req, userId);
            return { base: shortBase, signedIn: Boolean(userId), premium: q.premium, quota: { used: q.used, limit: q.limit, left: q.left, nextAt: q.nextAt, free: FREE_PER_DAY },
                upgradeUrl: `${origin}/tip`, max: SHORT_MAX_PER_USER, links: userId ? db.userShortLinks(userId).map(view) : [] };
        },
        "POST /api/shortlinks": async (req, body) => {
            const userId = signedIn(req), q = quota(req, userId);
            const lim = limiter.hit(`${q.maker}`);
            if (!lim.ok) throw new HttpError(429, `Slow down a little. Try again in ${Math.ceil(lim.retryAfterS / 60)} minutes.`);
            if (!q.left) {
                throw new HttpError(429, q.premium
                    ? `That's ${q.limit} links today, the daily maximum. More open up over the next day.`
                    : `You've used your ${FREE_PER_DAY} free short links for today. Get a supporter pass for unlimited links and custom endings.`);
            }
            if (userId && db.userShortLinkCount(userId) >= SHORT_MAX_PER_USER) throw new HttpError(400, `You have ${SHORT_MAX_PER_USER} short links, the most you can keep. Delete some to make room.`);
            const target = cleanTarget(body?.url);
            const custom = String(body?.code ?? "").trim();
            if (custom && !q.premium) throw new HttpError(403, "Custom endings come with a supporter pass.");
            if (custom && !validShortCode(custom)) throw new HttpError(400, "Custom endings are 3 to 32 letters, numbers, dashes or underscores, and can't be a word the site uses.");
            const note = userId ? String(body?.note ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || null : null;
            let row;
            try { row = db.createShortLink({ url: target, userId, code: custom || null, note, maker: q.maker, anon: !userId }); }
            catch (e) { if (e.message === "taken") throw new HttpError(409, "Someone already has that ending. Try another."); throw e; }
            const after = quota(req, userId);
            return { link: view(row), quota: { used: after.used, limit: after.limit, left: after.left, nextAt: after.nextAt, free: FREE_PER_DAY } };
        },
        "POST /api/shortlinks/delete": async (req, body) => {
            const userId = signedIn(req);
            if (!userId) throw new HttpError(401, "Please sign in with Discord.");
            if (!db.deleteShortLink(userId, String(body?.code ?? ""))) throw new HttpError(404, "That link is already gone.");
            return { ok: true };
        },
        // Share buttons around the site: shortens the site's own pages only, so it doesn't count toward anyone's limit
        "POST /api/shortlinks/site": async (req, body) => {
            const raw = String(body?.url ?? "");
            let u;
            try { u = new URL(raw, origin); } catch { throw new HttpError(400, "That isn't a page on this site."); }
            if (u.origin !== origin || u.pathname.startsWith("/api/") || u.pathname.startsWith("/auth/") || u.href.length > 1000) throw new HttpError(400, "That isn't a page on this site.");
            const lim = limiter.hit(`site:${clientIp(req)}`);
            if (!lim.ok) throw new HttpError(429, "Slow down a little and try again.");
            return { url: shorten(u.href) };
        }
    };

    return { handle, routes, shorten, linkFor, base: shortBase };
}
