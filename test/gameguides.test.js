import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createGuides, rankOf } from "../src/gameguides.js";

const GAME = { id: "018d937f-0000-7000-8000-000000000001", title: "Hades II", appid: 1145350 };
const body = "## First runs\n- Pick the staff\n- Don't skip the hex\n\nThat's most of what you need to get going in the first few hours.";
function harness() {
    const db = openDb(":memory:");
    let t = 1_000_000;
    const g = createGuides({ db, now: () => t, findGame: async text => (/hades/i.test(text) ? GAME : null) });
    return { db, g, tick: ms => { t += ms; } };
}

test("writing a guide finds the game and checks the basics", async () => {
    const { g, db } = harness();
    const w = await g.write("u1", { game: "hades 2", title: "  Beginner   tips ", body });
    assert.equal(w.game_id, GAME.id); assert.equal(w.game_title, "Hades II"); assert.equal(w.title, "Beginner tips");
    await assert.rejects(g.write("u1", { game: "nonexistent", title: "Some tips here", body }), /couldn't find that game/);
    await assert.rejects(g.write("u1", { game: GAME, title: "Hi", body }), /title that says/);
    await assert.rejects(g.write("u1", { game: GAME, title: "Real title", body: "too short" }), /at least 80/);
    assert.equal(db.findGuides({ gameId: GAME.id }).length, 1);
});

test("upvotes: one per person, not your own, and they build the writer's rank", async () => {
    const { g, db } = harness();
    const w = await g.write("writer", { game: GAME, title: "Boss guide: Hecate", body });
    assert.throws(() => g.vote("writer", w.id), /your own guide/);
    assert.deepEqual(g.vote("fan1", w.id), { voted: true, votes: 1 });
    assert.deepEqual(g.vote("fan1", w.id), { voted: false, votes: 0 }, "a second press takes it back");
    for (let n = 0; n < 12; n++) g.vote("fan" + n, w.id);
    assert.equal(g.rep("writer").rep, 12); assert.equal(g.rep("writer").rank.name, "Helpful");
    assert.equal(rankOf(0).name, "Writer"); assert.equal(rankOf(50).name, "Trusted writer"); assert.equal(rankOf(500).name, "Legend");
    assert.equal(db.topWriters()[0].author_id, "writer");
    db.forgetGuideUser("fan0");
    assert.equal(db.getGuide(w.id).votes, 11, "a forgotten voter's vote goes too");
});

test("only the writer (or the owner) edits or deletes; five a day", async () => {
    const { g, db, tick } = harness();
    const w = await g.write("u1", { game: GAME, title: "Builds that work", body });
    await assert.rejects(g.edit("u2", w.id, { title: "Hijacked title", body }), /isn't yours/);
    const e = await g.edit("u1", w.id, { title: "Builds that work in 1.0", body });
    assert.equal(e.title, "Builds that work in 1.0"); assert.equal(e.game_id, GAME.id, "the game stays when not changed");
    assert.throws(() => g.remove("u2", w.id), /isn't yours/);
    g.remove("owner", w.id, { owner: true });
    assert.equal(db.getGuide(w.id), null);
    for (let n = 0; n < 5; n++) await g.write("u3", { game: GAME, title: "Guide number " + n, body });
    await assert.rejects(g.write("u3", { game: GAME, title: "One too many", body }), /5 guides today/);
    tick(86400_000);
    await g.write("u3", { game: GAME, title: "Next day guide", body });
});

test("search, sort and hiding", async () => {
    const { g, db, tick } = harness();
    const a = await g.write("u1", { game: GAME, title: "Speedrun route", body }); tick(1000);
    const b = await g.write("u2", { game: GAME, title: "Casual tips", body });
    g.vote("x", a.id);
    assert.deepEqual(db.findGuides({ sort: "top" }).map(x => x.id), [a.id, b.id]);
    assert.deepEqual(db.findGuides({ sort: "new" }).map(x => x.id), [b.id, a.id]);
    assert.deepEqual(db.findGuides({ q: "speedrun" }).map(x => x.id), [a.id]);
    assert.deepEqual(db.findGuides({ q: "hades" }).length, 2, "searches game names too");
    db.hideGuide(a.id, true);
    assert.deepEqual(db.findGuides({}).map(x => x.id), [b.id]);
    assert.throws(() => g.vote("y", a.id), /isn't here anymore/);
});
