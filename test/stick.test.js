import { test } from "node:test";
import assert from "node:assert/strict";
import { stickGame, stickInput, stickMatch, stickTick } from "../src/arcadestick.js";
import { createArcade } from "../src/arcade.js";
import { AREAS, MOBS, edge, layout, power, rebirthPay, settle, gateZ, worth } from "../public/activity/stickworld.js";

const world = () => { const saves = {}, db = { stickSave: u => saves[u] ?? null, putStickSave: (u, s) => { saves[u] = structuredClone(s); } }, g = stickGame.create([{ id: "a", name: "A" }, { id: "cpu", name: "Bot", bot: true }], { rand: () => 0.5, db }), m = stickMatch(g.match); clearInterval(m.timer); return { g, m, p: m.heroes[0], saves }; };

test("everything stands on solid ground, and every land has its boss", () => {
    const l = layout(); assert.equal(l.spots.filter(s => s.boss).length, AREAS.length); for (const [id, k] of Object.entries(MOBS)) assert.equal(l.spots.filter(s => s.m === id).length, k.n, id);
    for (const s of l.spots) assert.ok(edge(s.x, s.z) < 0, `spot ${s.id} is outside`);
    assert.ok(settle({ x: 0, z: gateZ(0) - 20 }, 0.4, 1).z > gateZ(0), "a shut gate stays shut");
});
test("Stat Stick: a kill pays the right stat, once, and only for a fair swing", () => {
    const { g, m, p, saves } = world(); assert.equal(m.heroes.length, 1, "no bots in the world"); let now = Date.now(); const o = m.mobs.find(q => q.m === "snowman"); p.x = o.x + 1; p.z = o.z; p.seen = now;
    const far = m.mobs.find(q => q.land === 4), was = far.hp; stickInput(m, p, { t: "hit", i: [far.id], h: 0 }, now); assert.equal(far.hp, was, "too far away, and in a land that's shut"); const atk = p.save.stats.atk;
    let swings = 0; for (let i = 0; i < 200 && o.st !== 4; i++) { now += 50; const hp = o.hp; stickInput(m, p, { t: "hit", i: [o.id, o.id, o.id], h: 0 }, now); if (o.hp < hp) swings++; } assert.equal(o.st, 4); assert.ok(swings >= 3 && now - Date.now() > 1000, "no swinging faster than the weapon goes"); assert.ok(p.save.stats.atk > atk && p.save.stats.hp === 0); assert.equal(p.save.kills, 1);
    stickInput(m, p, { t: "p", x: p.x + 30, z: p.z }, now); assert.ok(p.x < o.x + 3, "no teleporting");
    // gear: wearing, upgrading and melting only touch what's really there
    p.save.bag.push({ id: 50, s: "helm", k: "helm", l: 0, r: 2, q: 0.5, u: 0 }); const before = p.pw.hp; stickInput(m, p, { t: "wear", id: 50 }, now); assert.ok(p.pw.hp > before); stickInput(m, p, { t: "up", id: 50 }, now); assert.equal(p.save.on.helm.u, 0, "no shards, no upgrade"); p.save.shards = 999; const w = worth(p.save.on.helm); stickInput(m, p, { t: "up", id: 50 }, now); assert.ok(worth(p.save.on.helm) > w);
    // the last boss opens the way to starting over, and that keeps the gear
    p.save.open = 5; stickInput(m, p, { t: "again" }, now); assert.equal(p.save.ups, 0, "not before the fifth boss"); assert.deepEqual([6, 11, 16, 21].map(rebirthPay), [1, 3, 6, 10]); p.save.open = AREAS.length + 1; stickInput(m, p, { t: "again" }, now); assert.deepEqual([p.save.ups, p.save.open, p.save.stats.atk, p.save.on.helm.r], [10, 1, 0, 2]); assert.ok(power(p.save).total > 0); assert.equal(saves.a.ups, 10);
    const b = m.mobs.find(q => q.boss && q.land === 0); b.hp = 1; p.x = b.x; p.z = b.z; p.swingAt = 0; now += 5000; stickInput(m, p, { t: "hit", i: [b.id], h: 0 }, now); assert.equal(p.save.open, 2, "beating the boss opens the gate"); stickTick(m, now + 100);
    assert.equal(stickGame.ranked(g), null, "no ranking while it's on, or the Arcade closes it"); g.over = true; assert.equal(stickGame.ranked(g)[0].id, "a"); assert.ok(stickGame.ranked(g)[0].score > 0);
});
test("bosses move, call for help, tire out, and hurt anyone who just stands there", () => {
    const { m, p } = world(); let now = Date.now(), r = 0; m.rand = () => (r = (r * 9301 + 49297) % 233280) / 233280; const b = m.mobs.find(q => q.boss && q.land === 1), sent = []; p.save.open = 2; p.save.stats = { atk: 60, hp: 900, reg: 5, def: 5000, crit: 0 }; stickInput(m, p, { t: "coat", n: 1 }, now); p.sock = { send: x => sent.push(...(JSON.parse(x).ev ?? [])), close() {} };
    stickInput(m, p, { t: "best" }, now); p.hp = p.pw.hp; p.x = b.x; p.z = b.z + 3; const run = n => { for (let i = 0; i < n; i++) { now += 100; p.seen = now; stickTick(m, now); if (!p.deadUntil && Math.hypot(p.x - b.x, p.z - b.z) > 3) { p.x = b.x; p.z = b.z + 2.5; } } };
    for (let i = 0; i < 2000 && !p.deadUntil; i++) run(1); assert.ok(p.deadUntil, "all that armor isn't enough to stand in the red"); assert.ok(sent.some(e => e.e === "fly" && e.up), "it jumps"); assert.equal(sent.find(e => e.e === "down").land, 1);
    stickInput(m, p, { t: "back" }, now); run(45); assert.equal(p.deadUntil, 0); assert.ok(Math.abs(p.z - b.hz) < 20, "straight back to the boss");
    b.hp = b.max * 0.67; p.pw.atk = b.max * 0.012; p.x = b.x; p.z = b.z; p.swingAt = 0; b.st = 1; stickInput(m, p, { t: "hit", i: [b.id], h: 0 }, now); const plain = b.max * 0.67 - b.hp; assert.equal(b.ph, 1); assert.ok(m.mobs.filter(q => q.add).length >= 3, "help arrives"); b.st = 3; const was = b.hp; now += 5000; stickInput(m, p, { t: "hit", i: [b.id], h: 0 }, now); assert.ok(was - b.hp > plain * 1.2, "a tired boss takes more");
    b.hp = 1; now += 5000; stickInput(m, p, { t: "hit", i: [b.id], h: 0 }, now); run(20); assert.equal(m.mobs.filter(q => q.add).length, 0, "and it leaves with the boss");
});
test("in the real Arcade it keeps going until the host ends it", async () => {
    let t = Date.now(); const a = createArcade({ now: () => t, loadFacts: async () => null }), o = { instance: "s", userId: "me" }; a.join({ instance: "s", guildId: "g", user: { id: "me", name: "Me", avatar: null } }); a.control({ ...o, action: "addbot" });
    await a.start({ ...o, game: "stick" }); for (let i = 0; i < 40; i++) { t += 2000; const v = a.state(o); assert.equal(v.phase, "table"); assert.equal(v.turn.inMatch, true); assert.equal(v.turn.over, false); }
    a.control({ ...o, action: "end" }); assert.equal(a.state(o).phase, "results"); assert.equal(a.state(o).results.game, "stick");
});

