// Streamify's online side. The desktop app talks to /api/streamify/v1/* (same shapes the app has always used), and a few
// public pages live under /streamify/* (Twitch login fallback, the update feed, the download, the logo).
// Everything here is outside the dashboard's normal route table because the app isn't a browser: it sends PATCH requests,
// a Bearer token instead of a cookie, and no dashboard headers.
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { HttpError } from "./http.js";

const REPO = "Jacob-Lucado/Streamify";
const ACCESS_TTL_S = 3600;
const MAX_SETTINGS_CHARS = 600_000; // base64 YAML of the app's settings; real ones are a few KB
// What the app asks Twitch for (kept in step with Streamify's TwitchOAuth/Scopes.cs)
export const STREAMIFY_TWITCH_SCOPES = ["bits:read", "channel:bot", "channel:manage:polls", "channel:manage:redemptions", "channel:moderate", "channel:read:polls", "channel:read:redemptions",
    "channel:read:subscriptions", "channel:read:vips", "chat:edit", "chat:read", "moderation:read", "moderator:manage:announcements", "moderator:manage:automod", "moderator:manage:automod_settings",
    "moderator:manage:banned_users", "moderator:manage:blocked_terms", "moderator:manage:chat_settings", "moderator:read:automod_settings", "moderator:read:blocked_terms", "moderator:read:chat_settings",
    "moderator:read:chatters", "moderator:read:followers", "user:bot", "user:read:chat", "user:write:chat"];

const pick = (o, ...keys) => { for (const k of keys) { const v = o?.[k]; if (v !== undefined && v !== null) return v; } return undefined; };
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** One open request the way the app reads it back (its RequestObject; the app matches names without caring about case). */
export const requestView = (r, uuid) => ({ queueid: r.id, uuid, trackid: r.trackid ?? "", artist: r.artist, title: r.title, length: r.length ?? "", requester: r.requester ?? "",
    albumcover: r.albumcover ?? "", playerType: r.player ?? "", streamId: r.stream_id ?? "" });

