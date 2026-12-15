// Auto-build for Hometown plots: someone describes what they want ("a cozy cabin with a red roof") and the Forge builds it.
// With an AI key, the AI designs it as a short list of shapes (boxes, cylinders, roofs, spheres) and this turns those into
// blocks. Without one, a set of built-in designs picks the closest match and uses the colors from the description.
// Grid: x 0..W-1 (left to right), z 0..D-1 (front, facing the street, to back), y 0..H-1 (up).

export const PALETTE = ["", "grass", "dirt", "stone", "cobble", "brick", "planks", "log", "leaves", "sand", "snow", "glass", "white", "black", "red", "orange", "yellow", "lime", "teal", "blue", "purple", "pink", "gold"];
const ID = Object.fromEntries(PALETTE.map((n, i) => [n, i]).filter(([n]) => n));
const COLOR_WORDS = { red: "red", crimson: "red", orange: "orange", yellow: "yellow", gold: "gold", golden: "gold", green: "lime", lime: "lime", teal: "teal", cyan: "teal", blue: "blue", navy: "blue", purple: "purple", violet: "purple", pink: "pink", white: "white", black: "black", dark: "black", stone: "stone", brick: "brick", wood: "planks", wooden: "planks", glass: "glass", sand: "sand", snow: "snow", ice: "glass" };

/** Turns a plan's shapes into blocks inside the plot. Returns [[x, y, z, b], ...] (last write wins; b 0 carves). */
export function rasterize(ops, W, D, H, max = 1800) {
    const grid = new Map(), key = (x, y, z) => x + y * 64 + z * 4096;
    const inside = (x, y, z) => x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H;
    const put = (x, y, z, b) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (!inside(x, y, z)) return; if (b) grid.set(key(x, y, z), [x, y, z, b]); else grid.delete(key(x, y, z)); };
    const blk = v => { const n = typeof v === "number" ? v : ID[String(v ?? "").toLowerCase()]; return Number.isInteger(n) && n >= 0 && n < PALETTE.length ? n : null; };
    const num = v => (Number.isFinite(Number(v)) ? Number(v) : null);
    for (const op of (Array.isArray(ops) ? ops : []).slice(0, 120)) {
        if (!op || typeof op !== "object") continue;
        const b = op.clear ? 0 : blk(op.b ?? op.block);
        if (b === null) continue;
        const box = op.box ?? op.clear;
        if (Array.isArray(box) && box.length === 6) {
            let [x0, y0, z0, x1, y1, z1] = box.map(num); if ([x0, y0, z0, x1, y1, z1].some(v => v === null)) continue;
            [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)]; [z0, z1] = [Math.min(z0, z1), Math.max(z0, z1)];
            for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
                if (op.hollow && x > x0 && x < x1 && z > z0 && z < z1 && y > y0 && y < y1) continue;
                if (op.walls && x > x0 && x < x1 && z > z0 && z < z1) continue; // walls only, open top and bottom
                put(x, y, z, b);
            }
            continue;
        }
        if (Array.isArray(op.cyl) && op.cyl.length === 5) {
            const [cx, cz, y0, y1, r] = op.cyl.map(num); if ([cx, cz, y0, y1, r].some(v => v === null)) continue;
            for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
                const d = Math.hypot(x - cx, z - cz); if (d > r + 0.35) continue; if (op.hollow && d < r - 0.65) continue; put(x, y, z, b);
            }
            continue;
        }
        if (Array.isArray(op.sphere) && op.sphere.length === 4) {
            const [cx, cy, cz, r] = op.sphere.map(num); if ([cx, cy, cz, r].some(v => v === null)) continue;
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++)
                if (Math.hypot(x - cx, y - cy, z - cz) <= r + 0.3) put(x, y, z, b);
            continue;
        }
        if (Array.isArray(op.roof) && op.roof.length === 5) { // a stepped roof that narrows by one each layer up
            let [x0, z0, x1, z1, y] = op.roof.map(num); if ([x0, z0, x1, z1, y].some(v => v === null)) continue;
            while (x0 <= x1 && z0 <= z1 && y < H) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (op.solid || x === x0 || x === x1 || z === z0 || z === z1) put(x, y, z, b); x0++; z0++; x1--; z1--; y++; }
            continue;
        }
        if (Array.isArray(op.set)) for (const p of op.set.slice(0, 400)) if (Array.isArray(p) && p.length === 3) put(num(p[0]), num(p[1]), num(p[2]), b);
    }
    return [...grid.values()].slice(0, max);
}

/** Bottom up, middle out, so the build rises like it's being put together. */
export function buildOrder(blocks, W, D) {
    return [...blocks].sort((a, b) => a[1] - b[1] || Math.hypot(a[0] - W / 2, a[2] - D / 2) - Math.hypot(b[0] - W / 2, b[2] - D / 2));
}

