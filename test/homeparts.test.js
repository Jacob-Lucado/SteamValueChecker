import test from "node:test";
import assert from "node:assert/strict";
import { createParts } from "../src/dashboard/homeroutes.js";

test("the home page never waits on slow prices twice", async () => {
    let t = 1e12, runs = 0; const part = createParts({ now: () => t, patience: 15 }), slow = v => async () => { runs++; await new Promise(r => setTimeout(r, 40)); return v; };
    assert.deepEqual(await part("a", "x", slow(1)), { value: null, pending: true }, "too slow: the page carries on");
    await part("a", "x", slow(1)); assert.equal(runs, 1, "one at a time"); await new Promise(r => setTimeout(r, 50));
    assert.deepEqual(await part("a", "x", slow(2)), { value: 1, pending: false });
    t += 120_000; assert.deepEqual(await part("a", "x", slow(2)), { value: 1, pending: true }, "last numbers at once"); await new Promise(r => setTimeout(r, 50));
    assert.deepEqual(await part("a", "x", slow(3)), { value: 2, pending: false });
    assert.equal((await part("a", "another region", slow(4))).value, null, "never another region's prices");
    assert.deepEqual(await part("b", "x", async () => { throw new Error("shop down"); }), { value: null, pending: false });
});
