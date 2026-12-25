// Opens every page of the dashboard in a real browser, signed in, and fails on any script error or a page that comes up empty.
// It needs a Chromium (see helpers/browser.js); without one the test skips itself.
import test from "node:test";
import assert from "node:assert/strict";
import { createDashboard } from "../src/dashboard/server.js";
import { DiscordApiError } from "../src/dashboard/discord.js";
import { openDb } from "../src/db.js";
import { launchBrowser } from "./helpers/browser.js";
import { findSpills, stretch } from "./helpers/spill.js";

const ORIGIN = "http://localhost:3000";
const MANAGE = String(0x20);
const deal = (amount, regular) => ({ shop: { name: "GOG" }, price: { amount, currency: "USD" }, regular: { amount: regular, currency: "USD" }, cut: 0, url: "https://deal.example/x" });

async function setup({ port = 0, sendFails = false, guildsOf, config = {}, giveawayService = null, extra = {}, itadExtra = {}, restExtra = {} } = {}) {
    const db = openDb(":memory:");
    let clock = 1_000_000;
    const sent = [];
    const rest = {
        authorizeUrl: (state, o = {}) => `https://discord.example/authorize?state=${state}${o.connections ? "&connections=1" : ""}`,
        login: async (code, o = {}) => {
            if (code !== "good" && code !== "good-twitch" && code !== "good-notwitch") throw new DiscordApiError(400, "bad code");
            return {
                ...(o.withConnections ? { connections: code === "good-notwitch" ? [{ type: "steam", id: "7", name: "x", verified: true }] : [{ type: "twitch", id: "555", name: "FanName", verified: true }, { type: "twitch", id: "556", name: "Other", verified: false }] } : {}),
                user: { id: "u1", username: "jacob", global_name: "Jacob", avatar: null },
                guilds: guildsOf ?? [
                    { id: "g-admin", name: "Mine", icon: null, owner: false, permissions: MANAGE },
                    { id: "g-member", name: "Other", icon: null, owner: false, permissions: "0" }
                ]
            };
        },
        listChannels: async id => {
            if (id === "g-nobot") throw new DiscordApiError(404, "no");
            return [{ id: "c1", name: "alerts" }, { id: "c2", name: "general" }];
        },
        sendMessage: async (id, p) => { if (sendFails) throw new DiscordApiError(403, "no"); sent.push({ id, p }); },
        memberName: async (g, id) => (id === "u1" ? "Jacob" : null),
        listRoles: async () => [{ id: "r1", name: "Boosters" }, { id: "sr", name: "Streamer" }, { id: "pr", name: "Stream pings" }],
        ...restExtra
    };
    const itad = {
        lookupTitles: async titles => titles.map(t => (/^zzz/i.test(t) ? { title: t, id: null } : { title: t, id: "id-" + t.toLowerCase().replace(/\W+/g, ""), approx: false, matched: t })),
        getPrices: async ids => new Map(ids.map(id => [id, { deals: [deal(10, 20)], historyLow: { all: { amount: 5 } } }])),
        getGiveawayList: async () => [{ id: "1", title: "Alpha", shop: "Epic", url: "https://e.example/a", expiry: null }, { id: "2", title: "Beta", shop: "Epic", url: "https://e.example/b", expiry: null }, { id: "3", title: "Evil", shop: "Steam", url: "javascript:alert(1)", expiry: null }],
        getHistory: async () => Array.from({ length: 400 }, (_, i) => ({ t: 1_700_000_000_000 + i * 86400_000, price: 10 + (i % 7), regular: 20, shop: "GOG" }))
    };
    const dash = createDashboard({ db, itad: { ...itad, ...itadExtra }, rest, ...(typeof extra === "function" ? extra(db) : extra), giveaways: typeof giveawayService === "function" ? giveawayService(db) : giveawayService, config: { publicUrl: ORIGIN, port: 0, host: "127.0.0.1", clientId: "123", ...config }, now: () => clock });
    const addr = await dash.listen(port, "127.0.0.1");
    const base = `http://127.0.0.1:${addr.port}`;
    let cookie = "";

    const request = async (path, { method = "GET", body, headers = {}, raw = false } = {}) => {
        const h = { ...headers };
        if (cookie) h.Cookie = cookie;
        if (body !== undefined) {
            h["Content-Type"] ??= "application/json";
            h["X-Requested-With"] ??= "dashboard";
        }
        const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
        const set = res.headers.getSetCookie?.() ?? [];
        for (const c of set) {
            const [pair] = c.split(";");
            const [name, val] = pair.split("=");
            const jar = Object.fromEntries(cookie.split("; ").filter(Boolean).map(p => p.split("=")));
            if (!val) delete jar[name]; else jar[name] = val;
            cookie = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
        }
        if (raw) return res;
        const text = await res.text();
        let data = null; try { data = JSON.parse(text); } catch { /* not json */ }
        return { status: res.status, data, text, headers: res.headers, set };
    };

    async function signIn() {
        const r = await request("/auth/login");
        const state = new URL(r.headers.get("location")).searchParams.get("state");
        return request(`/auth/callback?code=good&state=${state}`);
    }

    return { db, dash, base, cookie: () => cookie, request, signIn, sent, now: () => clock, advance: ms => { clock += ms; }, close: () => dash.close() };
}
const signedIn = async (opts) => { const t = await setup(opts); await t.signIn(); return t; };

const PAGES = ["home", "partners", "can-i-run", "guides", "forms", "embeds", "reminders", "commands", "wrapped", "tools", "appeal", "library", "steam", "value", "wishlist", "foryou", "deals", "warroom", "free", "bundles", "playtests", "codes", "feed", "people", "friends", "compare", "communities", "live-giveaways", "find-players", "discover", "gamenight", "nowplaying", "club", "trivia", "lfg", "calendar", "fortnite", "servers", "setup", "community", "santa", "xp", "mod", "giveaways", "indie", "streamer", "overlays", "streams", "streamers", "profile", "mypage", "notifications", "alerts", "mydata", "help", "support", "tip", "requests", "status", "changelog", "about", "owner", "apply", "faq"];

// Test data is short and tidy, so this also puts a long address into every value before it measures. Phones to ultrawides.
test("nothing runs out of its card at any screen size, on the site or in the admin panel", { timeout: 300_000 }, async t => {
    const browser = await launchBrowser(); if (!browser) return t.skip("no Chromium here");
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } }), found = [];
    try {
        const ctx = await browser.newContext(); await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage(); await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        for (const path of [...PAGES.map(p => "/" + (p === "home" ? "" : p)), "/admin#/system", "/admin#/growth", "/admin#/servers", "/admin#/settings"]) {
            await page.setViewportSize({ width: 1280, height: 900 }); await page.goto("about:blank"); await page.goto(o.base + path, { waitUntil: "load" }); await page.waitForTimeout(500);
            for (const long of [false, true]) { if (long) await page.evaluate(stretch); for (const width of [320, 390, 768, 1280, 2560]) { await page.setViewportSize({ width, height: 900 }); for (const x of await page.evaluate(findSpills)) found.push(`${path} at ${width}px${long ? " with long values" : ""}: ${x}`); } }
        }
    } finally { await browser.close(); await o.close(); }
    assert.deepEqual(found, []);
});

test("every dashboard page opens without script errors", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = [], empty = [], noise = [];
        page.on("pageerror", e => errors.push(`${page.url()} ${e.message}`));
        page.on("console", m => { if (m.type() === "error") noise.push(m.text()); }); page.on("requestfailed", r => noise.push(`failed ${r.url()}`)); page.on("response", r => { if (r.status() >= 400) noise.push(`${r.status()} ${r.url()}`); });
        for (const id of (process.env.ONLY ? process.env.ONLY.split(",") : PAGES)) {
            await page.goto(`${o.base}/${id === "home" ? "" : id}`, { waitUntil: "load" });
            await page.waitForFunction(() => (document.getElementById("app")?.innerText ?? "").trim().length >= 30, null, { timeout: 12_000 }).catch(() => {});
            await page.waitForTimeout(250);
            const len = await page.evaluate(() => (document.getElementById("app")?.innerText ?? "").trim().length);
            if (len < 30) { empty.push(id); if (process.env.ONLY) console.log(await page.evaluate(() => document.body.innerText.slice(0, 300)), page.url()); }
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(empty, [], noise.join(" | "));
    } finally { await browser.close(); await o.close(); }
});

test("the moderation page shows the auto-moderator and saves a change", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createModeration } = await import("../src/moderation.js");
    const { createAutomod } = await import("../src/automod.js");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({
        port, config: { publicUrl: `http://127.0.0.1:${port}` },
        guildsOf: [{ id: "g-admin", name: "Mine", icon: null, owner: false, permissions: "8" }],
        restExtra: { allRoles: async () => [{ id: "g-admin", name: "@everyone" }, { id: "900000000000000077", name: "Mods" }], getGuild: async () => ({ name: "Mine", owner_id: "1" }) },
        extra: db => {
            const api = { getGuild: async () => ({ name: "Mine", owner_id: "1" }), sendMessage: async () => ({}) };
            const moderation = createModeration({ db, api, botId: () => "900000000000000005" });
            return { botGuilds: () => true, moderation, automod: createAutomod({ db, api, mod: moderation, botId: () => "900000000000000005" }) };
        }
    });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/mod`, { waitUntil: "load" });
        await page.locator("label.check", { hasText: "Message spam" }).waitFor({ timeout: 10_000 }).catch(async e => { throw new Error(`${e.message}\n${(await page.evaluate(() => document.getElementById("app")?.innerText ?? "")).slice(0, 600)}\n${errors.join("\n")}`); });
                await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); // the page may redraw once while its lists arrive
        for (const name of ["Auto-moderator on", "Message spam"]) await page.locator("label.check", { hasText: name }).locator("input").evaluate(el => { if (!el.checked) { el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); } });
        await page.getByRole("button", { name: "Save auto-moderator" }).evaluate(el => el.click());
        await page.waitForTimeout(1500);
        const toastText = await page.evaluate(() => [...document.querySelectorAll("[class*=toast],[role=status],[role=alert]")].map(e => e.innerText).join("|"));
        await page.waitForTimeout(1200);
        const saved = await o.request("/api/mod/automod?guild=g-admin");
        assert.equal(saved.status, 200, toastText);
        assert.equal(saved.data.settings.on, true); assert.equal(saved.data.settings.rules.spam.on, true);
        await page.getByPlaceholder(/Paste a message here/).fill("selling fullz, hit me up on telegram");
        await page.getByRole("button", { name: "Try it", exact: true }).evaluate(el => el.click());
        await page.getByText(/Would be caught by: Scam guard/).waitFor({ timeout: 10_000 });
        await page.getByText("Hasn't had to stop anything here yet.").first().waitFor({ timeout: 5000 });
        o.db.setMeta("scamcaught:g-admin", JSON.stringify({ n: 1, at: Date.now(), recent: [{ at: Date.now(), user: "900000000000000031", channel: "1", what: "Scam message", action: "ban", text: "selling fullz dm me" }] }));
        await page.reload({ waitUntil: "load" });
        await page.getByText("Last 1 caught").first().waitFor({ timeout: 15_000 });
        await page.getByText("Last 1 caught").first().evaluate(el => el.click());
        await page.getByText("selling fullz dm me").first().waitFor({ timeout: 5000 });
        await page.getByRole("button", { name: "Wrong call: unban" }).first().waitFor({ timeout: 5000 });
        assert.equal(saved.data.settings.scam.on, true, "the scam guard is on by default"); assert.equal(saved.data.settings.phish.on, true);
        for (const name of ["Same message in several channels", "@everyone and @here", "Too many emoji", "Wall of lines", "Risky file types", "Links from brand-new members"]) await page.locator("label.check", { hasText: name }).first().waitFor({ timeout: 5000 });
        await page.locator("label.check", { hasText: "Wall of lines" }).locator("input").evaluate(el => { el.checked = true; el.dispatchEvent(new Event("change", { bubbles: true })); });
        await page.locator("label.check", { hasText: "Scam guard on" }).locator("input").evaluate(el => { el.checked = false; el.dispatchEvent(new Event("change", { bubbles: true })); });
        await page.getByRole("button", { name: "Save auto-moderator" }).evaluate(el => el.click());
        await page.waitForTimeout(1500);
        assert.equal((await o.request("/api/mod/automod?guild=g-admin")).data.settings.scam.on, false, "and the toggle saves");
        assert.equal((await o.request("/api/mod/automod?guild=g-admin")).data.settings.rules.lines.on, true);
        const options = await page.locator("main select").first().locator("option").allTextContents();
        for (const want of ["Add a staff note", "Slowmode", "Lock a channel", "Unlock a channel"]) assert.ok(options.includes(want), `action list has ${want}`);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the signed-out landing page and the welcome tour open without script errors", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await setup({ config: { ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/`, { waitUntil: "load" });
        await page.waitForTimeout(800);
        const len = await page.evaluate(() => (document.getElementById("app")?.innerText ?? "").trim().length);
        assert.ok(len > 200, `the landing page drew ${len} characters`);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the page speaks the browser's language and fetches only that language file", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await setup({ config: { ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        for (const [locale, code] of [["ja-JP", "ja"], ["en-US", null]]) {
            const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale })).newPage();
            const errors = [], packs = []; page.on("pageerror", e => errors.push(e.message)); page.on("request", r => { const m = /\/i18n-([a-z]{2})\.js/.exec(r.url()); if (m) packs.push(m[1]); });
            await page.goto(`${o.base}/`, { waitUntil: "load" });
            await page.waitForFunction(() => (document.getElementById("app")?.innerText ?? "").trim().length > 200, null, { timeout: 15000 });
            // The English placeholder is already longer than that, so also wait for the translated page itself.
            if (code) await page.waitForFunction(c => document.documentElement.lang === c && /[\u3040-\u30ff\u4e00-\u9fff]/.test(document.getElementById("app")?.innerText ?? ""), code, { timeout: 15000 });
            assert.deepEqual(errors, []);
            assert.deepEqual(packs, code ? [code] : [], `${locale} fetched ${packs.join(",") || "no"} language file`);
            if (code) assert.equal(await page.evaluate(() => document.documentElement.lang), code);
            if (code) assert.match(await page.evaluate(() => document.getElementById("app").innerText), /[\u3040-\u30ff\u4e00-\u9fff]/, "the page is drawn in Japanese");
        }
    } finally { await browser.close(); await o.close(); }
});

