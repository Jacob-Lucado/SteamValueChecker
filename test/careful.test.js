import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { careful, guard } from "../src/careful.js";
test("a message that breaks something is written down and nothing else stops", async () => { const said = [], ws = careful(new EventEmitter(), "x", m => said.push(m)); let n = 0; ws.on("message", v => { n++; v.t.length; }); ws.emit("message", null); ws.emit("message", null); ws.emit("message", { t: "ok" }); ws.emit("error", new Error("too big")); assert.equal(n, 3); assert.equal(said.length, 1); guard("y", async () => { throw new Error("later"); }, m => said.push(m))(); await new Promise(r => setTimeout(r, 5)); assert.equal(said.length, 2); });
