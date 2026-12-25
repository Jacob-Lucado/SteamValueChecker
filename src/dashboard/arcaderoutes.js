// Game Night Arcade's web side: the Discord Activity page and its small API, all under /activity.
// In the Developer Portal the Activity's root URL mapping points at <site>/activity, so inside Discord the page and its
// calls arrive here through Discord's proxy. Players sign in with the Activity's own OAuth code; after that a short-lived
// signed token (not a cookie) identifies them, so the usual cookie and origin checks don't apply to these routes.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { brotliCompressSync, gzipSync, constants as zlibConst } from "node:zlib";
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { GAMES } from "../arcade.js";

const PUBLIC = new URL("../../public/", import.meta.url);
const FILES = {
    "/activity/app.js": ["activity/app.js", "text/javascript; charset=utf-8"],
    "/activity/app.css": ["activity/app.css", "text/css; charset=utf-8"],
    "/activity/sdk.js": ["activity/sdk.js", "text/javascript; charset=utf-8"],
    "/activity/pool3d.js": ["activity/pool3d.js", "text/javascript; charset=utf-8"],
    "/activity/tables.js": ["activity/tables.js", "text/javascript; charset=utf-8"],
    "/activity/pool.js": ["activity/pool.js", "text/javascript; charset=utf-8"],
    "/activity/runner.js": ["activity/runner.js", "text/javascript; charset=utf-8"],
    "/activity/fps.js": ["activity/fps.js", "text/javascript; charset=utf-8"],
    "/activity/fpsworld.js": ["activity/fpsworld.js", "text/javascript; charset=utf-8"],
    "/activity/voxkit.js": ["activity/voxkit.js", "text/javascript; charset=utf-8"],
    "/activity/platformer.js": ["activity/platformer.js", "text/javascript; charset=utf-8"],
    "/activity/derby.js": ["activity/derby.js", "text/javascript; charset=utf-8"],
    "/activity/derbyworld.js": ["activity/derbyworld.js", "text/javascript; charset=utf-8"],
    "/activity/derbyart.js": ["activity/derbyart.js", "text/javascript; charset=utf-8"],
    "/activity/derbykart.js": ["activity/derbykart.js", "text/javascript; charset=utf-8"],
    "/activity/stick.js": ["activity/stick.js", "text/javascript; charset=utf-8"],
    "/activity/stickart.js": ["activity/stickart.js", "text/javascript; charset=utf-8"],
    "/activity/vizworlds.js": ["activity/vizworlds.js", "text/javascript; charset=utf-8"],
    "/activity/chatworlds.js": ["activity/chatworlds.js", "text/javascript; charset=utf-8"],
    "/activity/tunes.js": ["activity/tunes.js", "text/javascript; charset=utf-8"],
    "/activity/stickworld.js": ["activity/stickworld.js", "text/javascript; charset=utf-8"],
    "/activity/gp.js": ["activity/gp.js", "text/javascript; charset=utf-8"],
    "/activity/table3d.js": ["activity/table3d.js", "text/javascript; charset=utf-8"],
    "/activity/gfx.js": ["activity/gfx.js", "text/javascript; charset=utf-8"],
    "/activity/gproad.js": ["activity/gproad.js", "text/javascript; charset=utf-8"],
    "/activity/gptrack.js": ["activity/gptrack.js", "text/javascript; charset=utf-8"],
    "/activity/icebreak.js": ["activity/icebreak.js", "text/javascript; charset=utf-8"],
    "/activity/wildbound.js": ["activity/wildbound.js", "text/javascript; charset=utf-8"],
    "/activity/wildworld.js": ["activity/wildworld.js", "text/javascript; charset=utf-8"],
    "/activity/crypt.js": ["activity/crypt.js", "text/javascript; charset=utf-8"],
    "/activity/cryptworld.js": ["activity/cryptworld.js", "text/javascript; charset=utf-8"],
    "/activity/models/crypt.json": ["activity/models/crypt.json", "application/json"],
    "/activity/realm.js": ["activity/realm.js", "text/javascript; charset=utf-8"],
    "/activity/gamemenu.js": ["activity/gamemenu.js", "text/javascript; charset=utf-8"],
    "/activity/realmworld.js": ["activity/realmworld.js", "text/javascript; charset=utf-8"],
    "/activity/models/realm.json": ["activity/models/realm.json", "application/json"],
    "/activity/three-0.187-full.js": ["activity/three-0.187-full.js", "text/javascript; charset=utf-8"], // Three.js 0.187 with the glTF loader and skinned-model cloning
    "/activity/models/pistol.json": ["activity/models/pistol.json", "application/json"],
    "/activity/models/revolver.json": ["activity/models/revolver.json", "application/json"],
    "/activity/models/ruins.json": ["activity/models/ruins.json", "application/json"],
    "/activity/models/anims.json": ["activity/models/anims.json", "application/json"],
    "/activity/models/city.json": ["activity/models/city.json", "application/json"],
    "/activity/models/weapons.json": ["activity/models/weapons.json", "application/json"],
    "/activity/models/skins.json": ["activity/models/skins.json", "application/json"],
    "/activity/logo.png": ["logo.png", "image/png"],
    "/activity/creator.png": ["creator.png", "image/png"],
    "/activity/fonts/bebas.woff2": ["studio/fonts/bebas-neue-latin-400-normal.woff2", "font/woff2"],
    "/activity/fonts/inter-700.woff2": ["studio/fonts/inter-latin-700-normal.woff2", "font/woff2"],
    "/activity/fonts/inter-800.woff2": ["studio/fonts/inter-latin-800-normal.woff2", "font/woff2"]
};
// Only Discord may frame the Activity.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' wss:; base-uri 'none'; form-action 'none'; "
    + "frame-ancestors https://discord.com https://*.discord.com https://discordapp.com https://*.discordapp.com https://*.discordsays.com";