test("a server's page and the welcome tour open signed in", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/servers`, { waitUntil: "load" }); await page.waitForTimeout(600);
        await page.goto(`${o.base}/servers/g-admin`, { waitUntil: "load" }); await page.waitForTimeout(800);
        const len = await page.evaluate(() => (document.getElementById("app")?.innerText ?? "").trim().length);
        assert.ok(len > 60, `the server page drew ${len} characters`);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Setup page's area switches and the Steam page's family list work in a real browser", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const FAM = "76561198000000042";
    // Steam, as far as the family list needs it: a public games list and a profile name.
    const steamFetch = async url => ({ ok: true, status: 200, headers: new Map(), json: async () => ({}), text: async () => (/\?xml=1$/.test(String(url)) ? "<profile><steamID><![CDATA[Sis]]></steamID></profile>" : "<gamesList><games><game><appID>620</appID><name><![CDATA[Portal 2]]></name></game></games></gamesList>") });
    // The page saves things here, so the site's own address has to be the one the browser is on (saves from anywhere else are refused).
    const PORT = 38517;
    const o = await signedIn({ port: PORT, config: { ownerId: "u1", publicUrl: `http://127.0.0.1:${PORT}` }, extra: { botGuilds: () => true, steamFetch, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));

        await page.goto(`${o.base}/setup`, { waitUntil: "load" });
        const music = page.locator(".setup-row", { hasText: "Music" });
        await music.waitFor({ timeout: 15000 });
        await music.getByRole("button", { name: "Switch off" }).dispatchEvent("click"); // the first-visit tour sits on top of the page, so press the button directly
        await page.locator(".setup-row", { hasText: "Music" }).getByRole("button", { name: "Switch on" }).waitFor({ timeout: 15000 });
        assert.equal(o.db.getMeta("featoff:g-admin"), '["music"]');

        o.db.ensureUser("u1", "g-admin"); o.db.setSteamLink("u1", "76561198000000001", { verified: true });
        await page.goto(`${o.base}/steam`, { waitUntil: "load" });
        const fam = page.locator(".panel", { hasText: "Steam Family" });
        await fam.waitFor({ timeout: 15000 });
        await fam.locator("input[type=text]").fill(FAM);
        await fam.getByRole("button", { name: "Add" }).dispatchEvent("click");
        await fam.locator("li", { hasText: "Sis" }).waitFor({ timeout: 15000 });
        assert.deepEqual([...o.db.familyAppIds("u1")], [620]);
        await fam.getByRole("button", { name: "Remove" }).dispatchEvent("click");
        await page.waitForFunction(() => ![...document.querySelectorAll(".panel li")].some(li => li.textContent.includes("Sis")), null, { timeout: 15000 });
        assert.equal(o.db.listFamily("u1").length, 0);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the giveaway form takes a region list and a video file, and saves both", { timeout: 180_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createGiveawayService } = await import("../src/giveaway.js");
    const { createVault } = await import("../src/vault.js");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    let svc;
    const posts = [];
    const o = await signedIn({
        port, config: { publicUrl: `http://127.0.0.1:${port}` },
        giveawayService: db => (svc = createGiveawayService({ db, vault: createVault("test-secret-at-least-16-chars"),
            discord: { post: async (c, p) => { posts.push(p); return { id: String(posts.length) }; }, edit: async () => {}, dm: async () => ({}), memberOk: async () => true, findChannelByName: async () => null } })),
        extra: { botGuilds: () => true }
    });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/giveaways`, { waitUntil: "load" });
        const regions = page.locator("input[placeholder^='Regions allowed']").first();
        await regions.waitFor({ state: "attached", timeout: 40_000 });
        await page.waitForLoadState("networkidle"); await page.waitForTimeout(800); // the page may redraw once while its lists arrive
        await page.evaluate(() => document.querySelectorAll("details").forEach(d => { d.open = true; }));
        await regions.fill("us, eu");
        await page.locator("textarea[placeholder^='Hades']").fill("Hades | AAAAA-BBBBB-CCCCC");
        await page.locator("input[type=file]").first().setInputFiles({ name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.from("fake-mp4-bytes") });
        assert.match(await page.locator(".dpreview").innerText(), /Regions: US, EU/);
        assert.match(await page.locator(".dpreview").innerText(), /video is attached/);
        await page.getByRole("button", { name: "Start giveaway" }).evaluate(el => el.click());
        for (let n = 0; n < 120 && !o.db.listGiveaways("g-admin").length; n++) await page.waitForTimeout(250);
        const g = o.db.listGiveaways("g-admin")[0];
        assert.ok(g, `no giveaway was created: ${errors.join(" | ")} ${(await page.evaluate(() => [...document.querySelectorAll('.toast,.notice,[role=alert]')].map(e => e.innerText).join(' / ')))}`);
        assert.equal(g.regions, "US,EU");
        assert.equal(o.db.hasVideo(g.id), true);
        assert.equal(posts[0].files[0].name, "giveaway.mp4");
        // the host stats strip shows up once something has run, and the block list works from the page
        await page.getByText("Your giveaways so far").waitFor({ timeout: 20_000 });
        await page.locator("input[aria-label='Discord ID to block']").fill("123456789012345678");
        await page.getByRole("button", { name: "Block", exact: true }).evaluate(el => el.click());
        for (let n = 0; n < 40 && !o.db.isBlocked("g-admin", "123456789012345678"); n++) await page.waitForTimeout(250);
        assert.equal(o.db.isBlocked("g-admin", "123456789012345678"), true);
        await page.getByText("123456789012345678").first().waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Alerts page's Smart alerts switch saves, survives a reload and sits beside the other switches", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        const smart = page.getByRole("checkbox", { name: /^Smart alerts: a wishlist game/ });
        await smart.waitFor({ timeout: 20_000 });
        const nudge = page.locator("label.check", { hasText: "monthly pick from my backlog" }).locator("input");
        assert.equal(await smart.isChecked(), false, "off by default");
        await smart.evaluate(el => el.click());
        await page.getByRole("button", { name: "Save settings" }).evaluate(el => el.click());
        for (let n = 0; n < 40 && !o.db.getUser("u1")?.smart; n++) await page.waitForTimeout(250);
        assert.equal(o.db.getUser("u1").smart, 1);
        assert.equal(o.db.getUser("u1").nudge, 0, "the other switches are untouched");
        await page.reload({ waitUntil: "load" });
        await page.getByRole("checkbox", { name: /^Smart alerts: a wishlist game/ }).waitFor({ timeout: 20_000 });
        assert.equal(await page.getByRole("checkbox", { name: /^Smart alerts: a wishlist game/ }).isChecked(), true, "still on after a reload");
        assert.equal(await nudge.count() > 0, true);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Alerts page lets you switch off extra lines on price cards, and it sticks", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        const seen = []; page.on("response", r => { if (/api\/settings/.test(r.url())) seen.push(r.request().method() + " " + r.status()); }); page.on("console", m => seen.push("console:" + m.text()));
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        await page.getByText("Extra lines on price cards").waitFor({ timeout: 20_000 });
        const vr = page.locator("label.check", { hasText: "VR support" }).locator("input");
        assert.equal(await vr.isChecked(), true, "everything starts switched on");
        await vr.evaluate(el => el.click());
        await page.getByRole("button", { name: "Save settings" }).evaluate(el => el.click());
        const me = "u1";
        for (let n = 0; n < 40 && !String(o.db.getUser(me)?.hide_facts ?? "").includes("vr"); n++) await page.waitForTimeout(250);
        assert.equal(o.db.getUser(me).hide_facts, "vr", seen.join(" | "));
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist page filters by co-op and genre", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }, { itad_id: "b", title: "Beta Solo" }]);
        o.db.setAppId("u1", "a", 111); o.db.setAppId("u1", "b", 222);
        o.db.saveAppTags(111, ["Action"], ["Online Co-op"]); o.db.saveAppTags(222, ["RPG"], ["Single-player"]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText("Alpha Duo").first().waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("Beta Solo").count() > 0, true);
        await page.getByRole("button", { name: "Co-op" }).evaluate(el => el.click());
        await page.waitForTimeout(300);
        assert.equal(await page.getByText("Beta Solo").count(), 0, "the solo game drops out of the co-op filter");
        assert.equal(await page.getByText("Alpha Duo").count() > 0, true);
        await page.getByRole("button", { name: "Co-op" }).evaluate(el => el.click());
        await page.getByLabel("Filter by genre").selectOption("RPG");
        await page.waitForTimeout(300);
        assert.equal(await page.getByText("Alpha Duo").count(), 0);
        assert.equal(await page.getByText("Beta Solo").count() > 0, true);
        await page.getByLabel("Filter by genre").selectOption("");
        await page.getByLabel("Show only games at or under this price").fill("5");
        await page.getByLabel("Show only games at or under this price").dispatchEvent("change");
        await page.waitForTimeout(300);
        assert.equal(await page.getByText("Alpha Duo").count(), 0, "everything in the test costs 10, so a 5 cap hides it");
        assert.equal(await page.getByText("No games match those filters.").count() > 0, true);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist wallet planner picks games that fit the budget", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }, { itad_id: "b", title: "Beta Solo" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText("Alpha Duo").first().waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /Wallet planner/ }).evaluate(el => el.click());
        await page.getByLabel("How much you want to spend").fill("25");
        await page.getByRole("button", { name: "Plan it" }).evaluate(el => el.click());
        await page.getByText("Left over").first().waitFor({ timeout: 10_000 });
        const text = await page.locator(".wl-drawer").filter({ hasText: "Wallet planner" }).innerText();
        assert.match(text, /Alpha Duo/); assert.match(text, /Beta Solo/);
        await page.getByLabel("How much you want to spend").fill("12");
        await page.getByRole("button", { name: "Plan it" }).evaluate(el => el.click());
        await page.waitForTimeout(600);
        const one = await page.locator(".wl-drawer").filter({ hasText: "Wallet planner" }).innerText();
        assert.equal(/Alpha Duo/.test(one) !== /Beta Solo/.test(one), true, "a 12 budget fits exactly one 10 game");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Trivia page plays Higher or lower and keeps the streak", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createHilo } = await import("../src/hilo.js");
    const facts = [[1, "Cheap Game", 999, 50000, 80], [2, "Pricey Game", 5999, 9000, 90], [3, "Free Game", 0, 900000, 70], [4, "Mid Game", 2999, 200000, 60]].map(([appid, name, price, recs, meta]) => ({ v: 2, appid, name, year: "2020", genres: ["Action"], price, recs, meta }));
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: db => { for (const f of facts) db.saveTriviaFacts(f.appid, f); return { botGuilds: () => true, hilo: createHilo({ db, fetchImpl: async () => { throw new Error("offline"); }, pool: [1, 2, 3, 4] }) }; } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/trivia`, { waitUntil: "load" });
        await page.getByRole("button", { name: /Start a streak/ }).waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /Start a streak/ }).evaluate(el => el.click());
        await page.getByRole("button", { name: /Higher/ }).waitFor({ timeout: 10_000 });
        let played = 0, ended = false;
        for (let n = 0; n < 6 && !ended; n++) {
            await page.getByRole("button", { name: /Higher/ }).evaluate(el => el.click());
            await page.waitForTimeout(500);
            ended = (await page.getByText(/Final streak/).count()) > 0;
            played++;
        }
        const best = o.db.hiloBest("g-admin", "u1");
        assert.ok(best, "a streak or a finished game is saved");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Library page shows a backlog finish date", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.syncSteamGames("u1", [{ itad_id: "x1", title: "Unplayed One", appid: 81, minutes: 0, lastPlayed: null }, { itad_id: "x2", title: "Unplayed Two", appid: 82, minutes: 0, lastPlayed: null }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/library`, { waitUntil: "load" });
        await page.getByText("Backlog finish date").first().waitFor({ timeout: 20_000 });
        await page.getByText(/hours waiting|guess from your own habits/).first().waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Library page's co-op filter keeps only co-op games", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.syncSteamGames("u1", [{ itad_id: "duo", title: "Duo Game", appid: 91, minutes: 60, lastPlayed: null }, { itad_id: "solo", title: "Solo Game", appid: 92, minutes: 60, lastPlayed: null }]);
        o.db.saveAppTags(91, ["Action"], ["Online Co-op"]); o.db.saveAppTags(92, ["RPG"], ["Single-player"]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/library`, { waitUntil: "load" });
        await page.getByText("Duo Game").first().waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("Solo Game").count() > 0, true);
        await page.getByRole("button", { name: /Filter/i }).first().evaluate(el => el.click());
        await page.getByRole("button", { name: "Co-op games only" }).evaluate(el => el.click());
        await page.waitForTimeout(300);
        assert.equal(await page.getByText("Solo Game").count(), 0, "the solo game drops out");
        assert.equal(await page.getByText("Duo Game").count() > 0, true);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Steam page's hours panel shows play habits once there are a few days of play", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.ensureUser("u1", "g-admin"); o.db.setSteamLink("u1", "76561198000000001", { verified: true });
        // Three days in a row, ending today: each sync adds hours to the same game on a different day.
        const real = Date.now;
        try { for (const [back, minutes] of [[2, 60], [1, 180], [0, 240]]) { Date.now = () => real() - back * 86400_000; o.db.syncSteamGames("u1", [{ itad_id: "hab", title: "Habit Game", appid: 71, minutes, lastPlayed: null }], { track: true }); } } finally { Date.now = real; }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/steam`, { waitUntil: "load" });
        const box = page.locator(".subpanel", { hasText: "Your play habits" });
        await box.waitFor({ timeout: 20_000 });
        assert.match(await box.innerText(), /Longest streak: 3 days in a row \(3 right now\)/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Alerts page warns a member whose DMs are closed, and the test message clears it", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const dms = [];
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true, dm: async (id, p) => { dms.push([id, p]); return {}; } } });
    try {
        o.db.ensureUser("u1", "g-admin"); o.db.updateUser("u1", { dm_failures: 4 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        await page.getByText("Your alerts aren't reaching you").waitFor({ timeout: 20_000 });
        assert.match(await page.locator(".notice.warn").first().innerText(), /last 4 direct messages/);
        await page.getByRole("button", { name: "Send me a test message" }).evaluate(el => el.click());
        await page.getByText("I can reach you").waitFor({ timeout: 10_000 });
        assert.equal(dms.length, 1);
        assert.equal(o.db.getUser("u1").dm_failures, 0);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist page's Why no alert? drawer names what is in the way", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText("Alpha Duo").first().waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /Why no alert/ }).evaluate(el => el.click());
        const drawer = page.locator(".wl-drawer").filter({ hasText: "Why no alert?" });
        await drawer.locator("select").selectOption({ label: "Alpha Duo" });
        await drawer.getByRole("button", { name: "Check it" }).evaluate(el => el.click());
        await drawer.getByText(/Nothing is stopping it/).waitFor({ timeout: 10_000 });
        o.db.updateUser("u1", { paused: 1 });
        await drawer.getByRole("button", { name: "Check it" }).evaluate(el => el.click());
        await drawer.getByText(/Not sent: Your alerts are paused/).waitFor({ timeout: 10_000 });
        assert.match(await drawer.innerText(), /❌ Your alerts are paused/);
        await drawer.getByRole("button", { name: "Check my whole list" }).evaluate(el => el.click());
        await drawer.getByText(/0 of 1 would alert on the next run/).waitFor({ timeout: 10_000 });
        assert.match(await drawer.innerText(), /1 alerts paused: Alpha Duo/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Alerts page previews what the filters would do to the wishlist before saving", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        const box = page.locator('input[type=number][max="90"]').first();
        await box.waitFor({ timeout: 20_000 });
        await box.fill("90");
        await page.getByText(/of your 1 wishlist games would alert right now/).waitFor({ timeout: 10_000 });
        assert.equal(o.db.getUser("u1").min_discount || 0, 0, "nothing is saved by previewing");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist price history suggests an alert price and one click sets it", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const DAY = 86400_000, n = Date.now();
    const getHistory = async () => [{ t: n - 360 * DAY, price: 30 }, { t: n - 150 * DAY, price: 15 }, { t: n - 90 * DAY, price: 24 }, { t: n - 50 * DAY, price: 30 }].map(p => ({ ...p, regular: 30, shop: "Steam" }));
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true }, itadExtra: { getHistory } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText("Alpha Duo").first().waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /Alert rule and actions for Alpha Duo/ }).first().evaluate(el => el.click());
        await page.getByRole("button", { name: "Price history" }).evaluate(el => el.click());
        await page.getByText(/Suggested alert price: \$24\.00/).waitFor({ timeout: 10_000 });
        await page.getByRole("button", { name: "Alert me at $24.00" }).evaluate(el => el.click());
        await page.getByText(/You'll hear about Alpha Duo at \$24\.00 or less/).waitFor({ timeout: 10_000 });
        const it = o.db.listItems("u1")[0];
        assert.equal(it.trigger_type, "price");
        assert.equal(it.trigger_value, 24);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist page suggests prices for several games and applies the ticked ones", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const DAY = 86400_000, n = Date.now();
    const getHistory = async () => [{ t: n - 360 * DAY, price: 30 }, { t: n - 150 * DAY, price: 15 }, { t: n - 90 * DAY, price: 24 }, { t: n - 50 * DAY, price: 30 }].map(p => ({ ...p, regular: 30, shop: "Steam" }));
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true }, itadExtra: { getHistory } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }, { itad_id: "b", title: "Beta Trio" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText("Alpha Duo").first().waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /Suggest prices/ }).evaluate(el => el.click());
        await page.getByRole("button", { name: "Suggest prices", exact: true }).evaluate(el => el.click());
        await page.getByText(/Alpha Duo: \$24\.00/).waitFor({ timeout: 10_000 });
        assert.match(await page.getByRole("link", { name: "Alpha Duo" }).first().getAttribute("href"), /\/g\/a$/, "the suggestion links to the game's page");
        await page.getByLabel("Alert me for Beta Trio").evaluate(el => el.click());
        await page.getByRole("button", { name: "Apply the ticked ones" }).evaluate(el => el.click());
        await page.getByText(/Saved a price alert for 1 game\./).waitFor({ timeout: 10_000 });
        const by = Object.fromEntries(o.db.listItems("u1").map(i => [i.title, i]));
        assert.equal(by["Alpha Duo"].trigger_type, "price");
        assert.equal(by["Alpha Duo"].trigger_value, 24);
        assert.notEqual(by["Beta Trio"].trigger_type, "price");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Admin page shows the daily channel check and opens without script errors", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const { reportProblem } = await import("../src/guildproblems.js");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.setMeta("scammer:900000000000000021", JSON.stringify({ at: Date.now(), n: 2 }));
        reportProblem(o.db, "g-admin", "audit:codes", "Game code posts: the channel is missing Embed Links", { status: 403 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/admin#/system`, { waitUntil: "load" });
        await page.getByText("Daily channel check").first().waitFor({ timeout: 20_000 });
        await page.getByText(/missing Embed Links/).first().waitFor({ timeout: 10_000 });
        await page.getByText("Known scam accounts (1)").first().waitFor({ timeout: 10_000 });
        await page.getByText("900000000000000021").first().waitFor({ timeout: 5000 });
        await page.locator("tr", { hasText: "900000000000000021" }).getByRole("button", { name: "Clear" }).evaluate(el => el.click());
        await page.waitForFunction(() => !document.body.textContent.includes("900000000000000021"), null, { timeout: 10_000 });
        assert.equal(o.db.getMeta("scammer:900000000000000021"), "");
        await page.getByText("Fanatical affiliate links").first().waitFor({ timeout: 10_000 });
        const afPanel = page.locator(".panel", { has: page.getByRole("heading", { name: "Fanatical affiliate links" }) });
        await afPanel.getByRole("button", { name: "Turn on", exact: true }).evaluate(el => el.click());
        await afPanel.getByRole("button", { name: "Turn off", exact: true }).waitFor({ timeout: 20_000 });
        assert.equal(o.db.getMeta("affiliate:fanatical"), "1");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

const ADMIN_PAGES = ["overview", "system", "growth", "features", "community", "votes", "panels", "traffic", "servers", "members", "supporters", "profiles", "gifts", "social", "announce", "giveaway", "xposts", "indie", "settings", "ai", "music", "radio", "chat", "admins", "audit", "datareq", "tools", "account", "personalize"];

test("every Admin page opens, draws something and throws no script errors", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = [], empty = [];
        page.on("pageerror", e => errors.push(`${page.url()} ${e.message}`));
        await page.goto(`${o.base}/admin`, { waitUntil: "load" });
        await page.locator(".adm-link").first().waitFor({ state: "attached", timeout: 20_000 });
        for (const id of (process.env.ONLY ? process.env.ONLY.split(",") : ADMIN_PAGES)) {
            await page.evaluate(h => { location.hash = "#/" + h; }, id);
            await page.waitForTimeout(600);
            const len = await page.evaluate(() => (document.querySelector("main, #body, .adm-body, #app")?.innerText ?? document.body.innerText).trim().length);
            if (len < 40) empty.push(id);
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(empty, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist cards say how far each game is from its alert rule", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const deal = (p, r) => ({ deals: [{ shop: { name: "Steam" }, price: { amount: p, currency: "USD" }, regular: { amount: r }, cut: Math.round((1 - p / r) * 100), url: "https://s" }], historyLow: { all: { amount: 5 } } });
    const getPrices = async ids => new Map(ids.map(id => [id, id === "a" ? deal(24, 40) : deal(18, 40)]));
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true }, itadExtra: { getPrices } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }, { itad_id: "b", title: "Beta Trio" }]);
        o.db.setTrigger("u1", "price", 20, "a"); o.db.setTrigger("u1", "price", 20, "b");
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByText(/\$4\.00 above your price/).waitFor({ timeout: 20_000 });
        await page.getByText(/✓ meets your rule/).waitFor({ timeout: 5_000 });
        await page.locator("select").filter({ has: page.locator("option", { hasText: "Closest to alerting" }) }).selectOption({ label: "Closest to alerting" });
        const titles = await page.locator(".wl-card .fy-title").allInnerTexts();
        assert.deepEqual(titles.slice(0, 2), ["Beta Trio", "Alpha Duo"], "the game that already meets its rule comes first");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Wishlist page's newer buttons come out in the browser's language", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true }, itadExtra: { getPrices: async ids => new Map(ids.map(id => [id, { deals: [{ shop: { name: "Steam" }, price: { amount: 24, currency: "USD" }, regular: { amount: 40 }, cut: 40, url: "https://s" }], historyLow: { all: { amount: 5 } } }])) } });
    try {
        o.db.addItems("u1", [{ itad_id: "a", title: "Alpha Duo" }]); o.db.setTrigger("u1", "price", 20, "a");
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: "es-ES" });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/wishlist`, { waitUntil: "load" });
        await page.getByRole("button", { name: /Sugerir precios/ }).first().waitFor({ timeout: 20_000 });
        await page.getByRole("button", { name: /¿Por qué no hay alerta\?/ }).first().waitFor({ timeout: 5_000 });
        await page.getByText(/\$4\.00 por encima de tu precio/).waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

// Calls every plain GET endpoint as the signed-in owner and fails on a server error. A 400, 403 or 404 is fine (a missing
// parameter, a feature that isn't set up in the test); a 500 means the route itself broke, like a helper that wasn't in scope.
test("no dashboard GET endpoint answers with a server error", { timeout: 240_000 }, async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const SKIP = /\/(events|stream|backup|export|download|logout|callback|sse|live|updates)\b|\/api\/admin\/(backup|account)/;
    const dir = new URL("../src/dashboard/", import.meta.url);
    const paths = new Set();
    for (const f of readdirSync(dir).filter(n => n.endsWith(".js"))) for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/"GET (\/api\/[^" ?]*)"/g)) if (!SKIP.test(m[1])) paths.add(m[1]);
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] }, itadExtra: { getDealsPool: async () => [] } });
    const broken = [];
    try {
        for (const p of paths) { const r = await o.request(p); if (r.status >= 500 && r.status !== 503) broken.push(`${p} -> ${r.status} ${JSON.stringify(r.data)?.slice(0, 120)}`); }
        assert.deepEqual(broken, []);
    } finally { await o.close(); }
});

test("For you cards link the title to the game page and the card to the store", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const getDealsPool = async () => [{ id: "zz1", title: "Gamma Deluxe", appid: 4242, cut: 50, price: 10, regular: 20, currency: "USD", url: "https://store.example/gamma" }];
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true }, itadExtra: { getDealsPool } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        // A library of ten Action games, only three of them played, so the card can forecast hours.
        o.db.syncSteamGames("u1", Array.from({ length: 10 }, (_, i) => ({ itad_id: "lib" + i, title: "Lib " + i, appid: 9000 + i, minutes: i < 3 ? 1200 : 0, lastPlayed: null })), { track: false });
        for (let i = 0; i < 10; i++) o.db.saveAppTags(9000 + i, ["Action"], []);
        o.db.saveAppTags(4242, ["Action"], []);
        await page.goto(`${o.base}/foryou`, { waitUntil: "load" });
        const title = page.getByRole("link", { name: "Gamma Deluxe", exact: true });
        await title.waitFor({ timeout: 20_000 });
        assert.match(await title.getAttribute("href"), /\/g\/zz1$/);
        assert.match(await page.getByRole("link", { name: /Open Gamma Deluxe in the store/ }).getAttribute("href"), /^https:\/\//);
        const hrs = page.locator(".fy-hours");
        await hrs.waitFor({ timeout: 10_000 });
        assert.match(await hrs.innerText(), /About 6h for you · 1\.67 USD an hour · .*often unplayed/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the public appeal page works signed out and lands in the Admin panel, where accepting lifts the restriction", { timeout: 150_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    const WHO = "900000000000000777";
    try {
        o.db.banUser(WHO, "Spamming the server", "u1");
        // 1. A signed-out visitor opens /appeal and sends it.
        const anon = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
        await anon.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; anon.on("pageerror", e => errors.push(e.message));
        await anon.goto(`${o.base}/appeal`);
        await anon.getByText("You don't need to sign in.").first().waitFor({ timeout: 20_000 });
        await anon.getByPlaceholder("Your Discord user ID (a long number)", { exact: true }).fill(WHO);
        await anon.getByPlaceholder(/What happened/).fill("I was sorry about the spam and it won't happen again.");
        await anon.getByPlaceholder(/Optional: how to reach you/).fill("me@example.com");
        await anon.getByRole("button", { name: "Send appeal" }).evaluate(el => el.click());
        await anon.getByText("Appeal sent").first().waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
        await anon.getByPlaceholder("Your Discord user ID", { exact: true }).fill(WHO);
        await anon.getByRole("button", { name: "Check", exact: true }).evaluate(el => el.click());
        await anon.getByText(/is waiting for an answer/).waitFor({ timeout: 10_000 });
        assert.equal(o.db.listAppeals("site").length, 1);
        assert.equal(o.db.listAppeals("site")[0].contact, "me@example.com");
        // 2. The owner sees it in Admin and accepts.
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        await page.goto(`${o.base}/admin#/system`, { waitUntil: "load" });
        await page.getByText("Restriction appeals (1)").first().waitFor({ timeout: 20_000 });
        await page.getByText("it won't happen again.").first().waitFor({ timeout: 5000 });
        await page.getByRole("button", { name: "Accept and lift" }).evaluate(el => el.click());
        await page.getByText(/The restriction is lifted/).first().waitFor({ timeout: 10_000 });
        assert.equal(o.db.isBanned(WHO), false, "accepting lifted the restriction");
        assert.equal(o.db.listAppeals("site", "accepted").length, 1);
    } finally { await browser.close(); await o.close(); }
});

