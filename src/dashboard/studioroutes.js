// Creator Studio: saving designs, Steam game art for them, and the one-click uses (server icon, emoji, sticker, a post...).
import { randomBytes } from "node:crypto";
import { HttpError } from "./http.js";
import { DiscordApiError } from "./discord.js";
import { STUDIO_MAX_DOC, STUDIO_MAX_THUMB, GALLERY_MAX_THUMB, BRAND_MAX } from "../studio.js";
import { summarize } from "../report.js";
import { chat, PROVIDERS } from "../aiproviders.js";

// Pictures the editor may pull in through the site, so they can be drawn on the canvas and saved again.
const ART_HOSTS = new Set(["cdn.akamai.steamstatic.com", "shared.akamai.steamstatic.com", "cdn.cloudflare.steamstatic.com", "shared.cloudflare.steamstatic.com",
    "cdn.fastly.steamstatic.com", "shared.fastly.steamstatic.com", "steamcdn-a.akamaihd.net", "cdn.discordapp.com", "media.discordapp.net", "assets.isthereanydeal.com",
    "shared.steamstatic.com", "cdn.steamstatic.com", "clan.akamai.steamstatic.com", "clan.cloudflare.steamstatic.com", "avatars.steamstatic.com", "avatars.akamai.steamstatic.com",
    "avatars.cloudflare.steamstatic.com", "static-cdn.jtvnw.net"]);
const ART_MAX = 8 * 1024 * 1024;
const PNG_URL = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/;
const IMG_URL = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/;

export const STUDIO_USES = ["icon", "banner", "splash", "emoji", "sticker", "post", "welcome", "welcome-clear", "event"];

