// The song on the air, and the music bot's crowd games: hiding the song, scoring, votes, the boss, the aux and bingo.
import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { openDb } from "../src/db.js";
import { splitNotes, readSong } from "../src/onair.js";
import { createCrowdGames, fits, plain, slots, GAMES } from "../src/crowdgames.js";
import { gamePost, createCrowdUi } from "../src/crowdui.js";

test("a station's notes come out of the sound, whatever way it's cut up", async () => {
    const note = t => { const b = Buffer.from(t), n = Math.ceil(b.length / 16); return Buffer.concat([Buffer.from([n]), b, Buffer.alloc(n * 16 - b.length)]); };
    const sound = i => Buffer.alloc(100, i), whole = Buffer.concat([sound(1), note("StreamTitle='A - B';"), sound(2), Buffer.from([0]), sound(3), note("StreamTitle='C - D';"), sound(4)]);
    for (const size of [1, 7, 100, 5000]) {
        const got = [], parts = []; for (let i = 0; i < whole.length; i += size) parts.push(whole.subarray(i, i + size));
        const out = []; for await (const c of Readable.from(parts).pipe(splitNotes(100, n => got.push(n)))) out.push(c);
        assert.deepEqual(got, ["StreamTitle='A - B';", "StreamTitle='C - D';"]); assert.ok(Buffer.concat(out).equals(Buffer.concat([1, 2, 3, 4].map(sound))), "clean sound at size " + size);
    }
});

test("songs are told apart from ads and station names", () => {
    assert.deepEqual(readSong("StreamTitle='CHRIS BROWN - OBVIOUS';"), { artist: "Chris Brown", title: "Obvious" });
    assert.deepEqual(readSong("StreamTitle='Dr. Alban - Look who's talking';StreamUrl='x';"), { artist: "Dr. Alban", title: "Look who's talking" });
    assert.deepEqual(readSong("StreamTitle='title=\"Hello\",artist=\"Adele\",url=\"song_spot=\\\"M\\\" x\"';"), { artist: "Adele", title: "Hello" });
    for (const t of ["StreamTitle='';", "StreamTitle='80s80s HipHop';", "StreamTitle='Commercial Break - Buy now';", "StreamTitle='title=\"Spot\",artist=\"Ad\",song_spot=\"T\"';"]) assert.equal(readSong(t), null, t);
    assert.equal(readSong("StreamTitle='WFMU - Live show';", "WFMU"), null);
});

test("guesses forgive typos but not wrong songs", () => {
    assert.ok(fits("bohemian rapsody", "Bohemian Rhapsody")); assert.ok(fits("i think its hello??", "Hello") ); assert.ok(fits("rock and roll", "Rock & Roll")); assert.ok(fits("SOS", "S.O.S."));
    assert.ok(!fits("hell", "Hello")); assert.ok(!fits("help", "Hero")); assert.ok(!fits("", "Hero")); assert.ok(!fits("thriller", "Billie Jean"));
    assert.equal(plain("Hello (Remix) [Clean]"), "Hello"); assert.equal(slots("Hey Jude", true), "H__ J___"); assert.equal(slots("Hey Jude", false), "___ ____");
});

const G = "900000000000000001", kira = { id: "100000000000000001", name: "Kira" }, moss = { id: "100000000000000002", name: "Moss" }, juno = { id: "tw:7", name: "Juno" };
function rig({ songs = {}, dj = [kira.id] } = {}) {
    const db = openDb(":memory:"); let t = 1_000_000, veil, ear, current = null, words = []; const tuned = [], shown = [];
    const list = Array.from({ length: 12 }, (_, i) => ({ url: "https://s.test/" + i, title: "Station " + i, genre: "G" + i, cat: ["rock", "jazz", "lofi", "pop"][i % 4] }));
    const music = { setVeil: f => { veil = f; }, onSong: f => { ear = f; }, veilChanged() {}, access: (_g, u) => ({ dj: dj.includes(u) }), who() {}, status: () => ({ active: true, channelId: "vc" }), tune: async (_g, s) => { current = s; tuned.push(s.title); }, find: async q => ({ tracks: [{ url: "https://s.test/pick", title: "Pick " + q, live: true }] }) };
    const games = createCrowdGames({ db, music, stations: { pick: async () => list }, now: () => t, random: () => 0.5, show: (_g, r) => shown.push(r), log: m => assert.fail(m), lyrics: async () => ({ lines: words }) });
    return { now: () => t, words: w => { words = w; }, db, games, tuned, shown, veil: () => veil(G), air: (artist, title, more = {}) => ear(G, { artist, title, cover: "https://x.test/c.jpg", found: true, ...more }, current), go: async s => { for (let i = 0; i < s; i++) { t += 1000; games.tick(); await new Promise(r => setImmediate(r)); } } };
}

