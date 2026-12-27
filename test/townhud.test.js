import test from "node:test";
import assert from "node:assert/strict";
import { bearing, heading, aside, fitLabels } from "../public/town/hud.js";
test("the compass points the right way", () => { assert.equal(bearing(0, -5), 0); assert.equal(bearing(5, 0), 90); assert.equal(bearing(0, 5), 180); assert.equal(heading(0), 0); assert.equal(Math.round(heading(-Math.PI / 2)), 90); assert.equal(aside(10, 350), 20); assert.equal(aside(350, 10), -20); });
test("labels never sit on each other, and the important one wins", () => { assert.deepEqual(fitLabels([{ at: 0, w: 40, rank: 2 }, { at: 20, w: 40, rank: 1 }, { at: 100, w: 40, rank: 3 }]).map(q => q.at), [20, 100]); });