test("the Bundles page stars bundles with a wishlist game and filters to them", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.addItems("u1", [{ itad_id: "h", title: "Hades" }]);
        const mk = (n, games) => ({ key: `humble:b${n}`, store: "humble", title: "Bundle " + n, url: `https://example.com/b${n}`, image: null, games, gameCount: games.length, price: "$5", expiresAt: null, seenAt: Date.now() });
        o.db.upsertFeedBundle(mk(1, ["Hades", "Hollow Knight"])); o.db.upsertFeedBundle(mk(2, ["Celeste", "Tunic"]));
        o.db.upsertLibrary("u1", [{ itad_id: "c", title: "Celeste", paid: null }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/bundles`, { waitUntil: "load" });
        await page.getByText("Bundle 2").first().waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("★ On your wishlist: Hades").count(), 1, "only the bundle with Hades is starred");
        assert.equal(await page.getByText("You already own 1 of 2, so 1 would be new").count(), 1, "the owned count shows on the bundle with Celeste");
        assert.equal(await page.locator("a[href='/b/1/go']").count() > 0, true, "the open button goes through the site's own redirect");
        await page.getByRole("button", { name: "On my wishlist (1)" }).evaluate(el => el.click());
        await page.waitForTimeout(300);
        assert.equal(await page.getByText("Bundle 2").count(), 0, "the other bundle drops out");
        assert.equal(await page.getByText("Bundle 1").count() > 0, true);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Alerts page shows Alert wins once an alert was followed by owning the game", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        await page.locator("main").getByText("Alert settings").first().waitFor({ timeout: 20_000 });
        await page.getByText("🏆 Alert wins").waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("No wins yet.").count(), 1, "an empty state, with the goal box ready, before there is a win");
        o.db.logAlert({ discord_id: "u1", itad_id: "a", title: "Hades", kind: "sale", price: 10, regular: 25, shop: "Steam", via: "dm" });
        o.db.upsertLibrary("u1", [{ itad_id: "a", title: "Hades", paid: null }]);
        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        await page.getByText("🏆 Alert wins").waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("saved you $15.00 on 1 game").count(), 1);
        assert.equal(await page.getByText("Hades: $10.00 instead of $25.00 at Steam").count(), 1);
        await page.getByLabel("Yearly savings goal").fill("60");
        await page.getByRole("button", { name: "Set goal" }).evaluate(el => el.click());
        await page.getByText("This year: $15.00 of $60.00 (25%), $45.00 to go.").waitFor({ timeout: 10_000 });
        assert.equal(await page.getByRole("progressbar").getAttribute("aria-valuenow"), "25");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Library page shows the buyer grade once enough games have a price", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        o.db.upsertLibrary("u1", ["a", "b", "c", "d", "e"].map((x, n) => ({ itad_id: "g" + x, title: "Game " + x, paid: n < 3 ? 5 : 20 })));
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/library`, { waitUntil: "load" });
        await page.locator(".buyer-grade h3").waitFor({ timeout: 20_000 });
        assert.equal(await page.getByText("3 of 5 games were bought at their lowest price ever.").count(), 1);
        assert.equal(await page.locator(".buyer-grade .v").innerText(), "C");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Looking for group page starts a buy pact and lets you join and cancel it", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createPactService } = await import("../src/pact.js");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => ({ botGuilds: () => true, pact: createPactService({ db, itad: { lookupTitles: async ([x]) => [{ id: "id-p", matched: x, exact: true }], getPrices: async ids => new Map(ids.map(id => [id, { id, deals: [{ shop: { name: "Steam" }, price: { amount: 30, currency: "USD" }, regular: { amount: 40, currency: "USD" }, cut: 25 }] }])) }, discord: { post: async () => ({ id: "m1" }), edit: async () => {} } }) }) });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/lfg`, { waitUntil: "load" });
        await page.getByText("🤝 Buy pacts").waitFor({ timeout: 20_000 });
        await page.getByLabel("Game", { exact: true }).last().fill("Helldivers 2");
        await page.getByLabel("Target price").fill("20");
        await page.locator(".pacts select option").first().waitFor({ state: "attached", timeout: 10_000 });
        await page.getByRole("button", { name: "Start a pact" }).evaluate(el => el.click());
        await page.locator(".pact-row", { hasText: "Helldivers 2" }).waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".pact-row").innerText(), /at \$20\.00 · 1 in, 2 needed/);
        await page.locator(".pact-row").getByRole("button", { name: "Leave" }).evaluate(el => el.click());
        await page.locator(".pact-row").getByRole("button", { name: "I'm in" }).waitFor({ timeout: 10_000 });
        await page.locator(".pact-row").getByRole("button", { name: "Cancel" }).evaluate(el => el.click());
        await page.getByText("No open pacts.").waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Looking for group page makes a backlog pledge from your library and shows it with the board", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createPledgeService } = await import("../src/pledge.js");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => ({ botGuilds: () => true, pledge: createPledgeService({ db, discord: { post: async () => ({ id: "m1" }), edit: async () => {} } }) }) });
    try {
        o.db.syncSteamGames("u1", [{ itad_id: "hades", title: "Hades", appid: 1145360, minutes: 300, lastPlayed: null }], { track: false });
        // someone else already settled a pledge here, so the board has a row
        const done = o.db.createPledge({ guild_id: "g-admin", channel_id: "c2", user_id: "u9", itad_id: "x", appid: 2, title: "Celeste", hours: 3, base_minutes: 0, due_at: Date.now() });
        o.db.closePledge(done.id, "kept", 300);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/lfg`, { waitUntil: "load" });
        await page.getByText("🎯 Backlog pledges").waitFor({ timeout: 20_000 });
        await page.locator(".pledge-board").waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".pledge-board").innerText(), /1\. .* · 10 pts · 1 kept, 0 missed/);
        await page.getByLabel("Pledge game").fill("Hades");
        await page.getByLabel("Hours to play").fill("5");
        await page.locator(".pledges select option").first().waitFor({ state: "attached", timeout: 10_000 });
        await page.getByRole("button", { name: "Make the pledge" }).evaluate(el => el.click());
        await page.locator(".pledge-row", { hasText: "Hades" }).waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".pledge-row").innerText(), /0 \/ 5 h · due .* · 0 back, 0 doubt/);
        await page.locator(".pledge-row").getByRole("button", { name: "Cancel" }).evaluate(el => el.click());
        await page.getByText("No open pledges.").waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Support page: saving a supporter wall name redraws the page without an error toast", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createSupporters } = await import("../src/supporters.js");
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => ({ supporters: createSupporters({ db }) }) });
    try {
        o.db.setMeta("supporter:u1", String(Date.now() + 30 * 86_400_000));
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/tip`, { waitUntil: "load" });
        await page.getByPlaceholder("A name to show, like Jacob").fill("Sam");
        await page.locator(".pass-wall-opt", { hasText: "Supporter wall" }).getByRole("button", { name: "Save" }).evaluate(el => el.click());
        await page.getByText("You're on the wall.").waitFor({ timeout: 10_000 });
        await page.getByText("Back to the default").waitFor({ timeout: 10_000 }).catch(() => {});
        assert.equal(await page.getByText("is not defined").count(), 0, "no error toast after saving");
        assert.equal(await page.getByPlaceholder("A name to show, like Jacob").inputValue(), "Sam", "the page redrew with the saved name");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the public Giveaways page shows live giveaways and lets you join and leave one", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createGiveawayService } = await import("../src/giveaway.js");
    const { createVault } = await import("../src/vault.js");
    const o = await signedIn({
        port, config: { publicUrl: `http://127.0.0.1:${port}` },
        giveawayService: db => createGiveawayService({ db, vault: createVault("pagesmoke-secret-123456"), discord: { post: async () => ({ id: "m" }), edit: async () => {}, dm: async () => {}, memberOk: async () => true, findChannelByName: async () => null } }),
        restExtra: { getMember: async () => ({ roles: [], joined_at: "2020-01-01T00:00:00Z" }) },
        extra: db => { db.setGuildSocial("g-admin", { listed: true }); return { botGuilds: () => true, giveawayArt: async () => null, guildList: () => [{ id: "g-admin", name: "Mine", icon: null, members: 5 }] }; }
    });
    try {
        const mk = (extra = {}) => o.db.createGiveaway({ guild_id: "g-admin", channel_id: "c1", host_id: "host", title: "Hades night", description: "A roguelike classic.", ends_at: Date.now() + 5 * 3600_000, status: "active", color: 0x7c6cff, ...extra }, [{ label: "Hades", enc: "K1", kind: "key" }, { label: "Celeste", enc: "K2", kind: "key" }]);
        mk(); mk({ title: "Boosters only", require_boost: 1 });
        const shot = process.env.GW_SHOT;
        o.db.updateUser("u1", { welcomed: 1 });
        const anon = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const ap = await anon.newPage();
        await ap.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        await ap.goto(`${o.base}/live-giveaways`, { waitUntil: "load" });
        await ap.locator(".gv-card").first().waitFor({ timeout: 10_000 });
        assert.equal(await ap.locator(".gv-card").count(), 2);
        assert.ok(await ap.getByText("Sign in with Discord to enter").count() >= 1);
        await anon.close();

        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/live-giveaways`, { waitUntil: "load" });
        const card = page.locator(".gv-card", { hasText: "Hades night" });
        await card.waitFor({ timeout: 10_000 });
        await page.waitForTimeout(900);
        if (shot) await page.screenshot({ path: shot, fullPage: true });
        await card.getByRole("button", { name: "Enter giveaway" }).click();
        await card.getByText("You're in. Good luck!").waitFor({ timeout: 10_000 });
        assert.ok(await card.getByRole("button", { name: /You're in/ }).count() === 1);
        await page.getByRole("button", { name: "Entered" }).click();
        assert.equal(await page.locator(".gv-card").count(), 1, "the Entered filter keeps only the one joined");
        o.advance(2000);
        await card.getByRole("button", { name: /You're in/ }).click();
        await card.getByText("You left this giveaway.").waitFor({ timeout: 10_000 });
        o.advance(2000);
        await page.getByRole("button", { name: "Everything" }).click();
        await page.locator(".gv-card", { hasText: "Boosters only" }).getByRole("button", { name: "Enter giveaway" }).click();
        await page.getByText(/boosters only/i).first().waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the screens that mirror /alerts history, /value fixes, /me steam taste and a game's owners draw in the browser", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const GID = "018d0000-0000-7000-8000-000000000001";
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: { botGuilds: () => true },
        itadExtra: { getTitle: async id => (id === GID ? { title: "Hades", appid: 1145360, release: Date.UTC(2020, 8, 17) } : null), getBundles: async () => new Map(), getGiveaways: async () => new Map() } });
    try {
        const { fixKey } = await import("../src/titlefix.js");
        o.db.updateUser("u1", { welcomed: 1 });
        o.db.logAlert({ discord_id: "u1", itad_id: "i1", title: "Hades", kind: "sale", price: 9.99, regular: 24.99, shop: "Steam", via: "dm" });
        o.db.setTitleFix("u1", fixKey("hk"), "hk", "id-hk", "Hollow Knight");
        o.db.setSteamLink("u1", "76561198000000001", { verified: true });
        o.db.syncSteamGames("u1", [{ itad_id: "a1", title: "Rogue One", appid: 11, minutes: 900 }, { itad_id: "a2", title: "Rogue Two", appid: 12, minutes: 300 }, { itad_id: "a3", title: "Puzzle Box", appid: 13, minutes: 60 }]);
        for (const [id, g] of [[11, ["Action", "Indie"]], [12, ["Action", "RPG"]], [13, ["Puzzle"]]]) o.db.saveAppTags(id, g, ["Single-player"]);
        o.db.ensureUser("u2"); o.db.setProfile("u2", { slug: "pat", isPublic: true });
        o.db.syncSteamGames("u2", [{ itad_id: GID, title: "Hades", appid: 1145360, minutes: 600 }]);
        o.db.setProfileData("u2", { name: "Pat", sections: [{ key: "steam", vis: "public" }] });

        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));

        await page.goto(`${o.base}/alerts`, { waitUntil: "load" });
        const recent = page.locator(".panel", { hasText: "Recent alerts" });
        await recent.waitFor({ timeout: 15_000 });
        assert.match(await recent.innerText(), /Hades · \$9\.99 \(was \$24\.99\) at Steam/);

        await page.goto(`${o.base}/value`, { waitUntil: "load" });
        const fixes = page.locator(".panel", { hasText: "Remembered title fixes" });
        await fixes.waitFor({ timeout: 15_000 });
        assert.match(await fixes.innerText(), /hk → Hollow Knight/);
        await fixes.getByRole("button", { name: "Remove" }).click();
        await fixes.waitFor({ state: "hidden", timeout: 10_000 });
        assert.equal(o.db.listTitleFixes("u1").length, 0);

        await page.goto(`${o.base}/steam`, { waitUntil: "load" });
        const taste = page.locator(".panel.taste");
        await taste.getByText("Built from 3 of your 3 games").waitFor({ timeout: 20_000 });
        assert.equal(await taste.locator(".taste-row").first().locator(".taste-name").innerText(), "Action", "the genre with the most hours comes first");

        await page.goto(`${o.base}/g/${GID}`, { waitUntil: "load" });
        const owners = page.locator(".panel", { hasText: "Members who own this" });
        await owners.waitFor({ timeout: 15_000 });
        assert.equal(await owners.locator("a.owner").getAttribute("href"), "/u/pat");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Tournaments page: start a bracket, report a score and see it advance", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createTourneyService } = await import("../src/tourneysvc.js");
    let svc;
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => { svc = createTourneyService({ db, discord: { post: async () => ({ id: "m" }), edit: async () => {} }, rand: () => 0.3 }); return { tourney: svc, botGuilds: () => true }; } });
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        const made = await svc.create({ guildId: "g-admin", channelId: "c1", hostId: "u1", title: "Friday Cup", game: "Rocket League", prize: "A Steam key", max: 8 });
        for (const u of ["u2", "u3", "u4"]) await svc.join(made.id, u, "Player " + u.slice(1));
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/tournaments`, { waitUntil: "load" });
        await page.locator(".tn-card", { hasText: "Friday Cup" }).click();
        await page.getByRole("button", { name: "Join" }).click();
        await page.locator(".tn-players li.you").waitFor({ timeout: 10_000 });
        await page.getByRole("button", { name: "Start the bracket" }).click();
        await page.locator(".tn-bracket").waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".tn-col").count(), 2, "four players: semifinals and a final");
        const other = page.locator(".tn-match.ready:not(.mine)").first();
        await other.locator("input").nth(0).fill("3"); await other.locator("input").nth(1).fill("1");
        await other.getByRole("button", { name: "Set result" }).click();
        await page.locator(".tn-col").nth(1).locator(".tn-side.won, .tn-side").filter({ hasText: /Player/ }).first().waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".tn-match.done").count(), 1);
        assert.match(await page.locator(".notice.ok").innerText(), /You're up!/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Moderation page's Raid Shield panel saves its switches and lists what a snapshot can bring back", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createShield } = await import("../src/shield.js");
    let live = { roles: ["r1"], channels: ["c1"] };
    const fake = { lockdown: async () => {}, stripRoles: async () => [], postLog: async () => {}, dmOwner: async () => {},
        snapshot: async () => ({ roles: [{ id: "r1", name: "Mods", color: 0, permissions: "0", position: 1 }], channels: [{ id: "c1", name: "general", type: 0, parentId: null, position: 0, overwrites: [] }] }),
        live: async () => live, restore: async (g, x) => { live = { roles: ["r1"], channels: ["c1"] }; return { roles: x.roles.length, channels: x.channels.length }; } };
    let sh;
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => { sh = createShield({ db, discord: fake }); return { shield: sh, botGuilds: () => true }; } });
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/mod`, { waitUntil: "load" });
        const panel = page.locator(".panel.shield");
        await panel.locator(".shield-card").first().waitFor({ timeout: 20_000 });
        await panel.locator(".shield-card").nth(1).locator("input[type=checkbox]").check();
        await panel.getByRole("button", { name: "Save Raid Shield" }).click();
        await page.getByText("Raid Shield saved.").waitFor({ timeout: 10_000 });
        assert.equal(sh.get("g-admin").nuke.on, true);
        await panel.getByRole("button", { name: "Take one now" }).click();
        await page.getByText("Saved 1 roles and 1 channels.").waitFor({ timeout: 10_000 });
        live = { roles: [], channels: ["c1"] };
        await panel.getByRole("button", { name: "What's missing?" }).click();
        await panel.getByText("Role: @Mods").waitFor({ timeout: 10_000 });
        await panel.getByRole("button", { name: "Restore the ticked ones" }).click();
        await page.getByText("Restored 1 roles and 0 channels.").waitFor({ timeout: 10_000 });
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Calendar page: a manager adds an event with sign-up roles and a member picks one", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createCalendarService } = await import("../src/calendar.js");
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => ({ calendar: createCalendarService({ db, discord: { post: async () => ({ id: "m" }), edit: async () => {}, dm: async () => {} } }), botGuilds: () => true }) });
    o.advance(Date.now()); await o.signIn();
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/calendar`, { waitUntil: "load" });
        await page.getByPlaceholder("e.g. Co-op night: Helldivers 2").fill("Raid night");
        const when = new Date(Date.now() + 2 * 86400_000); when.setMinutes(0, 0, 0);
        const local = new Date(when.getTime() - when.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
        await page.locator("input[type=datetime-local]").fill(local);
        await page.getByPlaceholder("Optional roles, like: Tank 2, Healer 2, DPS 6").fill("Tank 1, DPS 3");
        await page.getByRole("button", { name: "Add event" }).click();
        await page.getByText("Event added.").waitFor({ timeout: 10_000 });
        const tank = page.locator(".rsvp").getByRole("button", { name: /^Tank 0\/1/ });
        await tank.waitFor({ timeout: 10_000 });
        await tank.click();
        await page.locator(".rsvp").getByRole("button", { name: /^Tank 1\/1/ }).waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".rsvp .btn.green").count(), 1, "your pick is highlighted");
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the public Find players page lists network groups and lets a signed-in member join one", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createLfgService } = await import("../src/lfg.js");
    let lfg;
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => { lfg = createLfgService({ db, discord: { post: async () => ({ id: "m" }), edit: async () => {} } }); return { lfg, botGuilds: () => true, guildList: () => [{ id: "g-other", name: "Bravo Squad" }] }; } });
    o.advance(Date.now());
    try {
        await lfg.create({ guildId: "g-other", channelId: "c9", creatorId: "host", game: "Deep Rock Galactic", startsAt: Date.now() + 2 * 3600_000, slots: 4, note: "Haz 4, chill", network: true });
        await lfg.create({ guildId: "g-other", channelId: "c9", creatorId: "host2", game: "Not shared", startsAt: Date.now() + 3600_000, slots: 4 });
        const anon = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const ap = await anon.newPage();
        await ap.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        await ap.goto(`${o.base}/find-players`, { waitUntil: "load" });
        await ap.locator(".fp-card").first().waitFor({ timeout: 10_000 });
        assert.equal(await ap.locator(".fp-card").count(), 1, "only network posts are public");
        assert.match(await ap.locator(".fp-card").innerText(), /Bravo Squad[\s\S]*Deep Rock Galactic[\s\S]*Haz 4, chill/i);
        await ap.getByText("Sign in with Discord to join").waitFor();
        await anon.close();
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/find-players`, { waitUntil: "load" });
        await page.getByRole("button", { name: "Join this group" }).click();
        await page.locator(".fp-card.in").waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".fp-seats span.on").count(), 2);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Bundle split and Insights pages draw and work in the browser", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createSplitService } = await import("../src/bundlesplit.js");
    const { createInsights } = await import("../src/insights.js");
    let splits, insights;
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => {
        splits = createSplitService({ db, itad: { lookupTitles: async x => x.map(() => ({ id: null })), getPrices: async () => new Map() }, discord: { post: async () => ({ id: "m" }), edit: async () => {}, dm: async () => {} } });
        insights = createInsights({ db });
        return { splits, insights, botGuilds: () => true };
    } });
    o.advance(Date.now());
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        await splits.create({ guildId: "g-admin", channelId: "c1", buyerId: "buyer", title: "Humble Choice", price: 12, games: "Hades, Celeste, Inside" });
        for (let i = 0; i < 25; i++) insights.onMessage("g-admin", "c1", "u" + (i % 4));
        insights.onJoin("g-admin");
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/bundle-split`, { waitUntil: "load" });
        const card = page.locator(".bs-card", { hasText: "Humble Choice" });
        await card.waitFor({ timeout: 10_000 });
        await card.locator(".bs-game", { hasText: "Celeste" }).locator("input").check();
        await card.getByRole("button", { name: "Claim the ticked games" }).click();
        await page.locator(".bs-card .bs-game.mine", { hasText: "Celeste" }).waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".bs-card .bs-owe").innerText(), /Your share: \$4\.00/);
        await page.goto(`${o.base}/insights`, { waitUntil: "load" });
        await page.locator(".ins-tile").first().waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".ins-tile").first().innerText(), /Messages[\s\S]*25/i);
        assert.equal(await page.locator(".ins-hm-c").count(), 7 * 24);
        assert.match(await page.locator(".ins-best").innerText(), /Best times for an event/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Server shop page: a manager opens the shop and stocks a key, and buying it shows the key", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createShop } = await import("../src/shop.js");
    const { createVault } = await import("../src/vault.js");
    let shop;
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => { shop = createShop({ db, vault: createVault("pagesmoke-shop-secret-123"), discord: { dm: async () => {}, addRole: async () => {}, notify: async () => {} } }); return { shop, botGuilds: () => true }; } });
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        page.on("dialog", d => d.accept());
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/shop`, { waitUntil: "load" });
        const admin = page.locator(".shop-admin");
        await admin.waitFor({ timeout: 10_000 });
        await admin.locator("label.check input").check();
        await admin.getByRole("button", { name: "Save", exact: true }).click();
        await page.getByText("Shop settings saved.").waitFor({ timeout: 10_000 });
        await page.locator(".shop-hero").waitFor({ timeout: 10_000 });
        await page.locator(".shop-admin").getByPlaceholder("Hades (Steam)").fill("Celeste");
        await page.locator(".shop-admin").getByPlaceholder("500").fill("30");
        await page.locator(".shop-admin textarea").first().fill("CELESTE-KEY-1");
        await page.getByRole("button", { name: "Add to the shop" }).click();
        await page.locator(".shop-item", { hasText: "Celeste" }).waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".shop-item").innerText(), /Need 30 more/);
        o.db.addPoints("g-admin", "u1", 45);
        await page.reload({ waitUntil: "load" });
        await page.locator(".shop-item").getByRole("button", { name: "Buy" }).click();
        await page.locator(".shop-code").waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".shop-code").innerText(), "CELESTE-KEY-1");
        await page.getByRole("button", { name: "Done" }).click();
        await page.locator(".shop-hero h2", { hasText: "15 points" }).waitFor({ timeout: 10_000 });
        assert.equal(await page.locator(".shop-item").getByRole("button", { name: "Sold out" }).count(), 1);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("a wishlist raffle on the Giveaways page: add the game to your wishlist in one tap, then enter", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createGiveawayService } = await import("../src/giveaway.js");
    const { createVault } = await import("../src/vault.js");
    const o = await signedIn({
        port, config: { publicUrl: `http://127.0.0.1:${port}` },
        giveawayService: db => createGiveawayService({ db, vault: createVault("pagesmoke-secret-123456"), discord: { post: async () => ({ id: "m" }), edit: async () => {}, dm: async () => ({}), memberOk: async () => true, findChannelByName: async () => null } }),
        restExtra: { getMember: async () => ({ roles: [], joined_at: "2020-01-01T00:00:00Z" }) },
        extra: db => { db.setGuildSocial("g-admin", { listed: true }); return { botGuilds: () => true, giveawayArt: async () => null, guildList: () => [{ id: "g-admin", name: "Mine", icon: null, members: 5 }] }; }
    });
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        o.db.createGiveaway({ guild_id: "g-admin", channel_id: "c1", host_id: "host", title: "Lost Eidolons Steam Key", ends_at: Date.now() + 3600_000, status: "active", require_wishlist: "Degen Drools" }, [{ label: "Lost Eidolons", enc: "x", kind: "key" }]);
        o.db.createGiveaway({ guild_id: "g-admin", channel_id: "c1", host_id: "host", title: "Plain one", ends_at: Date.now() + 7200_000, status: "active" }, [{ label: "Hades", enc: "y", kind: "key" }]);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/live-giveaways`, { waitUntil: "load" });
        await page.getByRole("button", { name: "Wishlist raffles" }).click();
        assert.equal(await page.locator(".gv-card").count(), 1);
        const card = page.locator(".gv-card", { hasText: "Lost Eidolons" });
        await card.getByRole("button", { name: /Enter giveaway/ }).click();
        await card.getByText(/wishlist raffle/i).first().waitFor({ timeout: 10_000 });
        await card.getByRole("button", { name: "Add to my wishlist" }).click();
        await card.locator(".gv-wish.done").waitFor({ timeout: 10_000 });
        o.advance(2000);
        await card.getByRole("button", { name: /Enter giveaway/ }).click();
        await card.getByText("You're in. Good luck!").waitFor({ timeout: 10_000 });
        assert.ok(o.db.listItems("u1").some(i => /degen drools/i.test(i.title)), "it really is on their wishlist");
        assert.equal(await page.locator(".gv-how-step").count(), 3);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Fortnite shop: each item's buy button goes to that item with the creator code, and an emote plays Epic's own render", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const { createFortnite } = await import("../src/fortnite.js");
    const { createFnVideos } = await import("../src/fortnitevideo.js");
    const entry = (over) => ({ regularPrice: 500, finalPrice: 500, offerId: "o", devName: "d", sortPriority: 1, inDate: "2026-11-27T00:00:00Z", outDate: "2099-01-01T00:00:00Z", tileSize: "Size_1_x_1", layout: { name: "Featured", rank: 1, index: 0, displayType: "tileGrid" }, ...over });
    const fetchImpl = async url => {
        const u = String(url);
        if (/v2\/shop/.test(u)) return { ok: true, status: 200, json: async () => ({ data: { date: "2026-11-29T00:00:00Z", entries: [
            entry({ offerId: "e1", brItems: [{ id: "EID_BrainFlame", name: "SHE DID IT AGAIN", type: { value: "emote", displayValue: "Emote", backendValue: "AthenaDance" }, rarity: { value: "icon" }, images: { icon: "https://fortnite-api.com/i.png" } }] }),
            entry({ offerId: "e2", brItems: [{ id: "CID_675_Athena_Commando_M_TheGoldenSkeleton", name: "Oro", type: { value: "outfit", displayValue: "Outfit", backendValue: "AthenaCharacter" }, rarity: { value: "legendary" }, images: { icon: "https://fortnite-api.com/o.png" } }] })
        ] } }) };
        if (/creatorcode/.test(u)) return { ok: true, status: 200, json: async () => ({ data: { code: "lucado", status: "ACTIVE" } }) };
        // fortnite.com's item page data: the emote has Epic's render video, the outfit page says nothing about one
        if (/she-did-it-again-[0-9a-f]{8}\.data$/.test(u)) return { ok: true, status: 200, text: async () => '"video/webm","https://cosmo.fdeb.live.use1a.on.epicgames.com/v1/item/9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0/webm-sm"' };
        return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    };
    const fnSvc = createFortnite({ fetchImpl, creatorCode: "LUCADO", videos: createFnVideos({ fetchImpl, gapMs: 0 }) });
    await fnSvc.shop(); await new Promise(r => setTimeout(r, 50)); // the video ids are looked up in the background after the first load
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: { fortniteSvc: fnSvc } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const asked = []; await page.route(/cosmo\.fdeb/, r => { asked.push(r.request().url()); }); // held open, so the video element stays put
        await page.route(/youtube/, r => { asked.push(r.request().url()); return r.abort(); });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/fortnite`, { waitUntil: "load" });
        await page.getByRole("button", { name: /^Oro,/ }).click();
        const buy = page.getByRole("link", { name: "Buy in the Fortnite shop" });
        assert.equal(await buy.getAttribute("href"), "https://www.fortnite.com/item-shop/outfits/oro-9aa861fa?creator-code=LUCADO");
        await page.waitForTimeout(600);
        assert.equal(await page.locator(".fn-video").count(), 0, "no video for an item that doesn't have one");
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: /^SHE DID IT AGAIN,/ }).click();
        const video = page.locator(".fn-video");
        await video.waitFor({ state: "attached", timeout: 10_000 });
        assert.equal(await video.getAttribute("src"), "https://cosmo.fdeb.live.use1a.on.epicgames.com/v1/item/9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0/webm-md", "Epic's own video, the bigger size on a wide screen");
        assert.equal(await video.evaluate(v => v.muted && v.loop && v.autoplay), true, "muted and looping, like the game");
        assert.equal(await page.locator(".fn-sound").count(), 1, "with a sound button");
        assert.ok(!asked.some(u => /youtube/.test(u)), "nothing from YouTube");
        assert.match(await page.getByRole("link", { name: "Buy in the Fortnite shop" }).getAttribute("href"), /\/item-shop\/emotes\/she-did-it-again-[0-9a-f]{8}\?creator-code=LUCADO$/);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the public Commands page lists every command, searches, filters, and copies", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` } });
    try {
        const shell = await (await fetch(`${o.base}/commands`)).text();
        assert.match(shell, /<title>Steam Value Checker commands/); assert.match(shell, /page-commands\.jpg/);
        for (const [name, viewport] of [["desk", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
            const ctx = await browser.newContext({ viewport, permissions: ["clipboard-read", "clipboard-write"] });
            const page = await ctx.newPage();
            const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            await page.goto(`${o.base}/commands`, { waitUntil: "load" });
            await page.locator(".cmdx-row").first().waitFor({ timeout: 10_000 });
            const total = await page.locator(".cmdx-row").count();
            assert.ok(total > 200, "every command is listed");
            await page.fill(".cmdx-search", "lfg post");
            assert.equal(await page.locator(".cmdx-cmd").first().textContent(), "/together lfg post");
            assert.match(page.url(), /\?q=lfg\+post/, "the search is kept in the address so it can be shared");
            await page.locator(".cmdx-copy").first().click();
            if (name === "desk") assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "/together lfg post ");
            await page.locator(".cmdx-copy.done").waitFor();
            await page.fill(".cmdx-search", "");
            await page.locator(".cmdx-chip", { hasText: "Play together" }).click();
            const together = await page.locator(".cmdx-row").count();
            assert.ok(together > 10 && together < total);
            assert.ok(await page.locator(".cmdx-group-h code", { hasText: "/together" }).count() > 0);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on " + name);
            if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/commands-${name}.jpg`, type: "jpeg", quality: 75 });
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    } finally { await browser.close(); await o.close(); }
});

test("the Reminders page adds, lists and cancels reminders", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const { createReminders } = await import("../src/reminders.js");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: db => ({ reminders: createReminders({ db, deliver: async () => {} }) }) });
    o.advance(Date.now());
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        for (const [name, viewport] of [["desk", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
            o.advance(5_000); // the test clock stands still; step past the add cooldown
            const ctx = await browser.newContext({ viewport });
            await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
            const page = await ctx.newPage();
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
            await page.goto(`${o.base}/reminders`, { waitUntil: "load" });
            await page.getByText("Nothing waiting").waitFor({ timeout: 10_000 });
            await page.getByLabel("What to remind you about").fill("Check the Steam sale " + name);
            await page.locator(".rem-chip", { hasText: "3 hours" }).click();
            const resp = page.waitForResponse(r => r.url().includes("/api/reminders/add"));
            await page.getByRole("button", { name: "Remind me" }).click();
            const rr = await resp; assert.equal(rr.status(), 200, await rr.text());
            await page.locator(".rem-card").first().waitFor();
            assert.match(await page.locator(".rem-card").innerText(), new RegExp(`Check the Steam sale ${name}[\\s\\S]*in 3 hours[\\s\\S]*by DM`));
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on " + name);
            if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/reminders-${name}.jpg`, type: "jpeg", quality: 75 });
            await page.getByRole("button", { name: "Cancel this reminder" }).click();
            await page.getByText("Nothing waiting").waitFor();
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    } finally { await browser.close(); await o.close(); }
});

