import test from "node:test";
import assert from "node:assert/strict";
import { createFortnite, entryLink, itemPage, itemSlug, previewPage, shopSearch, slimEntry } from "../src/fortnite.js";
import { COSMO, createFnVideos, videoToken, videoUrls } from "../src/fortnitevideo.js";
import { openDb } from "../src/db.js";

// Each of these is a real fortnite.com item page, so the address formula is checked against Epic's own links.
test("item pages match fortnite.com's own addresses", () => {
    assert.equal(itemPage("AthenaCharacter", "CID_675_Athena_Commando_M_TheGoldenSkeleton", "Oro"), "https://www.fortnite.com/item-shop/outfits/oro-9aa861fa");
    assert.equal(itemPage("AthenaCharacter", "Character_SharpMagnet", "Omni-Man"), "https://www.fortnite.com/item-shop/outfits/omniman-c5b7631b");
    assert.equal(itemPage("AthenaDance", "EID_Griddles", "Get Griddy"), "https://www.fortnite.com/item-shop/emotes/get-griddy-da648865");
    assert.equal(itemPage("AthenaDance", "EID_WindmillFloss", "Windmill Floss"), "https://www.fortnite.com/item-shop/emotes/windmill-floss-3e7739c8");
    assert.equal(itemPage("AthenaBackpack", "BID_191_WinterGhoulMale", "Shadow Wings"), "https://www.fortnite.com/item-shop/back-bling/shadow-wings-135e7720");
    assert.equal(itemPage("AthenaPickaxe", "Pickaxe_RainFNCS", "FNCS Blade"), "https://www.fortnite.com/item-shop/pickaxes/fncs-blade-ffc8773f");
});

test("names turn into fortnite.com's slugs, and unknown categories fall back to a search", () => {
    assert.equal(itemSlug("Cap’n Hatsune Miku Bundle"), "capn-hatsune-miku-bundle");
    assert.equal(itemSlug("Crash Bandicoot & Spyro the Dragon Bundle"), "crash-bandicoot-spyro-the-dragon-bundle");
    assert.equal(itemSlug("Monkey D. Luffy"), "monkey-d-luffy");
    assert.equal(itemSlug("Ryū Ichimonji"), "ryu-ichimonji");
    assert.equal(itemPage("AthenaGlider", "Glider_X", "Wing"), null);
    assert.equal(shopSearch("King of the Boom Bundle", "Offer"), "https://www.fortnite.com/item-shop?assetType=Offer&title=King+of+the+Boom+Bundle");
});

test("each shop entry gets the right link: its item, the bundle search, or the jam track search", () => {
    const outfit = { offerId: "a", finalPrice: 800, brItems: [{ id: "Character_OakWeld", name: "Autumn", type: { value: "outfit", backendValue: "AthenaCharacter" } }, { id: "Backpack_x", name: "Leaf", type: { backendValue: "AthenaBackpack" } }] };
    assert.match(slimEntry(outfit).url, /^https:\/\/www\.fortnite\.com\/item-shop\/outfits\/autumn-[0-9a-f]{8}$/);
    assert.equal(entryLink({ bundle: { name: "Hail To The King Bundle" }, brItems: outfit.brItems }), "https://www.fortnite.com/item-shop?assetType=Offer&title=Hail+To+The+King+Bundle");
    assert.equal(entryLink({ tracks: [{ title: "Blinding Lights" }] }), "https://www.fortnite.com/item-shop?assetType=Jam+Track&title=Blinding+Lights");
    assert.equal(entryLink({ brItems: [{ id: "Wrap_X", name: "Shiny", type: { backendValue: "AthenaItemWrap" } }] }), "https://www.fortnite.com/item-shop?assetType=Wrap&title=Shiny");
});

test("the video comes from the lead item, or in a bundle from its emote", () => {
    const emote = { id: "EID_BrainFlame", name: "SHE DID IT AGAIN", type: { value: "emote", backendValue: "AthenaDance" } };
    assert.equal(slimEntry({ offerId: "x", brItems: [emote] }).page, "https://www.fortnite.com/item-shop/emotes/she-did-it-again-1b5f4d06");
    const bundle = { offerId: "b", bundle: { name: "Pack" }, brItems: [{ id: "Character_A", name: "A", type: { backendValue: "AthenaCharacter" } }, emote] };
    assert.equal(previewPage(bundle), "https://www.fortnite.com/item-shop/emotes/she-did-it-again-1b5f4d06");
    assert.equal(previewPage({ tracks: [{ title: "Song" }] }), null);
});

// the real data fortnite.com's item page sends, cut down to the part that matters
const PAGE_DATA = '"mediaItems",[214],"video/webm",{"_174":239},"https://cosmo.fdeb.live.use1a.on.epicgames.com/v1/item/9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0/webm-sm","(min-width: 416px)"';
const PAGE = "https://www.fortnite.com/item-shop/emotes/she-did-it-again-1b5f4d06";

