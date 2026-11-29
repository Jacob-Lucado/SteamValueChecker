import test from "node:test";
import assert from "node:assert/strict";
import { entryLink, itemPage, itemSlug, shopSearch, slimEntry } from "../src/fortnite.js";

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

test("shop entries and cosmetics carry Epic's showcase video, preferring an emote in a bundle", () => {
    const emote = { id: "EID_BrainFlame", name: "SHE DID IT AGAIN", showcaseVideo: "AtBjfhAEX34", type: { value: "emote", backendValue: "AthenaDance" } };
    assert.equal(slimEntry({ offerId: "x", brItems: [emote] }).preview, "AtBjfhAEX34");
    const bundle = { offerId: "b", bundle: { name: "Pack" }, brItems: [{ id: "Character_A", name: "A", type: { backendValue: "AthenaCharacter" } }, emote] };
    assert.equal(slimEntry(bundle).preview, "AtBjfhAEX34");
    assert.equal(slimEntry({ offerId: "z", brItems: [{ ...emote, showcaseVideo: "<script>" }] }).preview, null, "only real YouTube ids");
});