test("Server tools sets up join-to-create voice, and Communities has a Bump button", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const { createBump } = await import("../src/bump.js");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const chans = [{ id: "c1", name: "general", type: 0 }, { id: "v1", name: "Join to create", type: 2 }, { id: "k1", name: "Rooms", type: 4 }];
    let clockOf = () => Date.now();
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, restExtra: { listChannels: async () => chans, allRoles: async () => [] },
        extra: db => ({ bumps: createBump({ db, isListed: () => true, now: () => clockOf() }), botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10 }, { id: "g-member", name: "Other", members: 900 }] }) });
    o.advance(Date.now()); clockOf = o.now; // the bump service and the dashboard share the test clock
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(`${o.base}/tools`, { waitUntil: "load" });
        const panel = page.locator(".panel", { has: page.locator("h3", { hasText: "Join-to-create voice" }) });
        await panel.waitFor({ timeout: 10_000 });
        await panel.locator("label.check input").check();
        await panel.locator("select").first().selectOption("v1");
        await panel.locator("select").nth(1).selectOption("k1");
        await panel.getByRole("button", { name: "Save" }).click();
        await page.getByText("Saved. Join the channel to try it.").waitFor();
        assert.equal(o.db.getTempVoice("g-admin").hub_id, "v1"); assert.equal(o.db.getTempVoice("g-admin").category_id, "k1");
        if (process.env.SHOT_DIR) await panel.screenshot({ path: `${process.env.SHOT_DIR}/tools-voice.jpg`, type: "jpeg", quality: 80 });
        await page.goto(`${o.base}/communities`, { waitUntil: "load" });
        const bump = page.locator(".fd-server-card", { hasText: "Mine" }).getByRole("button", { name: "🚀 Bump" });
        await bump.waitFor({ timeout: 10_000 });
        await bump.click();
        await page.locator(".fd-bumped").first().waitFor();
        assert.match(await page.locator(".fd-server-card").first().innerText(), /Mine[\s\S]*Bumped/, "the bumped server moves to the top");
        assert.match(await page.locator(".fd-server-card").first().getByRole("button", { name: /Bump in/ }).innerText(), /Bump in 60 min/);
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/communities-bump.jpg`, type: "jpeg", quality: 75 });
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the Embed publisher previews as you type, then posts", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const posted = [];
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, restExtra: { sendMessage: async (c, p) => { posted.push([c, p]); return { id: "m1" }; } },
        extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10 }] } });
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        for (const [name, viewport] of [["desk", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
            o.advance(5_000);
            const ctx = await browser.newContext({ viewport });
            await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
            const page = await ctx.newPage();
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
            await page.goto(`${o.base}/embeds`, { waitUntil: "load" });
            await page.getByText("Your post shows up here as you type.").waitFor({ timeout: 10_000 });
            await page.locator(".emb-editor select").first().selectOption("welcome");
            await page.getByLabel("Title", { exact: true }).fill("👋 Welcome to Game Junkies");
            assert.equal(await page.locator(".emb-title").textContent(), "👋 Welcome to Game Junkies", "the preview follows the typing");
            assert.ok(await page.locator(".emb-desc code", { hasText: "/together lfg post" }).count(), "markdown shows as Discord would");
            assert.equal(await page.locator(".emb-field.inline").count(), 2);
            await page.locator(".emb-actions select").selectOption("c1");
        await page.getByRole("button", { name: "Post it", exact: true }).click();
            await page.getByText("Posted.").waitFor();
            assert.equal(posted.at(-1)[1].embeds[0].title, "👋 Welcome to Game Junkies");
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on " + name);
            if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/embeds-${name}.jpg`, type: "jpeg", quality: 75, fullPage: name === "desk" });
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    } finally { await browser.close(); await o.close(); }
});

