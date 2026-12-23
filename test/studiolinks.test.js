// Overlay links that follow the studio: the address stays put, the saved look is filled in, and open overlays hear about changes.
import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createStreamifyApi } from "../src/dashboard/streamifyapi.js";

test("a studio link opens with the saved look, and open overlays hear when it changes", async () => {
    const db = openDb(":memory:"); let t = 1_000_000;
    const { uuid } = (db.createStreamifyToken("u1"), db.createStreamifyToken("u1"));
    const api = createStreamifyApi({ db, readJson: async () => null, send() {}, json() {}, clientIp: () => "1.1.1.1", limiter: null, publicDir: ".", now: () => t });
    const open = (path, extra = "") => { let to = null; const took = api.followStudio({ writeHead: (_s, h) => { to = h.Location; }, end() {} }, new URL(`https://x.test${path}?streamify=${uuid}&studio=1${extra}`)); return took ? new URL(to, "https://x.test") : null; };
    // nothing saved yet: the plain look, no crash
    assert.equal(open("/visualizer").searchParams.get("lv"), "0");
    const lines = []; await api.handle({ method: "GET", headers: {}, on() {} }, { writeHead() {}, write: s => lines.push(s), end() {}, on() {} }, new URL(`https://x.test/streamify/live?sid=${uuid}`));
    // who you are is never part of a look
    const first = api.saveLooks("u1", { looks: { "/visualizer": "scene=heart&pal=gold&streamify=somebody&token=x&studio=1" }, state: { svc_sfy_stage: "{}", evil: "x" } });
    const u = open("/visualizer", "&lp=65530"); assert.deepEqual(["scene", "pal", "streamify", "token", "studio", "fs", "lp"].map(k => u.searchParams.get(k)), ["heart", "gold", uuid, null, null, "1", "65530"]);
    assert.equal(Number(u.searchParams.get("lv")), first.at, "it opens knowing it's up to date, so it can't load itself in circles");
    const said = lines.filter(l => l.startsWith("event: look")); assert.equal(JSON.parse(said.at(-1).split("data: ")[1])["/visualizer"], first.at);
    // saving the same look again disturbs nobody
    api.saveLooks("u1", { looks: { "/visualizer": "scene=heart&pal=gold" } }); assert.equal(lines.filter(l => l.startsWith("event: look")).length, said.length);
    assert.deepEqual(Object.keys(db.streamifyLooks("u1").state), ["svc_sfy_stage"]);
    assert.throws(() => api.saveLooks("u1", { looks: { "/admin": "x=1" } })); assert.equal(open("/admin"), null);
    // the Discord music bot's overlays: same idea, their own looks
    const token = db.resetOverlay("g1", "u1", "owner"), heard = [], off = api.watchLooks("u1", true, l => heard.push(l));
    api.saveLooks("u1", { kind: "bot", looks: { "/overlay": "style=marquee&token=nope" } }); assert.equal(heard.length, 2); assert.equal(db.streamifyLooks("u1").looks["/overlay"], undefined);
    let to = null; api.followStudio({ writeHead: (_s, h) => { to = new URL(h.Location, "https://x.test"); }, end() {} }, new URL(`https://x.test/overlay?token=${token}&studio=1`)); assert.deepEqual([to.searchParams.get("style"), to.searchParams.get("token")], ["marquee", token]);
    off(); api.saveLooks("u1", { kind: "bot", looks: { "/overlay": "style=led" } }); assert.equal(heard.length, 2, "a closed overlay isn't told");
    assert.equal(api.readLooks("u1", true).looks["/overlay"], "style=led");
    db.deleteUser("u1"); assert.deepEqual(db.streamifyLooks("bot:u1").looks, {}); assert.deepEqual(db.streamifyLooks("u1").looks, {});
});