export function createStreamifyApi({ db, readJson, send, json, clientIp, limiter, now = () => Date.now(), publicDir, twitchClientId = process.env.TWITCH_CLIENT_ID ?? "", fetchImpl = globalThis.fetch, origin = "https://steamvaluechecker.com" }) {
    // Short-lived access tokens handed out by /auth. Memory only: after a restart the app gets a 401 and signs in again by itself.
    const access = new Map();
    const sweep = () => { const t = now(); for (const [k, v] of access) if (v.exp < t) access.delete(k); };

    function bearer(req) {
        const m = /^Bearer\s+(\S{10,200})$/i.exec(String(req.headers.authorization ?? ""));
        return m ? m[1] : null;
    }
    function who(req) {
        const tok = bearer(req), a = tok ? access.get(tok) : null;
        if (!a || a.exp < now()) throw new HttpError(401, "Sign in again.");
        return a;
    }
    const ok = (res, body = {}) => json(res, 200, body);

    // ----- the latest release on GitHub, for the update feed and the download button -----
    let rel = { at: 0, data: null };
    async function latestRelease() {
        if (now() - rel.at < 30 * 60_000) return rel.data;
        try {
            const r = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "SteamValueChecker" }, signal: AbortSignal.timeout(10_000) });
            const d = r.ok ? await r.json() : null;
            const find = name => d?.assets?.find(a => a.name === name) ?? null;
            const exe = find("Streamify.exe"), zip = find("Streamify.zip");
            rel = { at: now(), data: d ? { tag: d.tag_name, name: d.name, url: d.html_url, exe: exe?.browser_download_url ?? null, zip: zip?.browser_download_url ?? null,
                size: (exe ?? zip)?.size ?? null, updateXml: find("update.xml")?.browser_download_url ?? null, published: d.published_at } : null };
        } catch { rel = { at: now() - 25 * 60_000, data: rel.data }; } // try again in 5 minutes, keep what we had
        return rel.data;
    }
    let xmlCache = { at: 0, body: null };
    async function updateXml() {
        if (xmlCache.body && now() - xmlCache.at < 30 * 60_000) return xmlCache.body;
        const r = await latestRelease();
        let body = null;
        if (r?.updateXml) {
            try { const x = await fetchImpl(r.updateXml, { signal: AbortSignal.timeout(10_000) }); if (x.ok) body = (await x.text()).slice(0, 20_000); } catch { /* fall through */ }
        }
        // No release yet: a version nobody is below, so the app never offers an update that isn't there
        body ??= `<?xml version="1.0" encoding="UTF-8"?>\n<item>\n    <version>0.0.0.0</version>\n    <url>https://github.com/${REPO}/releases</url>\n    <mandatory>false</mandatory>\n</item>\n`;
        xmlCache = { at: now(), body };
        return body;
    }

    // ----- the manual Twitch login page (for when the app's own login can't open a local port) -----
    function twitchLoginPage() {
        const redirect = origin + "/streamify/twitch-login";
        const auth = twitchClientId ? `https://id.twitch.tv/oauth2/authorize?response_type=token&client_id=${encodeURIComponent(twitchClientId)}&redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(STREAMIFY_TWITCH_SCOPES.join(" "))}&force_verify=true` : "";
        return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Streamify · Twitch login</title><link rel="icon" href="/streamify/logo.png">
<style>
:root{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(1200px 600px at 20% -10%,#1d2a44 0,#0b0f17 55%);color:#e6edf6;font:15px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
.card{width:min(520px,calc(100vw - 32px));background:#111826;border:1px solid #233049;border-radius:18px;padding:28px;box-shadow:0 20px 60px #0008}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:18px}.brand img{width:40px;height:40px;border-radius:10px}.brand b{font-size:20px;letter-spacing:.01em}
p{color:#a9b4c6;margin:0 0 14px}.btn{display:inline-flex;align-items:center;gap:8px;background:#66c0f4;color:#06121e;border:0;border-radius:10px;padding:11px 18px;font-weight:800;font-size:15px;text-decoration:none;cursor:pointer}
.btn.twitch{background:#9146ff;color:#fff}.tok{display:flex;gap:8px;margin:14px 0}.tok input{flex:1;background:#0b111c;border:1px solid #233049;border-radius:10px;color:#e6edf6;padding:10px;font:13px ui-monospace,Consolas,monospace}
.warn{background:#2a1d12;border:1px solid #5a3a1a;color:#f5c58a;border-radius:10px;padding:10px 12px;font-size:13px}.small{font-size:13px;color:#7f8ba0}[hidden]{display:none!important}
</style></head><body><main class="card">
<div class="brand"><img src="/streamify/logo.png" alt=""><b>Streamify</b></div>
<section id="start"><p>Use this if Streamify's normal Twitch login doesn't open. Log in with Twitch here, then paste the code into Streamify's <b>Manual login</b> window.</p>
${auth ? `<a class="btn twitch" href="${escHtml(auth)}">Log in with Twitch</a>` : `<div class="warn">Twitch login isn't set up on this site yet.</div>`}</section>
<section id="done" hidden><p>Copy this code and paste it into Streamify. Treat it like a password: anyone with it can act as your Twitch account in chat.</p>
<div class="tok"><input id="code" type="password" readonly aria-label="Your Twitch code"><button class="btn" id="copy" type="button">Copy</button></div>
<p class="small">The code is only shown here, in your browser. Steam Value Checker never sees or stores it.</p></section>
<section id="fail" hidden><div class="warn" id="why"></div></section>
</main><script>
(function(){var h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search),t=h.get("access_token");
if(t){document.getElementById("start").hidden=true;document.getElementById("done").hidden=false;var i=document.getElementById("code");i.value=t;history.replaceState(null,"",location.pathname);
document.getElementById("copy").onclick=function(){i.type="text";i.select();try{navigator.clipboard.writeText(t)}catch(e){document.execCommand("copy")}this.textContent="Copied";i.type="password"}}
else if(q.get("error")){document.getElementById("start").hidden=true;document.getElementById("fail").hidden=false;document.getElementById("why").textContent="Twitch said: "+(q.get("error_description")||q.get("error"))+". Try again."}})();
</script></body></html>`;
    }

    /** Handles Streamify's addresses. Returns true when it answered. */
    async function handle(req, res, url) {
        const path = url.pathname;
        if (!path.startsWith("/api/streamify/v1/") && !path.startsWith("/streamify/") && path !== "/api/premium-status") return false;

        // ----- public pages -----
        if (req.method === "GET" && path === "/streamify/twitch-login") { send(res, 200, twitchLoginPage(), { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" }); return true; }
        if (req.method === "GET" && (path === "/streamify/logo.png" || path === "/streamify/twitch.png")) {
            const buf = await readFile(join(publicDir, "streamify-logo.png")).catch(() => null);
            if (!buf) throw new HttpError(404, "Not found.");
            send(res, 200, buf, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" }); return true;
        }
        if (req.method === "GET" && /^\/streamify\/update(-beta|-dev)?\.xml$/.test(path)) { send(res, 200, await updateXml(), { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" }); return true; }
        if (req.method === "GET" && path === "/streamify/download") {
            const r = await latestRelease();
            // The single Streamify.exe when the release has one; older releases only had the zip
            res.writeHead(302, { Location: r?.exe ?? r?.zip ?? `https://github.com/${REPO}/releases`, "Cache-Control": "no-store" }); res.end(); return true;
        }
        if (path.startsWith("/streamify/")) return false; // anything else under /streamify is the dashboard page itself

        // ----- the app's API -----
        const lim = limiter?.hit(clientIp(req));
        if (lim && !lim.ok) throw new HttpError(429, `Slow down. Try again in ${lim.retryAfterS}s.`);
        const key = `${req.method} ${path.slice("/api/streamify/v1".length) || "/"}`;
        const body = ["POST", "PATCH", "PUT"].includes(req.method) ? await readJson(req, path.endsWith("/user_settings") ? MAX_SETTINGS_CHARS + 10_000 : 64_000) : {};

        if (path === "/api/premium-status") { // the app's "is my account linked" check, with the account token itself
            const l = db.streamifyByToken(bearer(req));
            if (!l) throw new HttpError(401, "That Streamify token isn't valid. Make a new one on your Streamify page.");
            ok(res, { isPremium: true }); return true;
        }

        switch (key) {
            case "GET /config": ok(res, { twitchClientId, dashboardUrl: origin + "/streamify" }); return true;
            case "GET /status": ok(res, { maintenance: false, message: "", until: null }); return true;
            case "GET /motd": ok(res, []); return true;
            case "POST /telemetry": ok(res, {}); return true;
            case "POST /auth": {
                const l = db.streamifyByToken(String(body?.token ?? ""));
                if (!l) throw new HttpError(401, "That Streamify token isn't valid. Make a new one on your Streamify page.");
                db.noteStreamifySeen(l.user_id, body?.twitch_id ? String(body.twitch_id) : null);
                sweep();
                const t = randomBytes(32).toString("base64url");
                access.set(t, { userId: l.user_id, uuid: l.uuid, exp: now() + ACCESS_TTL_S * 1000 });
                ok(res, { access_token: t, token_type: "Bearer", expires_in: ACCESS_TTL_S, uuid: l.uuid }); return true;
            }
            case "POST /song": {
                const a = who(req), n = body?.next;
                db.setStreamifyNow(a.userId, {
                    title: pick(body, "Title", "title") ?? "", artist: pick(body, "Artists", "artists", "artist") ?? "", cover: body?.cover, songId: body?.song_id,
                    player: body?.playertype, requester: pick(body, "Requester", "requester"),
                    next: n && (n.title || n.artist) ? { title: n.title, artist: n.artist, requester: n.requester, cover: n.albumcover } : null
                });
                ok(res, {}); return true;
            }
            case "GET /queue": { // public by the widget id, as it always was (overlays read it)
                const l = db.streamifyByUuid(url.searchParams.get("uuid") ?? "");
                ok(res, l ? db.streamifyQueue(l.user_id).map(r => ({ ...requestView(r, l.uuid), Titel: r.title, played: 0 })) : []); return true;
            }
            case "POST /queue": {
                const a = who(req), q = body?.queueItem ?? body?.queueitem ?? {};
                const id = db.addStreamifyRequest(a.userId, {
                    trackid: pick(q, "Trackid", "trackid"), artist: pick(q, "Artist", "artist"), title: pick(q, "Title", "title"), length: pick(q, "Length", "length"),
                    requester: pick(q, "Requester", "requester"), albumcover: pick(q, "Albumcover", "albumcover"), player: pick(q, "PlayerType", "playerType"), streamId: pick(q, "StreamId", "streamId") ?? body?.streamId
                });
                const row = db.streamifyQueue(a.userId).find(r => r.id === id);
                ok(res, row ? requestView(row, a.uuid) : {}); return true;
            }
            case "PATCH /queue": {
                const a = who(req), id = Number(pick(body, "queueid", "Queueid"));
                if (Number.isInteger(id) && id > 0) db.markStreamifyPlayed(a.userId, id);
                ok(res, {}); return true;
            }
            case "POST /queue_delete": { const a = who(req); db.clearStreamifyQueue(a.userId); ok(res, {}); return true; }
            case "GET /user_settings": {
                const a = who(req);
                ok(res, { revisions: db.streamifySettings(a.userId).map(r => ({ id: r.id, schemaVersion: r.schema, createdAt: new Date(r.created).toISOString(), settings: r.settings })) }); return true;
            }
            case "POST /user_settings": {
                const a = who(req), s = String(body?.settings ?? "");
                if (!s || s.length > MAX_SETTINGS_CHARS || !/^[A-Za-z0-9+/=]+$/.test(s)) throw new HttpError(400, "Those settings don't look right.");
                db.saveStreamifySettings(a.userId, s, body?.schemaVersion);
                ok(res, {}); return true;
            }
            case "POST /youtube/meta": {
                who(req);
                const id = String(body?.videoId ?? "");
                if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new HttpError(400, "That isn't a YouTube video id.");
                const r = await fetchImpl(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
                if (!r?.ok) throw new HttpError(404, "YouTube didn't know that video.");
                const d = await r.json();
                ok(res, { Title: String(d.title ?? ""), VideoId: id, Artists: [String(d.author_name ?? "").replace(/\s+-\s+Topic$/, "")].filter(Boolean), Album: "", Duration: "", ThumbnailUrl: d.thumbnail_url ?? "", Views: "" });
                return true;
            }
        }
        if (req.method === "GET" && path.startsWith("/api/streamify/v1/canvas/")) throw new HttpError(404, "No canvas.");
        throw new HttpError(404, "Not found.");
    }

    return { handle, latestRelease };
}
