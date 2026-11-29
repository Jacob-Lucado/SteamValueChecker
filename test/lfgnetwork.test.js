import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createLfgService } from "../src/lfg.js";

function harness() {
    let t = 1_000_000;
    const db = openDb(":memory:", { now: () => t }), posts = [], edits = [], dms = [];
    const discord = { post: async (c, p) => { posts.push([c, p]); return { id: "m" + posts.length }; }, edit: async (c, id, p) => edits.push([c, id, p]), dm: async (u, p) => dms.push([u, p]) };
    const lfg = createLfgService({ db, discord, guildName: id => ({ a: "Alpha", b: "Bravo", c: "Charlie" }[id]), now: () => t });
    return { db, lfg, posts, edits, dms, tick: ms => { t += ms; } };
}

test("a network post appears in every server with a network channel, and changes reach every copy", async () => {
    const { db, lfg, posts, edits } = harness();
    db.setCommunity("a", { lfg_network_channel: "ca" }); db.setCommunity("b", { lfg_network_channel: "cb" }); db.setCommunity("c", { lfg_network_channel: "cc" });
    db.setMeta("guildblock:c", "1");
    const { post, shared } = await lfg.create({ guildId: "a", channelId: "home", creatorId: "host", game: "Deep Rock", startsAt: 1_000_000 + 3600_000, slots: 3, network: true });
    assert.equal(shared, 1, "only Bravo: not the home server, and not a blocked one");
    assert.deepEqual(posts.map(p => p[0]), ["home", "cb"]);
    assert.match(posts[1][1].embeds[0].author.name, /LFG network · posted in Alpha/);
    edits.length = 0;
    await lfg.join(post.id, "guest");
    assert.deepEqual(edits.map(e => e[0]).sort(), ["cb", "home"]);
    assert.match(edits.find(e => e[0] === "cb")[2].embeds[0].fields[2].name, /Players \(2\/3\)/);
    assert.equal(db.listNetworkLfg().length, 1);
});

test("a manager of a server that only shows a copy can't close someone else's network post", async () => {
    const { db, lfg } = harness();
    db.setCommunity("b", { lfg_network_channel: "cb" });
    const { post } = await lfg.create({ guildId: "a", channelId: "home", creatorId: "host", game: "Helldivers", startsAt: 1_000_000 + 3600_000, slots: 4, network: true });
    await assert.rejects(lfg.close(post.id, "bmod", { canManage: true, guildId: "b" }), /Only the person who posted it/);
    await lfg.close(post.id, "amod", { canManage: true, guildId: "a" });
    assert.equal(db.getLfg(post.id).status, "closed");
});

test("at start time, players in a network group also get a direct message", async () => {
    const { lfg, dms, tick } = harness();
    const { post } = await lfg.create({ guildId: "a", channelId: "home", creatorId: "host", game: "Lethal Company", startsAt: 1_000_000 + 600_000, slots: 4, network: true });
    await lfg.join(post.id, "guest");
    tick(700_000); await lfg.tick();
    assert.deepEqual(dms.map(d => d[0]), ["guest"]);
    assert.match(dms[0][1].embeds[0].title, /Lethal Company is starting/);
});
