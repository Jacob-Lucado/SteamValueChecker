import test from "node:test";
import assert from "node:assert/strict";
import { MAPS, MAP_LIST, MODES, LADDER, PER_GUN, gunFor, makeWorld, P } from "../public/activity/fpsworld.js";

for (const id of MAP_LIST) test(`Voxel Strike: every start and point on ${id} can be walked to`, () => {
    const map = MAPS[id], w = makeWorld(id), key = (x, y, z) => `${x},${y},${z}`;
    const stand = (x, y, z) => w.at(x, y - 1, z) && !w.at(x, y, z) && !w.at(x, y + 1, z);
    for (const [x, y, z] of map.spawns) assert.ok(!w.blocked(x, y, z, P.h), `start ${x},${y},${z} is inside something`);
    const first = map.spawns[0].map(Math.floor), seen = new Set([key(...first)]), queue = [first];
    while (queue.length) {
        const [x, y, z] = queue.pop();
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let to = y + 1; to >= Math.max(1, y - 9); to--) {
            if (!stand(x + a, to, z + b) || (to > y && w.at(x, y + 2, z))) continue;
            let free = true; for (let k = to; k <= y; k++) if (w.at(x + a, k, z + b) || w.at(x + a, k + 1, z + b)) free = false;
            const next = key(x + a, to, z + b); if (free && !seen.has(next)) { seen.add(next); queue.push([x + a, to, z + b]); }
        }
    }
    for (const p of [...map.spawns, ...map.points.map(p => [p.x, p.y, p.z])]) assert.ok(seen.has(key(...p.map(Math.floor))), `${p} is cut off`);
});
test("Gun Game hands out the guns in order and ends on the blade", () => {
    assert.equal(gunFor("gun", 0), LADDER[0]); assert.equal(gunFor("gun", PER_GUN), LADDER[1]);
    assert.equal(gunFor("gun", MODES.gun.goal - 1), "blade"); assert.equal(gunFor("dom", 5), null); assert.equal(gunFor("rail", 0), "sniper");
});