export function createStudioRoutes(ctx) {
    const { cooldown, db, fetchImpl = globalThis.fetch, origin = "", isManager, isOwner = () => false, itad, now = Date.now, rest, session, softSession = () => null, aiKeyFor = () => null } = ctx;
    const artCache = new Map(); // url -> { at, type, body }
    let artBytes = 0;
    const games = new Map();    // appid -> { at, data }

    /** A Steam (or Discord) picture fetched through the site. Returns { type, body } or throws. */
    async function art(raw) {
        let u;
        try { u = new URL(String(raw ?? "")); } catch { throw new HttpError(400, "That isn't a picture address."); }
        if (u.protocol !== "https:" || !ART_HOSTS.has(u.hostname)) throw new HttpError(400, "Only Steam and Discord pictures can be pulled in this way.");
        const key = u.toString();
        const hit = artCache.get(key);
        if (hit && now() - hit.at < 6 * 3600_000) return hit;
        const res = await fetchImpl(key, { signal: AbortSignal.timeout(10_000), redirect: "follow" }).catch(() => null);
        if (!res?.ok) throw new HttpError(404, "That picture isn't there.");
        const type = String(res.headers.get("content-type") ?? "").split(";")[0].trim();
        if (!/^image\/(png|jpeg|gif|webp|avif)$/.test(type)) throw new HttpError(415, "That isn't a picture.");
        const body = Buffer.from(await res.arrayBuffer());
        if (body.length > ART_MAX) throw new HttpError(413, "That picture is too big.");
        const out = { at: now(), type, body };
        artCache.set(key, out); artBytes += body.length;
        while (artBytes > 60 * 1024 * 1024 && artCache.size) { const [k, v] = artCache.entries().next().value; artCache.delete(k); artBytes -= v.body.length; }
        return out;
    }

    async function getJson(url) {
        const r = await fetchImpl(url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
        return r?.ok ? r.json().catch(() => null) : null;
    }

    /** Everything the editor can drop in for one Steam game: its store art, library art, screenshots and today's price. */
    async function game(appid) {
        const hit = games.get(appid);
        if (hit && now() - hit.at < 3 * 3600_000) return hit.data;
        let d = (await getJson(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english&cc=us`))?.[appid]?.data ?? null;
        let itadId = null;
        if (!d) { // Steam's store doesn't always answer servers; the deal database knows the name and release, and the art is on Steam's picture servers
            try {
                itadId = (await itad.lookupShopIds(61, [`app/${appid}`])).get(`app/${appid}`) ?? null;
                const info = itadId ? await itad.getTitle(itadId) : null;
                if (info?.title) d = { name: info.title, release_date: info.release ? { date: new Date(info.release).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }), coming_soon: info.release > now() } : null };
            } catch { /* not found either way */ }
        }
        const base = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}`;
        // Steam's own list of the game's full-size art (hero, background, screenshots), from its public Web API.
        let big = null;
        try {
            const input = { ids: [{ appid }], context: { language: "english", country_code: "US" }, data_request: { include_assets: true, include_screenshots: true, include_basic_info: true, include_release: true, include_all_purchase_options: true } };
            const it = (await getJson(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`))?.response?.store_items?.[0];
            const fmt = it?.assets?.asset_url_format, cdn = "https://shared.akamai.steamstatic.com/store_item_assets/";
            const asset = f => (fmt && f ? cdn + fmt.replace("${FILENAME}", f) : null);
            if (it) big = {
                hero: asset(it.assets?.library_hero_2x) ?? asset(it.assets?.library_hero), logo: asset(it.assets?.library_logo_2x) ?? asset(it.assets?.library_logo),
                header: asset(it.assets?.header), capsule: asset(it.assets?.main_capsule), portrait: asset(it.assets?.library_capsule_2x) ?? asset(it.assets?.library_capsule),
                background: asset(it.assets?.page_background),
                shots: (it.screenshots?.all_ages_screenshots ?? []).slice(0, 10).map(x => (x?.filename ? (x.filename.includes("/") ? cdn + x.filename : asset(x.filename)) : null)).filter(Boolean),
                name: it.name ?? null,
                release: Number(it.release?.steam_release_date) || null,
                price: it.best_purchase_option?.final_price_in_cents ? { currency: "USD", final: Number(it.best_purchase_option.final_price_in_cents), initial: Number(it.best_purchase_option.original_price_in_cents || it.best_purchase_option.final_price_in_cents), discount_percent: Number(it.best_purchase_option.discount_pct || 0) } : null,
                free: Boolean(it.is_free)
            };
        } catch { /* fine without */ }
        if (!d && big?.name) d = { name: big.name, release_date: big.release ? { date: new Date(big.release * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }), coming_soon: big.release * 1000 > now() } : null, price_overview: big.price ?? undefined, is_free: big.free };
        if (!d) throw new HttpError(404, "I couldn't find that game on Steam.");
        if (big?.name && !d.name) d.name = big.name;
        const strip = s => (typeof s === "string" ? s.split("?")[0] : null);
        const pics = [
            ["header", "Store header", big?.header ?? strip(d.header_image) ?? `${base}/header.jpg`],
            ["capsule", "Big capsule", big?.capsule ?? strip(d.capsule_image)?.replace(/capsule_231x87/, "capsule_616x353") ?? `${base}/capsule_616x353.jpg`],
            ["hero", "Library hero", big?.hero ?? `${base}/library_hero.jpg`],
            ["logo", "Logo (see-through)", big?.logo ?? `${base}/logo.png`],
            ["portrait", "Library cover", big?.portrait ?? `${base}/library_600x900.jpg`],
            ["background", "Store background", strip(d.background_raw) ?? strip(d.background) ?? big?.background]
        ].filter(p => p[2]).map(([kind, label, url]) => ({ kind, label, url }));
        const shots = (Array.isArray(d.screenshots) && d.screenshots.length ? d.screenshots.map(x => strip(x?.path_full)) : big?.shots ?? []).filter(Boolean).slice(0, 10);
        shots.forEach((url, i) => pics.push({ kind: "shot", label: `Screenshot ${i + 1}`, url }));
        let price = null;
        if (d.is_free) price = { free: true };
        else {
            try {
                const id = itadId ?? (await itad.lookupShopIds(61, [`app/${appid}`])).get(`app/${appid}`);
                const entry = id ? (await itad.getPrices([id])).get(id) : null;
                const p = entry ? summarize(entry) : null;
                if (p?.hasPrices) price = { currency: p.currency, now: p.steam ?? p.best?.price ?? null, regular: p.msrp, cut: p.cut, best: p.best ? { price: p.best.price, shop: p.best.shop } : null, low: p.atl };
            } catch { /* prices are a bonus */ }
            if (!price && d.price_overview) price = { currency: d.price_overview.currency, now: d.price_overview.final / 100, regular: d.price_overview.initial / 100, cut: d.price_overview.discount_percent, best: null, low: null };
        }
        if (price && !price.free && price.now === 0) price = { free: true }; // free games come back as $0.00 from the deal database
        const data = {
            appid, name: String(d.name ?? ""), dev: Array.isArray(d.developers) ? d.developers[0] ?? null : null,
            genres: (Array.isArray(d.genres) ? d.genres : []).map(g => g.description).slice(0, 3),
            release: d.release_date?.coming_soon ? `Coming ${d.release_date.date}` : d.release_date?.date ?? null,
            blurb: String(d.short_description ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'").slice(0, 300),
            pics, price, url: `https://store.steampowered.com/app/${appid}/`
        };
        games.set(appid, { at: now(), data });
        if (games.size > 400) games.delete(games.keys().next().value);
        return data;
    }

    const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
    function managed(s, id) {
        const g = s.guilds.find(x => x.id === String(id ?? ""));
        if (!g || !isManager(g)) throw new HttpError(403, "You need the Manage Server permission there.");
        return g;
    }
    const bytesOf = (data, re) => {
        const m = re.exec(String(data ?? ""));
        if (!m) throw new HttpError(400, "That picture didn't come through. Try again.");
        return Buffer.from(m[m.length - 1], "base64");
    };
    function discordFail(err, need) {
        if (err instanceof DiscordApiError) {
            if (err.status === 403) throw new HttpError(400, `The bot needs the ${need} permission in that server.`);
            if (err.status === 404) throw new HttpError(400, "The bot is not in that server yet. Invite it first.");
            const msg = String(err.detail ?? "");
            if (/code 30008\b|maximum number of emojis/i.test(msg)) throw new HttpError(400, "That server's emoji slots are full.");
            if (/code 30039\b|maximum number of stickers/i.test(msg)) throw new HttpError(400, "That server's sticker slots are full. Boosts add more.");
            if (/banner|splash|feature/i.test(msg)) throw new HttpError(400, "That server needs more boosts for this one (banners need level 2, invite backgrounds level 1).");
            throw new HttpError(400, "Discord didn't take it. Check the size and try again.");
        }
        throw err;
    }

    const MEDIA_URL = /^data:(image|video)\/(png|jpeg|gif|webp|mp4|webm);base64,([A-Za-z0-9+/=]+)$/;
    /** Posts a picture or video to a channel as a file, with a message above it. Returns the sent message. */
    async function postMedia(guildId, channelId, dataUrl, name, message) {
        const m = MEDIA_URL.exec(String(dataUrl ?? ""));
        if (!m) throw new HttpError(400, "That picture didn't come through. Try again.");
        const bytes = Buffer.from(m[3], "base64");
        if (bytes.length > 9_500_000) throw new HttpError(413, "That's too big to post (Discord's limit is 10 MB).");
        const channels = await rest.listChannels(guildId).catch(e => discordFail(e, "View Channels"));
        const ch = channels.find(c => c.id === String(channelId ?? "") && [0, 5].includes(c.type));
        if (!ch) throw new HttpError(400, "Pick a text channel to post in.");
        const ext = m[2] === "jpeg" ? "jpg" : m[2];
        const file = `${clean(name, 40).replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "design"}.${ext}`;
        const sent = await rest.sendMessage(ch.id, { content: clean(message, 2000), files: [{ name: file, data: bytes, contentType: `${m[1]}/${m[2]}` }], allowed_mentions: { parse: [] } }).catch(e => discordFail(e, "Send Messages and Attach Files"));
        return { sent, ch };
    }
    /** Sends scheduled posts that are due. Runs every half minute. */
    let ticking = false;
    async function tick() {
        if (ticking) return; ticking = true;
        try {
            for (const r of db.studioSchedDue(now())) {
                try {
                    await postMedia(r.guild_id, r.channel_id, r.data, r.name, r.message);
                    const step = r.repeat === "daily" ? 86400_000 : r.repeat === "weekly" ? 7 * 86400_000 : 0;
                    let next = step ? r.at + step : 0; while (next && next <= now()) next += step;
                    db.studioSchedDone(r.id, next);
                    db.bumpUsage?.("studio_sched_sent");
                } catch (err) {
                    const fails = db.studioSchedFail(r.id, now() + 10 * 60_000);
                    if (fails >= 3) db.studioSchedDone(r.id, 0); // give up after three tries
                }
            }
        } finally { ticking = false; }
    }

    /** A hosted picture by its link, or null. */
    const hosted = token => { const r = db.studioHostGet(token); return r ? { type: r.mime, body: Buffer.from(r.data) } : null; };
    return {
        art, tick, hosted,
        routes: {
            "GET /api/studio/projects": async (req) => {
                const s = session(req);
                return { projects: db.studioList(s.userId) };
            },
            "GET /api/studio/project": async (req, _b, url) => {
                const s = session(req);
                const p = db.studioGet(s.userId, url.searchParams.get("id"));
                if (!p) throw new HttpError(404, "That design isn't here anymore.");
                return { project: p };
            },
            "POST /api/studio/project": async (req, body) => {
                const s = session(req);
                cooldown(s.userId, "studiosave");
                const doc = typeof body.doc === "string" ? body.doc : "";
                if (!doc || doc.length > STUDIO_MAX_DOC) throw new HttpError(413, "That design is too big to save. Use smaller pictures.");
                try { JSON.parse(doc); } catch { throw new HttpError(400, "That design didn't come through. Try again."); }
                const w = Math.round(Number(body.w)), h = Math.round(Number(body.h));
                if (!(w >= 16 && w <= 4096 && h >= 16 && h <= 4096)) throw new HttpError(400, "Designs can be 16 to 4096 pixels on each side.");
                const thumb = typeof body.thumb === "string" && body.thumb.length <= STUDIO_MAX_THUMB && /^data:image\/(jpeg|png|webp);base64,/.test(body.thumb) ? body.thumb : null;
                try {
                    const id = db.studioSave(s.userId, { id: body.id ? Number(body.id) : null, name: clean(body.name, 80) || "Untitled design", w, h, preset: clean(body.preset, 40) || null, doc, thumb });
                    db.bumpUsage?.("studio_save");
                    return { id, saved: now() };
                } catch (e) { throw new HttpError(400, e.message); }
            },
            "GET /api/studio/versions": async (req, _b, url) => {
                const s = session(req);
                return { versions: db.studioVersions(s.userId, url.searchParams.get("id")) };
            },
            "GET /api/studio/version": async (req, _b, url) => {
                const s = session(req);
                const v = db.studioVersion(s.userId, url.searchParams.get("id"));
                if (!v) throw new HttpError(404, "That version isn't here anymore.");
                return { version: v };
            },
            "GET /api/studio/brand": async (req) => ({ brand: db.studioBrandGet(session(req).userId) }),
            "POST /api/studio/brand": async (req, body) => {
                const s = session(req);
                const b = body.brand && typeof body.brand === "object" ? body.brand : {};
                const hex = v => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
                const font = v => (typeof v === "string" ? v.replace(/[^\w ,-]/g, "").slice(0, 60) : null);
                const fonts = {};
                for (const [n, d] of Object.entries(b.fonts && typeof b.fonts === "object" ? b.fonts : {}).slice(0, 4)) if (typeof d === "string" && /^data:(font\/|application\/|application\/octet-stream)[^;]*;base64,/.test(d) && d.length < 2_100_000) fonts[font(n)] = d;
                const logos = (Array.isArray(b.logos) ? b.logos : []).filter(d => typeof d === "string" && /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(d) && d.length < 900_000).slice(0, 6);
                const clean2 = { colors: (Array.isArray(b.colors) ? b.colors : []).map(hex).filter(Boolean).slice(0, 16), primary: hex(b.primary), background: hex(b.background), text: hex(b.text),
                    headFont: font(b.headFont), bodyFont: font(b.bodyFont), fonts, logos, name: clean(b.name, 60) };
                const data = JSON.stringify(clean2);
                if (data.length > BRAND_MAX) throw new HttpError(413, "Your brand kit is too big. Use smaller logos or fonts.");
                db.studioBrandSet(s.userId, data);
                return { ok: true };
            },
            "POST /api/studio/project/rename": async (req, body) => {
                const s = session(req);
                if (!db.studioRename(s.userId, body.id, clean(body.name, 80) || "Untitled design")) throw new HttpError(404, "That design isn't here anymore.");
                return { ok: true };
            },
            "POST /api/studio/project/delete": async (req, body) => {
                const s = session(req);
                if (!db.studioDelete(s.userId, body.id)) throw new HttpError(404, "That design isn't here anymore.");
                return { ok: true };
            },
            // ---- AI assist: runs on the AI a server set up for itself, so it never costs the bot owner ----
            "GET /api/studio/ai/servers": async (req) => {
                const s = session(req);
                const out = [];
                for (const g of s.guilds) { const k = aiKeyFor(g.id); if (k) out.push({ id: g.id, name: g.name, service: PROVIDERS[k.provider]?.label ?? k.provider }); }
                return { servers: out };
            },
            "POST /api/studio/ai": async (req, body) => {
                const s = session(req);
                const g = s.guilds.find(x => x.id === String(body.guild ?? ""));
                const k = g ? aiKeyFor(g.id) : null;
                if (!k) throw new HttpError(400, "Pick a server that has its own AI set up.");
                const model = k.model || PROVIDERS[k.provider]?.defaultModel;
                if (!model) throw new HttpError(400, "That server's AI needs a model picked in its settings first.");
                const task = String(body.task ?? "");
                const input = clean(body.input, 700);
                if (!input) throw new HttpError(400, "Type what you want first.");
                // a fair share per person per server per day, so one member can't use up a server's AI budget
                const day = new Date(now()).toISOString().slice(0, 10), mk = `studioai:${g.id}:${s.userId}`;
                const [d0, n0] = String(db.getMeta(mk) ?? "").split(":");
                const used = d0 === day ? Number(n0) || 0 : 0;
                if (used >= 40) throw new HttpError(429, "That's 40 AI helps today on this server. More tomorrow.");
                const TEMPLATES = Array.isArray(body.templates) ? body.templates.slice(0, 40).map(x => clean(x, 40)).join(", ") : "";
                const prompts = {
                    rewrite: { sys: "You rewrite short text for gaming graphics (Discord banners, thumbnails, stream screens). Reply with only the new text: no quotes, no explanation. Keep line breaks only if the original had them. Use American English.", user: `Rewrite this to be ${clean(body.style, 60) || "catchier"}:\n${input}`, tokens: 200 },
                    ideas: { sys: "You write punchy text for gaming graphics. Reply with exactly 5 options, one per line, no numbering, no quotes. Each under 8 words. American English.", user: input, tokens: 250 },
                    caption: { sys: "You write the message a Discord server admin posts with an image. One or two short, friendly sentences, at most one emoji, no hashtags. Reply with only the message.", user: input, tokens: 160 },
                    colors: { sys: 'You pick color palettes for gaming graphics. Reply with only JSON: {"background":"#hex","accent":"#hex","accent2":"#hex","text":"#hex"}. Make text readable on the background.', user: input, tokens: 120 },
                    design: { sys: `You plan graphics for a design editor. Reply with only JSON, no other text: {"template":"one of: ${TEMPLATES}","game":"a Steam game name if one fits, else empty","name":"short design name","texts":{"label":"the big headline, under 4 words","title":"main line or game name","date":"a date/time line if it fits","server":"server or channel name if given"},"background":"#hex","accent":"#hex"}. Pick the template that fits best. Use American English.`, user: input, tokens: 400 }
                }[task];
                if (!prompts) throw new HttpError(400, "Pick what the AI should help with.");
                const r = await chat({ provider: k.provider, apiKey: k.key, model, fetchFn: fetchImpl, timeoutMs: 30_000, system: prompts.sys, messages: [{ role: "user", content: prompts.user }], maxTokens: prompts.tokens });
                if (!r.ok) throw new HttpError(502, r.status === 401 || r.status === 403 ? "That server's AI key isn't working. A server admin can fix it in the AI settings." : r.status === 429 ? "That server's AI is busy or out of credit right now." : "The AI didn't answer. Try again in a moment.");
                db.setMeta(mk, `${day}:${used + 1}`);
                db.bumpUsage?.(`studio_ai_${task}`);
                const text = String(r.text ?? "").trim();
                if (task === "colors" || task === "design") {
                    const m = text.match(/\{[\s\S]*\}/);
                    let plan = null; try { plan = m ? JSON.parse(m[0]) : null; } catch { plan = null; }
                    if (!plan) throw new HttpError(502, "The AI's answer didn't make sense. Try again, or say it a little differently.");
                    const hex = v => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : null);
                    if (task === "colors") return { colors: { background: hex(plan.background), accent: hex(plan.accent), accent2: hex(plan.accent2), text: hex(plan.text) }, left: 39 - used };
                    const t = plan.texts && typeof plan.texts === "object" ? plan.texts : {};
                    return { plan: { template: clean(plan.template, 40), game: clean(plan.game, 80), name: clean(plan.name, 60), texts: { label: clean(t.label, 60), title: clean(t.title, 80), date: clean(t.date, 60), server: clean(t.server, 60) }, background: hex(plan.background), accent: hex(plan.accent) }, left: 39 - used };
                }
                if (task === "ideas") return { ideas: text.split(/\n+/).map(x => x.replace(/^[\s\-*\d.)"]+|["\s]+$/g, "").trim()).filter(Boolean).slice(0, 5), left: 39 - used };
                return { text: text.replace(/^"|"$/g, "").slice(0, 2000), left: 39 - used };
            },
            // ---- pictures with a link (embeds, partner pages, anywhere that wants an image URL) ----
            "POST /api/studio/host": async (req, body) => {
                const s = session(req);
                cooldown(s.userId, "studiohost");
                const m = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data ?? ""));
                if (!m) throw new HttpError(400, "That picture didn't come through. Try again.");
                const bytes = Buffer.from(m[2], "base64");
                if (bytes.length > 8_000_000) throw new HttpError(413, "That picture is too big for a link (8 MB at most).");
                const token = randomBytes(12).toString("base64url"), ext = m[1] === "jpeg" ? "jpg" : m[1];
                db.studioHostAdd(s.userId, { token, name: clean(body.name, 60) || null, mime: `image/${m[1]}`, data: bytes });
                return { url: `${origin}/i/${token}.${ext}` };
            },
            "GET /api/studio/hosted": async (req) => ({ items: db.studioHostList(session(req).userId).map(r => ({ ...r, url: `${origin}/i/${r.token}.${r.mime === "image/jpeg" ? "jpg" : r.mime.split("/")[1]}` })) }),
            "POST /api/studio/hosted/delete": async (req, body) => {
                if (!db.studioHostDelete(session(req).userId, body.token)) throw new HttpError(404, "That link is already gone.");
                return { ok: true };
            },
            // ---- scheduled posts ----
            "GET /api/studio/schedule": async (req) => {
                const s = session(req);
                const names = new Map(s.guilds.map(g => [g.id, g.name]));
                return { posts: db.studioSchedList(s.userId).map(r => ({ id: r.id, guild: names.get(r.guild_id) ?? "A server", name: r.name, message: r.message, thumb: r.thumb, at: r.at, repeat: r.repeat, retrying: r.fails > 0, lastSent: r.last_sent })) };
            },
            "POST /api/studio/schedule": async (req, body) => {
                const s = session(req);
                const g = managed(s, body.guild);
                cooldown(s.userId, "studiouse");
                const at = Math.round(Number(body.at));
                if (!(at > now() + 30_000 && at < now() + 120 * 86400_000)) throw new HttpError(400, "Pick a time from a minute from now up to four months ahead.");
                const repeat = ["once", "daily", "weekly"].includes(body.repeat) ? body.repeat : "once";
                const m = MEDIA_URL.exec(String(body.data ?? ""));
                if (!m) throw new HttpError(400, "That picture didn't come through. Try again.");
                if (Buffer.byteLength(m[3], "base64") > 8_000_000) throw new HttpError(413, "Scheduled posts can be up to 8 MB.");
                const channels = await rest.listChannels(g.id).catch(e => discordFail(e, "View Channels"));
                const ch = channels.find(c => c.id === String(body.channel ?? "") && [0, 5].includes(c.type));
                if (!ch) throw new HttpError(400, "Pick a text channel to post in.");
                const thumb = typeof body.thumb === "string" && body.thumb.length < 90_000 && /^data:image\/(jpeg|png|webp);base64,/.test(body.thumb) ? body.thumb : null;
                try {
                    const id = db.studioSchedAdd(s.userId, { guild: g.id, channel: ch.id, name: clean(body.name, 60) || "Design", message: clean(body.message, 2000), data: String(body.data), thumb, at, repeat });
                    db.bumpUsage?.("studio_sched");
                    return { id, done: `Scheduled for #${ch.name}${repeat === "once" ? "" : repeat === "daily" ? ", every day" : ", every week"}.` };
                } catch (e) { throw new HttpError(400, e.message); }
            },
            "POST /api/studio/schedule/cancel": async (req, body) => {
                const s = session(req);
                if (!db.studioSchedCancel(s.userId, body.id)) throw new HttpError(404, "That post isn't scheduled anymore.");
                return { ok: true };
            },
            "POST /api/studio/schedule/now": async (req, body) => { // "send it now" for a scheduled post
                const s = session(req);
                const r = db.studioSchedDue(Infinity).find(x => x.id === Number(body.id) && x.user_id === s.userId) ?? null;
                if (!r) throw new HttpError(404, "That post isn't scheduled anymore.");
                managed(s, r.guild_id);
                await postMedia(r.guild_id, r.channel_id, r.data, r.name, r.message);
                const step = r.repeat === "daily" ? 86400_000 : r.repeat === "weekly" ? 7 * 86400_000 : 0;
                db.studioSchedDone(r.id, step ? r.at + (r.at <= now() ? step : 0) : 0);
                return { ok: true };
            },
            // ---- the community gallery ----
            "GET /api/studio/gallery": async (req, _b, url) => {
                const viewer = softSession(req)?.userId ?? null;
                const items = db.galleryList({ sort: url.searchParams.get("sort") || "top", q: clean(url.searchParams.get("q"), 60), kind: url.searchParams.get("kind") || "", offset: Math.max(0, Math.min(100_000, Math.floor(Number(url.searchParams.get("offset")) || 0))), viewer });
                return { items: items.map(r => ({ id: r.id, name: r.name, tags: r.tags, w: r.w, h: r.h, preset: r.preset, thumb: r.thumb, animated: Boolean(r.animated), likes: r.likes, remixes: r.remixes, created: r.created, author: r.author, avatar: r.avatar, liked: Boolean(r.liked), mine: viewer === r.user_id })) };
            },
            "GET /api/studio/gallery/item": async (req, _b, url) => {
                const g = db.galleryGet(url.searchParams.get("id"));
                const s = softSession(req);
                if (!g || (g.hidden && !(s && (isOwner(s) || s.userId === g.user_id)))) throw new HttpError(404, "That design isn't shared anymore.");
                if (url.searchParams.get("remix") === "1") db.galleryRemix(g.id);
                return { item: { id: g.id, name: g.name, w: g.w, h: g.h, preset: g.preset, doc: g.doc, author: g.author } };
            },
            "GET /api/studio/gallery/mine": async (req) => {
                const s = session(req);
                return { items: db.galleryMine(s.userId).map(r => ({ id: r.id, name: r.name, thumb: r.thumb, likes: r.likes, remixes: r.remixes, hidden: Boolean(r.hidden), created: r.created })), hidden: isOwner(s) ? db.galleryHidden() : [] };
            },
            "POST /api/studio/gallery/publish": async (req, body) => {
                const s = session(req);
                cooldown(s.userId, "studiopub");
                const doc = typeof body.doc === "string" ? body.doc : "";
                if (!doc || doc.length > STUDIO_MAX_DOC) throw new HttpError(413, "That design is too big to share. Use smaller pictures.");
                try { JSON.parse(doc); } catch { throw new HttpError(400, "That design didn't come through. Try again."); }
                const thumb = typeof body.thumb === "string" && body.thumb.length <= GALLERY_MAX_THUMB && /^data:image\/(jpeg|png|webp|gif);base64,/.test(body.thumb) ? body.thumb : null;
                if (!thumb) throw new HttpError(400, "The preview picture didn't come through. Try again.");
                const w = Math.round(Number(body.w)), h = Math.round(Number(body.h));
                if (!(w >= 16 && w <= 4096 && h >= 16 && h <= 4096)) throw new HttpError(400, "Designs can be 16 to 4096 pixels on each side.");
                const name = clean(body.name, 60);
                if (name.length < 3) throw new HttpError(400, "Give it a name people can search for (3 letters or more).");
                if (body.agree !== true) throw new HttpError(400, "Please confirm the design is yours to share.");
                const tags = clean(body.tags, 120).toLowerCase().split(/[,#\s]+/).filter(Boolean).slice(0, 8).join(" ");
                try {
                    const id = db.galleryPublish(s.userId, { author: clean(s.username, 40) || "Someone", avatar: s.avatar || null, name, tags, w, h, preset: clean(body.preset, 40) || null, doc, thumb, animated: Boolean(body.animated) });
                    db.bumpUsage?.("studio_publish");
                    return { id };
                } catch (e) { throw new HttpError(400, e.message); }
            },
            "POST /api/studio/gallery/like": async (req, body) => {
                const s = session(req);
                const r = db.galleryLike(s.userId, body.id);
                if (!r) throw new HttpError(404, "That design isn't shared anymore.");
                return r;
            },
            "POST /api/studio/gallery/report": async (req, body) => {
                const s = session(req);
                if (!db.galleryReport(s.userId, body.id)) throw new HttpError(404, "That design isn't shared anymore.");
                return { ok: true };
            },
            "POST /api/studio/gallery/remove": async (req, body) => {
                const s = session(req);
                if (!db.galleryRemove(body.id, s.userId, isOwner(s))) throw new HttpError(404, "That design isn't yours, or it's already gone.");
                return { ok: true };
            },
            "POST /api/studio/gallery/restore": async (req, body) => {
                const s = session(req);
                if (!isOwner(s) || !db.galleryRestore(body.id)) throw new HttpError(403, "Only the bot owner can do that.");
                return { ok: true };
            },
            "GET /api/studio/games": async (_req, _b, url) => {
                const q = clean(url.searchParams.get("q"), 80);
                if (q.length < 2) return { games: [] };
                const cap = id => `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${id}/capsule_231x87.jpg`;
                const found = await getJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=us`);
                let list = (found?.items ?? []).filter(i => i?.type === "app" && i.id).slice(0, 10).map(i => ({ appid: i.id, name: i.name, art: cap(i.id) }));
                if (!list.length) { // the deal database as a backup, keeping only games that are on Steam
                    const hits = await itad.searchGames?.(q, 8).catch(() => []) ?? [];
                    const infos = await Promise.all(hits.map(g => itad.getTitle(g.id).catch(() => null)));
                    list = infos.map((info, n) => info?.appid ? { appid: info.appid, name: info.title || hits[n].title, art: cap(info.appid) } : null).filter(Boolean);
                }
                list = list.filter((g, n, a) => a.findIndex(x => x.appid === g.appid) === n);
                // Steam's Web API knows where each game's small picture really lives (newer games keep theirs under a different address)
                try {
                    const input = { ids: list.map(g => ({ appid: g.appid })), context: { language: "english", country_code: "US" }, data_request: { include_assets: true } };
                    const items = (await getJson(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`))?.response?.store_items ?? [];
                    const cdn = "https://shared.akamai.steamstatic.com/store_item_assets/";
                    for (const it of items) {
                        const g = list.find(x => x.appid === it?.appid), fmt = it?.assets?.asset_url_format, f = it?.assets?.small_capsule || it?.assets?.header;
                        if (g && fmt && f) g.art = cdn + fmt.replace("${FILENAME}", f);
                    }
                } catch { /* the old addresses still work for most games */ }
                return { games: list };
            },
            "GET /api/studio/game": async (_req, _b, url) => {
                const appid = Number(url.searchParams.get("appid"));
                if (!Number.isInteger(appid) || appid <= 0) throw new HttpError(400, "Pick a game first.");
                return { game: await game(appid) };
            },
            /** Puts a finished design to work in a server: its icon, banner, invite background, a new emoji or sticker, or a post. */
            "POST /api/studio/use": async (req, body) => {
                const s = session(req);
                const use = String(body.use ?? "");
                if (!STUDIO_USES.includes(use)) throw new HttpError(400, "Pick what to do with it.");
                const g = managed(s, body.guild);
                const undo = cooldown(s.userId, use === "banner" || use === "splash" ? "studiobanner" : "studiouse");
                try {
                    if (use === "welcome" || use === "welcome-clear") { // the picture behind the server's welcome card
                        if (use === "welcome-clear") { db.setCommunity(g.id, { welcome_bg: null }); return { done: `${g.name}'s welcome card is back to the standard look.` }; }
                        const data = String(body.data ?? "");
                        if (!/^data:image\/(png|jpeg);base64,/.test(data) || data.length > 900_000) throw new HttpError(400, "That picture didn't come through, or it's too big. Try again.");
                        const c = db.setCommunity(g.id, { welcome_bg: data, welcome_card: 1 });
                        db.bumpUsage?.("studio_welcome");
                        return { done: c.welcome_on ? `New members of ${g.name} get this behind their welcome card now.` : `Saved for ${g.name}. Turn welcome messages on (Servers → Community → Welcome) and new members get it.` };
                    }
                    if (use === "event") { // a server event with the design as its cover
                        const data = String(body.data ?? "");
                        if (!IMG_URL.test(data) || data.length > 9_000_000) throw new HttpError(400, "That picture didn't come through. Try again.");
                        const name = clean(body.name, 100), start = Number(body.start), mins = Math.min(1440, Math.max(15, Number(body.minutes) || 120));
                        if (name.length < 2) throw new HttpError(400, "Give the event a name.");
                        if (!(start > now() + 60_000)) throw new HttpError(400, "Pick a start time in the future.");
                        const where = clean(body.location, 100) || "Discord";
                        const ev = await rest.createEvent(g.id, { name, description: clean(body.description, 1000) || undefined, scheduled_start_time: new Date(start).toISOString(), scheduled_end_time: new Date(start + mins * 60_000).toISOString(),
                            privacy_level: 2, entity_type: 3, entity_metadata: { location: where }, image: data }).catch(e => discordFail(e, "Manage Events"));
                        db.bumpUsage?.("studio_event");
                        return { done: `"${name}" is in ${g.name}'s Events.`, link: ev?.id ? `https://discord.com/events/${g.id}/${ev.id}` : null };
                    }
                    if (use === "icon" || use === "banner" || use === "splash") {
                        const data = String(body.data ?? "");
                        const bytes = bytesOf(data, IMG_URL);
                        if (bytes.length > 9_500_000) throw new HttpError(413, "That picture is too big for Discord.");
                        if (use !== "icon") {
                            const info = await rest.getGuild(g.id).catch(e => discordFail(e, "View Server"));
                            const feats = Array.isArray(info?.features) ? info.features : [];
                            if (use === "banner" && !feats.includes("BANNER")) throw new HttpError(400, `${g.name} needs boost level 2 before it can have a banner.`);
                            if (use === "splash" && !feats.includes("INVITE_SPLASH")) throw new HttpError(400, `${g.name} needs boost level 1 before it can have an invite background.`);
                        }
                        await rest.editGuild(g.id, { [use]: data }).catch(e => discordFail(e, "Manage Server"));
                        db.bumpUsage?.(`studio_${use}`);
                        return { done: use === "icon" ? `It's ${g.name}'s server icon now.` : use === "banner" ? `It's ${g.name}'s banner now.` : `It's ${g.name}'s invite background now.` };
                    }
                    if (use === "emoji") {
                        const data = String(body.data ?? "");
                        if (bytesOf(data, IMG_URL).length > 256 * 1024) throw new HttpError(413, "Emojis can be 256 KB at most. Make it simpler or smaller.");
                        const name = clean(body.name, 32).replace(/[^A-Za-z0-9_]/g, "_");
                        if (name.length < 2) throw new HttpError(400, "Give the emoji a name of at least 2 letters or numbers.");
                        const e = await rest.createEmoji(g.id, { name, image: data }).catch(err => discordFail(err, "Manage Expressions"));
                        db.bumpUsage?.("studio_emoji");
                        return { done: `Added :${e?.name ?? name}: to ${g.name}.` };
                    }
                    if (use === "sticker") {
                        const bytes = bytesOf(body.data, PNG_URL);
                        if (bytes.length > 512 * 1024) throw new HttpError(413, "Stickers can be 512 KB at most. Make it simpler.");
                        const name = clean(body.name, 30);
                        if (name.length < 2) throw new HttpError(400, "Give the sticker a name of at least 2 characters.");
                        const tags = clean(body.tags, 200).replace(/:/g, "") || "star";
                        const description = clean(body.description, 100);
                        await rest.createSticker(g.id, { name, tags, description: description.length >= 2 ? description : "", data: bytes }).catch(err => discordFail(err, "Manage Expressions"));
                        db.bumpUsage?.("studio_sticker");
                        return { done: `Added the "${name}" sticker to ${g.name}.` };
                    }
                    // A post: the picture as an attachment, with your words above it.
                    const m = IMG_URL.exec(String(body.data ?? "")) ?? /^data:video\/(mp4|webm);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data ?? ""));
                    if (!m) throw new HttpError(400, "That picture didn't come through. Try again.");
                    const isVideo = String(body.data).startsWith("data:video/");
                    const bytes = Buffer.from(m[2], "base64");
                    if (bytes.length > 9_500_000) throw new HttpError(413, "That picture is too big to post.");
                    const channels = await rest.listChannels(g.id).catch(e => discordFail(e, "View Channels"));
                    const ch = channels.find(c => c.id === String(body.channel ?? "") && [0, 5].includes(c.type));
                    if (!ch) throw new HttpError(400, "Pick a text channel to post in.");
                    const ext = m[1] === "jpeg" ? "jpg" : m[1];
                    const file = `${clean(body.name, 40).replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "design"}.${ext}`;
                    const content = clean(body.message, 2000);
                    const payload = { content, files: [{ name: file, data: bytes, contentType: `${isVideo ? "video" : "image"}/${m[1]}` }], allowed_mentions: { parse: [] } };
                    const sent = await rest.sendMessage(ch.id, payload).catch(e => discordFail(e, "Send Messages and Attach Files"));
                    db.bumpUsage?.("studio_post");
                    return { done: `Posted in #${ch.name}.`, link: sent?.id ? `https://discord.com/channels/${g.id}/${sent.channel_id ?? ch.id}/${sent.id}` : null };
                } catch (err) { undo(); throw err; }
            }
        }
    };
}
