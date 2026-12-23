import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createVault } from "../src/vault.js";
import { createRuntimeCfg } from "../src/runtimecfg.js";
import { createAiChat } from "../src/aichat.js";
import { createSupportAi } from "../src/supportai.js";
import { createBotKey } from "../src/botkey.js";
import { FAQ, faqNear } from "../src/faq.js";

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const GOOD_KEY = "gsk_" + "a1".repeat(20);

test("the owner's own key is checked, stored encrypted and used right away", async () => {
    const db = openDb(":memory:"), rt = createRuntimeCfg(db, {}), vault = createVault("a".repeat(64)), calls = [];
    const fetchFn = async (url, i) => {
        const auth = i.headers.authorization ?? i.headers["x-api-key"] ?? ""; calls.push([url, i.body ? JSON.parse(i.body) : null]);
        if (!auth.includes(GOOD_KEY)) return json({ error: { message: "Invalid API Key" } }, 401);
        if (url.endsWith("/models")) return json({ data: [{ id: "whisper-large-v3" }, { id: "openai/gpt-oss-120b" }, { id: "llama-3.3-70b-versatile" }] });
        return json({ choices: [{ message: { content: "Run `/alerts why`." } }], usage: {} });
    };
    let bot; const ai = createAiChat({ db, key: () => bot.key(), rt, fetchFn }); bot = createBotKey({ db, vault, envKey: "sk-ant-" + "x".repeat(40), rt, check: (k, o) => ai.checkKey(k, o), fetchFn });
    const help = createSupportAi({ db, key: () => bot.key(), rt, list: () => FAQ, fetchFn });
    const ask = () => help.answer({ who: "a", messages: [{ role: "user", body: "no alert for a sale" }] });
    assert.equal(await ask(), null); assert.equal(help.badKey, true); // the old key is refused
    await assert.rejects(bot.save({ provider: "groq", value: "gsk_" + "b2".repeat(20) }), /didn't accept/);
    const r = await bot.save({ provider: "groq", value: ` ${GOOD_KEY} ` });
    assert.equal(r.model, "llama-3.3-70b-versatile"); assert.equal(r.last4, GOOD_KEY.slice(-4)); assert.ok(!JSON.stringify(r).includes(GOOD_KEY)); assert.ok(!db.getMeta("botai:key").includes(GOOD_KEY));
    assert.equal(help.badKey, false); assert.equal((await ask()).text, "Run `/alerts why`."); assert.match(calls.at(-1)[0], /groq/); assert.ok(JSON.stringify(calls.at(-1)[1]).length < 14000);
    assert.equal(createBotKey({ db, vault, rt, check: null }).key(), GOOD_KEY); // still there after a restart
    bot.clear(); assert.ok(bot.key().startsWith("sk-ant-")); assert.equal(rt.get("ai_provider"), "anthropic");
});

test("the AI gets the answers that fit the question, or all of them", () => {
    assert.ok(faqNear("why did I not get an alert", FAQ).some(f => f.id === "no-alert")); assert.equal(faqNear("¿por qué?", FAQ).length, FAQ.length);
});