test("Forms: build from a template, post the Apply button, review an application", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const { createForms } = await import("../src/forms.js");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const posts = [];
    let forms;
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, restExtra: { allRoles: async () => [{ id: "r-staff", name: "Staff" }] },
        extra: db => { forms = createForms({ db, api: { post: async (c, p) => { posts.push([c, p]); return { id: "m" + posts.length }; }, edit: async () => {}, addRole: async () => {}, dm: async () => {} } });
            return { forms, botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10 }] }; } });
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(`${o.base}/forms`, { waitUntil: "load" });
        await page.getByText("No forms yet").waitFor({ timeout: 10_000 });
        await page.getByRole("button", { name: "+ New form" }).click();
        await page.locator(".frm-edit select").first().selectOption("staff");
        assert.equal(await page.locator(".frm-edit .emb-row").count(), 4, "the template fills in four questions");
        await page.locator(".frm-edit select").nth(1).selectOption("c1");
        await page.locator(".frm-edit select").nth(2).selectOption("r-staff");
        await page.getByRole("button", { name: "Create form" }).click();
        await page.locator(".frm-card").first().waitFor();
        assert.match(await page.locator(".frm-card").innerText(), /Staff application[\s\S]*4 questions[\s\S]*#alerts[\s\S]*gives a role/i);
        await page.locator(".frm-card select").selectOption("c2");
        await page.locator(".frm-card").getByRole("button", { name: "Post" }).click();
        await page.getByText("Posted.").waitFor();
        assert.equal(posts[0][0], "c2");
        const f = forms.list("g-admin")[0];
        await forms.submit(f.id, "u7", ["19", "EST, evenings", "I want to help", ""]);
        await page.reload({ waitUntil: "load" });
        await page.getByRole("button", { name: "Review (1)" }).click();
        await page.locator(".frm-sub").waitFor();
        assert.match(await page.locator(".frm-sub").innerText(), /How old are you\?[\s\S]*19[\s\S]*I want to help/);
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/forms-review.jpg`, type: "jpeg", quality: 75 });
        await page.locator(".frm-sub").getByRole("button", { name: "✅ Accept" }).click();
        await page.getByText("Accepted. They've been told.").waitFor();
        assert.equal(forms.subs("g-admin", f.id, "accepted").length, 1);
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("Guides: write one, read it, upvote it from another account, and find it in the list", { timeout: 150_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const GID = "018d937f-0000-7000-8000-000000000001";
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` },
        itadExtra: { lookupTitles: async ts => ts.map(x => (/hades/i.test(x) ? { title: x, id: GID, matched: "Hades II" } : { title: x, id: null })), getTitle: async () => ({ title: "Hades II", appid: null }) } });
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(`${o.base}/guides`, { waitUntil: "load" });
        await page.getByText("No guides here yet").waitFor({ timeout: 10_000 });
        await page.getByRole("link", { name: "✍️ Write a guide" }).click();
        await page.getByLabel("Game").fill("hades 2"); await page.getByLabel("Game").press("Tab");
        await page.getByText("Writing for").waitFor();
        await page.getByLabel("Guide title").fill("Beginner tips for your first runs");
        await page.getByLabel("Guide text").fill("## Start here\n- Take the **staff** first\n- Spend bones on the cauldron\n\n> Tip: don't skip the Hex.\n\nThat's enough to clear the first area within a few nights.");
        assert.equal(await page.locator(".gd-preview h3").textContent(), "Start here", "the preview renders as you type");
        assert.equal(await page.locator(".gd-preview strong").textContent(), "staff");
        await page.getByRole("button", { name: "Publish guide" }).click();
        await page.waitForURL(/\/guides\/\d+$/);
        await page.locator(".gd-read h1").waitFor();
        assert.equal(await page.locator(".gd-read h1").textContent(), "Beginner tips for your first runs");
        assert.equal(await page.locator(".gd-read-bar .gd-vote").isDisabled(), true, "you can't upvote your own");
        if (process.env.SHOT_DIR) await page.waitForTimeout(1200);
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/guide-read.jpg`, type: "jpeg", quality: 75 });
        const gid = Number(page.url().split("/").pop());
        // someone else upvotes it
        o.db.toggleGuideVote(gid, "u2", Date.now());
        await page.goto(`${o.base}/guides`, { waitUntil: "load" });
        await page.locator(".gd-card").first().waitFor();
        assert.match(await page.locator(".gd-card").first().innerText(), /Hades II[\s\S]*Beginner tips[\s\S]*1/i);
        assert.match(await page.locator(".gd-writers").innerText(), /Writer · 1/, "the writer shows with their rank");
        if (process.env.SHOT_DIR) await page.waitForTimeout(1200);
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/guides-list.jpg`, type: "jpeg", quality: 75 });
        // signed out, it's still readable
        const anon = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const p2 = await anon.newPage();
        await p2.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        await p2.goto(`${o.base}/guides/${gid}`, { waitUntil: "load" });
        await p2.locator(".gd-read h1").waitFor({ timeout: 10_000 });
        assert.equal(await p2.locator(".gd-body blockquote").count(), 1);
        assert.equal(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on a phone");
        const shell = await (await fetch(`${o.base}/guides`)).text();
        assert.match(shell, /<title>Game guides by players/);
        await anon.close();
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("Can I run it? compares a game's real Steam requirements with your PC", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const { readFileSync } = await import("node:fs");
    const REAL = JSON.parse(readFileSync(new URL("./fixtures/steam-requirements.json", import.meta.url), "utf8"));
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const GID = "018d937f-0000-7000-8000-000000000002";
    const steam = async u => { const id = /appids=(\d+)/.exec(u)[1]; return { ok: true, json: async () => ({ [id]: { success: true, data: { name: REAL[id].name, header_image: null, pc_requirements: REAL[id].pc_requirements } } }) }; };
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}` }, extra: { canIRunFetch: steam },
        itadExtra: { lookupTitles: async ts => ts.map(x => ({ title: x, id: /elden/i.test(x) ? GID : null, matched: "ELDEN RING" })), getTitle: async () => ({ title: "ELDEN RING", appid: 1245620 }) } });
    try {
        for (const [name, viewport] of [["desk", { width: 1280, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
            const ctx = await browser.newContext({ viewport });
            const page = await ctx.newPage();
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
            await page.goto(`${o.base}/can-i-run`, { waitUntil: "load" });
            await page.getByLabel("Graphics card").fill("RTX 3060");
            await page.getByLabel("Processor").fill("Ryzen 5 3600");
            await page.getByLabel("Memory").selectOption("16");
            await page.getByLabel("Game").fill("elden ring");
            await page.getByRole("button", { name: "Check" }).click();
            await page.locator(".cir-verdict").waitFor({ timeout: 10_000 });
            assert.match(await page.locator(".cir-verdict").innerText(), /Runs great/);
            assert.match(await page.locator(".cir-table").innerText(), /GTX 1060 3 GB[\s\S]*GTX 1070 8 GB[\s\S]*RTX 3060/i);
            assert.match(page.url(), /\?game=elden\+ring/, "a link you can share");
            if (process.env.SHOT_DIR) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOT_DIR}/canirun-${name}.jpg`, type: "jpeg", quality: 75, fullPage: true }); }
            await page.getByLabel("Memory").selectOption("8"); await page.getByLabel("Graphics card").fill("GTX 970");
            await page.getByRole("button", { name: "Check" }).click();
            await page.locator(".cir-verdict.v-no").waitFor();
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "no sideways scroll on " + name);
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    } finally { await browser.close(); await o.close(); }
});

test("Can I run it? fills in a whole PC from the PowerShell link, Steam's System Information or a DxDiag file", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { readFileSync } = await import("node:fs");
    const REAL = JSON.parse(readFileSync(new URL("./fixtures/steam-requirements.json", import.meta.url), "utf8"));
    const GID = "018d937f-0000-7000-8000-000000000002";
    const steam = async u => { const id = /appids=(\d+)/.exec(u)[1]; return { ok: true, json: async () => ({ [id]: { success: true, data: { name: REAL[id].name, header_image: null, pc_requirements: REAL[id].pc_requirements } } }) }; };
    const o = await setup({ extra: { canIRunFetch: steam },
        itadExtra: { lookupTitles: async ts => ts.map(x => ({ title: x, id: /elden/i.test(x) ? GID : null, matched: "ELDEN RING" })), getTitle: async () => ({ title: "ELDEN RING", appid: 1245620 }) } });
    const STEAM_INFO = "Computer Information:\n    Manufacturer:  Micro-Star International Co., Ltd.\n\nProcessor Information:\n    CPU Vendor:  AuthenticAMD\n    CPU Brand:  AMD Ryzen 5 5600X 6-Core Processor              \n    Speed:  3701 MHz\n    12 logical processors\n    6 physical processors\n\nOperating System Version:\n    Windows 11 (64 bit)\n    NTFS:  Supported\n\nVideo Card:\n    Driver:  NVIDIA GeForce RTX 3060\n    DirectX Driver Name:  nvldumd.dll\n\nMemory:\n    RAM:  16310 Mb\n\nHard Drives:\n    Total Hard Disk Space Available:  1907726 MB\n    Largest Free Hard Disk Block:  40960 MB\n";
    const DXDIAG = "------------------\nSystem Information\n------------------\n      Operating System: Windows 10 Pro 64-bit (10.0, Build 19045)\n             Processor: Intel(R) Core(TM) i7-9700K CPU @ 3.60GHz (8 CPUs), ~3.6GHz\n                Memory: 32768MB RAM\n       DirectX Version: DirectX 12\n---------------\nDisplay Devices\n---------------\n           Card name: NVIDIA GeForce RTX 2070 SUPER\n-------------\nDisk & DVD/CD-ROM Drives\n-------------\n      Drive: C:\n Free Space: 310.5 GB\n      Drive: D:\n Free Space: 1.2 TB\n";
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        // 1. The PowerShell line's link: everything filled in, and the answers dropped from the address.
        const pc = encodeURIComponent(JSON.stringify({ cpu: "AMD Ryzen 7 5800X3D 8-Core Processor           ", t: 16, gpu: "NVIDIA GeForce RTX 3070", mb: 32693, os: "Microsoft Windows 11 Pro", b: "64-bit", free: 512 }));
        await page.goto(`${o.base}/can-i-run?game=elden+ring#pc=${pc}`, { waitUntil: "load" });
        await page.locator(".cir-verdict").waitFor({ timeout: 10_000 });
        assert.equal(await page.getByLabel("Processor").inputValue(), "AMD Ryzen 7 5800X3D");
        assert.equal(await page.getByLabel("Graphics card").inputValue(), "NVIDIA GeForce RTX 3070");
        assert.equal(await page.getByLabel("Memory").inputValue(), "32");
        assert.doesNotMatch(page.url(), /#pc=/, "the answers don't stay in the address");
        assert.match(await page.locator(".cir-chips").innerText(), /Windows 11, 64-bit[\s\S]*16[\s\S]*512 GB/);
        assert.match(await page.locator(".cir-table").innerText(), /512 GB free[\s\S]*Windows 11, 64-bit[\s\S]*Version 12/);
        // 2. Steam's System Information, pasted: only 40 GB free, so the storage row and a heads-up say so.
        await page.getByRole("button", { name: "⚡ Fill in my PC for me" }).click();
        await page.locator("textarea[aria-label^='Steam']").fill(STEAM_INFO);
        await page.getByRole("button", { name: "Read it" }).click();
        await page.locator(".cir-verdict").waitFor();
        await page.waitForFunction(() => /40 GB free/.test(document.querySelector(".cir-table")?.innerText || ""));
        assert.equal(await page.getByLabel("Processor").inputValue(), "AMD Ryzen 5 5600X");
        assert.equal(await page.getByLabel("Memory").inputValue(), "16");
        assert.match(await page.locator(".notice.warn").innerText(), /enough free space/);
        // 3. A DxDiag report, uploaded.
        await page.getByRole("button", { name: "⚡ Fill in my PC for me" }).click();
        await page.locator("input[aria-label='DxDiag text file']").setInputFiles({ name: "DxDiag.txt", mimeType: "text/plain", buffer: Buffer.from(DXDIAG) });
        await page.waitForFunction(() => document.querySelector("input[aria-label='Processor']").value === "Intel Core i7-9700K");
        assert.equal(await page.getByLabel("Graphics card").inputValue(), "NVIDIA GeForce RTX 2070 SUPER");
        assert.equal(await page.getByLabel("Memory").inputValue(), "32");
        await page.waitForFunction(() => /1,228 GB free/.test(document.querySelector(".cir-table")?.innerText || ""));
        assert.match(await page.locator(".cir-chips").innerText(), /Windows 10 Pro, 64-bit/);
        // The command itself points back at this site.
        await page.getByRole("button", { name: "⚡ Fill in my PC for me" }).click();
        assert.match(await page.locator("textarea.cir-cmd").inputValue(), new RegExp(`Start-Process \\("${o.base.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/can-i-run#pc=`));
        assert.deepEqual(errors, []);
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/canirun-fill.jpg`, type: "jpeg", quality: 75, fullPage: true });
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("Partners: the owner adds one on the page; Discover filters players by tag", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const o = await setup({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" } });
    try {
        await o.signIn(); o.db.updateUser("u1", { welcomed: 1 });
        o.db.setProfile("u1", { slug: "jacob", isPublic: true }); o.db.setProfileData("u1", { name: "Jacob", tags: ["streamer", "developer"] });
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error" && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); }); page.on("response", r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(`${o.base}/partners`, { waitUntil: "load" });
        await page.getByRole("button", { name: "+ Add a partner" }).click();
        await page.locator(".panel input").first().fill("Game Junkies");
        await page.locator(".panel input[type=url]").first().fill("https://discord.gg/gamejunkies");
        await page.locator(".panel textarea").fill("Gamers who live for a good deal.");
        await page.getByRole("button", { name: "Add partner" }).click();
        await page.locator(".ptn-card").waitFor();
        assert.match(await page.locator(".ptn-card").innerText(), /Game Junkies[\s\S]*Discord server[\s\S]*Gamers who live/);
        if (process.env.SHOT_DIR) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SHOT_DIR}/partners.jpg`, type: "jpeg", quality: 75 }); }
        await page.goto(`${o.base}/discover?tag=streamer`, { waitUntil: "load" });
        await page.locator(".pl-card").waitFor({ timeout: 10_000 });
        assert.match(await page.locator(".pl-card").innerText(), /Jacob[\s\S]*Streamer · 🛠️ Game developer/);
        assert.equal(await page.locator(".cmdx-chip.on").innerText(), "📺 Streamer · 1");
        await page.locator(".cmdx-chip", { hasText: "Game developer" }).click();
        await page.locator(".cmdx-chip.on", { hasText: "Game developer" }).waitFor();
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally { await browser.close(); await o.close(); }
});

