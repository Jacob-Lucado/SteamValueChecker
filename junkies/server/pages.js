// Serves the site itself: one page for every address, with its own title and picture so links look right when they're shared.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const WEB = new URL("../web/", import.meta.url);
const FILES = { "app.js": "text/javascript; charset=utf-8", "admin.js": "text/javascript; charset=utf-8", "dark.js": "text/javascript; charset=utf-8", "app.css": "text/css; charset=utf-8", "mark.svg": "image/svg+xml", "share.jpg": "image/jpeg" };
const APP = new URL("../app/", import.meta.url);
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function createJunkiesPages({ api, db, origin, resolveArt, authorCard }) {
    const files = new Map();
    async function file(name) {
        if (!files.has(name)) { const body = await readFile(new URL(name, WEB)); files.set(name, { body, tag: createHash("sha1").update(body).digest("hex").slice(0, 10) }); }
        return files.get(name);
    }
    const text = (status, body) => ({ status, body, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    const BASE = { title: "Game Junkies: the social network for people who can't stop playing", desc: "Post, share and argue about games. Your shelves, trophies, playtime and 100% clears fill themselves in from Steam.", img: "/junkies/_/share.jpg" };
    const PAGES = { year: ["Your year in games", "Your hours, your number one, your rarest trophy and the kind of player you were, in one story you can share."], discover: ["Discover games", "What everyone here is playing, wanting and rating, next to Steam's own charts."], arcade: ["The arcade", "Your rap sheet, your top nine, a taste match with a friend and a new game to guess every day."], app: ["The Android app", "Game Junkies on your phone: your timeline, messages, squads with voice, shelves and trophies. Free, straight from the site."], cups: ["Cups", "Tournaments anyone can run. Pick a game, share the link, and the bracket draws itself and keeps score."], tonight: ["What are we playing tonight?", "Pick who's around and get a game you all own, with the reason why."], squads: ["Squads", "Find people to play with tonight, or start a squad and fill the spots."], crews: ["Crews", "Your people, your games and a place to talk."], deals: ["Deals", "Your wishlist on sale, free games, bundles and keys, checked against every store."], list: ["Your list for the year", "Pick up to twelve games you're finally going to finish, and Steam ticks them off for you."], runs: ["Runs", "Pick a game, pick a date, and let Steam keep score."], boards: ["Leaderboards", "The rarest trophies, the most 100% clears and the busiest week."] };

    async function describe(parts) {
        const [a, b] = parts;
        if (!a) return BASE;
        if (a === "post" && /^\d{1,12}$/.test(b ?? "")) {
            const it = db.gjItem(Number(b), null); if (!it) return { ...BASE, noindex: true };
            const by = authorCard(it.author), body = it.body || (it.game ? `About ${it.game}` : "On Game Junkies");
            return { title: `${by.name} on Game Junkies: "${body.slice(0, 60)}${body.length > 60 ? "..." : ""}"`, desc: body.slice(0, 200), img: it.image ? `/fimg/${it.image}` : it.appid ? `/art/header/${it.appid}.jpg` : BASE.img };
        }
        if (a === "game" && /^\d{1,10}$/.test(b ?? "")) { const g = await api.cat.game(Number(b)).catch(() => null); return g ? { title: `${g.title}: reviews, trophies and who's playing | Game Junkies`, desc: g.about || BASE.desc, img: `/art/header/${g.appid}.jpg` } : { ...BASE, noindex: true }; }
        if (a === "u" && /^[a-z0-9_-]{3,24}$/i.test(b ?? "")) { const o = db.getProfileBySlug(b.toLowerCase()); if (!o?.profile_public || db.getProfileData(o.discord_id).blocked) return { ...BASE, noindex: true }; const c = authorCard(o.discord_id); return { title: `${c.name} (@${c.slug}) | Game Junkies`, desc: db.gjPerson(o.discord_id)?.bio || `${c.name}'s posts, shelves and trophies.`, img: BASE.img }; }
        if (a === "crews" && b) { const c = db.gjCrew(b.toLowerCase()); return c ? { title: `${c.name} | Game Junkies`, desc: c.about || `A crew of ${c.members} on Game Junkies.`, img: c.appid ? `/art/header/${c.appid}.jpg` : BASE.img } : { ...BASE, noindex: true }; }
        if (a === "cups" && /^\d{1,10}$/.test(b ?? "")) { const c = db.gjCup(b), n = c ? db.gjCupEntries(c.id).length : 0; return c && c.state !== "off" ? { title: `${c.name} | Game Junkies`, desc: `A ${c.title} cup for up to ${c.size}. ${c.state === "open" ? `${n} in so far. Join before it starts.` : c.state === "live" ? "Being played right now." : "See how it went."}`, img: `/art/header/${c.appid}.jpg` } : { ...BASE, noindex: true }; }
        if (PAGES[a]) return { title: `${PAGES[a][0]} | Game Junkies`, desc: PAGES[a][1], img: BASE.img };
        return { ...BASE, noindex: true };
    }

    return async function page(url, req) {
        const path = url.pathname.replace(/^\/junkies\/?/, "").replace(/\/+$/, "");
        if (path.startsWith("_/")) {
            const name = path.slice(2); if (!FILES[name]) return text(404, "Not found");
            const f = await file(name).catch(() => null); if (!f) return text(404, "Not found");
            const same = req.headers["if-none-match"] === `"${f.tag}"`;
            return { status: same ? 304 : 200, body: same ? "" : f.body, headers: { "Content-Type": FILES[name], ETag: `"${f.tag}"`, "Cache-Control": url.searchParams.get("v") === f.tag ? "public, max-age=31536000, immutable" : "no-cache" } };
        }
        // the Android app comes straight from here
        if (path === "app/latest" || path === "app/download") {
            const f = await readFile(new URL(path === "app/latest" ? "latest.json" : "gamejunkies.apk", APP)).catch(() => null); if (!f) return text(404, "Not here yet");
            return { status: 200, body: f, headers: path === "app/latest" ? { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache" } : { "Content-Type": "application/vnd.android.package-archive", "Cache-Control": "no-cache", "Content-Disposition": 'attachment; filename="GameJunkies.apk"' } };
        }
        // Today's puzzle picture, under a name that gives nothing away.
        if (path === "daily.jpg") {
            const d = await api.daily().catch(() => null), art = d ? await resolveArt(d.appid, "portrait") : null;
            return art ? { status: 200, body: art.buf, headers: { "Content-Type": art.type, "Cache-Control": "no-store" } } : text(404, "Not ready");
        }
        const m = await describe(path.split("/")).catch(() => BASE), full = `${origin}/junkies${path ? "/" + path : ""}`, img = origin + m.img;
        let html = (await file("index.html")).body.toString("utf8");
        for (const n of ["app.js", "app.css", "mark.svg", "dark.js"]) html = html.replaceAll(`/junkies/_/${n}`, `/junkies/_/${n}?v=${(await file(n)).tag}`);
        html = html.replace("<!--meta-->", () => `<title>${esc(m.title)}</title>
<meta name="description" content="${esc(m.desc)}">
<meta name="robots" content="${m.noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large"}">
<link rel="canonical" href="${esc(full)}">
<meta property="og:site_name" content="Game Junkies"><meta property="og:type" content="website"><meta property="og:url" content="${esc(full)}">
<meta property="og:title" content="${esc(m.title)}"><meta property="og:description" content="${esc(m.desc)}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:creator" content="@twit_user69"><meta name="twitter:title" content="${esc(m.title)}"><meta name="twitter:description" content="${esc(m.desc)}"><meta name="twitter:image" content="${esc(img)}">`)
            .replace("<!--admin-->", () => `/junkies/_/admin.js`)
            .replace("<!--plain-->", () => `<h1>${esc(m.title)}</h1><p>${esc(m.desc)}</p>`);
        return { status: 200, body: html, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } };
    };
}
