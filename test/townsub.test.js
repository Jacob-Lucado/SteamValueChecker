import test from "node:test";
import assert from "node:assert/strict";
import "../src/town.js";
import { DOCKED, VEHICLES, afloat } from "../public/town/garage.js";
import { SHOP } from "../public/town/wear.js";
import { makeFoes } from "../src/townfoes.js";
test("the submarine's for sale, floats, and has somewhere to sit", () => { const V = VEHICLES.sub; assert.ok(V.dives && afloat("sub")); assert.equal(V.seats.length, 2); assert.equal(SHOP.ride_sub, V.price); assert.ok(DOCKED.length >= 3); assert.ok(makeFoes); });