test("Epic's video id is read from the item page, kept, and served as Epic's own links", async () => {
    assert.equal(videoToken(PAGE_DATA), "9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0");
    assert.equal(videoToken("nothing here"), null);
    assert.equal(videoUrls("abc").md, COSMO + "abc/webm-md");
    const db = openDb(":memory:"), calls = [];
    const v = createFnVideos({ store: db, gapMs: 0, fetchImpl: async (u, o) => { calls.push([u, o.headers["User-Agent"]]); return { ok: true, status: 200, text: async () => PAGE_DATA }; } });
    v.want([PAGE, "https://evil.example/x", PAGE]);
    await v.pump(); await new Promise(r => setTimeout(r, 10));
    assert.equal(calls.length, 1, "one look per page, and only fortnite.com item pages");
    assert.equal(calls[0][0], PAGE + ".data"); assert.match(calls[0][1], /SteamValueChecker/, "says who it is");
    assert.equal(v.get(PAGE), "9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0");
    const again = createFnVideos({ store: db, fetchImpl: async () => { throw new Error("should not fetch"); } });
    assert.equal(await again.lookup(PAGE), "9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0", "remembered across restarts");
});

test("a refusal from fortnite.com pauses lookups for hours instead of retrying", async () => {
    let t = 0, n = 0;
    const v = createFnVideos({ now: () => t, gapMs: 0, fetchImpl: async () => { n++; return { ok: false, status: 403, text: async () => "Just a moment..." }; } });
    v.want([PAGE, PAGE.replace("1b5f4d06", "00000000")]);
    await new Promise(r => setTimeout(r, 10));
    assert.equal(n, 1, "stops at the first refusal"); assert.equal(v.status().blocked, true);
    assert.equal(await v.lookup(PAGE), null); assert.equal(n, 1);
    t += 7 * 3600_000; await v.lookup(PAGE); assert.equal(n, 2, "tries again after the pause");
});

test("the shop hands out Epic's video links once they're known", async () => {
    const entries = [{ offerId: "x", finalPrice: 500, layout: { name: "Max Vibes" }, brItems: [{ id: "EID_BrainFlame", name: "SHE DID IT AGAIN", type: { value: "emote", backendValue: "AthenaDance" } }] }];
    const fetchImpl = async u => (String(u).includes("fortnite-api") ? { ok: true, status: 200, json: async () => ({ data: { entries } }) } : { ok: true, status: 200, text: async () => PAGE_DATA });
    const videos = createFnVideos({ gapMs: 0, fetchImpl });
    const fn = createFortnite({ fetchImpl, videos });
    assert.equal((await fn.shop()).sections[0].entries[0].preview, null, "not known on the very first load");
    await new Promise(r => setTimeout(r, 10));
    const e = (await fn.shop()).sections[0].entries[0];
    assert.equal(e.preview.sm, COSMO + "9g6pENdYYkPaE1kIW5HNGkzNsCuEydC2Kn9IBP29Dc0/webm-sm");
    assert.ok(!JSON.stringify(e).includes("youtube"));
});

test("the owner can hand in a video link by hand: it's checked with Epic first, and 'no video' is remembered too", async () => {
    const db = openDb(":memory:");
    const page = "https://www.fortnite.com/item-shop/emotes/get-griddy-da648865", page2 = "https://www.fortnite.com/item-shop/outfits/oro-9aa861fa";
    const good = "A".repeat(43), bad = "B".repeat(43), asked = [];
    const fetchImpl = async (u, init) => {
        asked.push([String(u), init?.method ?? "GET"]);
        if (String(u).endsWith(".data")) return { ok: false, status: 403, text: async () => "" }; // fortnite.com turns the server away
        return { ok: String(u).includes(good), headers: new Map([["content-type", "video/webm"]]) };
    };
    const v = createFnVideos({ store: db, fetchImpl, gapMs: 0, sleep: async () => {} });
    v.want([page, page2]);
    await new Promise(r => setTimeout(r, 10));
    assert.deepEqual(v.wanted().sort(), [page, page2].sort(), "both wait for a video while the server is shut out");
    assert.equal(await v.put([{ page, token: bad }]), 0, "a link Epic doesn't serve is not kept");
    assert.equal(v.get(page), null);
    assert.equal(await v.put([{ page, token: good }, { page: "https://evil.example/x", token: good }, { page: page2, token: null }]), 1);
    assert.equal(v.get(page), good);
    assert.deepEqual(v.wanted(), [], "both left the waiting list");
    assert.ok(asked.some(([u, m]) => u === COSMO + good + "/webm-sm" && m === "HEAD"), "checked with a quick HEAD request");
});

test("shop entries and items carry their official showcase video id when fortnite-api.com has one", () => {
    const e = slimEntry({ offerId: "o1", finalPrice: 800, regularPrice: 800, brItems: [{ id: "EID_X", name: "Get Griddy", type: { value: "emote", backendValue: "AthenaDance" }, rarity: { value: "rare" }, images: { icon: "https://fortnite-api.com/i.png" }, showcaseVideo: "fpBlzmTLmaE" }] });
    assert.equal(e.showcase, "fpBlzmTLmaE");
    const none = slimEntry({ offerId: "o2", finalPrice: 800, regularPrice: 800, brItems: [{ id: "EID_Y", name: "Y", type: { value: "emote", backendValue: "AthenaDance" }, rarity: { value: "rare" }, images: { icon: "https://fortnite-api.com/i.png" }, showcaseVideo: "<script>" }] });
    assert.equal(none.showcase, null, "anything that isn't a YouTube id is dropped");
});
