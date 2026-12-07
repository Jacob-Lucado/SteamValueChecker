import test from "node:test";
import assert from "node:assert/strict";
import { createArcade, nameMatches, buildQuestions, normName, GAMES, REVEAL_MS } from "../src/arcade.js";
import { arcadeMenu } from "../src/arcadebot.js";
import { openDb } from "../src/db.js";

const fact = (appid, name, price, recs, meta) => ({ v: 2, appid, name, year: "2020", genres: ["Action"], price, recs, meta, developer: "Dev " + appid, blurb: "x".repeat(40), shot: `https://shared.akamai.steamstatic.com/s/${appid}.jpg`, header: `https://shared.akamai.steamstatic.com/h/${appid}.jpg` });
const FACTS = Array.from({ length: 30 }, (_, i) => fact(100 + i, `Game ${String.fromCharCode(65 + (i % 26))}${i}`, 999 + i * 500, 1000 * (i + 1) ** 2, 60 + i));
const setup = () => {
    let t = 1_000_000;
    const db = openDb(":memory:");
    const a = createArcade({ db, loadFacts: async id => FACTS.find(f => f.appid === id) ?? null, pool: FACTS.map(f => f.appid), now: () => t, rand: () => 0.42 });
    return { a, db, adv: ms => { t += ms; }, now: () => t };
};
const u = (id, name = id) => ({ id, name, avatar: null });

test("names match the way people type them", () => {
    assert.ok(nameMatches("hades 2", "Hades II"));
    assert.ok(nameMatches("Portal 2", "Portal 2: The Lab"));
    assert.ok(nameMatches("cyberpunk 2O77", "Cyberpunk 2077"), "one slip is fine on a long name");
    assert.ok(nameMatches("the witcher 3 wild hunt", "The Witcher® 3: Wild Hunt"));
    assert.ok(!nameMatches("hades", "Hades II"));
    assert.ok(!nameMatches("x", "X"));
    assert.equal(normName("Baldur’s Gate 3"), "baldurs gate 3");
});

test("each game builds its questions from Steam facts, and skips games that can't be used", () => {
    const facts = [...FACTS.slice(0, 6), { ...fact(9, "Free One", 0, 10, 50), shot: null }];
    const price = buildQuestions("price", facts, 5, () => 0.3);
    assert.equal(price.length, 5); assert.ok(price.every(q => q.answer >= 299), "free games aren't priced");
    const guess = buildQuestions("guess", facts, 10, () => 0.3);
    assert.ok(guess.every(q => q.shot && q.answer !== "Free One"), "no screenshot, no question");
    const hilo = buildQuestions("hilo", FACTS, 5, Math.random);
    assert.equal(hilo.length, 5);
    for (const q of hilo) assert.ok(["h", "l"].includes(q.answer) && q.a.value && q.bValue);
});

test("a Price Check game: the host starts it, answers stay hidden, the closest guess wins, scores are saved", async () => {
    const { a, db, adv } = setup();
    a.join({ instance: "i1", guildId: "g1", user: u("host", "Hostie") });
    const v2 = a.join({ instance: "i1", guildId: "g1", user: u("p2", "Pal") });
    assert.equal(v2.isHost, false);
    await assert.rejects(a.start({ instance: "i1", userId: "p2", game: "price", rounds: 5 }), /Only the host/);
    let v = await a.start({ instance: "i1", userId: "host", game: "price", rounds: 5 });
    assert.equal(v.phase, "question"); assert.equal(v.total, 5);
    assert.equal(v.question.answer, undefined, "the price isn't sent before the reveal");
    const right = a._rooms.get("i1").questions[0].answer;
    a.answer({ instance: "i1", userId: "host", value: (right / 100).toFixed(2) });
    v = a.state({ instance: "i1", userId: "p2" });
    assert.equal(v.players.find(p => p.id === "host").answered, true);
    assert.equal(v.players.find(p => p.id === "host").answer, undefined, "nobody sees a guess until the reveal");
    const r = a.answer({ instance: "i1", userId: "p2", value: String(right / 100 * 3) });
    assert.equal(r.view.phase, "reveal", "everyone answered, so it reveals right away");
    const host = r.view.players.find(p => p.id === "host"), pal = r.view.players.find(p => p.id === "p2");
    assert.equal(host.gained, 1250, "spot on: full points plus the closest bonus");
    assert.equal(pal.gained, 0);
    assert.match(r.view.question.answer, /^\$\d+\.\d\d$/);
    // the rest of the rounds run out by themselves
    const both = () => { a.state({ instance: "i1", userId: "host" }); a.state({ instance: "i1", userId: "p2" }); };
        for (let i = 0; i < 4; i++) { adv(REVEAL_MS + 10); both(); adv(GAMES.price.seconds * 1000 + 10); both(); }
    adv(REVEAL_MS + 10); a.state({ instance: "i1", userId: "p2" });
    v = a.state({ instance: "i1", userId: "host" });
    assert.equal(v.phase, "results");
    assert.equal(v.results.ranked[0].id, "host");
    const top = db.arcadeTop("g1");
    assert.equal(top[0].user_id, "host"); assert.equal(top[0].wins, 1); assert.equal(top[1].wins, 0);
    // back to the lobby resets the scores
    v = a.control({ instance: "i1", userId: "host", action: "lobby" });
    assert.equal(v.phase, "lobby"); assert.ok(v.players.every(p => p.score === 0));
});