// ---------- the AI designer ----------
export function aiPrompt(W, D, H) {
    return `You design small voxel builds for a cozy multiplayer town. The build sits on a ${W} x ${D} plot, up to ${H} blocks tall.
Coordinates: x 0..${W - 1} left to right, z 0..${D - 1} front (facing the street) to back, y 0..${H - 1} up. y 0 sits on the grass.
Blocks (use these names): ${PALETTE.slice(1).join(", ")}.
Reply with ONLY one JSON object, no prose, no code fence:
{"name": "a short catchy name", "description": "one friendly sentence about it", "ops": [ ... ]}
Each op is one of (coordinates inclusive):
{"box":[x0,y0,z0,x1,y1,z1],"b":"planks"}            solid box
{"box":[...],"b":"brick","hollow":true}              hollow box (walls, floor and ceiling)
{"box":[...],"b":"brick","walls":true}               four walls only
{"cyl":[cx,cz,y0,y1,r],"b":"stone","hollow":false}   upright cylinder (towers, tree trunks)
{"sphere":[cx,cy,cz,r],"b":"leaves"}                 ball (tree tops, domes, snowmen)
{"roof":[x0,z0,x1,z1,y],"b":"red","solid":false}     stepped roof that narrows each layer up from height y
{"set":[[x,y,z],...],"b":"gold"}                     single blocks (details)
{"clear":[x0,y0,z0,x1,y1,z1]}                         carve air (doors, windows, archways)
Ops run in order and later ones overwrite earlier ones. Use 8 to 60 ops. Make it charming and recognizable: give houses doors facing the front (z=0) and glass windows, give trees trunks and leafy tops, add small details like flowers, lamps or a path. Stay inside the plot.`;
}
export function parsePlan(text) {
    const s = String(text ?? ""), a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a < 0 || b <= a) return null;
    try { const p = JSON.parse(s.slice(a, b + 1)); return p && Array.isArray(p.ops) ? { name: String(p.name ?? "A new build").slice(0, 60), description: String(p.description ?? "").slice(0, 220), ops: p.ops } : null; } catch { return null; }
}

