import test from "node:test";
import assert from "node:assert/strict";
import { createArcade, nameMatches, buildQuestions, normName, GAMES, REVEAL_MS } from "../src/arcade.js";
import { arcadeMenu } from "../src/arcadebot.js";
import { openDb } from "../src/db.js";

const fact = (appid, name, price, recs, meta) => ({ v: 2, appid, name, year: String(1995 + (appid % 30)), genres: ["Action"], price, recs, meta, developer: "Dev " + appid, blurb: "x".repeat(40), shot: `https://shared.akamai.steamstatic.com/s/${appid}.jpg`, header: `https://shared.akamai.steamstatic.com/h/${appid}.jpg` });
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
    assert.match(v.question.hint.year, /^\d{4}$/, "the year shows once the picture starts to clear");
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

test("the /together arcade menu names every game, has a launch button for each across its groups, and stays inside Discord's limits", () => {
    const m = arcadeMenu({ publicUrl: "https://svc.test/" });
    const pick = m.components[0].components[0];
    assert.equal(pick.type, 3); assert.equal(pick.custom_id, "arcadegroup"); assert.ok(pick.options.length <= 25);
    const pages = pick.options.map(o => arcadeMenu({ publicUrl: "https://svc.test/", group: o.value }));
    assert.match(m.embeds[0].title, /Game Night Arcade/);
    const all = pages.flatMap(p => p.components.slice(1).flatMap(r => r.components));
    assert.equal(all.length, Object.keys(GAMES).length);
    for (const p of pages) {
        assert.ok(p.components.length <= 5 && p.components.every(r => r.components.length <= 5));
        assert.ok(JSON.stringify(p.embeds[0]).length < 6000 && p.embeds[0].fields.length <= 25 && p.embeds[0].fields.every(f => f.value.length <= 1024));
        for (const g of Object.values(GAMES)) assert.ok(JSON.stringify(p.embeds[0]).includes(g.name), g.name);
    }
    assert.ok(all.every(b => b.style === 3 && b.custom_id === "arcade:" + Object.keys(GAMES).find(k => GAMES[k].name === b.label)));
    assert.ok(m.embeds[0].fields.every(f => f.value.length <= 1024));
    assert.ok(all.every(b => (b.emoji.id ? /^\d{17,20}$/.test(b.emoji.id) && /^arcade_\w+$/.test(b.emoji.name) : b.emoji.name && b.emoji.name !== "🎮")), "every game has an emoji of its own");
    assert.ok(JSON.stringify(m.embeds[0]).length < 6000 && m.embeds[0].fields.length <= 25);
    assert.match(m.embeds[0].fields.find(f => f.name.includes("Share")).value, /discord\.com\/activities\/\d+\?link_id=/);
    assert.equal(m.embeds[0].thumbnail.url, "https://svc.test/logo.png");
});

test("bots fill in so one person can play: they answer on their own, never draw, and never count on the leaderboard", async () => {
    const { a, db, adv } = setup();
    a.join({ instance: "b1", guildId: "g9", user: u("solo", "Solo") });
    a.control({ instance: "b1", userId: "solo", action: "addbot" });
    assert.throws(() => a.control({ instance: "b1", userId: "nope", action: "addbot" }), /Only the host/);
    void a.control({ instance: "b1", userId: "solo", action: "addbot" });
    const v = a.state({ instance: "b1", userId: "solo" });
    assert.equal(v.players.filter(p => p.bot).length, 2);
    for (let i = 0; i < 6; i++) { try { a.control({ instance: "b1", userId: "solo", action: "addbot" }); } catch (e) { assert.match(e.message, /Up to 5 bots/); } }
    assert.equal(a.state({ instance: "b1", userId: "solo" }).players.filter(p => p.bot).length, 5);
    await a.start({ instance: "b1", userId: "solo", game: "quick", rounds: 5 });
    assert.throws(() => a.control({ instance: "b1", userId: "solo", action: "addbot" }), /between games/);
    adv(9000); // long enough for every bot's moment to come
    const mid = a.state({ instance: "b1", userId: "solo" });
    assert.equal(mid.players.filter(p => p.bot && p.answered).length, 5, "every bot answered");
    // play it out; the bots go quiet after, and only the person is saved
    for (let i = 0; i < 12; i++) { adv(10_000); a.state({ instance: "b1", userId: "solo" }); }
    assert.equal(a.state({ instance: "b1", userId: "solo" }).phase, "results");
    assert.deepEqual(db.arcadeTop("g9").map(r => r.user_id), ["solo"]);
    // Sketch It with one person and bots: the person draws every time, the bots guess
    a.control({ instance: "b1", userId: "solo", action: "lobby" });
    await a.start({ instance: "b1", userId: "solo", game: "sketch", rounds: 5 });
    const r = a._rooms.get("b1");
    assert.equal(r.questions[r.idx].drawer, "solo");
    assert.ok(a.state({ instance: "b1", userId: "solo" }).question.word, "the artist sees the word");
});