test("the sidebar shows every page on a computer, and slides in from Menu on a phone", { timeout: 150_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10 }] } });
    try {
        o.db.updateUser("u1", { welcomed: 1 });
        for (const [name, viewport, colorScheme] of [["wide", { width: 1440, height: 900 }, "dark"], ["laptop", { width: 1000, height: 760 }], ["tablet", { width: 820, height: 1100 }], ["phone", { width: 390, height: 844 }]]) {
            const ctx = await browser.newContext({ viewport });
            await ctx.addCookies(o.cookie().split("; ").map(p => { const [n, ...v] = p.split("="); return { name: n, value: v.join("="), url: o.base }; }));
            const page = await ctx.newPage();
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            const errors = []; page.on("pageerror", e => errors.push(e.message));
            const drawer = viewport.width < 900;
            if (colorScheme) await page.emulateMedia({ colorScheme });
            for (const view of ["tools", "help", "feed", "library"]) {
                await page.goto(`${o.base}/${view}`, { waitUntil: "load" });
                await page.locator(".sidenav .side-groups").waitFor({ state: "attached", timeout: 10_000 });
                if (drawer) {
                    assert.equal(await page.locator(".sidenav").evaluate(el => el.getBoundingClientRect().right <= 0), true, `${name}: the drawer starts closed`);
                    await page.getByRole("button", { name: "Menu", exact: true }).click();
                    await page.waitForTimeout(300);
                }
                const box = await page.locator(".sidenav").boundingBox();
                assert.ok(box.x >= 0 && box.x + box.width <= viewport.width, `${name}: the sidebar is on screen`);
                const active = page.locator(".side-page.active");
                assert.equal(await active.count(), 1, `${name} ${view}: the page you're on is marked`);
                const r = await active.boundingBox();
                assert.ok(r.x >= 0 && r.x + r.width <= viewport.width, `${name} ${view}: not cut off`);
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name} ${view}: no sideways scroll`);
                assert.equal(await page.locator(".hubbar").isVisible(), false, "the old tab row is gone");
                if (process.env.SHOT_DIR && view === "tools") { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOT_DIR}/side-${name}.jpg`, type: "jpeg", quality: 70 }); }
                if (drawer) {
                    await page.locator(".side-group.here .side-page:not(.active)").first().click({ timeout: 4000 });
                    await page.waitForTimeout(250);
                    assert.equal(await page.evaluate(() => document.body.classList.contains("side-open")), false, `${name}: picking a page closes the drawer`);
                }
            }
            // a closed section opens with a click and closes the others; a fresh page starts with its own section
            if (!drawer) {
                await page.goto(`${o.base}/tools`, { waitUntil: "load" });
                const head = page.locator(".side-head", { hasText: "Deals" });
                await head.click();
                assert.equal(await head.getAttribute("aria-expanded"), "true");
                assert.equal(await page.locator('.side-head[aria-expanded="true"]').count(), 1, "one section at a time");
                await page.reload({ waitUntil: "load" });
                assert.equal(await page.locator(".side-group.here .side-head").getAttribute("aria-expanded"), "true");
            }
            assert.deepEqual(errors, []);
            await ctx.close();
        }
    } finally { await browser.close(); await o.close(); }
});



// Every screen from a small phone up to 4K: nothing may poke out past the window's edge or force a sideways scroll.
const SCREENS = [[320, 640], [390, 844], [768, 1024], [1024, 768], [1366, 768], [1920, 1080], [2560, 1440], [3840, 2160]];
async function overflowOf(page) {
    return page.evaluate(() => {
        const vw = document.documentElement.clientWidth, bad = [];
        const clipped = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible") return true; } return false; };
        for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            if (!r.width || r.right <= vw + 1 || clipped(el) || getComputedStyle(el).position === "fixed") continue;
            bad.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${String(el.className).trim().split(/\s+/).slice(0, 2).join(".")} ${Math.round(r.right)}>${vw}`);
            if (bad.length > 4) break;
        }
        for (const el of document.querySelectorAll("main li, main p, main td, main h1, main h2, main h3, main span, main a, main code")) {
            if (bad.length > 4) break;
            const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect();
            if (r.width && r.right > vw + 1 && !clipped(el)) bad.push(`text in ${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/)[0]} ${Math.round(r.right)}>${vw}: ${el.textContent.trim().slice(0, 40)}`);
        }
        const scroll = document.documentElement.scrollWidth > vw + 1 ? [`page scrolls sideways: ${document.documentElement.scrollWidth}>${vw}`] : [];
        return [...scroll, ...bad];
    });
}

test("the landing page fits every screen size, from a small phone to 4K", { timeout: 180_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await setup({ config: { ownerId: "u1" }, extra: { botGuilds: () => true } });
    try {
        const problems = [];
        for (const [width, height] of SCREENS) {
            const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
            await page.goto(`${o.base}/`, { waitUntil: "load" });
            await page.waitForFunction(() => (document.getElementById("app")?.innerText ?? "").trim().length > 200, null, { timeout: 15000 });
            await page.waitForTimeout(400);
            for (const p of await overflowOf(page)) problems.push(`${width}px: ${p}`);
            const main = await page.evaluate(() => { const r = document.querySelector("main").getBoundingClientRect(); return { left: r.left, right: r.right, vw: document.documentElement.clientWidth }; });
            if (main.right > main.vw + 1) problems.push(`${width}px: main ends at ${Math.round(main.right)}`);
            if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/landing-${width}.jpg`, type: "jpeg", quality: 70 });
            assert.doesNotMatch(await page.title(), /Your deals/, "the home page isn't named after a menu heading");
            await page.close();
        }
        assert.deepEqual(problems, []);
    } finally { await browser.close(); await o.close(); }
});

