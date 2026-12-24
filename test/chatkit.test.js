import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

test("the chat reader passes on messages, subs, deleted messages and timeouts, and turns emotes into pictures", () => {
    let ws; const got = [];
    class WebSocket { constructor() { ws = this; this.sent = []; } send(x) { this.sent.push(x); } }
    const window = { WebSocket }, document = { createTextNode: t => ({ t }) };
    vm.runInNewContext(readFileSync(new URL("../public/chatkit.js", import.meta.url), "utf8"), { window, WebSocket, document, Image: class {}, setTimeout });
    window.ChatKit.chat("me", { message: (l, n, x, t) => got.push(["m", l, n, x, t.id]), notice: t => got.push(["n", t["msg-id"]]), clear: (u, id) => got.push(["c", u, id]) });
    ws.onopen();
    ws.onmessage({ data: ["@display-name=Nova;emotes=25:0-4;id=a1 :nova!nova@nova.tmi.twitch.tv PRIVMSG #me :Kappa !race", "@msg-id=resub;login=x :tmi.twitch.tv USERNOTICE #me :hey", "@login=nova;target-msg-id=a1 :tmi.twitch.tv CLEARMSG #me :Kappa !race", "@ban-duration=600 :tmi.twitch.tv CLEARCHAT #me :Nova", ":tmi.twitch.tv CLEARCHAT #me", "PING :tmi.twitch.tv"].join("\r\n") });
    assert.deepEqual(JSON.parse(JSON.stringify(got)), [["m", "nova", "Nova", "Kappa !race", "a1"], ["n", "resub"], ["c", "", "a1"], ["c", "nova", ""], ["c", "", ""]]);
    assert.ok(ws.sent.includes("PONG :tmi.twitch.tv"));
    const w = window.ChatKit.words("😀 Kappa ok", "25:2-6");
    assert.equal(w.length, 3); assert.equal(w[0].t, "😀 "); assert.equal(w[1].alt, "Kappa"); assert.match(w[1].src, /\/25\//); assert.equal(w[2].t, " ok");
});
