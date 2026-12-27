import test from "node:test";
import assert from "node:assert/strict";
import { seasonAt, themeOf, newYear } from "../public/town/seasons.js";
const at = s => Date.parse(s);
test("the date picks the decorations, Eastern time", () => {
    for (const [d, k] of [["2026-12-27T20:00:00Z", "newyear"], ["2027-01-06T12:00:00Z", "newyear"], ["2027-01-08T12:00:00Z", "plain"], ["2027-02-14T12:00:00Z", "love"], ["2027-07-04T12:00:00Z", "stars"], ["2027-07-20T12:00:00Z", "summer"], ["2027-10-31T12:00:00Z", "spooky"], ["2027-12-24T12:00:00Z", "winter"], ["2027-12-26T03:00:00Z", "winter"]]) assert.equal(seasonAt(at(d)), k, d);
    assert.equal(themeOf("party", at("2026-12-27T20:00:00Z")), "party"); assert.equal(themeOf("auto", at("2026-12-27T20:00:00Z")), "newyear");
});
test("the ball lands at midnight Eastern", () => {
    assert.deepEqual(newYear(at("2027-01-01T04:59:30Z")), { left: 30_000, year: 2027 }); assert.deepEqual(newYear(at("2027-01-01T05:00:10Z")), { left: -10_000, year: 2027 }); assert.equal(newYear(at("2026-12-30T05:00:00Z")).left, 2 * 864e5);
});