test("every dashboard page fits a phone, a laptop and a 4K screen", { timeout: 900_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const o = await signedIn({ config: { ownerId: "u1" }, extra: { botGuilds: () => true, guildList: () => [{ id: "g-admin", name: "Mine", members: 10, boosts: 0 }] } });
    try {
        const problems = [];
        for (const [width, height] of [[320, 640], [1366, 768], [3840, 2160]]) {
            const ctx = await browser.newContext({ viewport: { width, height } });
            await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
            const page = await ctx.newPage();
            await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
            for (const id of (process.env.ONLY ? process.env.ONLY.split(",") : PAGES)) {
                await page.goto(`${o.base}/${id === "home" ? "" : id}`, { waitUntil: "load" });
                await page.waitForFunction(() => (document.getElementById("app")?.innerText ?? "").trim().length >= 30, null, { timeout: 4000 }).catch(() => {});
                await page.waitForTimeout(200);
                for (const p of await overflowOf(page)) problems.push(`${width}px /${id}: ${p}`);
            }
            await ctx.close();
        }
        assert.deepEqual(problems, []);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio: game templates, saving to your account, and putting a design to work in a server", { timeout: 180_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { svgToPng } = await import("../src/imgrender.js");
    const png = (w, hh) => Buffer.from(svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}"><rect width="${w}" height="${hh}" fill="#c2793a"/><circle cx="${w / 2}" cy="${hh / 2}" r="${hh / 3}" fill="#1d2b53"/></svg>`, w));
    const fetched = [];
    const steam = async u => {
        const s = String(u); fetched.push(s);
        if (/storesearch/.test(s)) return { ok: true, json: async () => ({ items: [{ type: "app", id: 1245620, name: "ELDEN RING" }] }) };
        if (/appdetails/.test(s)) return { ok: true, json: async () => ({ 1245620: { success: true, data: { name: "ELDEN RING", header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg", screenshots: [{ path_full: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_1.jpg" }], genres: [{ description: "RPG" }], release_date: { date: "Feb 24, 2022" }, price_overview: { currency: "USD", initial: 5999, final: 2399, discount_percent: 60 } } } }) };
        if (/logo\.png/.test(s)) return { ok: false, status: 404 };
        return { ok: true, headers: new Map([["content-type", "image/png"]]), arrayBuffer: async () => png(/header/.test(s) ? 460 : 960, /header/.test(s) ? 215 : 540) };
    };
    const calls = [];
    const o = await setup({ extra: { canIRunFetch: steam }, restExtra: {
        listChannels: async () => [{ id: "c1", name: "art", type: 0 }, { id: "v1", name: "Voice", type: 2 }],
        createEmoji: async (g, b) => { calls.push(["emoji", g, b.name, b.image.slice(0, 22)]); return { name: b.name }; },
        createSticker: async (g, b) => { calls.push(["sticker", g, b.name, b.tags, b.data.length]); return { id: "s1" }; },
        editGuild: async (g, b) => { calls.push(["guild", g, Object.keys(b)[0]]); return {}; },
        getGuild: async () => ({ features: [] })
    } });
    await o.signIn();
    try {
        // the picture proxy only takes Steam and Discord pictures
        assert.equal((await o.request("/api/studio/art?u=" + encodeURIComponent("https://evil.example/x.png"))).status, 400);
        assert.equal((await o.request("/api/studio/art?u=" + encodeURIComponent("https://shared.akamai.steamstatic.com/a/header.jpg"), { raw: true })).headers.get("content-type"), "image/png");
        // a banner needs boosts, and says so before trying
        const tiny = "data:image/png;base64," + png(16, 16).toString("base64");
        assert.match((await o.request("/api/studio/use", { method: "POST", body: { use: "banner", guild: "g-admin", data: tiny } })).data.error, /boost level 2/);
        assert.equal((await o.request("/api/studio/use", { method: "POST", body: { use: "icon", guild: "g-member", data: tiny } })).status, 403, "only servers you manage");

        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        // pick a game, then a template: its name, price and discount come from Steam
        await page.locator(".cs-drawer input[type=search]").fill("elden");
        await page.locator(".cs-result").first().click();
        await page.locator(".cs-gamecard").waitFor();
        await page.locator(".cs-tile b", { hasText: /^Deal alert$/ }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.svcRole === "price"), null, { timeout: 15_000 });
        const texts = await page.evaluate(() => Object.fromEntries(window.StudioUI._S.canvas.getObjects().filter(x => x.svcRole && x.text !== undefined).map(x => [x.svcRole, x.text])));
        assert.equal(texts.price, "$23.99"); assert.equal(texts.cut, "-60%"); assert.equal(texts.title, "ELDEN RING", "no logo on Steam, so the name shows");
        assert.ok(fetched.some(u => /store_item_assets\/steam\/apps\/1245620\/header\.jpg/.test(u)), "the art came through the site");
        // it saves to the account by itself
        await page.waitForFunction(() => /Saved to your account/.test(document.querySelector(".cs-save")?.textContent || ""), null, { timeout: 15_000 });
        const saved = (await o.request("/api/studio/projects")).data.projects;
        assert.equal(saved.length, 1); assert.match(saved[0].name, /Deal alert · ELDEN RING/); assert.match(saved[0].thumb, /^data:image\/jpeg/);
        // undo takes the template back off
        await page.locator(".cs-stage").click({ position: { x: 5, y: 5 } });
        await page.keyboard.press("Control+z");
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().length === 0);
        await page.keyboard.press("Control+y");
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().length > 5);
        // put it to work: an emoji, a sticker, a post and the server icon
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Server emoji" }).click();
        await page.getByRole("button", { name: "Add emoji" }).click();
        await page.locator(".cs-done").waitFor();
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Server sticker" }).click();
        await page.getByRole("button", { name: "Add sticker" }).click();
        await page.locator(".cs-done", { hasText: "sticker" }).waitFor();
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Post in a channel" }).click();
        await page.locator("select[aria-label=Channel] option", { hasText: "# art" }).waitFor({ state: "attached" });
        await page.locator(".cs-usebox textarea").fill("New deal art");
        await page.getByRole("button", { name: "Post it", exact: true }).click();
        await page.locator(".cs-done", { hasText: "Posted in #art" }).waitFor();
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Server icon" }).click();
        await page.getByRole("button", { name: "Set as server icon" }).click();
        await page.locator(".cs-done", { hasText: "server icon" }).waitFor();
        assert.deepEqual(calls.map(c => c[0]), ["emoji", "sticker", "guild"]);
        assert.match(calls[0][3], /^data:image\/png;base64/);
        assert.equal(calls[1][3], "⭐");
        assert.equal(calls[2][2], "icon");
        const post = o.sent.at(-1);
        assert.equal(post.id, "c1"); assert.equal(post.p.content, "New deal art"); assert.equal(post.p.files[0].contentType, "image/png");
        assert.deepEqual(errors, []);
        // a phone gets the canvas first, with nothing wider than the screen
        const ph = await browser.newContext({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });
        const pp = await ph.newPage();
        await pp.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        await pp.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await pp.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        assert.ok(await pp.evaluate(() => document.documentElement.scrollWidth <= 360), "no sideways scrolling on a phone");
        assert.match(await pp.locator(".cs-drawer").innerText(), /Templates/i);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio: layer animations, animated emojis and stickers, icons, and the community gallery", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const SHOT = process.env.SHOT_DIR;
    const calls = [];
    const o = await setup({ restExtra: {
        createEmoji: async (g, b) => { calls.push(["emoji", b.image.slice(0, 22), Math.floor((b.image.length - 22) * .75)]); return { name: b.name }; },
        createSticker: async (g, b) => { calls.push(["sticker", b.data.length, b.data.includes(Buffer.from("acTL")) ? "acTL" : "none"]); return { id: "s1" }; }
    } });
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        page.on("dialog", d => d.accept());
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        // a sticker-sized design with a template, then "Pop in, one by one" for every layer
        await page.locator(".cs-tile b", { hasText: /^Let's go sticker$/ }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().length >= 2);
        await page.getByRole("button", { name: "Pop in, one by one" }).click();
        assert.ok(await page.evaluate(() => window.StudioUI._S.canvas.getObjects().every(x => x.svcAnim?.in === "pop")), "every layer got an entrance");
        // the preview moves things, and stopping puts them back exactly
        // the preview moves things, and stopping puts every layer back exactly
        const base = await page.evaluate(() => window.StudioUI._S.play.snaps.map(k => [k.left, k.top, k.scaleX, k.opacity]));
        const frames = [];
        for (let i = 0; i < 4; i++) { frames.push(await page.evaluate(() => JSON.stringify(window.StudioUI._S.canvas.getObjects().map(x => [x.left, x.top, x.scaleX, x.opacity])))); await page.waitForTimeout(120); }
        assert.ok(new Set(frames).size > 1, "Play animates the canvas: " + frames.join(" | "));
        await page.locator("button[title='Stop']").click();
        assert.deepEqual(await page.evaluate(() => window.StudioUI._S.canvas.getObjects().map(x => [x.left, x.top, x.scaleX, x.opacity])), base, "stopping restores every layer");
        // a loop on one layer, set from its own Animation panel
        await page.evaluate(() => { const S = window.StudioUI._S, x = S.canvas.getObjects().find(y => y.svcRole === "label"); S.canvas.setActiveObject(x); S.canvas.fire("selection:created", { selected: [x] }); });
        await page.locator(".cs-props select[aria-label=Loop]").selectOption("wobble");
        assert.equal(await page.evaluate(() => window.StudioUI._S.canvas.getObjects().find(y => y.svcRole === "label").svcAnim.loop), "wobble");
        await page.keyboard.press("Escape");
        // an icon from the library, recolorable
        await page.locator(".cs-tab", { hasText: "Elements" }).click();
        await page.locator(".cs-drawer input[aria-label='Search icons']").fill("trophy");
        await page.locator(".cs-icons button[title='trophy']").click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.svcIcon === "trophy"));
        await page.locator(".cs-props").getByText("Icon", { exact: true }).waitFor();
        await page.keyboard.press("Escape");
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-anim.png` });
        // animated emoji: a GIF under Discord's 256 KB
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Server emoji" }).click();
        await page.locator(".cs-usebox .cs-hint", { hasText: /fits Discord's limit/ }).waitFor({ timeout: 60_000 });
        await page.getByRole("button", { name: "Add emoji" }).click();
        await page.locator(".cs-done").waitFor();
        assert.equal(calls[0][1], "data:image/gif;base64,"); assert.ok(calls[0][2] <= 256 * 1024, `emoji is ${calls[0][2]} bytes`);
        // animated sticker: an APNG (has an acTL chunk) under 512 KB
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Server sticker" }).click();
        await page.locator(".cs-usebox .cs-hint", { hasText: /fits Discord's limit/ }).waitFor({ timeout: 60_000 });
        await page.getByRole("button", { name: "Add sticker" }).click();
        await page.locator(".cs-done", { hasText: "sticker" }).waitFor();
        assert.ok(calls[1][1] <= 512 * 1024); assert.equal(calls[1][2], "acTL", "it's an animated PNG");
        // share it as a template
        await page.locator(".cs-use", { hasText: "Share as a template" }).click();
        await page.locator(".cs-usebox input[placeholder^='A name']").fill("Let's go hype sticker");
        await page.locator(".cs-usebox input[placeholder^='Tags']").fill("hype, sticker");
        await page.locator(".cs-usebox input[type=checkbox]").check();
        await page.getByRole("button", { name: "Share it" }).click();
        await page.locator(".cs-done", { hasText: "Shared" }).waitFor({ timeout: 30_000 });
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-publish.png` });
        await page.locator(".cs-done a", { hasText: "See it in Community" }).click();
        await page.locator(".cs-gal", { hasText: "Let's go hype sticker" }).waitFor();
        const pub = (await o.request("/api/studio/gallery?sort=new")).data.items;
        assert.equal(pub.length, 1); assert.equal(pub[0].animated, true); assert.match(pub[0].thumb, /^data:image\/gif/); assert.equal(pub[0].tags, "hype sticker");
        // like it, then remix it from the share link: a fresh copy with the animations kept
        await page.locator(".cs-gal .cs-like").click();
        await page.locator(".cs-gal .cs-like.on", { hasText: "1" }).waitFor();
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-community.png` });
        await page.goto(`${o.base}/creator-studio?remix=${pub[0].id}`, { waitUntil: "load" });
        await page.waitForFunction(() => /\(remix\)$/.test(window.StudioUI?._S?.name || ""), null, { timeout: 15_000 });
        assert.ok(await page.evaluate(() => window.StudioUI._S.id === null && window.StudioUI._S.canvas.getObjects().some(x => x.svcAnim?.loop === "wobble")));
        assert.equal((await o.request("/api/studio/gallery?sort=new")).data.items[0].remixes, 1);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio AI assist runs on the server's own AI key: a design from a sentence, rewrites and a post message", { timeout: 180_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const asked = [];
    const fake = async (u, init) => {
        const s = String(u);
        if (s.startsWith("https://api.anthropic.com/")) {
            const body = JSON.parse(init.body); asked.push({ key: init.headers["x-api-key"], system: body.system, user: body.messages[0].content });
            const sys = String(body.system);
            const text = /plan graphics/.test(sys) ? JSON.stringify({ template: "giveaway", game: "", name: "Spooky giveaway", texts: { label: "SPOOKY DROP", title: "Phasmophobia key", date: "Ends Friday", server: "" }, background: "#1a0b2e", accent: "#ff7a00" })
                : /rewrite/.test(sys) ? "LOOT IS LIVE" : /Discord server admin posts/.test(sys) ? "Our spooky giveaway is live, good luck! 🎃" : "ok";
            return { ok: true, status: 200, json: async () => ({ content: [{ type: "text", text }], usage: { input_tokens: 10, output_tokens: 10 }, stop_reason: "end_turn" }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
    };
    const vault = { encrypt: x => "enc:" + x, decrypt: x => String(x).slice(4) };
    const o = await setup({ config: { aiKeyVault: vault }, extra: { canIRunFetch: fake }, restExtra: { listChannels: async () => [{ id: "c1", name: "general", type: 0 }] } });
    o.db.setCommunity("g-admin", { ai_key: vault.encrypt("sk-ant-server-own-key") });
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        await page.locator(".cs-tab", { hasText: "AI assist" }).click();
        await page.locator(".cs-drawer select[aria-label=\"Which server's AI\"]").waitFor();
        await page.locator(".cs-drawer textarea").fill("a spooky giveaway banner for a Phasmophobia key, ends Friday");
        await page.getByRole("button", { name: "✨ Make it" }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.svcRole === "label" && /SPOOKY DROP/.test(x.text)), null, { timeout: 20_000 });
        const d = await page.evaluate(() => ({ name: window.StudioUI._S.name, title: window.StudioUI._S.canvas.getObjects().find(x => x.svcRole === "title")?.text, date: window.StudioUI._S.canvas.getObjects().find(x => x.svcRole === "date")?.text }));
        assert.equal(d.name, "Spooky giveaway"); assert.equal(d.title, "Phasmophobia key"); assert.equal(d.date, "Ends Friday");
        assert.equal(asked[0].key, "sk-ant-server-own-key", "it used the server's own key");
        assert.match(asked[0].system, /giveaway \(Giveaway/, "the AI is told which templates exist");
        // rewrite the picked text
        await page.evaluate(() => { const S = window.StudioUI._S, x = S.canvas.getObjects().find(y => y.svcRole === "label"); S.canvas.setActiveObject(x); S.canvas.fire("selection:created", { selected: [x] }); });
        await page.locator(".cs-drawer .cs-chip", { hasText: /^more hype$/ }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.text === "LOOT IS LIVE"));
        // a post message written by the AI
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Post in a channel" }).click();
        await page.getByRole("button", { name: "✨ Write it for me" }).click();
        await page.waitForFunction(() => /spooky giveaway is live/.test(document.querySelector(".cs-usebox textarea")?.value || ""));
        if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/studio-ai.png` });
        assert.equal(asked.length, 3);
        assert.deepEqual(errors, []);
        // someone without a server AI is told how to get one, and the bot's own key is never used
        assert.equal((await o.request("/api/studio/ai", { method: "POST", body: { guild: "g-member", task: "rewrite", input: "hi" } })).status, 400);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio: video, the size pack, icon and banner together, a brand kit on your account, and version history", { timeout: 300_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const SHOT = process.env.SHOT_DIR;
    const calls = [];
    const o = await setup({ restExtra: {
        editGuild: async (g, b) => { calls.push(Object.keys(b)[0]); return {}; },
        getGuild: async () => ({ features: ["BANNER"] })
    } });
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        // the new schedule template, animated
        await page.locator(".cs-tile b", { hasText: /^Stream schedule$/ }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().length > 20);
        await page.getByRole("button", { name: "Slide in" }).click();
        await page.locator("button[title='Stop']").click();
        // a video download
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Download" }).click();
        await page.locator("select[aria-label=Format]").selectOption("video");
        await page.locator("select[aria-label='Video length']").selectOption("4");
        const [vid] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.locator(".cs-usebox button[type=submit]").click()]);
        assert.match(vid.suggestedFilename(), /\.(mp4|webm)$/);
        const vsize = (await (await import("node:fs/promises")).stat(await vid.path())).size;
        assert.ok(vsize > 8_000, `video is ${vsize} bytes`);
        // the size pack: every size in one ZIP
        await page.locator("select[aria-label=Format]").selectOption("pack");
        const [zip] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.locator(".cs-usebox button[type=submit]").click()]);
        assert.match(zip.suggestedFilename(), /size-pack\.zip$/);
        const zbuf = await (await import("node:fs/promises")).readFile(await zip.path());
        const names = []; for (let i = 0; i < zbuf.length - 4; i++) if (zbuf.readUInt32LE(i) === 0x02014b50) { const n = zbuf.readUInt16LE(i + 28); names.push(zbuf.subarray(i + 46, i + 46 + n).toString()); }
        assert.equal(names.length, 18); assert.ok(names.includes("discord/server-icon.png") && names.includes("youtube/channel-banner.jpg"), names.join(", "));
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-pack.png` });
        // icon and banner in one go
        await page.locator(".cs-use", { hasText: "Icon and banner" }).click();
        await page.getByRole("button", { name: "Set both" }).click();
        await page.locator(".cs-done").waitFor();
        assert.deepEqual(calls, ["icon", "banner"]);
        await page.keyboard.press("Escape");
        // a brand kit that's saved to the account and comes back after a reload
        await page.locator(".cs-tab", { hasText: "Brand kit" }).click();
        await page.locator(".cs-drawer label", { hasText: "Highlight" }).locator("input").evaluate(i => { i.value = "#ff3b5c"; i.dispatchEvent(new Event("input", { bubbles: true })); });
        await page.locator(".cs-drawer select[aria-label=Headlines]").selectOption("Anton");
        await page.getByRole("button", { name: "✨ Apply my brand to this design" }).click();
        const label = await page.evaluate(() => { const x = window.StudioUI._S.canvas.getObjects().find(y => y.svcRole === "label"); return [x.fill, x.fontFamily]; });
        assert.deepEqual(label, ["#ff3b5c", "Anton"]);
        await page.waitForTimeout(1500);
        assert.equal((await o.request("/api/studio/brand")).data.brand.primary, "#ff3b5c");
        // version history: work, wait a few minutes, work again, then bring the first back (the test clock stands still, so move it past the save cooldown)
        o.advance(5000);
        await page.waitForFunction(() => /Saved to your account/.test(document.querySelector(".cs-save")?.textContent || ""), null, { timeout: 20_000 });
        o.advance(5 * 60_000);
        await page.evaluate(() => { const S = window.StudioUI._S, x = S.canvas.getObjects().find(y => y.svcRole === "label"); x.set({ text: "NEXT WEEK" }); S.canvas.fire("object:modified", { target: x }); });
        const tick = setInterval(() => o.advance(2000), 500);
        await page.waitForFunction(() => /Saved to your account/.test(document.querySelector(".cs-save")?.textContent || "") && !window.StudioUI._S.dirty, null, { timeout: 20_000 });
        clearInterval(tick);
        const pid = await page.evaluate(() => window.StudioUI._S.id);
        assert.equal((await o.request("/api/studio/versions?id=" + pid)).data.versions.length, 1);
        await page.reload({ waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        await page.getByRole("button", { name: "My designs" }).click();
        await page.locator(".cs-design").first().getByRole("button", { name: "History" }).click();
        await page.getByRole("button", { name: "Bring it back" }).first().click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(y => y.svcRole === "label" && y.text === "THIS WEEK"));
        await page.locator(".cs-tab", { hasText: "Brand kit" }).click();
        assert.equal(await page.locator(".cs-drawer select[aria-label=Headlines]").inputValue(), "Anton", "the brand kit came back after a reload");
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-brand.png` });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio: background remover, crop, text styles, equal spacing and scheduled posts", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { svgToPng } = await import("../src/imgrender.js");
    const SHOT = process.env.SHOT_DIR;
    const o = await setup({ restExtra: { listChannels: async () => [{ id: "c1", name: "announcements", type: 0 }] } });
    o.advance(Date.now() - o.now()); // the test server's clock starts in 1970; scheduling needs today's date
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        // a photo-like picture: a plain light background with something in the middle
        const pic = Buffer.from(svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#f2f2f2"/><circle cx="200" cy="150" r="90" fill="#1d4ed8"/><rect x="170" y="120" width="60" height="60" fill="#f59e0b"/></svg>`, 400));
        await page.locator(".cs-tab", { hasText: "Uploads" }).click();
        await page.locator(".cs-drawer input[type=file]").setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: pic });
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.type === "image"));
        await page.getByRole("button", { name: "✂ Remove background" }).click();
        await page.getByRole("button", { name: "Put it back" }).waitFor();
        const alpha = await page.evaluate(() => { const o = window.StudioUI._S.canvas.getObjects().find(x => x.type === "image"), e = o.getElement(), c = document.createElement("canvas"); c.width = e.width; c.height = e.height; const x = c.getContext("2d"); x.drawImage(e, 0, 0); return [x.getImageData(5, 5, 1, 1).data[3], x.getImageData(200, 150, 1, 1).data[3], x.getImageData(200, 70, 1, 1).data[3]]; });
        assert.equal(alpha[0], 0, "the corner is see-through"); assert.equal(alpha[1], 255, "the middle stays"); assert.equal(alpha[2], 255, "the blue circle stays");
        // crop: shrink the frame and apply
        await page.getByRole("button", { name: "⬚ Crop the picture" }).click();
        await page.locator(".cs-cropbar").waitFor();
        await page.evaluate(() => { const S = window.StudioUI._S, f = S.canvas.getActiveObject(); f.set({ scaleX: .5, scaleY: .5 }); f.setCoords(); f.fire("modified"); });
        await page.getByRole("button", { name: "✓ Crop" }).click();
        const crop = await page.evaluate(() => { const o = window.StudioUI._S.canvas.getObjects().find(x => x.type === "image"); return { w: Math.round(o.width), h: Math.round(o.height), cx: Math.round(o.cropX), n: window.StudioUI._S.canvas.getObjects().length }; });
        assert.deepEqual(crop, { w: 200, h: 150, cx: 100, n: 1 }, "the middle half is kept and the frame is gone");
        // a text style
        await page.evaluate(() => { const S = window.StudioUI._S; S.canvas.discardActiveObject(); S.canvas.fire("selection:cleared", {}); });
        await page.locator(".cs-tab", { hasText: "Text" }).click();
        await page.getByRole("button", { name: "Add a heading" }).click();
        await page.locator(".cs-props .cs-chip", { hasText: /^Chrome$/ }).click();
        assert.ok(await page.evaluate(() => Boolean(window.StudioUI._S.canvas.getActiveObject().fill.colorStops)), "Chrome is a gradient");
        // equal spacing: drag the middle box close to halfway and it snaps there
        const gap = await page.evaluate(() => {
            const S = window.StudioUI._S, F = window.fabric, mk = x => { const r = new F.Rect({ left: x, top: 300, width: 100, height: 100, fill: "#4da3ff" }); S.canvas.add(r); return r; };
            const a = mk(200), b = mk(605), c = mk(1000); S.canvas.setActiveObject(b);
            S.canvas.fire("object:moving", { target: b, e: {} });
            const ra = a.getBoundingRect(), rb = b.getBoundingRect(), rc = c.getBoundingRect();
            return [Math.round(rb.left - (ra.left + ra.width)), Math.round(rc.left - (rb.left + rb.width))];
        });
        assert.equal(gap[0], gap[1], `equal gaps ${gap}`);
        // schedule a post for tomorrow, then let the clock reach it
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Post in a channel" }).click();
        await page.locator("select[aria-label=Channel] option", { hasText: "# announcements" }).waitFor({ state: "attached" });
        await page.locator("select[aria-label=When]").selectOption("later");
        const at = await page.evaluate(() => { const d = new Date(Date.now() + 86400_000), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T09:30`; });
        await page.locator("input[aria-label='Post at']").fill(at);
        await page.locator("select[aria-label=Repeat]").selectOption("weekly");
        await page.locator(".cs-usebox textarea").fill("Weekly schedule is up");
        await page.getByRole("button", { name: "Schedule it" }).click();
        await page.locator(".cs-done", { hasText: "every week" }).waitFor();
        if (SHOT) await page.screenshot({ path: `${SHOT}/studio-schedule.png` });
        const list = (await o.request("/api/studio/schedule")).data.posts;
        assert.equal(list.length, 1); assert.equal(list[0].repeat, "weekly");
        const before = o.sent.length;
        o.advance(2 * 86400_000);
        await o.dash.studioTick();
        assert.equal(o.sent.length, before + 1); assert.equal(o.sent.at(-1).id, "c1"); assert.equal(o.sent.at(-1).p.content, "Weekly schedule is up");
        const after = (await o.request("/api/studio/schedule")).data.posts;
        assert.ok(after[0].at > list[0].at + 6 * 86400_000, "a weekly post moves to next week");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio ties into the rest: game links, welcome cards, Discord events, embeds, picture links and the home page", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { svgToPng } = await import("../src/imgrender.js");
    const SHOT = process.env.SHOT_DIR;
    const png = (w, hh) => Buffer.from(svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}"><rect width="${w}" height="${hh}" fill="#7a3fd1"/><circle cx="${w / 2}" cy="${hh / 2}" r="${hh / 3}" fill="#ffb000"/></svg>`, w));
    const steam = async u => {
        const s = String(u);
        if (/storesearch/.test(s)) return { ok: true, json: async () => ({ items: [{ type: "app", id: 1245620, name: "ELDEN RING" }] }) };
        if (/appdetails/.test(s)) return { ok: true, json: async () => ({ 1245620: { success: true, data: { name: "ELDEN RING", price_overview: { currency: "USD", initial: 5999, final: 2399, discount_percent: 60 } } } }) };
        if (/GetItems/.test(s)) return { ok: false, status: 500 };
        if (/logo\.png/.test(s)) return { ok: false, status: 404 };
        return { ok: true, headers: new Map([["content-type", "image/png"]]), arrayBuffer: async () => png(960, 540) };
    };
    const events = [];
    const o = await setup({ extra: { canIRunFetch: steam }, restExtra: { createEvent: async (g, b) => { events.push({ g, ...b }); return { id: "ev1" }; } } });
    o.advance(Date.now() - o.now()); // events need today's date on the server
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
        // a game page's "Make a post" link opens the studio on that game in the right template
        await page.goto(`${o.base}/creator-studio?game=1245620&tpl=deal`, { waitUntil: "load" });
        await page.waitForFunction(() => window.StudioUI?._S?.canvas?.getObjects().some(x => x.svcRole === "price" && x.text === "$23.99"), null, { timeout: 20_000 });
        assert.equal(await page.evaluate(() => location.search), "", "the link is tidied away");
        const tick = setInterval(() => o.advance(2000), 400); // the test clock stands still; let autosave's cooldown pass
        await page.waitForFunction(() => /Saved to your account/.test(document.querySelector(".cs-save")?.textContent || ""), null, { timeout: 20_000 });
        clearInterval(tick);
        // welcome cards: the design goes behind every new member's card
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use", { hasText: "Welcome card" }).click();
        await page.getByRole("button", { name: "Use for welcome cards" }).click();
        await page.locator(".cs-done", { hasText: "welcome" }).waitFor();
        assert.match(o.db.getCommunity("g-admin").welcome_bg, /^data:image\/jpeg;base64,/);
        const prev = await o.request("/api/community/welcome/preview", { method: "POST", body: { guild_id: "g-admin" } });
        assert.match(prev.data.image, /^data:image\/png;base64,/, "the welcome card still renders with the picture behind it");
        // a Discord event with the design as its cover
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Discord event" }).click();
        await page.locator(".cs-usebox input[type=text]").first().fill("Elden Ring co-op night");
        await page.getByRole("button", { name: "Create the event" }).click();
        await page.locator(".cs-done", { hasText: "Events" }).waitFor();
        assert.equal(events[0].name, "Elden Ring co-op night"); assert.match(events[0].image, /^data:image\/jpeg;base64,/); assert.equal(events[0].entity_type, 3);
        // a link anyone can load
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Get a link" }).click();
        await page.getByRole("button", { name: "Make the link" }).click();
        const link = await page.locator(".cs-usebox input[readonly]").inputValue();
        assert.match(link, /\/i\/[A-Za-z0-9_-]{16}\.png$/);
        const got = await fetch(o.base + new URL(link).pathname);
        assert.equal(got.status, 200); assert.equal(got.headers.get("content-type"), "image/png");
        // into an embed: the Embed publisher opens with it as the big image
        o.advance(5000);
        await page.locator(".cs-use", { hasText: "Use in an embed" }).click();
        await page.getByRole("button", { name: "Open the Embed publisher" }).click();
        await page.locator(".emb-image").waitFor({ state: "attached", timeout: 15_000 }); // the test server's public address isn't reachable, so only check it's in place
        assert.match(await page.locator(".emb-image").getAttribute("src"), /\/i\/[A-Za-z0-9_-]{16}\.png$/);
        // the home page shows the design
        await page.goto(`${o.base}/`, { waitUntil: "load" });
        await page.locator(".hm-design", { hasText: "Deal alert" }).waitFor({ timeout: 15_000 });
        if (SHOT) await page.locator(".hm-design").first().scrollIntoViewIfNeeded().then(() => page.screenshot({ path: `${SHOT}/studio-home.png` }));
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("the Fortnite videos admin page takes a pasted video address and hands it to the video store", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const page1 = "https://www.fortnite.com/item-shop/emotes/get-griddy-da648865", token = "Ab".repeat(21) + "C";
    const got = [];
    const fortniteSvc = { status: async () => ({ ok: true }), videoStatus: () => ({ fetched: 3, found: 1, queued: 1, blocked: true, lastStatus: 403, stored: { n: 4, v: 1 } }),
        videoQueue: () => (got.length ? [] : [page1]), videoPut: async list => { got.push(...list); return list.filter(x => x.token).length; } };
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true, fortniteSvc } });
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/admin#/fnvideos`, { waitUntil: "load" });
        await page.getByText("Turning the bot away").first().waitFor({ timeout: 20_000 });
        await page.locator(`input[aria-label="Video address for ${page1}"]`).fill(`https://cosmo.fdeb.live.use1a.on.epicgames.com/v1/item/${token}/webm-md`);
        await page.getByRole("button", { name: "Save" }).click();
        await page.waitForFunction(() => !document.querySelector("input[aria-label^='Video address']"), null, { timeout: 10_000 });
        assert.deepEqual(got, [{ page: page1, token }], "the id was read out of the pasted address");
        assert.equal((await o.request("/api/admin/fortnite/videos")).status, 200);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Creator Studio starts a real giveaway from a giveaway design, or hands it to the Giveaways page with everything filled in", { timeout: 240_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createGiveawayService } = await import("../src/giveaway.js");
    const { createVault } = await import("../src/vault.js");
    const posts = [];
    const o = await setup({
        config: { publicUrl: "https://svc.test" },
        giveawayService: db => createGiveawayService({ db, vault: createVault("pagesmoke-secret-123456"), discord: { post: async (ch, p) => { posts.push({ ch, p }); return { id: "m" }; }, edit: async () => {}, dm: async () => {}, memberOk: async () => true, findChannelByName: async () => null } }),
        restExtra: { listChannels: async () => [{ id: "c1", name: "general", type: 0 }, { id: "c9", name: "giveaways", type: 0 }] },
        extra: { giveawayArt: async () => null }
    });
    await o.signIn();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        await ctx.route(`${o.base}/api/**`, async r => { if (r.request().method() !== "POST") return r.continue(); const headers = { ...r.request().headers() }; delete headers.origin; return r.fulfill({ response: await ctx.request.fetch(r.request(), { headers }) }); });
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); } catch { /* no storage */ } new MutationObserver(() => document.querySelector("#wiz")?.remove()).observe(document, { childList: true, subtree: true }); });
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("dialog", d => d.accept());
        await page.goto(`${o.base}/creator-studio`, { waitUntil: "load" });
        await page.locator(".cs-stage canvas").first().waitFor({ timeout: 15_000 });
        await page.locator(".cs-tile b", { hasText: /^Giveaway$/ }).click();
        await page.waitForFunction(() => window.StudioUI._S.canvas.getObjects().some(x => x.svcRole === "date"));
        // a giveaway design opens Use it on the giveaway option, and its end follows "Ends Sunday" on the picture
        await page.getByRole("button", { name: "Use it ✦" }).click();
        await page.locator(".cs-use.on[data-id=giveaway]").waitFor();
        await page.locator(".cs-uses .cs-use").first().filter({ hasText: "Start a giveaway" }).waitFor();
        assert.match(await page.locator("select[aria-label='How long'] option").first().textContent(), /^Until Sunday at 8 PM/);
        assert.equal(await page.locator("select[aria-label='How long'] option").first().getAttribute("value"), "until", "aims at the picture's day itself");
        await page.locator("select[aria-label=Channel] option", { hasText: "# giveaways" }).waitFor({ state: "attached" });
        assert.equal(await page.locator("select[aria-label=Channel]").inputValue(), "c9", "a #giveaways channel is picked by itself");
        await page.locator("select[aria-label='How long']").selectOption("3d");
        await page.locator("textarea[aria-label=Prizes]").fill("Hades II | AAAAA-BBBBB-CCCCC");
        await page.getByRole("button", { name: "Start the giveaway" }).click();
        await page.locator(".cs-done", { hasText: "Your giveaway is live in # giveaways with 1 prize" }).waitFor({ timeout: 15_000 });
        const gw = o.db.listGiveaways("g-admin", { limit: 5 });
        assert.equal(gw.length, 1);
        assert.equal(gw[0].channel_id, "c9"); assert.equal(gw[0].status, "active");
        assert.match(gw[0].image_url, /^https:\/\/svc\.test\/i\/[\w-]+\.png$/, "the design is the giveaway's picture");
        assert.ok(Math.abs(gw[0].ends_at - Date.now() - 3 * 86400_000) < 120_000 || Math.abs(gw[0].ends_at - o.now() - 3 * 86400_000) < 120_000, "it runs for the 3 days picked");
        assert.equal(o.db.listKeys(gw[0].id).length, 1);
        assert.match(await page.evaluate(() => window.StudioUI._S.canvas.getObjects().find(x => x.svcRole === "date").text), /^Ends \w{3}, \w{3} \d+ · /, "the real end time went on the picture");
        assert.ok(posts.some(x => x.ch === "c9" && JSON.stringify(x.p).includes("/i/")), "the giveaway post shows the design");
        // More options: the Giveaways page opens with the picture, title, prizes and channel filled in
        await page.locator("textarea[aria-label=Prizes]").fill("Celeste | DDDDD-EEEEE-FFFFF");
        await page.locator("select[aria-label='How long']").selectOption("until");
        assert.match(await page.locator(".cs-row small").first().textContent(), /Ends Sun, .* · 8 PM/, "Sunday at 8 PM on the dot");
        o.advance(5000);
        await page.getByText("More options: required roles").click();
        await page.waitForURL(/#\/giveaways/);
        const img = page.locator("input[placeholder^='Your own image']");
        await page.waitForFunction(() => /\/i\/[\w-]+\.png$/.test(document.querySelector("input[placeholder^='Your own image']")?.value || ""), null, { timeout: 15_000 });
        assert.match(await img.inputValue(), /^https:\/\/svc\.test\/i\//);
        assert.match(await page.locator("textarea[placeholder^='Hades |']").inputValue(), /Celeste \| DDDDD/);
        const mins = Number(/^(\d+)m$/.exec(await page.locator("input[placeholder^='2h, 3d']").inputValue())?.[1]);
        const end = new Date(Date.now() + mins * 60_000);
        assert.ok(end.getDay() === 0 && end.getHours() === 20 && end.getMinutes() <= 1, "the length lands on Sunday at 8 PM: " + end);
        assert.equal(await page.evaluate(() => sessionStorage.getItem("svc_giveaway_prefill")), null, "the hand-off is used once");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Admin: the Creator Studio ad shows its video and sends a preview to the owner with the video attached", { timeout: 120_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createServer } = await import("node:net");
    const port = await new Promise(r => { const s = createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
    const dms = [];
    const o = await signedIn({ port, config: { publicUrl: `http://127.0.0.1:${port}`, ownerId: "u1" }, extra: { botGuilds: () => true, dm: async (id, p) => { dms.push({ id, p }); } } });
    try {
        // the video is served to the page, in pieces too (Safari asks for byte ranges)
        const whole = await o.request("/creator-studio-showcase.mp4", { raw: true });
        assert.equal(whole.headers.get("content-type"), "video/mp4");
        const part = await o.request("/creator-studio-showcase.mp4", { raw: true, headers: { Range: "bytes=0-99" } });
        assert.equal(part.status, 206); assert.equal((await part.arrayBuffer()).byteLength, 100);
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await ctx.addCookies(o.cookie().split("; ").map(p => { const [name, ...v] = p.split("="); return { name, value: v.join("="), url: o.base }; }));
        const page = await ctx.newPage();
        await page.addInitScript(() => { try { localStorage.setItem("svc_visited", "1"); localStorage.setItem("svc_os_intro", "1"); } catch { /* no storage */ } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.goto(`${o.base}/admin#/announce`, { waitUntil: "load" });
        await page.getByText("Advertise the Creator Studio").first().waitFor({ timeout: 20_000 });
        const v = page.locator("video.ad-video");
        await v.scrollIntoViewIfNeeded();
        assert.equal(await v.getAttribute("src"), "/creator-studio-showcase.mp4");
        // Chromium builds without H.264 (like CI's) can't play MP4, so only check playback where the browser can
        if (await v.evaluate(el => el.canPlayType('video/mp4; codecs="avc1.640028"') !== "")) {
            await v.evaluate(el => { el.preload = "auto"; el.load(); });
            await page.waitForFunction(() => document.querySelector("video.ad-video").readyState >= 1, null, { timeout: 15_000 });
            assert.ok(await v.evaluate(el => el.duration > 60), "the whole showcase loads in the panel");
        }
        if (process.env.SHOT_DIR) await page.locator(".panel", { hasText: "Advertise the Creator Studio" }).screenshot({ path: `${process.env.SHOT_DIR}/studio-ad.png` });
        await page.getByRole("button", { name: "Send the Creator Studio ad" }).click();
        await page.waitForFunction(() => /Preview sent/.test(document.body.textContent), null, { timeout: 15_000 });
        for (let i = 0; i < 50 && !dms.length; i++) await new Promise(r => setTimeout(r, 50));
        assert.equal(dms.length, 1); assert.equal(dms[0].id, "u1");
        assert.equal(dms[0].p.files[0].name, "creator-studio.mp4");
        assert.equal(dms[0].p.embeds[0].title, "Meet the Creator Studio 🎨");
        assert.deepEqual(errors, []);
    } finally { await browser.close(); await o.close(); }
});

test("Game Night Arcade: two players in one voice channel play Price Check inside the Activity", { timeout: 180_000 }, async t => {
    const browser = await launchBrowser();
    if (!browser) return t.skip("no Chromium here");
    const { createArcade } = await import("../src/arcade.js");
    const { svgToPng } = await import("../src/imgrender.js");
    const png = Buffer.from(svgToPng(`<svg xmlns="http://www.w3.org/2000/svg" width="460" height="215"><rect width="460" height="215" fill="#c2793a"/><circle cx="230" cy="107" r="70" fill="#1d2b53"/></svg>`, 460));
    const fact = (appid, name, price) => ({ v: 2, appid, name, year: "2021", genres: ["Action", "RPG"], price, recs: appid * 10, meta: 80, developer: "Studio", blurb: "x".repeat(40), shot: `https://shared.akamai.steamstatic.com/s/${appid}.jpg`, header: `https://shared.akamai.steamstatic.com/h/${appid}.jpg` });
    const FACTS = Array.from({ length: 12 }, (_, i) => fact(500 + i, ["Hades II", "Celeste", "Hollow Knight", "Portal 2", "Stardew Valley", "Terraria", "Elden Ring", "Doom Eternal", "Inside", "Limbo", "Cuphead", "Outer Wilds"][i], 1499 + i * 1000));
    let arcade;
    const o = await setup({
        extra: db => ({ arcade: (arcade = createArcade({ db, loadFacts: async id => FACTS.find(f => f.appid === id), pool: FACTS.map(f => f.appid) })),
            canIRunFetch: async () => ({ ok: true, headers: new Map([["content-type", "image/png"]]), arrayBuffer: async () => png }) }),
        restExtra: { activityLogin: async code => ({ user: code === "c-host" ? { id: "111111", username: "jacob", global_name: "Jacob", avatar: null } : { id: "222222", username: "pal", global_name: "Pal", avatar: null }, accessToken: "at-" + code }) }
    });
    try {
        // Discord frames the Activity, so the page may be framed by Discord (and only Discord)
        const pg = await o.request("/activity/", { raw: true });
        assert.equal(pg.headers.get("x-frame-options"), null);
        assert.match(pg.headers.get("content-security-policy"), /frame-ancestors https:\/\/discord\.com .*https:\/\/\*\.discordsays\.com/);
        assert.equal((await o.request("/activity/api/state?i=x")).status, 401, "no sign-in, no game");
        const fakeSdk = `export class DiscordSDK { constructor(id) { this.clientId = id; this.instanceId = "inst-1"; this.guildId = "333333"; this.channelId = "444444"; this.customId = window.__custom || null;
            this.commands = { authorize: async () => ({ code: window.__code }), authenticate: async () => ({ user: {} }) }; } async ready() {} }`;
        const open = async (code, custom = null) => {
            const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 } });
            await ctx.route("**/activity/sdk.js", r => r.fulfill({ status: 200, contentType: "text/javascript", body: fakeSdk }));
            const page = await ctx.newPage();
            await page.addInitScript(([c, cu]) => { window.__code = c; window.__custom = cu; }, [code, custom]);
            const errors = []; page.on("pageerror", e => errors.push(e.message));
            await page.goto(`${o.base}/activity/?frame_id=f1&instance_id=inst-1&platform=desktop`, { waitUntil: "load" });
            return { page, errors };
        };
        // the host came from the Price Check Quick Launch button, so that game is already picked
        const host = await open("c-host", "arcade:price");
        await host.page.locator(".tile.on", { hasText: "Price Check" }).waitFor({ timeout: 15_000 });
        const pal = await open("c-pal");
        await pal.page.getByText("Waiting for the host to start…").waitFor({ timeout: 15_000 });
        await host.page.locator("#plist li", { hasText: "Pal" }).waitFor({ timeout: 10_000 });
        assert.equal(await pal.page.locator(".tile[disabled]").count(), await host.page.locator(".tile").count(), "only the host picks");
        // bots: the host can add one to try things, and take it back out
        await host.page.getByRole("button", { name: "🤖 Add a bot" }).click();
        await pal.page.locator("#plist li", { hasText: "BOT" }).waitFor({ timeout: 5000 });
        assert.equal(await pal.page.getByRole("button", { name: "🤖 Add a bot" }).count(), 0, "only the host adds bots");
        if (process.env.SHOT_DIR) await host.page.screenshot({ path: `${process.env.SHOT_DIR}/arcade-lobby.png` });
        await host.page.locator("#plist li", { hasText: "BOT" }).locator(".kick").click();
        await host.page.locator("#plist li", { hasText: "BOT" }).waitFor({ state: "detached", timeout: 5000 });
        await host.page.locator("#start").click();
        await host.page.locator("#ans").waitFor({ timeout: 15_000 });
        await pal.page.locator("#ans").waitFor({ timeout: 15_000 });
        const right = arcade._rooms.get("inst-1").questions[0].answer;
        await host.page.locator("#ans").fill((right / 100).toFixed(2));
        await host.page.getByRole("button", { name: "Lock it in" }).click();
        await host.page.getByText(/Locked in at \$/).waitFor();
        await pal.page.locator("#plist li.done", { hasText: "Jacob" }).waitFor({ timeout: 5000 });
        if (process.env.SHOT_DIR) await pal.page.screenshot({ path: `${process.env.SHOT_DIR}/arcade-question.png` });
        await pal.page.locator("#ans").fill("1");
        await pal.page.getByRole("button", { name: "Lock it in" }).click();
        await pal.page.getByText("It launched at").waitFor({ timeout: 5000 });
        await host.page.getByText("It launched at").waitFor({ timeout: 5000 });
        assert.match(await host.page.locator(".guesses").innerText(), /Jacob[\s\S]*\+1250/);
        if (process.env.SHOT_DIR) await host.page.screenshot({ path: `${process.env.SHOT_DIR}/arcade-reveal.png` });
        // the host moves things along; the rest of the game is played out on the server's clock
        await host.page.getByRole("button", { name: "Next round →" }).click();
        await pal.page.locator("#ans").waitFor({ timeout: 5000 });
        const r = arcade._rooms.get("inst-1");
        r.idx = r.questions.length - 1; r.phase = "reveal"; r.deadline = Date.now() - 1;
        await host.page.getByText("JACOB WINS!").or(host.page.getByText("YOU WIN!")).first().waitFor({ timeout: 10_000 });
        await pal.page.getByText("JACOB WINS!").waitFor({ timeout: 10_000 });
        if (process.env.SHOT_DIR) await host.page.screenshot({ path: `${process.env.SHOT_DIR}/arcade-results.png` });
        assert.equal(o.db.arcadeTop("333333")[0].user_id, "111111", "the win counts for the server");
        assert.deepEqual([...host.errors, ...pal.errors], []);
        // opened in a normal browser, it explains how to get to it
        const plain = await (await browser.newContext()).newPage();
        await plain.goto(`${o.base}/activity/`, { waitUntil: "load" });
        await plain.getByText("This is a Discord Activity").waitFor({ timeout: 10_000 });
    } finally { await browser.close(); await o.close(); }
});
