import test from "node:test";
import assert from "node:assert/strict";
import { cleanDesign, designPayload } from "../src/embedpub.js";

test("a design becomes a clean Discord message", () => {
    const d = cleanDesign({ title: "  Rules ", description: "Be **kind**", color: "3ddc97", image: "https://x.example/a.png", footer: "hi", timestamp: true,
        fields: [{ name: "A", value: "1", inline: true }, { name: "", value: "" }], buttons: [{ label: "Site", url: "https://svc.example" }, { label: "", url: "" }] });
    assert.equal(d.title, "Rules"); assert.equal(d.color, "#3ddc97"); assert.equal(d.fields.length, 1, "empty fields dropped"); assert.equal(d.buttons.length, 1);
    const p = designPayload(d, Date.UTC(2026, 0, 1));
    assert.equal(p.embeds[0].color, 0x3ddc97); assert.equal(p.embeds[0].image.url, "https://x.example/a.png"); assert.equal(p.embeds[0].timestamp, "2026-01-01T00:00:00.000Z");
    assert.deepEqual(p.components[0].components[0], { type: 2, style: 5, label: "Site", url: "https://svc.example/" });
    assert.deepEqual(p.allowed_mentions, { parse: [] }, "no pings unless asked");
    assert.deepEqual(designPayload(cleanDesign({ content: "<@&1> new rules", title: "x", pings: true })).allowed_mentions, { parse: ["roles", "users"] }, "and never @everyone");
});

test("bad designs are explained", () => {
    assert.throws(() => cleanDesign({}), /Add a title/);
    assert.throws(() => cleanDesign({ title: "x", image: "javascript:alert(1)" }), /has to start with https/);
    assert.throws(() => cleanDesign({ title: "x", image: "not a link" }), /isn't a web address/);
    assert.throws(() => cleanDesign({ title: "x", buttons: [{ label: "Go" }] }), /needs both a label and a link/);
    assert.throws(() => cleanDesign({ title: "x", description: "a".repeat(4000), fields: Array.from({ length: 3 }, () => ({ name: "n", value: "v".repeat(1000) })) }), /Discord allows 6,000/);
    assert.equal(cleanDesign({ title: "x", color: "nope" }).color, "#5865f2", "an odd color falls back to Discord blurple");
    assert.equal(cleanDesign({ content: "just text" }).content, "just text", "plain text with no embed is fine");
});