// ---------- built-in designs (no AI needed) ----------
function colors(prompt) {
    const found = [];
    for (const w of String(prompt).toLowerCase().split(/[^a-z]+/)) if (COLOR_WORDS[w] && !found.includes(COLOR_WORDS[w])) found.push(COLOR_WORDS[w]);
    return found;
}
const DESIGNS = [
    { words: ["tower", "castle", "fort", "keep", "lighthouse", "spire"], make: (c, W, D, H) => {
        const wall = c[0] ?? "stone", top = c[1] ?? "red", cx = (W - 1) / 2, cz = (D - 1) / 2, r = Math.min(W, D) / 2 - 1.5;
        return { name: "The Watchtower", description: `A tall ${wall} tower with a pointed roof and a lookout at the top.`, ops: [
            { box: [0, 0, 0, W - 1, 0, D - 1], b: "cobble" }, { cyl: [cx, cz, 1, H - 6, r], b: wall, hollow: true },
            { clear: [Math.floor(cx), 1, 0, Math.ceil(cx), 3, Math.floor(cz)] },
            ...[3, 6, 9].map(y => ({ set: [[Math.round(cx), y, Math.round(cz - r)], [Math.round(cx + r), y, Math.round(cz)], [Math.round(cx - r), y, Math.round(cz)]], b: "glass" })),
            { cyl: [cx, cz, H - 5, H - 5, r + 1], b: wall }, { roof: [Math.round(cx - r), Math.round(cz - r), Math.round(cx + r), Math.round(cz + r), H - 4], b: top, solid: true },
            { set: [[Math.round(cx), H - 1, Math.round(cz)]], b: "gold" }] };
    } },
    { words: ["tree", "oak", "forest", "cherry", "blossom", "garden", "park"], make: (c, W, D, H) => {
        const leaf = c[0] ?? ("pink"), cx = (W - 1) / 2, cz = (D - 1) / 2;
        return { name: "The Big Tree", description: `A huge tree with a thick trunk and a round ${leaf} canopy, with flowers around its roots.`, ops: [
            { box: [0, 0, 0, W - 1, 0, D - 1], b: "grass" }, { cyl: [cx, cz, 1, 7, 1.2], b: "log" },
            { sphere: [cx, 9, cz, 4], b: leaf === "pink" ? "pink" : leaf }, { sphere: [cx - 2, 8, cz + 1, 2.5], b: "leaves" }, { sphere: [cx + 2, 8, cz - 1, 2.5], b: "leaves" },
            { set: [[1, 1, 1], [W - 2, 1, 2], [2, 1, D - 2], [W - 3, 1, D - 2], [1, 1, Math.floor(cz)]], b: "yellow" }, { set: [[2, 1, 1], [W - 2, 1, D - 3], [3, 1, D - 2]], b: "red" }] };
    } },
    { words: ["pyramid", "temple", "egypt", "ziggurat"], make: (c, W, D) => {
        const s = c[0] ?? "sand"; return { name: "The Little Pyramid", description: `A stepped ${s} pyramid with a golden cap and a doorway at the front.`, ops: [
            { roof: [0, 0, W - 1, D - 1, 0], b: s, solid: true }, { clear: [Math.floor(W / 2) - 1, 0, 0, Math.floor(W / 2), 1, 3] }, { set: [[Math.floor(W / 2), Math.floor(Math.min(W, D) / 2), Math.floor(D / 2)]], b: "gold" }] };
    } },
    { words: ["snowman", "snow", "statue", "sculpture"], make: (c, W, D) => {
        const cx = (W - 1) / 2, cz = (D - 1) / 2, hat = c[0] ?? "black";
        return { name: "Frosty", description: "A giant snowman in a top hat, with coal buttons and a carrot nose.", ops: [
            { box: [0, 0, 0, W - 1, 0, D - 1], b: "snow" }, { sphere: [cx, 3, cz, 3.2], b: "snow" }, { sphere: [cx, 7.5, cz, 2.4], b: "snow" }, { sphere: [cx, 11, cz, 1.8], b: "snow" },
            { set: [[Math.round(cx), 7, Math.round(cz - 2.4)], [Math.round(cx), 8.5, Math.round(cz - 2.3)]], b: "black" }, { set: [[Math.round(cx), 11, Math.round(cz - 2.2)]], b: "orange" },
            { cyl: [cx, cz, 13, 13, 2.2], b: hat }, { cyl: [cx, cz, 14, 15, 1.3], b: hat }] };
    } },
    { words: ["fountain", "pool", "pond", "well"], make: (c, W, D) => {
        const cx = (W - 1) / 2, cz = (D - 1) / 2; return { name: "The Plaza Fountain", description: "A round stone fountain with a basin of blue water and a little spire.", ops: [
            { box: [0, 0, 0, W - 1, 0, D - 1], b: "cobble" }, { cyl: [cx, cz, 1, 2, 4.5], b: "stone", hollow: true }, { cyl: [cx, cz, 1, 1, 3.6], b: c[0] ?? "blue" },
            { cyl: [cx, cz, 1, 5, 0.8], b: "white" }, { cyl: [cx, cz, 6, 6, 1.8], b: "stone" }, { set: [[Math.round(cx), 7, Math.round(cz)]], b: "gold" }] };
    } },
    { words: [], make: (c, W, D, H) => { // a house: the default
        const wall = c[0] ?? "planks", roof = c[1] ?? (c[0] ? "brick" : "red"), x0 = 1, z0 = 2, x1 = W - 2, z1 = D - 2, top = Math.min(H - 6, 5), mid = Math.floor((x0 + x1) / 2);
        return { name: "Cozy Cottage", description: `A little ${wall} cottage with a ${roof} roof, glass windows and a flower path to the door.`, ops: [
            { box: [0, 0, 0, W - 1, 0, D - 1], b: "grass" }, { box: [x0, 0, z0, x1, 0, z1], b: "planks" },
            { box: [x0, 1, z0, x1, top, z1], b: wall, walls: true }, { box: [x0, 1, z0, x0, top, z0], b: "log" }, { box: [x1, 1, z0, x1, top, z0], b: "log" }, { box: [x0, 1, z1, x0, top, z1], b: "log" }, { box: [x1, 1, z1, x1, top, z1], b: "log" },
            { clear: [mid, 1, z0, mid + 1, 3, z0] }, { box: [x0 + 1, 2, z0, x0 + 2, 3, z0], b: "glass" }, { box: [x1 - 2, 2, z0, x1 - 1, 3, z0], b: "glass" }, { box: [x0, 2, z0 + 2, x0, 3, z1 - 2], b: "glass" }, { box: [x1, 2, z0 + 2, x1, 3, z1 - 2], b: "glass" },
            { roof: [x0 - 1, z0 - 1, x1 + 1, z1 + 1, top + 1], b: roof, solid: false }, { box: [x1 - 2, top + 1, z1 - 2, x1 - 2, top + 4, z1 - 2], b: "brick" },
            { box: [mid, 0, 0, mid + 1, 0, z0 - 1], b: "cobble" }, { set: [[mid - 1, 1, 0], [mid + 2, 1, 1], [mid - 1, 1, 1], [mid + 2, 1, 0]], b: "pink" }] };
    } }
];
export function templatePlan(prompt, W, D, H) {
    const words = String(prompt).toLowerCase(), c = colors(prompt);
    const d = DESIGNS.find(x => x.words.some(w => words.includes(w))) ?? DESIGNS.at(-1);
    return d.make(c, W, D, H);
}