test("name that tune: hidden until someone gets it, then the next song", async () => {
    const r = rig(), { games } = r; await assert.rejects(games.start(G, moss, "quiz"), /Only DJs/);
    await games.start(G, kira, "quiz", { rounds: 2 }); assert.equal(r.veil(), true); assert.equal(r.tuned.length, 1);
    r.air("Кино", "Группа крови"); assert.match(games.state(G).quiz.hint, /Finding/); await r.go(3); assert.equal(r.tuned.length, 2, "a title nobody here could type means another station");
    r.air("Queen", "Bohemian Rhapsody (Remastered)"); let q = games.state(G).quiz; assert.equal(q.blanks, "________ ________"); assert.ok(!JSON.stringify(games.state(G)).includes("Bohemian")); assert.ok(!JSON.stringify(gamePost(games.info(G), games.state(G))).includes("Bohemian"));
    assert.equal(games.said(G, moss, "queen"), "artist"); assert.equal(games.said(G, moss, "queen"), ""); assert.equal(games.said(G, juno, "bohemian rapsody!"), "title"); assert.equal(games.said(G, moss, "bohemian rhapsody"), null);
    q = games.state(G).quiz; assert.equal(q.said.who, "Juno"); assert.equal(q.said.points, 5); assert.equal(r.veil(), false);
    await r.go(10); assert.equal(games.state(G).quiz.round, 2); assert.equal(r.veil(), true); r.air("Queen", "Bohemian Rhapsody"); assert.match(games.state(G).quiz.hint, /Finding/, "never the same song twice"); await r.go(3);
    r.air("Adele", "Hello"); await r.go(30); assert.equal(games.state(G).quiz.blanks, "H____"); await r.go(30); assert.match(games.state(G).quiz.hint, /Adele/); await r.go(20); assert.equal(games.state(G).quiz.said.who, ""); await r.go(12);
    assert.equal(games.on(G), null); assert.match(games.info(G).note, /Juno.*wins/); assert.deepEqual(r.db.topCrowd(G).map(x => [x.user_id, x.quiz]), [[moss.id, 1]], "only Discord people keep points");
    r.db.deleteUser(moss.id); assert.equal(r.db.topCrowd(G).length, 0);
});

test("the boss, and the hero's pick", async () => {
    const r = rig(), { games } = r; await games.start(G, kira, "boss"); const max = games.state(G).boss.max; assert.equal(max, 90);
    games.said(G, moss, "hi"); games.said(G, moss, "spam"); assert.equal(games.state(G).boss.hp, max - 2, "spamming doesn't help");
    for (let i = 0; i < 40 && !games.state(G).boss.end; i++) { games.press(G, moss, "hit"); games.said(G, juno, "pow"); await r.go(2); }
    assert.equal(games.state(G).boss.end, "won"); assert.ok(games.mayPick(G, moss.id)); assert.ok(!games.mayPick(G, juno.id)); await assert.rejects(games.pick(G, kira, "x"), /your turn/); assert.equal((await games.pick(G, moss, "lofi")).title, "Pick lofi"); assert.equal(r.tuned.at(-1), "Pick lofi");
    await r.go(15); assert.equal(games.on(G), null); assert.ok(r.db.topCrowd(G)[0].damage > 0);
});

test("votes, the bracket, the aux and bingo run to the end", async () => {
    const r = rig(), { games } = r;
    await games.start(G, kira, "vote"); await assert.rejects(games.start(G, kira, "cup"), /still going/); games.said(G, moss, "2"); games.press(G, juno, "vote", "1"); const want = games.state(G).vote.opts[1].title; await r.go(31); assert.equal(games.state(G).vote.won, 1); assert.equal(r.tuned.at(-1), want); assert.throws(() => games.press(G, moss, "vote", "0"), /closed/); await r.go(8); assert.equal(games.on(G), null);
    await games.start(G, kira, "cup"); assert.equal(games.state(G).cup.of, 4); for (let i = 0; i < 260 && !games.state(G).cup.champ; i++) await r.go(1); const c = games.state(G).cup; assert.equal(c.size, 8); assert.equal(r.tuned.at(-1), c.champ.title); await r.go(14); assert.equal(games.on(G), null);
    await games.start(G, kira, "aux"); games.said(G, moss, "!aux"); await r.go(26); assert.equal(games.state(G).aux.who, "Moss"); assert.match(games.press(G, moss, "join"), /already have/); await games.pick(G, moss, "jazz"); assert.throws(() => games.press(G, moss, "vote", "0"), /Everyone else/); games.press(G, juno, "vote", "0"); await r.go(98); assert.equal(games.state(G).aux.streak, 1); assert.equal(games.state(G).aux.step, "pick"); games.stop(G, kira);
    assert.throws(() => games.setSquares(G, ["a", "b"]), /at least 9/); games.setSquares(G, Array.from({ length: 9 }, (_, i) => "Square " + i)); await games.start(G, kira, "bingo"); assert.equal(games.state(G).bingo.size, 3); games.press(G, moss, "cell", "0"); assert.equal(games.state(G).bingo.cells[0].n, 1); assert.equal(games.state(G).bingo.cells[0].on, false); for (const n of [0, 1, 2]) games.press(G, kira, "cell", String(n)); assert.deepEqual(games.state(G).bingo.won, ["Moss"]); await r.go(22); assert.equal(games.on(G), null);
});