export function createArcadeHttp({ arcade, rest, clientId, send, readJson, art, hotel = null, secret = randomBytes(32), now = () => Date.now() }) {
    const cache = new Map();
    const file = async name => { if (!cache.has(name)) cache.set(name, await readFile(new URL(name, PUBLIC))); return cache.get(name); };
    // Scripts and styles go out compressed (the 3D library drops from about 570 KB to 120 KB), made once per file.
    const packed = new Map();
    function squeezed(req, name, data, type) {
        if (!/javascript|css|html|json/.test(type)) return { body: data, extra: {} };
        const accept = String(req.headers["accept-encoding"] ?? "");
        const enc = /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null;
        if (!enc) return { body: data, extra: { Vary: "Accept-Encoding" } };
        const key = `${name}:${enc}`;
        if (!packed.has(key)) packed.set(key, enc === "br" ? brotliCompressSync(data, { params: { [zlibConst.BROTLI_PARAM_QUALITY]: 11 } }) : gzipSync(data, { level: 9 }));
        return { body: packed.get(key), extra: { "Content-Encoding": enc, Vary: "Accept-Encoding" } };
    }
    const headers = (type, extra = {}) => ({ "Content-Type": type, "Content-Security-Policy": CSP, "Cache-Control": "no-cache", ...extra });
    // every room update carries the build, so a page left open across an update knows to reload
    let buildId = null;
    const out = (res, status, data) => send(res, status, JSON.stringify(data && typeof data === "object" && data.phase ? { ...data, build: buildId } : data), headers("application/json; charset=utf-8", { "Cache-Control": "no-store" }));

    const sign = body => createHmac("sha256", secret).update(body).digest("base64url");
    function token(user) {
        const body = Buffer.from(JSON.stringify({ id: user.id, name: user.name, avatar: user.avatar, exp: now() + 12 * 3600_000 })).toString("base64url");
        return `${body}.${sign(body)}`;
    }
    function who(req) { return verifyToken(/^Bearer (.+)$/.exec(String(req.headers.authorization ?? ""))?.[1] ?? ""); }
    function verifyToken(t) {
        const [body, sig] = String(t ?? "").split(".");
        if (!body || !sig) throw new HttpError(401, "Sign in again.");
        const a = Buffer.from(sign(body)), b = Buffer.from(sig);
        if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(401, "Sign in again.");
        let u; try { u = JSON.parse(Buffer.from(body, "base64url").toString()); } catch { throw new HttpError(401, "Sign in again."); }
        if (!u?.id || u.exp < now()) throw new HttpError(401, "Sign in again.");
        return u;
    }
    const body = async req => {
        if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(400, "Bad request.");
        return readJson(req, 8000);
    };
    const inst = v => { const s = String(v ?? ""); if (!/^[\w:.-]{1,120}$/.test(s)) throw new HttpError(400, "Open this from a voice channel's Activities."); return s; };
    const snow = v => (/^\d{5,25}$/.test(String(v ?? "")) ? String(v) : null);

    // Each file's address carries a fingerprint of its contents, so Discord (and browsers) never keep running an old copy.
    const stamp = async name => createHash("sha1").update(await file(name)).digest("hex").slice(0, 10);
    // One build id for the whole Activity: the page and every game file it loads. The files import each other with it,
    // so an old copy of one file can never run next to a new copy of another.
    const PARTS = ["activity/app.js", "activity/tables.js", "activity/pool.js", "activity/runner.js", "activity/derby.js", "activity/derbyworld.js", "activity/derbyart.js", "activity/derbykart.js", "activity/gp.js", "activity/stick.js", "activity/stickart.js", "activity/stickworld.js", "activity/tunes.js", "activity/gproad.js", "activity/gfx.js", "activity/table3d.js", "activity/gptrack.js", "activity/fps.js", "activity/fpsworld.js", "activity/voxkit.js", "activity/platformer.js", "activity/crypt.js", "activity/cryptworld.js", "activity/realm.js", "activity/realmworld.js", "activity/wildbound.js", "activity/wildworld.js", "activity/gamemenu.js", "activity/icebreak.js", "activity/app.css"];
    const build = async () => (buildId ??= createHash("sha1").update(Buffer.concat(await Promise.all(PARTS.map(file)))).digest("hex").slice(0, 10));
    build().catch(() => {}); // worked out at start-up, so even the first update a page gets carries it
    const withBuild = async (name, data) => {
        if (!/^activity\/(app|tables|fps|runner|derby|derbyworld|derbyart|derbykart|gp|stick|stickart|stickworld|tunes|vizworlds|chatworlds|gproad|gfx|table3d|gptrack|crypt|realm|realmworld|platformer|wildbound|gamemenu|icebreak|pool3d)\.js$/.test(name)) return data;
        const b = await build();
        return Buffer.from(data.toString("utf8").replace(/(["'])\.\/(tables|pool|runner|derby|derbyworld|derbyart|derbykart|gp|stick|stickart|stickworld|tunes|gproad|gfx|table3d|gptrack|fps|fpsworld|voxkit|platformer|crypt|cryptworld|realm|realmworld|wildbound|wildworld|gamemenu|icebreak)\.js\1/g, `$1./$2.js?v=${b}$1`));
    };
    async function page() {
        const [js, css, p3d] = await Promise.all([build(), build(), stamp("activity/pool3d.js")]);
        return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Game Night Arcade</title><link rel="stylesheet" href="app.css?v=${css}"></head>
<body data-client="${String(clientId ?? "").replace(/[^\d]/g, "")}" data-p3d="${p3d}" data-build="${js}"><main id="app"><div class="boot"><img src="logo.png" alt="" width="64" height="64"><p>Loading Game Night Arcade…</p></div></main>
<script type="module" src="app.js?v=${js}"></script></body></html>`;
    }

    /** Handles anything under /activity. Returns false for everything else. */
    handle.verify = verifyToken; // the shooter's live connection signs in with the same token
    return handle;
    async function handle(req, res, url) {
        const p = url.pathname;
        if (p !== "/activity" && !p.startsWith("/activity/")) return false;
        try {
            if (req.method === "GET" && p === "/activity") return send(res, 302, "", { Location: "/activity/" + url.search }), true;
            if (req.method === "GET" && p === "/activity/") return send(res, 200, await page(), headers("text/html; charset=utf-8", { "Cache-Control": "no-store, max-age=0" })), true;
            if (req.method === "GET" && FILES[p]) {
                const [name, type] = FILES[p];
                // fingerprinted addresses can be kept forever; plain ones must be checked every time
                const pinned = /^v=[0-9a-f]{10}$/.test(url.search.slice(1)) || p === "/activity/three-0.187-full.js"; // the 3D library's name carries its version
                const z = squeezed(req, name, await withBuild(name, await file(name)), type);
                return send(res, 200, z.body, headers(type, { "Cache-Control": pinned || type.startsWith("font/") || p.endsWith(".png") ? "public, max-age=31536000, immutable" : "no-store, max-age=0", ...z.extra })), true;
            }
            // KayKit characters and their animations (Relic Rush): binary glTF, the same for everyone, so cached for a day
            const kk = /^\/activity\/models\/kaykit\/([A-Za-z_]{3,24})\.glb$/.exec(p);
            if (req.method === "GET" && kk) {
                const data = await file("activity/models/kaykit/" + kk[1] + ".glb").catch(() => null);
                if (!data) return send(res, 404, "Not found.", headers("text/plain; charset=utf-8")), true;
                return send(res, 200, data, headers("model/gltf-binary", { "Cache-Control": "public, max-age=86400" })), true;
            }
            // Desk Derby's models (already packed with brotli), surfaces and rooms
            const dm = /^\/activity\/models\/derby\/([a-z_][a-z0-9_]{1,23}\.(bin|webp))$/.exec(p);
            if (req.method === "GET" && dm) {
                const bin = dm[2] === "bin", data = await file(`activity/models/derby/${dm[1]}${bin ? ".br" : ""}`).catch(() => null);
                if (!data) throw new HttpError(404, "Not found.");
                return send(res, 200, data, headers(bin ? "application/octet-stream" : "image/webp", { "Cache-Control": "public, max-age=86400", ...(bin ? { "Content-Encoding": "br" } : {}) })), true;
            }
            // The Arcade's own artwork (game emojis, launch-link covers). Anyone may load these, so the Developer Portal can too.
            const artName = /^\/activity\/art\/((?:cover|emoji|link|crypt|realm|wild|derby)-[a-z0-9]+\.(png|jpg|webp))$/.exec(p);
            if (req.method === "GET" && artName) {
                const data = await file("activity/art/" + artName[1]).catch(() => null);
                if (!data) throw new HttpError(404, "Not found.");
                return send(res, 200, data, { "Content-Type": artName[2] === "png" ? "image/png" : artName[2] === "webp" ? "image/webp" : "image/jpeg", "Cache-Control": "public, max-age=86400", "Access-Control-Allow-Origin": "*", "Content-Security-Policy": "default-src 'none'; sandbox" }), true;
            }
            // The promo clips Blocklands' TVs play. Browsers ask for video in pieces (Range), so answer that way too.
            const vid = /^\/activity\/video\/(tv-[a-z0-9]{2,24})\.mp4$/.exec(p);
            if (req.method === "GET" && vid) {
                const data = await file(`activity/video/${vid[1]}.mp4`).catch(() => null);
                if (!data) throw new HttpError(404, "Not found.");
                const base = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=86400" };
                const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ""));
                if (!m || (m[1] === "" && m[2] === "")) return send(res, 200, data, base), true;
                let start = m[1] === "" ? data.length - Number(m[2]) : Number(m[1]), end = m[1] !== "" && m[2] !== "" ? Number(m[2]) : data.length - 1;
                start = Math.max(0, start); end = Math.min(data.length - 1, end);
                if (start > end) return send(res, 416, "", { ...base, "Content-Range": `bytes */${data.length}` }), true;
                return send(res, 206, data.subarray(start, end + 1), { ...base, "Content-Range": `bytes ${start}-${end}/${data.length}` }), true;
            }
            // Sound effects and music (shared by every game) and the white icon set the game screens tint
            const sound = /^\/activity\/sounds\/([a-z0-9_]{2,48})\.mp3$/.exec(p), icon = /^\/activity\/(icons|keys|ui)\/([a-z0-9_-]{1,40})\.png$/.exec(p);
            if (req.method === "GET" && (sound || icon)) {
                const data = await file(sound ? `activity/sounds/${sound[1]}.mp3` : `activity/${icon[1]}/${icon[2]}.png`).catch(() => null);
                if (!data) throw new HttpError(404, "Not found.");
                return send(res, 200, data, { "Content-Type": sound ? "audio/mpeg" : "image/png", "Cache-Control": "public, max-age=604800" }), true;
            }
            // Steam art and Discord avatars come through here: an Activity may only load pictures from its own address.
            if (req.method === "GET" && p === "/activity/img") {
                const a = await art(url.searchParams.get("u"));
                return send(res, 200, a.body, { "Content-Type": a.type, "Cache-Control": "public, max-age=86400", "Content-Security-Policy": "default-src 'none'; sandbox" }), true;
            }
            if (req.method === "GET" && p === "/activity/api/games") return out(res, 200, { games: GAMES }), true;

            if (req.method === "POST" && p === "/activity/api/token") {
                const b = await body(req);
                if (!rest?.activityLogin) throw new HttpError(503, "Signing in isn't set up here.");
                let r;
                try { r = await rest.activityLogin(b.code); } catch { throw new HttpError(400, "Discord didn't accept the sign-in. Close the Activity and open it again."); }
                const u = r.user;
                const user = { id: String(u.id), name: u.global_name || u.username || "Player", avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${/^\d+$/.test(String(u.id)) ? Number((BigInt(u.id) >> 22n) % 6n) : 0}.png` };
                return out(res, 200, { access_token: r.accessToken, session: token(user), user }), true;
            }
            // the hotel checking a sign-in code the Arcade gave out (it asks us, at our own address)
            if (req.method === "GET" && p === "/activity/api/hotel-who") {
                const w = hotel?.whose(url.searchParams.get("code"));
                return send(res, w ? 200 : 404, JSON.stringify(w ?? { error: "unknown" }), { "Content-Type": "application/json", "Cache-Control": "no-store" }), true;
            }
            if (p.startsWith("/activity/api/")) {
                const u = who(req);
                if (req.method === "POST" && p === "/activity/api/hotel") {
                    if (!hotel) throw new HttpError(404, "The hotel isn't connected here.");
                    try { return out(res, 200, await hotel.ticket({ id: u.id, name: u.name, avatar: u.avatar })), true; }
                    catch (e) { throw new HttpError(e.status === 403 ? 403 : 503, e.message); }
                }
                const me = { id: u.id, name: u.name, avatar: u.avatar };
                if (req.method === "POST" && p === "/activity/api/join") {
                    const b = await body(req);
                    return out(res, 200, arcade.join({ instance: inst(b.instance), guildId: snow(b.guild), channelId: snow(b.channel), user: me })), true;
                }
                if (req.method === "GET" && p === "/activity/api/state") return out(res, 200, arcade.state({ instance: inst(url.searchParams.get("i")), userId: u.id, since: url.searchParams.get("s"), gen: url.searchParams.has("g") ? url.searchParams.get("g") : -1, seenShot: url.searchParams.has("ps") ? url.searchParams.get("ps") : -1 })), true;
                if (req.method === "POST" && p === "/activity/api/move") {
                    const b = await body(req);
                    // Ice Breakers: where you are, and the tiles you stood on since last time
                    const ti = b.move && typeof b.move === "object" && /^ti-[a-z]+$/.test(String(b.move.type ?? "")) ? b.move : null;
                    if (ti) {
                        const cells = Array.isArray(ti.cells) ? ti.cells.slice(0, 16).filter(c => Array.isArray(c) && c.length === 3).map(c => c.map(Number)) : undefined;
                        return out(res, 200, arcade.move({ instance: inst(b.instance), userId: u.id, move: { type: ti.type, x: Number(ti.x), y: Number(ti.y), z: Number(ti.z), cells } })), true;
                    }
                    // Desk Derby: a launch, how it's going, how it ended, and the garage
                    const dd = b.move && typeof b.move === "object" && /^dd-[a-z]+$/.test(String(b.move.type ?? "")) ? b.move : null;
                    if (dd) {
                        const n = k => (dd[k] === undefined ? undefined : Number(dd[k]));
                        return out(res, 200, arcade.move({ instance: inst(b.instance), userId: u.id, move: { type: dd.type, dist: n("dist"), x: n("x"), coins: n("coins"), smash: n("smash"), near: n("near"), air: n("air"), to: n("to"), perfect: dd.perfect === true, what: typeof dd.what === "string" ? dd.what.slice(0, 12) : undefined } })), true;
                    }
                    const wb = b.move && typeof b.move === "object" && /^wb-[a-z]+$/.test(String(b.move.type ?? "")) ? b.move : null;
                    if (wb) {
                        const team = Array.isArray(wb.team) ? wb.team.slice(0, 3).map(c => ({ s: String(c?.s ?? "").slice(0, 12), lv: Number(c?.lv) })) : undefined;
                        const m = { type: wb.type, x: Number(wb.x), y: Number(wb.y), q: Number(wb.q), mv: typeof wb.mv === "string" ? wb.mv.slice(0, 12) : undefined, a: typeof wb.a === "string" ? wb.a.slice(0, 12) : undefined, team, dex: Number(wb.dex), catches: Number(wb.catches) };
                        return out(res, 200, arcade.move({ instance: inst(b.instance), userId: u.id, move: m })), true;
                    }
                    const m = b.move && typeof b.move === "object" ? { type: String(b.move.type ?? ""), to: Number(b.move.to), bet: Number(b.move.bet), col: Number(b.move.col), q: Number(b.move.q), f: Number(b.move.f), dist: Number(b.move.dist), coins: Number(b.move.coins), why: typeof b.move.why === "string" ? b.move.why.slice(0, 40) : undefined, ...(b.move.angle !== undefined ? { angle: Number(b.move.angle), power: Number(b.move.power), spin: b.move.spin, x: Number(b.move.x), y: Number(b.move.y), call: b.move.call } : {}) } : null;
                    return out(res, 200, arcade.move({ instance: inst(b.instance), userId: u.id, move: m })), true;
                }
                if (req.method === "POST" && p === "/activity/api/draw") {
                    const b = await readJson(req, 200_000);
                    return out(res, 200, arcade.draw({ instance: inst(b.instance), userId: u.id, strokes: b.strokes, action: b.action === "clear" || b.action === "undo" ? b.action : null })), true;
                }
                if (req.method === "POST" && p === "/activity/api/start") {
                    const b = await body(req);
                    return out(res, 200, await arcade.start({ instance: inst(b.instance), userId: u.id, game: String(b.game ?? ""), rounds: b.rounds })), true;
                }
                if (req.method === "POST" && p === "/activity/api/answer") {
                    const b = await body(req);
                    return out(res, 200, arcade.answer({ instance: inst(b.instance), userId: u.id, value: typeof b.value === "string" ? b.value.slice(0, 80) : Array.isArray(b.value) ? b.value.slice(0, 4) : b.value })), true;
                }
                if (req.method === "POST" && p === "/activity/api/control") {
                    const b = await body(req);
                    return out(res, 200, arcade.control({ instance: inst(b.instance), userId: u.id, action: String(b.action ?? ""), game: b.game, rounds: b.rounds })), true;
                }
                if (req.method === "GET" && p === "/activity/api/standings") {
                    const g = snow(url.searchParams.get("guild"));
                    return out(res, 200, { prizes: g ? arcade.standings(g, u.id) : [], now: Date.now() }), true;
                }
                if (req.method === "GET" && p === "/activity/api/top") {
                    const g = snow(url.searchParams.get("guild"));
                    return out(res, 200, { top: g ? arcade.leaderboard(g) : [] }), true;
                }
            }
            throw new HttpError(404, "Not found.");
        } catch (e) {
            const status = e instanceof HttpError ? e.status : e instanceof UserError ? 400 : 500;
            if (status === 500) console.error("arcade:", e);
            out(res, status, { error: status === 500 ? "Something went wrong. Try again." : e.message });
            return true;
        }
    };
}