test("late December brings a hat, better chests and nothing the rest of the year", async () => {
    const { festive } = await import("../src/arcadestick.js"); assert.ok(festive(Date.UTC(2026, 11, 24, 12))); assert.ok(festive(Date.UTC(2027, 0, 2, 12))); assert.ok(!festive(Date.UTC(2027, 0, 4))); assert.ok(!festive(Date.UTC(2026, 6, 1)));
    const { m, p } = world(), { CHEST } = await import("../public/activity/stickworld.js"), now = Date.UTC(2026, 11, 25, 15); delete p.save.hat; stickInput(m, p, { t: "hat" }, now); assert.equal(p.save.hat, undefined, "no hat to put on until you've earned it");
    p.save.hat = 1; stickInput(m, p, { t: "hat" }, now); assert.equal(p.save.hat, 0); p.x = CHEST.x; p.z = CHEST.z; const was = p.save.ids; stickInput(m, p, { t: "gift" }, now); assert.equal(p.save.ids - was, 2); assert.ok(Math.max(...[...Object.values(p.save.on), ...p.save.bag].filter(Boolean).map(i => i.r)) >= 3);
});

test("every game on the Arcade's front page has a picture, and the site serves it", async () => {
    const { readFile, readdir } = await import("node:fs/promises"), { GAMES } = await import("../src/arcade.js"), app = await readFile(new URL("../public/activity/app.js", import.meta.url), "utf8"), routes = await readFile(new URL("../src/dashboard/arcaderoutes.js", import.meta.url), "utf8");
    const have = new Set(await readdir(new URL("../public/activity/art/", import.meta.url))), flat = new Set([.../HUES = \{([^}]*)\}/.exec(app)[1].matchAll(/(\w+):/g)].map(m => m[1])), ok = new RegExp(/artName = \/(.*)\/\.exec\(p\)/.exec(routes)[1]);
    for (const id of Object.keys(GAMES)) { const f = flat.has(id) ? `emoji-${id}.png` : `cover-${id}.webp`; assert.ok(have.has(f), f); assert.match(`/activity/art/${f}`, ok); }
});

test("the site serves every packed model file there is", async () => {
    const { readFile, readdir } = await import("node:fs/promises"), routes = await readFile(new URL("../src/dashboard/arcaderoutes.js", import.meta.url), "utf8"), ok = new RegExp(/const dm = \/(.*)\/\.exec\(p\)/.exec(routes)[1]);
    for (const f of (await readdir(new URL("../public/activity/models/derby/", import.meta.url))).filter(n => n.endsWith(".bin.br"))) assert.match(`/activity/models/derby/${f.slice(0, -3)}`, ok, f);
});