test("every game's Discord post is one Discord accepts", async () => {
    for (const game of Object.keys(GAMES)) {
        const r = rig(), { games } = r; await games.start(G, kira, game); if (game === "quiz") r.air("Adele", "Hello");
        const check = p => { assert.ok(p.components.length <= 5, game); const ids = p.components.flatMap(c => c.components.map(b => b.custom_id)); assert.equal(new Set(ids).size, ids.length, game); for (const c of p.components) { assert.ok(c.components.length >= 1 && c.components.length <= 5, game); for (const b of c.components) assert.ok(b.type !== 2 || (b.label.length > 0 && b.label.length <= 80)); } assert.ok(p.embeds[0].description.length > 0 && p.embeds[0].description.length <= 4000); };
        check(gamePost(games.info(G), games.state(G))); const last = games.room(G); games.stop(G, kira); check(gamePost({ ...games.info(G), ended: last.ended }, games.state(G)));
    }
    const r = rig(), sent = [], edits = [], ui = createCrowdUi({ db: r.db, games: r.games, music: { status: () => ({ channelId: "vc" }) }, api: { sendMessage: async (c, p) => (sent.push([c, p]), { id: "m1" }), editMessage: async (c, m, p) => { edits.push([c, m, p]); } } });
    await r.games.start(G, kira, "boss", { channelId: "chan" }); await ui.show(G, { ...r.games.room(G), state: r.games.state(G) }); await ui.show(G, { ...r.games.room(G), state: r.games.state(G) }); assert.equal(sent.length, 1); assert.equal(sent[0][0], "chan"); assert.equal(edits.length, 1); assert.equal(r.games.room(G).postIn, "chan"); assert.ok(ui.menu(G).components.length);
});

test("someone who doesn't want to be on stream plays without their name", async () => {
    const r = rig(); r.db.setMeta("crewhide:" + moss.id, "1"); await r.games.start(G, kira, "boss"); r.games.said(G, moss, "hi"); assert.ok(!JSON.stringify(r.games.state(G)).includes("Moss"));
});

test("karaoke: a line for the mic, lyrics on a fresh song, and stars from the room", async () => {
    const r = rig(), { games } = r; await assert.rejects(games.start(G, moss, "sing"), /Only DJs/); await games.start(G, kira, "sing"); assert.equal(games.state(G).sing.wait, true);
    assert.match(games.press(G, moss, "join"), /number 1/); games.said(G, juno, "!sing"); assert.deepEqual(games.state(G).sing.line_up, ["Moss", "Juno"]);
    const lines = [[1000, "one"], [4000, "two"], [8000, "three"], [12000, "four"]]; r.words(lines);
    r.air("Queen", "Hot", { since: 0 }); await r.go(1); assert.equal(games.state(G).sing.wait, true, "halfway through a song nobody knows which line it's on"); assert.match(games.info(G).note, /already going/);
    r.air("Queen", "Under Pressure", { since: r.now() }); await r.go(5); let k = games.state(G).sing; assert.equal(k.title, "Moss sings Under Pressure"); assert.equal(k.line, "two"); assert.equal(k.next, "three");
    assert.throws(() => games.press(G, moss, "rate", "5"), /Everyone else/); games.press(G, kira, "rate", "4"); games.said(G, juno, "⭐⭐⭐⭐⭐"); assert.equal(games.state(G).sing.avg, 4.5); assert.ok(gamePost(games.info(G), games.state(G)).components.every(x => x.components.length <= 5));
    r.words([]); r.air("Abba", "Waterloo", { since: r.now() }); await r.go(1); k = games.state(G).sing; assert.equal(k.stars, 5); assert.equal(k.score, 90); assert.equal(r.db.topCrowd(G)[0].wins, 1); await r.go(10); assert.equal(games.state(G).sing.wait, true); assert.match(games.info(G).note, /No lyrics/);
    games.stop(G, kira); assert.equal(games.on(G), null);
});

test("walk-ups: only when they're on, once in a while, and never for someone who hides", async () => {
    const r = rig(), { games } = r, sent = []; assert.equal(games.enter(G, moss), false); games.setWalks(G, "1"); assert.equal(games.enter(G, moss), false, "no overlay is open"); const off = games.watch(G, x => sent.push(x));
    assert.throws(() => games.setHello(G, moss.id, "hi"), /own line/); games.setWalks(G, "2"); assert.throws(() => games.setHello(G, moss.id, "https://x.test"), /links/); games.setHello(G, moss.id, "The legend returns");
    assert.equal(games.enter(G, moss), true); assert.equal(games.enter(G, moss), false); assert.equal(games.enter(G, kira), true); await r.go(1); let w = games.state(G).walk; assert.equal(w.name, "Moss"); assert.equal(w.hello, "The legend returns");
    await r.go(6); assert.equal(games.state(G).walk.name, "Kira"); await r.go(7); assert.equal(games.state(G).walk, null); r.db.setMeta("crewhide:9", "1"); assert.equal(games.enter(G, { id: "9", name: "Shy" }), false); off();
    r.db.deleteUser(moss.id); assert.equal(games.hello(G, moss.id), "");
});