test("the new games: year and score guesses, four-answer rounds, Timeline, Zoom Out and Sketch It drawing", async () => {
    const { a, adv } = setup();
    a.join({ instance: "n", user: u("a") }); a.join({ instance: "n", user: u("b") });
    const room = () => a._rooms.get("n"), q = () => room().questions[room().idx];
    const play = async game => { a.control({ instance: "n", userId: "a", action: "lobby" }); await a.start({ instance: "n", userId: "a", game, rounds: 5 }); return q(); };
    let x = await play("year");
    a.answer({ instance: "n", userId: "a", value: x.answer }); let r = a.answer({ instance: "n", userId: "b", value: x.answer - 2 });
    assert.deepEqual(r.view.players.map(p => [p.id, p.gained]).sort(), [["a", 1250], ["b", 700]]);
    x = await play("meta");
    assert.throws(() => a.answer({ instance: "n", userId: "a", value: 140 }), /0 to 100/);
    x = await play("blurb");
    assert.equal(x.choices.length, 4); assert.ok(!x.text.includes(x.choices[x.answer].split(":")[0]) || x.choices[x.answer].length < 3, "the name is blanked out");
    const v = a.state({ instance: "n", userId: "a" });
    assert.equal(v.question.answer, undefined); assert.equal(v.question.choices.length, 4);
    a.answer({ instance: "n", userId: "a", value: x.answer }); r = a.answer({ instance: "n", userId: "b", value: (x.answer + 1) % 4 });
    assert.equal(r.view.question.answer, x.answer);
    assert.ok(r.view.players.find(p => p.id === "a").gained >= 500); assert.equal(r.view.players.find(p => p.id === "b").gained, 0);
    x = await play("timeline");
    assert.equal(x.games.length, 4); assert.equal(a.state({ instance: "n", userId: "a" }).question.games[0].year, undefined, "years stay hidden");
    assert.throws(() => a.answer({ instance: "n", userId: "a", value: [0, 0, 1, 2] }), /all four/);
    a.answer({ instance: "n", userId: "a", value: x.answer }); r = a.answer({ instance: "n", userId: "b", value: [...x.answer].reverse() });
    assert.ok(r.view.players.find(p => p.id === "a").gained >= 1000);
    x = await play("zoom");
    assert.ok(x.focus.x >= 20 && x.focus.x <= 80);
    // Sketch It: only the artist draws, guessers get the strokes they're missing, and a clear sends everything again
    x = await play("sketch");
    const artist = x.drawer, guesser = artist === "a" ? "b" : "a";
    assert.throws(() => a.draw({ instance: "n", userId: guesser, strokes: [] }), /not your turn/);
    assert.equal(a.state({ instance: "n", userId: guesser }).question.word, null, "guessers don't see the word");
    a.draw({ instance: "n", userId: artist, strokes: [{ c: "#ff0000", w: 10, p: [1, 2, 3, 4] }, { c: "javascript:x", w: 999, p: [5, 6, 7, 8, 9, 10] }] });
    let gv = a.state({ instance: "n", userId: guesser, since: 0, gen: -1 }).question;
    assert.equal(gv.strokes.length, 2); assert.equal(gv.strokes[1].c, "#ffffff"); assert.equal(gv.strokes[1].w, 10);
    a.draw({ instance: "n", userId: artist, strokes: [{ c: "#00ff00", w: 4, p: [0, 0, 9, 9] }] });
    gv = a.state({ instance: "n", userId: guesser, since: 2, gen: gv.gen }).question;
    assert.equal(gv.from, 2); assert.equal(gv.strokes.length, 1);
    const g0 = gv.gen; a.draw({ instance: "n", userId: artist, action: "clear" });
    gv = a.state({ instance: "n", userId: guesser, since: 3, gen: g0 }).question;
    assert.equal(gv.from, 0); assert.equal(gv.total, 0);
    assert.throws(() => a.answer({ instance: "n", userId: artist, value: x.answer }), /You're the one drawing/);
    r = a.answer({ instance: "n", userId: guesser, value: x.answer });
    assert.equal(r.view.phase, "reveal");
    assert.equal(r.view.players.find(p => p.id === artist).gained, 150, "the artist scores for each right guess");
    adv(1);
});

test("rewards: XP and levels for playing, server XP where levels are on, and prizes for the weekly top scorer or the first to N wins", async () => {
    const { createArcadeRewards, nextMonday, xpFor } = await import("../src/arcadeprizes.js");
    let t = Date.UTC(2026, 11, 9, 15); // a Wednesday
    const db = openDb(":memory:");
    const vault = { encrypt: s => "enc:" + s, decrypt: s => s.slice(4) };
    const dms = [], sxp = [];
    const R = createArcadeRewards({ db, vault, dm: async (id, p) => { dms.push([id, p.embeds[0].description]); }, publicUrl: "https://svc.test", guildName: () => "Game Junkies", now: () => t, serverXp: (g, u, n) => sxp.push([g, u, n]) });
    assert.equal(xpFor({ score: 4000, won: true, firstToday: true }), 30 + 100 + 80 + 50);
    assert.equal(new Date(nextMonday(t)).toISOString(), "2026-12-14T00:00:00.000Z");
    assert.throws(() => R.add({ guildId: "g", by: "m", title: "", rule: "weekly" }), /Say what the prize is/);
    assert.throws(() => R.add({ guildId: "g", by: "m", title: "Hades II", rule: "wins", target: 0 }), /1 to 100/);
    const weekly = R.add({ guildId: "g", by: "m", title: "Hades II", key: "AAAA-BBBB", rule: "weekly" });
    R.add({ guildId: "g", by: "m", title: "Celeste", key: "CCCC", rule: "wins", target: 2 });
    assert.equal(db.arcadePrize(weekly).enc, "enc:AAAA-BBBB", "keys are stored encrypted");
    assert.deepEqual(R.showcase("g").map(p => p.title).sort(), ["Celeste", "Hades II"]);
    const game = (a, b) => R.onFinish({ guildId: "g", game: "price", ranked: [{ id: "u1", name: "Jacob", score: a }, { id: "u2", name: "Pal", score: b }, { id: "bot:byte", name: "Byte", score: 9999, bot: true }].sort((x, y) => y.score - x.score) });
    // a bot on top means no person "won"
    let r = game(3000, 1000);
    assert.equal(r.players.u1.xp, 30 + 75 + 0 + 50); assert.equal(r.players["bot:byte"], undefined);
    assert.deepEqual(sxp[0], ["g", "u1", Math.round(r.players.u1.xp / 2)]);
    t += 3600_000; r = game(3000, 1000); // same day: no first-game bonus
    assert.equal(r.players.u1.firstToday, false);
    // with the bot gone, Jacob wins twice and takes the "first to 2 wins" prize
    const game2 = () => R.onFinish({ guildId: "g", game: "price", ranked: [{ id: "u1", name: "Jacob", score: 3000 }, { id: "u2", name: "Pal", score: 1000 }] });
    t += 60_000; assert.deepEqual(game2().prizes, []);
    t += 60_000; r = game2();
    assert.deepEqual(r.prizes.map(p => [p.title, p.winner]), [["Celeste", "Jacob"]]);
    await new Promise(x => setTimeout(x, 5));
    assert.equal(dms[0][0], "u1"); assert.match(dms[0][1], /Celeste.*Game Junkies.*2 Arcade wins/);
    assert.throws(() => R.reveal("u2", r.prizes[0].id), /isn't yours/);
    assert.equal(R.reveal("u1", r.prizes[0].id).key, "CCCC");
    assert.equal(R.mine("u1")[0].claimed, true);
    // the week ends: the top scorer that week gets Hades II
    t = nextMonday(t) + 1000; R.tick();
    assert.equal(db.arcadePrize(weekly).winner_id, "u1");
    assert.ok(R.level("u1").level >= 1 && R.level("u1").xp > 500);
    // only a prize nobody won can be taken down
    assert.throws(() => R.remove("g", weekly), /nobody has won/);
});

test("finishing an Arcade game hands out XP through the rewards hook", async () => {
    const { createArcadeRewards } = await import("../src/arcadeprizes.js");
    let t = 1_000_000; const db = openDb(":memory:");
    const rewards = createArcadeRewards({ db, now: () => t });
    const a = createArcade({ db, rewards, loadFacts: async id => FACTS.find(f => f.appid === id) ?? null, pool: FACTS.map(f => f.appid), now: () => t });
    a.join({ instance: "x", guildId: "g", user: u("me", "Me") });
    a.control({ instance: "x", userId: "me", action: "addbot" });
    await a.start({ instance: "x", userId: "me", game: "hilo", rounds: 5 });
    for (let i = 0; i < 12; i++) { t += 15_000; a.state({ instance: "x", userId: "me" }); }
    const v = a.state({ instance: "x", userId: "me" });
    assert.equal(v.phase, "results"); assert.ok(v.results.mine.xp >= 80); assert.ok(v.level.xp >= 80);
});

test("Texas Hold'em runs as a table game in the Arcade: bots, moves, ending it, and results by chips", async () => {
    const { a } = setup();
    a.join({ instance: "p", guildId: "g", user: u("me", "Me") });
    a.join({ instance: "solo", guildId: "g", user: u("me", "Me") });
    for (const [game, seats] of [["poker", 4], ["connect4", 2], ["pool8", 2]]) { const s = await a.start({ instance: "solo", userId: "me", game }); assert.equal(s.phase, "table"); assert.equal(s.players.length, seats, "bots take the empty seats"); a.control({ instance: "solo", userId: "me", action: "end" }); for (const b of s.players.filter(x => x.bot)) if (game === "poker") a.control({ instance: "solo", userId: "me", action: "removebot", game: b.id }); }
    a.control({ instance: "p", userId: "me", action: "addbot" }); a.control({ instance: "p", userId: "me", action: "addbot" });
    let v = await a.start({ instance: "p", userId: "me", game: "poker" });
    assert.equal(v.phase, "table"); assert.equal(v.table.seats.length, 3);
    assert.throws(() => a.move({ instance: "p", userId: "me", move: { type: "check" } }), /not your turn|bet to call/);
    assert.throws(() => a.control({ instance: "p", userId: "me", action: "addbot" }), /between games/);
    v = a.control({ instance: "p", userId: "me", action: "end" });
    assert.equal(v.phase, "results"); assert.equal(v.results.ranked.length, 3);
    assert.ok(v.results.ranked.every(p => Number.isFinite(p.score)));
});