test("Higher or Lower pays for being right and fast; Name That Game takes close spellings and gives hints over time", async () => {
    const { a, adv } = setup();
    a.join({ instance: "i2", user: u("a") }); a.join({ instance: "i2", user: u("b") });
    await a.start({ instance: "i2", userId: "a", game: "hilo", rounds: 5 });
    const q = a._rooms.get("i2").questions[0];
    assert.throws(() => a.answer({ instance: "i2", userId: "a", value: "sideways" }), /higher or lower/);
    a.answer({ instance: "i2", userId: "a", value: q.answer });
    adv(6000);
    const r = a.answer({ instance: "i2", userId: "b", value: q.answer });
    const ga = r.view.players.find(p => p.id === "a").gained, gb = r.view.players.find(p => p.id === "b").gained;
    assert.equal(ga, 1000); assert.ok(gb > 500 && gb < ga, "right but slower scores less");

    const { a: g, adv: go } = setup();
    g.join({ instance: "i3", user: u("a") }); g.join({ instance: "i3", user: u("b") });
    let v = await g.start({ instance: "i3", userId: "a", game: "guess", rounds: 5 });
    assert.equal(v.question.hint.year, null, "no hints at first");
    const name = g._rooms.get("i3").questions[0].answer;
    assert.equal(g.answer({ instance: "i3", userId: "a", value: "nope nope" }).result, "wrong");
    go(10_000);
    v = g.state({ instance: "i3", userId: "b" });
    assert.equal(v.question.hint.year, "2020", "the year shows once the picture starts to clear");
    assert.equal(v.question.hint.dev, null);
    const right = g.answer({ instance: "i3", userId: "b", value: name.toLowerCase() });
    assert.equal(right.result, "right"); assert.ok(right.view.you.gained > 500, "fast and first");
    assert.equal(g.answer({ instance: "i3", userId: "b", value: name }).result, "already");
});

test("players who close the Activity drop out, and the host role moves on", () => {
    const { a, adv } = setup();
    a.join({ instance: "i4", user: u("a") }); a.join({ instance: "i4", user: u("b") });
    adv(20_000); a.state({ instance: "i4", userId: "b" });
    adv(10_000);
    const v = a.state({ instance: "i4", userId: "b" });
    assert.deepEqual(v.players.map(p => p.id), ["b"]); assert.equal(v.isHost, true);
    assert.throws(() => a.state({ instance: "nope", userId: "b" }), /closed/);
});

test("the /together arcade menu lists the games with a Quick Launch button for each", () => {
    const m = arcadeMenu({ publicUrl: "https://svc.test/" });
    assert.match(m.embeds[0].title, /Game Night Arcade/);
    assert.deepEqual(m.components[0].components.map(b => b.custom_id), ["arcade:price", "arcade:hilo", "arcade:guess"]);
    assert.ok(m.components[0].components.every(b => b.style === 3 && /^Quick Launch /.test(b.label)));
    assert.equal(m.embeds[0].thumbnail.url, "https://svc.test/logo.png");
});
