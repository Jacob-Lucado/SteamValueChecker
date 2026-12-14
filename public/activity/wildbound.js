// Wildbound: a retro critter-catching adventure, drawn pixel by pixel on a canvas. The world comes from the game's seed,
// so everyone walks the same map and sees each other wandering it. Wild battles run right here in the browser; when the
// Showdown starts, the server referees and this file just shows the battle and sends your picks.
import { SPECIES, TYPES, MOVES, STARTERS, MAX_TEAM, BIOMES, TILE, MW, MH, T, SOLID, WILD_TILE, makeMap, biomeAt, encounter, critter, stats, movesAt, learnsAt, useMove, first, bestMove, catchChance, xpNeed, xpFrom } from "./wildworld.js";
import { useMenu } from "./gamemenu.js";

const STEP_MS = 165, VIEW_TILES = 21;
const nm = c => c.nick || SPECIES[c.s].name;
const maxHp = c => stats(c.s, c.lv).hp;
const hash = s => { let x = 2166136261; for (const ch of String(s)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619); return x >>> 0; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- pixel art: the critters ----------
// Every critter is drawn from its `look` on a 32x32 grid, then outlined and shaded, so they all share one style.
const spriteCache = new Map();
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
export function critterSprite(sp, frame = 0) {
  const key = sp + ":" + frame; if (spriteCache.has(key)) return spriteCache.get(key);
  const L = SPECIES[sp].look, cv = document.createElement("canvas"); cv.width = cv.height = 32;
  const g = cv.getContext("2d");
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx, cy, rx, ry, c) => { g.fillStyle = c; for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.6) + (y * y) / (ry * ry + 0.6) <= 1) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1); };
  const tri = (x0, y0, x1, y1, x2, y2, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill(); };
  const bob = frame ? 1 : 0;
  // body shapes: each says where its head is (hx, hy, r) and where a tail starts (tx, ty)
  let A;
  const legs = (xs, y, h, w = 2, c = shade(L.c1, 0.75)) => xs.forEach((x, i) => rect(x, y + ((i + frame) % 2 ? 0 : 0), w, h, c));
  switch (L.body) {
    case "fox": legs([9, 12, 18, 21], 23, 5); disc(15, 20 - bob, 8, 5, L.c1); disc(15, 22 - bob, 6, 2, L.c2); disc(23, 13 - bob, 6, 5, L.c1); disc(26, 15 - bob, 3, 2, L.c2); A = { hx: 23, hy: 13 - bob, r: 5, tx: 7, ty: 18 - bob, ex: 26, ey: 12 - bob }; break;
    case "small": legs([11, 18], 24, 4, 3); disc(15, 21 - bob, 6, 5, L.c1); disc(16, 23 - bob, 4, 2, L.c2); disc(21, 15 - bob, 5, 5, L.c1); disc(24, 17 - bob, 2, 2, L.c2); A = { hx: 21, hy: 15 - bob, r: 5, tx: 9, ty: 19 - bob, ex: 23, ey: 14 - bob }; break;
    case "big": legs([8, 12, 19, 23], 23, 6, 3); disc(15, 18 - bob, 10, 7, L.c1); disc(15, 21 - bob, 7, 3, L.c2); disc(25, 14 - bob, 6, 5, L.c1); disc(28, 16 - bob, 3, 2, L.c2); A = { hx: 25, hy: 14 - bob, r: 5, tx: 5, ty: 16 - bob, ex: 27, ey: 12 - bob }; break;
    case "long": disc(14, 21 - bob, 11, 4, L.c1); disc(15, 23 - bob, 8, 2, L.c2); disc(25, 17 - bob, 5, 4, L.c1); disc(28, 19 - bob, 2, 2, L.c2); rect(9, 24, 4, 2, shade(L.c1, 0.75)); rect(18, 24, 4, 2, shade(L.c1, 0.75)); A = { hx: 25, hy: 17 - bob, r: 4, tx: 3, ty: 21 - bob, ex: 27, ey: 15 - bob }; break;
    case "blob": disc(16, 19 - bob, 10, 8 + bob, L.c1); disc(16, 23 - bob, 7, 3, L.c2); A = { hx: 18, hy: 14 - bob, r: 6, tx: 6, ty: 20, ex: 21, ey: 15 - bob, two: true }; break;
    case "fawn": legs([10, 13, 18, 21], 22, 7, 2); disc(15, 19 - bob, 7, 4, L.c1); disc(15, 21 - bob, 5, 1, L.c2); rect(20, 12 - bob, 3, 6, L.c1); disc(23, 11 - bob, 4, 4, L.c1); disc(26, 12 - bob, 2, 2, L.c2); A = { hx: 23, hy: 11 - bob, r: 4, tx: 8, ty: 17 - bob, ex: 25, ey: 10 - bob }; break;
    case "snail": disc(17, 25, 12, 3, L.c1); disc(27, 21 - bob, 3, 4, L.c1); disc(13, 17 - bob, 8, 8, L.c3); disc(13, 17 - bob, 5, 5, shade(L.c3, 1.25)); disc(13, 17 - bob, 2, 2, L.c3); A = { hx: 27, hy: 19 - bob, r: 3, tx: 5, ty: 25, ex: 28, ey: 19 - bob }; break;
    case "round": legs([11, 19], 25, 3, 3); disc(16, 20 - bob, 9, 7, L.c1); disc(20, 21 - bob, 6, 5, L.c2); A = { hx: 22, hy: 18 - bob, r: 4, tx: 6, ty: 20, ex: 24, ey: 17 - bob, face: true }; break;
    case "bird": rect(13, 25, 1, 4, "#c98a2b"); rect(18, 25, 1, 4, "#c98a2b"); disc(16, 19 - bob, 8, 8, L.c1); disc(17, 21 - bob, 5, 5, L.c2); disc(10, 19 - bob, 4, 6, shade(L.c1, 0.8)); tri(22, 14 - bob, 26, 15 - bob, 22, 17 - bob, L.c3); A = { hx: 18, hy: 12 - bob, r: 6, tx: 6, ty: 24, ex: 19, ey: 13 - bob, two: true }; break;
    case "bug": for (const x of [10, 15, 20]) { rect(x, 24, 1, 4, "#1d1a2b"); } disc(15, 20 - bob, 9, 6, L.c1); disc(25, 20 - bob, 4, 3, shade(L.c1, 0.7)); A = { hx: 25, hy: 19 - bob, r: 3, tx: 5, ty: 20, ex: 26, ey: 19 - bob }; break;
    default: disc(16, 20, 8, 7, L.c1); A = { hx: 20, hy: 14, r: 5, tx: 8, ty: 20, ex: 22, ey: 14 };
  }
  // tails
  const fl = frame ? 1 : 0;
  switch (L.tail) {
    case "flame": tri(A.tx + 2, A.ty + 2, A.tx - 6, A.ty - 6 - fl, A.tx + 1, A.ty - 3, L.c3); tri(A.tx + 1, A.ty + 1, A.tx - 3, A.ty - 4 + fl, A.tx + 1, A.ty - 1, "#fff2a8"); break;
    case "fin": tri(A.tx + 2, A.ty, A.tx - 4, A.ty - 4, A.tx - 4, A.ty + 3, L.c3); break;
    case "leaf": disc(A.tx - 2, A.ty - 2, 3, 2, "#5fd067"); break;
    case "bolt": g.fillStyle = L.c3; [[0, 0], [-1, -1], [-2, -2], [-1, -3], [0, -4], [-1, -5], [-2, -6], [-3, -7], [-2, -8]].forEach(([dx, dy]) => g.fillRect(A.tx + dx * 2, A.ty + dy * 1.4 - fl, 3, 2)); break;
    case "puff": disc(A.tx, A.ty, 3, 3, "#ffffff"); break;
    case "crystal": tri(A.tx + 2, A.ty, A.tx - 5, A.ty - 7, A.tx - 1, A.ty + 1, L.c3); tri(A.tx + 1, A.ty + 1, A.tx - 6, A.ty - 1, A.tx - 2, A.ty + 3, shade(L.c3, 1.2)); break;
    default: break;
  }
  // ears, horns and the like
  const hx = A.hx, hy = A.hy, r = A.r;
  switch (L.ears) {
    case "point": tri(hx - 3, hy - r + 2, hx - 2, hy - r - 4, hx + 1, hy - r + 1, L.c1); tri(hx + 1, hy - r + 2, hx + 3, hy - r - 4, hx + 4, hy - r + 2, L.c1); px(hx - 2, hy - r - 1, L.c2); px(hx + 3, hy - r - 1, L.c2); break;
    case "round": disc(hx - 3, hy - r + 1, 2, 2, L.c1); disc(hx + 2, hy - r + 1, 2, 2, L.c1); break;
    case "horn": tri(hx - 2, hy - r + 1, hx - 5, hy - r - 5, hx, hy - r, L.c2); tri(hx + 2, hy - r + 1, hx + 4, hy - r - 5, hx + 4, hy - r + 1, L.c2); break;
    case "leaf": rect(hx - 2, hy - r - 4, 1, 5, "#8a5a2b"); rect(hx + 2, hy - r - 5, 1, 6, "#8a5a2b"); disc(hx - 4, hy - r - 4, 2, 1, L.c3); disc(hx + 4, hy - r - 5, 2, 1, L.c3); disc(hx, hy - r - 6, 1, 1, L.c3); break;
    case "antenna": rect(hx - 1, hy - r - 4, 1, 4, "#1d1a2b"); rect(hx + 2, hy - r - 5, 1, 5, "#1d1a2b"); px(hx - 1, hy - r - 5, L.c3); px(hx + 2, hy - r - 6, L.c3); break;
    case "tuft": tri(hx - 4, hy - r + 2, hx - 6, hy - r - 3, hx - 1, hy - r + 1, L.c1); tri(hx + 1, hy - r + 1, hx + 5, hy - r - 3, hx + 4, hy - r + 2, L.c1); break;
    case "long": disc(hx - 2, hy - r - 4, 1, 5, L.c1); disc(hx + 1, hy - r - 5, 1, 5, L.c1); px(hx + 1, hy - r - 5, "#ffc2d6"); break;
    default: break;
  }
  // extras
  switch (L.extra) {
    case "spikes": for (let i = 0; i < 6; i++) tri(9 + i * 2.4, 15 - bob + Math.abs(i - 2.5), 10 + i * 2.4, 10 - bob + Math.abs(i - 2.5), 12 + i * 2.4, 15 - bob + Math.abs(i - 2.5), i % 2 ? L.c3 : shade(L.c1, 0.6)); break;
    case "shell": rect(15, 14 - bob, 1, 12, shade(L.c1, 0.6)); px(11, 17 - bob, L.c2); px(19, 18 - bob, L.c2); break;
    case "spots": px(11, 17, L.c2); px(13, 15, L.c2); px(20, 22, L.c2); px(9, 21, L.c2); break;
    case "crystal": for (let i = 0; i < 4; i++) tri(10 + i * 3, 13 - bob, 11 + i * 3, 8 - bob - (i % 2) * 2, 12 + i * 3, 13 - bob, L.c3); break;
    case "whisker": rect(hx + 3, hy + 1, 3, 1, "#e8eef8"); rect(hx + 3, hy + 3, 3, 1, "#e8eef8"); break;
    default: break;
  }
  // eyes
  const eye = (x, y) => { rect(x, y, 2, 2, "#1b1b2b"); px(x, y, "#ffffff"); };
  if (A.two) { eye(A.ex - 3, A.ey); eye(A.ex + 1, A.ey); } else eye(A.ex, A.ey);
  if (A.face) { px(hx + 4, hy + 2, "#1b1b2b"); }
  // a dark outline around everything, and a shadow on the bottom edges: the retro look
  const img = g.getImageData(0, 0, 32, 32), d = img.data, out = new Uint8ClampedArray(d);
  const a = (x, y) => (x < 0 || y < 0 || x > 31 || y > 31 ? 0 : d[(y * 32 + x) * 4 + 3]);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    if (!a(x, y) && (a(x + 1, y) || a(x - 1, y) || a(x, y + 1) || a(x, y - 1))) { out[i] = 29; out[i + 1] = 26; out[i + 2] = 43; out[i + 3] = 255; }
    else if (a(x, y) && !a(x, y + 1)) { out[i] *= 0.72; out[i + 1] *= 0.72; out[i + 2] *= 0.72; }
    else if (a(x, y) && !a(x, y - 1)) { out[i] = Math.min(255, out[i] * 1.12 + 10); out[i + 1] = Math.min(255, out[i + 1] * 1.12 + 10); out[i + 2] = Math.min(255, out[i + 2] * 1.12 + 10); }
  }
  g.putImageData(new ImageData(out, 32, 32), 0, 0);
  if (L.extra === "glow") { g.globalCompositeOperation = "destination-over"; g.fillStyle = L.c3 + "55"; g.beginPath(); g.arc(16, 18, 15, 0, 7); g.fill(); g.globalCompositeOperation = "source-over"; }
  spriteCache.set(key, cv); return cv;
}

// the trainers: a little walker in four directions, two steps each, in a color that's yours
function trainerSprite(seed, dir, step) {
  const key = `t${seed}:${dir}:${step}`; if (spriteCache.has(key)) return spriteCache.get(key);
  const cv = document.createElement("canvas"); cv.width = 16; cv.height = 20; const g = cv.getContext("2d");
  const hue = seed % 360, shirt = `hsl(${hue} 65% 50%)`, shirtD = `hsl(${hue} 65% 36%)`, hair = ["#3b2a1f", "#e0b04a", "#7a3b1f", "#1f1f2b", "#c25a3a"][seed % 5], skin = ["#f2c9a0", "#d9a37a", "#a86d48", "#7a4a2e"][(seed >> 3) % 4];
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const lift = step ? 1 : 0;
  // legs
  r(5, 15, 2, 4 - (step === 1 ? 1 : 0), "#2b3550"); r(9, 15, 2, 4 - (step === 2 ? 1 : 0), "#2b3550"); r(5, 18 - (step === 1 ? 1 : 0), 2, 1, "#1b1b2b"); r(9, 18 - (step === 2 ? 1 : 0), 2, 1, "#1b1b2b");
  // body
  r(4, 9, 8, 6, shirt); r(4, 13, 8, 2, shirtD); r(3, 10, 1, 4, skin); r(12, 10, 1, 4, skin);
  // head
  r(4, 2 - lift * 0, 8, 7, skin);
  if (dir === "up") r(4, 2, 8, 6, hair);
  else { r(4, 1, 8, 3, hair); r(3, 2, 1, 4, hair); r(12, 2, 1, 4, hair); }
  if (dir === "down") { r(6, 5, 1, 2, "#1b1b2b"); r(9, 5, 1, 2, "#1b1b2b"); }
  if (dir === "left") { r(3, 2, 2, 5, hair); r(5, 5, 1, 2, "#1b1b2b"); }
  if (dir === "right") { r(11, 2, 2, 5, hair); r(10, 5, 1, 2, "#1b1b2b"); }
  // backpack strap and a cap brim, for character
  if (dir !== "up") r(4, 9, 1, 5, "#7a4a2e"); else r(5, 9, 6, 5, "#8a5a2b");
  // outline
  const img = g.getImageData(0, 0, 16, 20), d = img.data, out = new Uint8ClampedArray(d), al = (x, y) => (x < 0 || y < 0 || x > 15 || y > 19 ? 0 : d[(y * 16 + x) * 4 + 3]);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4; if (!al(x, y) && (al(x + 1, y) || al(x - 1, y) || al(x, y + 1) || al(x, y - 1))) { out[i] = 29; out[i + 1] = 26; out[i + 2] = 43; out[i + 3] = 230; } }
  g.putImageData(new ImageData(out, 16, 20), 0, 0);
  spriteCache.set(key, cv); return cv;
}

// ---------- pixel art: the world ----------
function paintMap(map, water) {
  const cv = document.createElement("canvas"); cv.width = MW * TILE; cv.height = MH * TILE;
  const top = document.createElement("canvas"); top.width = cv.width; top.height = cv.height;
  const g = cv.getContext("2d"), tg = top.getContext("2d");
  let s = 12345;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const r = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const speck = (x, y, cols, n) => { for (let i = 0; i < n; i++) r(g, x + Math.floor(rnd() * 16), y + Math.floor(rnd() * 16), 1, 1, cols[Math.floor(rnd() * cols.length)]); };
  const grass = (x, y) => { r(g, x, y, 16, 16, "#6fbf4f"); speck(x, y, ["#5fae42", "#84cf60", "#5fae42"], 9); };
  const snow = (x, y) => { r(g, x, y, 16, 16, "#eef5fb"); speck(x, y, ["#dbe8f3", "#ffffff"], 7); };
  const cave = (x, y) => { r(g, x, y, 16, 16, "#4b3f63"); speck(x, y, ["#3e3454", "#57496f"], 10); };
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    s = (tx * 73856093) ^ (ty * 19349663) ^ 0x9e37;
    const t = map.tiles[ty * MW + tx], x = tx * TILE, y = ty * TILE, b = biomeAt(tx, ty);
    const floor = () => (b === "snow" ? snow(x, y) : b === "cave" ? cave(x, y) : grass(x, y));
    switch (t) {
      case T.GRASS: grass(x, y); break;
      case T.FLOWER: grass(x, y); for (let i = 0; i < 3; i++) { const fx = x + 2 + Math.floor(rnd() * 11), fy = y + 2 + Math.floor(rnd() * 11), c = ["#ff6b8b", "#ffe15a", "#ffffff", "#b58cff"][Math.floor(rnd() * 4)]; r(g, fx, fy, 2, 2, c); r(g, fx + 2, fy + 1, 1, 1, "#4c9a35"); } break;
      case T.TALL: grass(x, y); for (let i = 0; i < 7; i++) { const bx = x + 1 + Math.floor(rnd() * 14), by = y + 4 + Math.floor(rnd() * 9); r(g, bx, by, 1, 4, "#3f8f3a"); r(g, bx, by, 1, 1, "#9be36f"); r(g, bx + 1, by + 1, 1, 3, "#2f7a30"); } break;
      case T.PATH: r(g, x, y, 16, 16, "#d8b77a"); speck(x, y, ["#c59f63", "#e6c992", "#bf9a5c"], 8); break;
      case T.PLAZA: r(g, x, y, 16, 16, "#bdb7aa"); r(g, x, y + 7, 16, 1, "#a19b8e"); r(g, x + ((ty % 2) ? 4 : 11), y, 1, 7, "#a19b8e"); r(g, x + ((ty % 2) ? 11 : 4), y + 8, 1, 8, "#a19b8e"); speck(x, y, ["#cdc8bd"], 4); break;
      case T.SAND: r(g, x, y, 16, 16, "#ead59f"); speck(x, y, ["#dcc58c", "#f4e3b8"], 8); break;
      case T.WATER: case T.BRIDGE: {
        r(g, x, y, 16, 16, "#3f8fd6"); speck(x, y, ["#357cc0"], 6);
        for (let i = 0; i < 2; i++) { const wy = y + 3 + ((i * 7 + water * 3 + tx) % 12); r(g, x + 2 + ((tx * 5 + i * 6 + water * 2) % 8), wy, 5, 1, "#7cc0f3"); }
        if (t === T.BRIDGE) { r(g, x, y + 2, 16, 12, "#a8763e"); for (let i = 0; i < 4; i++) r(g, x + i * 4, y + 2, 1, 12, "#7d5429"); r(g, x, y + 2, 16, 1, "#c99a5c"); r(g, x, y + 13, 16, 1, "#5e3d1c"); }
        break;
      }
      case T.REEDS: grass(x, y); r(g, x, y + 10, 16, 6, "#58a7d9"); for (let i = 0; i < 6; i++) { const bx = x + 1 + Math.floor(rnd() * 14); r(g, bx, y + 3 + Math.floor(rnd() * 4), 1, 10, "#7a9a3a"); r(g, bx, y + 2 + Math.floor(rnd() * 3), 1, 3, "#8a5a2b"); } break;
      case T.TREE: {
        floor(); r(g, x + 6, y + 9, 4, 7, "#6b4a2b"); r(g, x + 6, y + 9, 1, 7, "#53381f");
        const c = (cx, cy, rr, col) => { tg.fillStyle = col; tg.beginPath(); tg.arc(cx, cy, rr, 0, 7); tg.fill(); };
        c(x + 8, y + 3, 8, "#1f5a2c"); c(x + 8, y + 2, 7, "#2f7d3a"); c(x + 6, y, 3, "#4fa34a"); c(x + 11, y + 4, 2, "#3f8f3a");
        break;
      }
      case T.PINE: {
        snow(x, y); r(g, x + 7, y + 11, 3, 5, "#6b4a2b");
        const tri = (yy, w, col) => { tg.fillStyle = col; tg.beginPath(); tg.moveTo(x + 8, yy - 7); tg.lineTo(x + 8 - w, yy); tg.lineTo(x + 8 + w, yy); tg.closePath(); tg.fill(); };
        tri(y + 12, 7, "#24573f"); tri(y + 7, 6, "#2c6b4f"); tri(y + 2, 4, "#2c6b4f"); tg.fillStyle = "#ffffff"; tg.fillRect(x + 6, y - 5, 4, 2); tg.fillRect(x + 3, y + 1, 3, 1); tg.fillRect(x + 10, y + 6, 3, 1);
        break;
      }
      case T.SNOW: snow(x, y); break;
      case T.DRIFT: snow(x, y); for (let i = 0; i < 3; i++) { const bx = x + 1 + Math.floor(rnd() * 10), by = y + 3 + Math.floor(rnd() * 9); r(g, bx, by, 5, 2, "#cfe0ee"); r(g, bx + 1, by - 1, 3, 1, "#ffffff"); } r(g, x + Math.floor(rnd() * 14), y + Math.floor(rnd() * 14), 1, 1, "#9ee6ff"); break;
      case T.ICE: r(g, x, y, 16, 16, "#bfe6f7"); r(g, x + 2 + (tx % 5), y + 4, 6, 1, "#ffffff"); r(g, x + 8, y + 11, 4, 1, "#e4f6fd"); break;
      case T.CAVE: cave(x, y); break;
      case T.MOSS: cave(x, y); for (let i = 0; i < 6; i++) { const bx = x + 1 + Math.floor(rnd() * 14), by = y + 1 + Math.floor(rnd() * 14); r(g, bx, by, 2, 2, "#3f8f6a"); r(g, bx, by, 1, 1, "#7ff0c0"); } break;
      case T.CRYSTAL: {
        cave(x, y);
        const sh = (cx, h, col) => { tg.fillStyle = col; tg.beginPath(); tg.moveTo(cx, y + 14 - h); tg.lineTo(cx - 3, y + 14); tg.lineTo(cx + 3, y + 14); tg.closePath(); tg.fill(); };
        const col = (tx + ty) % 2 ? "#9ee6ff" : "#c8b6ff"; sh(x + 5, 12, shade(col, 0.75)); sh(x + 10, 15, col); sh(x + 12, 8, shade(col, 0.9)); tg.fillStyle = "#ffffff"; tg.fillRect(x + 10, y + 2, 1, 5);
        break;
      }
      case T.ROCK: floor(); r(g, x + 1, y + 4, 14, 11, "#6d6a7a"); r(g, x + 3, y + 2, 10, 4, "#7f7c8d"); r(g, x + 4, y + 3, 4, 2, "#9a97a8"); r(g, x + 1, y + 13, 14, 2, "#55525f"); break;
      case T.HOUSE: grass(x, y); break;
      default: floor();
    }
  }
  // houses, the stall, signs, lamps: drawn whole over the tiles
  for (const hs of map.props.houses) {
    const x = hs.x * TILE, y = hs.y * TILE, roof = ["#c0504d", "#4d7cc0", "#8a5ac0", "#c08a3a"][(hs.x + hs.y) % 4];
    r(g, x + 2, y + 18, 44, 30, "#e8d2a8"); r(g, x + 2, y + 44, 44, 4, "#c7ad80");
    for (let i = 0; i < 5; i++) r(g, x + 2, y + 22 + i * 5, 44, 1, "#d8c095");
    r(g, x + 19, y + 32, 10, 16, "#7d5429"); r(g, x + 26, y + 40, 2, 2, "#ffd23f");
    r(g, x + 7, y + 26, 8, 7, "#8fd3ff"); r(g, x + 33, y + 26, 8, 7, "#8fd3ff"); r(g, x + 10, y + 26, 1, 7, "#5e3d1c"); r(g, x + 36, y + 26, 1, 7, "#5e3d1c");
    tg.fillStyle = shade(roof, 0.7); tg.beginPath(); tg.moveTo(x - 2, y + 20); tg.lineTo(x + 24, y - 4); tg.lineTo(x + 50, y + 20); tg.closePath(); tg.fill();
    tg.fillStyle = roof; tg.beginPath(); tg.moveTo(x + 1, y + 18); tg.lineTo(x + 24, y - 1); tg.lineTo(x + 47, y + 18); tg.closePath(); tg.fill();
    tg.fillStyle = "#7d5429"; tg.fillRect(x + 34, y + 2, 5, 9);
  }
  const st = map.props.stall, sx = st.x * TILE, sy = st.y * TILE;
  r(g, sx - 6, sy + 6, 28, 10, "#a8763e"); r(g, sx - 6, sy + 6, 28, 2, "#c99a5c");
  for (let i = 0; i < 7; i++) r(tg, sx - 8 + i * 4, sy - 4, 4, 8, i % 2 ? "#ffffff" : "#3fa7ff");
  r(g, sx - 2, sy + 2, 3, 3, "#ffd23f"); r(g, sx + 4, sy + 2, 3, 3, "#ff6b8b"); r(g, sx + 10, sy + 2, 3, 3, "#5fd067");
  for (const sg of map.props.signs) { const x = sg.x * TILE, y = sg.y * TILE; r(g, x + 7, y + 8, 2, 8, "#6b4a2b"); r(g, x + 2, y + 2, 12, 8, "#a8763e"); r(g, x + 2, y + 9, 12, 1, "#5e3d1c"); r(g, x + 4, y + 4, 8, 1, "#5e3d1c"); r(g, x + 4, y + 6, 6, 1, "#5e3d1c"); }
  for (const lp of map.props.lamps) { const x = lp.x * TILE, y = lp.y * TILE; r(g, x + 7, y + 2, 2, 14, "#3b3b46"); r(tg, x + 5, y - 3, 6, 5, "#3b3b46"); r(tg, x + 6, y - 2, 4, 3, "#ffe68a"); }
  return { base: cv, top };
}

// ---------- the game ----------
export function mountWild(el, { h, sfx, clock, getGame, report, toast }) {
  const first0 = getGame(); if (!first0) return { destroy() {} };
  const seed = first0.seed, map = makeMap(seed), frames = [paintMap(map, 0), paintMap(map, 1)];
  const SAVE = `svc_wild_${seed}`;
  const canvas = h("canvas", { class: "wb-canvas", tabindex: "0", "aria-label": "Wildbound world. Move with WASD or the arrow keys, E to interact." });
  const ctx = canvas.getContext("2d");
  const hud = h("div", { class: "wb-hud" }), over = h("div", { class: "wb-over" });
  el.replaceChildren(h("div", { class: "wb" }, canvas, hud, over));
  sfx?.preload?.(["grass_shuffle", "punch", "punch_2", "swipe", "gem_collect", "chest_open", "coin_collect", "xylophone_chime_quick", "harpsichord_chime_positive", "pop_2", "splash_quick", "whoosh_1", "munching_food"]);

  // ---- your adventure, saved in this browser so a reload doesn't lose it ----
  let save = null; try { save = JSON.parse(localStorage.getItem(SAVE) || "null"); } catch { save = null; }
  const S = save ?? { team: [], charms: 5, berries: 2, dex: [], catches: 0, opened: [], x: 48, y: 41, stallAt: 0 };
  const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* fine */ } };
  const meSeat = () => getGame()?.players?.find(p => p.me);
  let me = { x: S.x, y: S.y, fx: S.x, fy: S.y, dir: "down", moving: null, t0: 0, step: 0 }, pal = { x: S.x, y: S.y + 1, fx: S.x, fy: S.y + 1 };
  const ghosts = new Map(); // other players, smoothed
  let mode = "walk", battle = null, dialog = null, biome = biomeAt(me.x, me.y), banner = { text: BIOMES[biome], until: performance.now() + 2500 };
  let sinceFight = 0, lastPos = "", teamSig = "", alive = true, raf = 0, music = null, offAt = 0;
  const myColor = hash(meSeat()?.id ?? "me");
  const keys = new Set();
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const KEYDIR = { w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right" };
  const menu = useMenu({ id: "wild", name: "Wildbound", live: true,
    actions: [{ id: "up", label: "Walk up", key: "w" }, { id: "down", label: "Walk down", key: "s" }, { id: "left", label: "Walk left", key: "a" }, { id: "right", label: "Walk right", key: "d" }, { id: "use", label: "Talk, rest, open", key: "e" }],
    onOpen: () => keys.clear(), escape: () => { if (dialog) { closeDialog(); return true; } return false; } });

  function sendTeam(force) {
    const sig = JSON.stringify(S.team.map(c => [c.s, c.lv])) + S.catches + ":" + S.dex.length;
    if (!force && sig === teamSig) return; teamSig = sig;
    report({ type: "wb-team", team: S.team.map(c => ({ s: c.s, lv: c.lv })), dex: S.dex.length, catches: S.catches });
  }
  const leadIdx = () => S.team.findIndex(c => c.hp > 0);
  const addDex = sp => { if (!S.dex.includes(sp)) S.dex.push(sp); };

  // ---- input ----
  const onKey = e => {
    if (!alive || e.target?.tagName === "INPUT" || e.target?.tagName === "SELECT") return;
    const k = (e.key ?? "").toLowerCase();
    if (e.type === "keyup") { if (KEYDIR[k]) keys.delete(KEYDIR[k]); return; }
    if (battleKeys(k, e)) return;
    if (dialog && (k === "e" || k === " " || k === "enter")) { e.preventDefault(); closeDialog(); return; }
    if (mode !== "walk") return;
    if (KEYDIR[k]) { keys.add(KEYDIR[k]); e.preventDefault(); }
    else if (k === "e" || k === " " || k === "enter") { e.preventDefault(); interact(); }
  };
  addEventListener("keydown", onKey); addEventListener("keyup", onKey);

  // touch: a d-pad and a button, only on touch screens
  const touch = matchMedia?.("(pointer: coarse)").matches;
  if (touch) {
    const pad = h("div", { class: "wb-pad" });
    for (const d of ["up", "left", "right", "down"]) {
      const b = h("button", { class: "wb-pd " + d, "aria-label": `Walk ${d}`, text: { up: "▲", down: "▼", left: "◀", right: "▶" }[d] });
      b.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(d); }); for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => keys.delete(d));
      pad.append(b);
    }
    const act = h("button", { class: "wb-act", "aria-label": "Interact", text: "A" }); act.addEventListener("click", () => (dialog ? closeDialog() : interact()));
    el.querySelector(".wb").append(pad, act);
  }

  // ---- talking to the world ----
  function say(text) { dialog = text; drawHud(); }
  function closeDialog() { dialog = null; drawHud(); }
  const near = (x, y, d = 1) => Math.abs(me.x - x) <= d && Math.abs(me.y - y) <= d;
  function interact() {
    const P = map.props, [dx, dy] = DIRS[me.dir], fx = me.x + dx, fy = me.y + dy;
    const chest = P.chests.find(c => !S.opened.includes(c.id) && ((c.x === fx && c.y === fy) || near(c.x, c.y, 0) || (Math.abs(c.x - me.x) + Math.abs(c.y - me.y) === 1)));
    if (chest) {
      S.opened.push(chest.id); const ch = 2 + (chest.id % 2), be = 1; S.charms += ch; S.berries += be; persist();
      sfx?.sample?.("chest_open", { vol: 0.7 }); say(`You opened a chest: ${ch} charms and a berry!`); return;
    }
    if (near(P.fire.x, P.fire.y, 1)) {
      for (const c of S.team) c.hp = maxHp(c); persist(); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.6 });
      say(S.team.length ? "Your critters warm up by the fire. Everyone's fully healed!" : "The fire crackles. Nice and warm."); return;
    }
    if (near(P.stall.x, P.stall.y, 1)) {
      const wait = Math.ceil((S.stallAt + 45_000 - Date.now()) / 1000);
      if (wait > 0) { say(`"Fresh charms are on the way. Come back in ${wait} seconds!"`); return; }
      S.stallAt = Date.now(); S.charms += 3; S.berries += 1; persist(); sfx?.sample?.("coin_collect", { vol: 0.6 });
      say(`"Here you go, on the house: 3 charms and a berry. Good luck out there!"`); return;
    }
    const sign = P.signs.find(sg => (sg.x === fx && sg.y === fy) || near(sg.x, sg.y, 0));
    if (sign) { say(sign.text); return; }
  }
  function hint() {
    const P = map.props;
    if (P.chests.some(c => !S.opened.includes(c.id) && Math.abs(c.x - me.x) + Math.abs(c.y - me.y) <= 1)) return "Open the chest";
    if (near(P.fire.x, P.fire.y, 1)) return "Rest by the fire";
    if (near(P.stall.x, P.stall.y, 1)) return "Get charms at the stall";
    const [dx, dy] = DIRS[me.dir];
    if (P.signs.some(sg => sg.x === me.x + dx && sg.y === me.y + dy)) return "Read the sign";
    return null;
  }

  // ---- walking ----
  const blocked = (x, y) => {
    if (x < 0 || y < 0 || x >= MW || y >= MH) return true;
    if (SOLID.has(map.tiles[y * MW + x])) return true;
    const P = map.props;
    if (P.chests.some(c => c.x === x && c.y === y && !S.opened.includes(c.id))) return true;
    if (P.fire.x === x && P.fire.y === y) return true;
    if (P.signs.some(sg => sg.x === x && sg.y === y)) return true;
    if (Math.abs(P.stall.x - x) <= 1 && P.stall.y === y) return true;
    return false;
  };
  function walk(now) {
    if (me.moving) {
      const k = Math.min(1, (now - me.t0) / STEP_MS);
      me.fx = me.moving.fx + (me.x - me.moving.fx) * k; me.fy = me.moving.fy + (me.y - me.moving.fy) * k;
      pal.fx = pal.moving ? pal.moving.fx + (pal.x - pal.moving.fx) * k : pal.x; pal.fy = pal.moving ? pal.moving.fy + (pal.y - pal.moving.fy) * k : pal.y;
      if (k < 1) return;
      me.moving = null; pal.moving = null; me.fx = me.x; me.fy = me.y; pal.fx = pal.x; pal.fy = pal.y;
      arrived();
      if (mode !== "walk") return;
    }
    if (mode !== "walk" || dialog) return;
    const d = ["up", "down", "left", "right"].find(x => keys.has(x)); if (!d) return;
    me.dir = d; const [dx, dy] = DIRS[d], nx = me.x + dx, ny = me.y + dy;
    if (blocked(nx, ny)) return;
    me.moving = { fx: me.x, fy: me.y }; me.t0 = now; me.step = (me.step + 1) % 4;
    pal.moving = { fx: pal.x, fy: pal.y }; pal.x = me.x; pal.y = me.y;
    me.x = nx; me.y = ny;
  }
  function arrived() {
    S.x = me.x; S.y = me.y;
    const t = map.tiles[me.y * MW + me.x], b = biomeAt(me.x, me.y);
    if (b !== biome) { biome = b; banner = { text: BIOMES[b], until: performance.now() + 2500 }; }
    if (WILD_TILE.has(t)) {
      if (Math.random() < 0.35) sfx?.sample?.("grass_shuffle", { vol: 0.25, rate: 0.9 + Math.random() * 0.3 });
      sinceFight++;
      if (sinceFight >= 4 && leadIdx() >= 0 && Math.random() < 0.13 && getGame()?.phase === "explore") { sinceFight = 0; startWild(encounter(me.x, me.y, Math.random)); }
    }
  }

  // ---- drawing the world ----
  function resize() { const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr)); }
  addEventListener("resize", resize);
  function draw(now) {
    const W = canvas.width, H = canvas.height;
    const z = Math.max(2, Math.round(W / (TILE * VIEW_TILES)));
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1b1730"; ctx.fillRect(0, 0, W, H);
    const cx = Math.round(me.fx * TILE + 8 - W / z / 2), cy = Math.round(me.fy * TILE + 8 - H / z / 2);
    ctx.save(); ctx.scale(z, z); ctx.translate(-cx, -cy);
    const fr = frames[Math.floor(now / 650) % 2];
    ctx.drawImage(fr.base, 0, 0);
    // chests and the campfire
    for (const c of map.props.chests) {
      const x = c.x * TILE, y = c.y * TILE, open = S.opened.includes(c.id);
      ctx.fillStyle = "#5e3d1c"; ctx.fillRect(x + 2, y + 5, 12, 10); ctx.fillStyle = open ? "#3b2612" : "#a8763e"; ctx.fillRect(x + 3, y + 6, 10, 8);
      ctx.fillStyle = "#ffd23f"; ctx.fillRect(x + 7, y + (open ? 4 : 8), 2, 3);
      if (!open && Math.floor(now / 400 + c.id) % 6 === 0) { ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 12, y + 4, 1, 1); }
    }
    { const f = map.props.fire, x = f.x * TILE, y = f.y * TILE, k = Math.floor(now / 120) % 3;
      ctx.fillStyle = "#6b4a2b"; ctx.fillRect(x + 2, y + 11, 12, 3); ctx.fillRect(x + 4, y + 9, 8, 2);
      ctx.fillStyle = "#ff7a3d"; ctx.fillRect(x + 4, y + 4 + k, 8, 7 - k); ctx.fillStyle = "#ffd23f"; ctx.fillRect(x + 6, y + 6 + (k % 2), 4, 5); ctx.fillStyle = "#fff2a8"; ctx.fillRect(x + 7, y + 8, 2, 2);
      ctx.fillStyle = "rgba(255,180,90,.10)"; ctx.beginPath(); ctx.arc(x + 8, y + 8, 30 + k * 2, 0, 7); ctx.fill(); }
    // everyone, sorted top to bottom so they overlap right
    const ents = [];
    const g = getGame();
    for (const p of g?.players ?? []) {
      if (p.me || p.bot || p.gone || g.phase !== "explore") continue;
      let gh = ghosts.get(p.id); if (!gh) { gh = { x: p.x, y: p.y, px: p.x, py: p.y + 1, dir: "down", t: 0 }; ghosts.set(p.id, gh); }
      const dx = p.x - gh.x, dy = p.y - gh.y; if (Math.abs(dx) + Math.abs(dy) > 0.05) { gh.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up"; gh.t += 1; }
      gh.x += dx * 0.18; gh.y += dy * 0.18; gh.px += (gh.x - gh.px) * 0.1; gh.py += (gh.y - gh.py) * 0.1;
      const moving = Math.abs(dx) + Math.abs(dy) > 0.1;
      ents.push({ y: gh.py, draw: () => drawCritter(p.lead, gh.px, gh.py, now, 0.75) });
      ents.push({ y: gh.y, draw: () => { ctx.globalAlpha = 0.8; ctx.drawImage(trainerSprite(hash(p.id), gh.dir, moving ? 1 + (Math.floor(now / 160) % 2) : 0), Math.round(gh.x * TILE), Math.round(gh.y * TILE - 6)); ctx.globalAlpha = 1; tag(p.name, gh.x * TILE + 8, gh.y * TILE - 9); } });
    }
    const lead = S.team[leadIdx()];
    if (lead) ents.push({ y: pal.fy, draw: () => drawCritter(lead.s, pal.fx, pal.fy, now, 1) });
    ents.push({ y: me.fy, draw: () => ctx.drawImage(trainerSprite(myColor, me.dir, me.moving ? 1 + (me.step % 2) : 0), Math.round(me.fx * TILE), Math.round(me.fy * TILE - 6)) });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());
    ctx.drawImage(fr.top, 0, 0);
    ctx.restore();
    // the snow and the caves get their own light
    const b = biomeAt(me.x, me.y);
    if (b === "cave") { const gr = ctx.createRadialGradient(W / 2, H / 2, 40 * z, W / 2, H / 2, 160 * z); gr.addColorStop(0, "rgba(20,10,40,0)"); gr.addColorStop(1, "rgba(20,10,40,.72)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    if (b === "snow") { ctx.fillStyle = "#ffffff"; for (let i = 0; i < 40; i++) { const sx = ((i * 97 + now * 0.02 * (1 + (i % 3))) % W), sy = ((i * 53 + now * 0.04 * (1 + (i % 2))) % H); ctx.fillRect(sx, sy, z, z); } }
    if (banner && now < banner.until) {
      const a = Math.min(1, (banner.until - now) / 500);
      ctx.globalAlpha = a; ctx.font = `${10 * z}px "Bebas", Impact, sans-serif`; ctx.textAlign = "center"; const tw = ctx.measureText(banner.text).width;
      ctx.fillStyle = "rgba(14,12,28,.8)"; ctx.fillRect(W / 2 - tw / 2 - 8 * z, 12 * z, tw + 16 * z, 14 * z); ctx.fillStyle = "#fff3d6"; ctx.fillText(banner.text, W / 2, 23 * z); ctx.globalAlpha = 1; ctx.textAlign = "left";
    }
    function drawCritter(sp, x, y, t, a) { const im = critterSprite(sp, Math.floor(t / 300) % 2); ctx.globalAlpha = a; ctx.drawImage(im, Math.round(x * TILE - 4), Math.round(y * TILE - 8), 24, 24); ctx.globalAlpha = 1; }
    function tag(text, x, y) { ctx.font = "6px Inter, sans-serif"; ctx.textAlign = "center"; const w = ctx.measureText(text).width + 4; ctx.fillStyle = "rgba(14,12,28,.7)"; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 6), Math.ceil(w), 8); ctx.fillStyle = "#fff"; ctx.fillText(text, x, y); ctx.textAlign = "left"; }
  }

  // ---- the HUD over the world ----
  let hudSig = "";
  function drawHud() {
    const g = getGame(); if (!g) return;
    const left = Math.max(0, Math.ceil(((g.exploreUntil || 0) - clock()) / 1000));
    const sig = [mode, dialog, left, S.charms, S.berries, S.dex.length, JSON.stringify(S.team.map(c => [c.s, c.lv, c.hp, c.xp])), meSeat()?.ready, hint(), g.phase].join("|");
    if (sig === hudSig) return; hudSig = sig;
    if (g.phase !== "explore") { hud.replaceChildren(); return; }
    const team = h("div", { class: "wb-team" }, ...S.team.map((c, i) => {
      const mx = maxHp(c), pct = Math.round((c.hp / mx) * 100), ic = critterSprite(c.s).cloneNode(); ic.getContext("2d").drawImage(critterSprite(c.s), 0, 0);
      return h("div", { class: "wb-tc" + (i === leadIdx() ? " lead" : "") + (c.hp <= 0 ? " out" : "") }, ic,
        h("div", {}, h("b", { text: `${nm(c)} ` }, h("small", { text: `Lv ${c.lv}` })), h("div", { class: "wb-hp" }, h("i", { style: { width: pct + "%", background: pct > 50 ? "#5fd067" : pct > 20 ? "#ffd23f" : "#ff5a5a" } })), h("small", { text: `${c.hp}/${mx} HP` })));
    }));
    const mm = String(Math.floor(left / 60)), ss = String(left % 60).padStart(2, "0");
    const ready = meSeat()?.ready;
    const side = h("div", { class: "wb-stats" },
      h("div", { class: "wb-clock" + (left <= 30 ? " soon" : "") }, h("small", { text: "Showdown in" }), h("b", { text: `${mm}:${ss}` })),
      h("div", { class: "wb-bag" }, h("span", { title: "Charms (catch critters)", text: `🔮 ${S.charms}` }), h("span", { title: "Berries (heal in battle)", text: `🫐 ${S.berries}` }), h("span", { title: "Critters seen and caught", text: `📖 ${S.dex.length}` })),
      h("button", { class: "btn small" + (ready ? " on" : ""), disabled: ready, text: ready ? "Ready ✓" : "Ready for the Showdown", onclick: () => report({ type: "wb-ready" }) }));
    const hn = hint();
    hud.replaceChildren(team, side, minimap(),
      hn && !dialog ? h("div", { class: "wb-hint" }, h("kbd", { text: touch ? "A" : "E" }), hn) : null,
      dialog ? h("div", { class: "wb-dialog", role: "status", onclick: closeDialog }, dialog, h("small", { text: touch ? "Tap to close" : "E to close" })) : null,
      leadIdx() < 0 && S.team.length ? h("div", { class: "wb-hint warn", text: "Your critters are worn out. Rest by the fire in Brambleton." }) : null);
  }
  let mmCanvas = null;
  function minimap() {
    if (!mmCanvas) {
      mmCanvas = h("canvas", { class: "wb-mm", width: String(MW), height: String(MH), "aria-hidden": "true" });
      const g = mmCanvas.getContext("2d"), col = { [T.GRASS]: "#6fbf4f", [T.TALL]: "#3f8f3a", [T.PATH]: "#d8b77a", [T.PLAZA]: "#bdb7aa", [T.WATER]: "#3f8fd6", [T.BRIDGE]: "#a8763e", [T.TREE]: "#2f6b35", [T.PINE]: "#2c6b4f", [T.SNOW]: "#eef5fb", [T.DRIFT]: "#cfe0ee", [T.ICE]: "#bfe6f7", [T.CAVE]: "#4b3f63", [T.MOSS]: "#3f8f6a", [T.CRYSTAL]: "#9ee6ff", [T.ROCK]: "#6d6a7a", [T.REEDS]: "#7a9a3a", [T.SAND]: "#ead59f", [T.HOUSE]: "#c0504d", [T.FLOWER]: "#6fbf4f" };
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { g.fillStyle = col[map.tiles[y * MW + x]] ?? "#333"; g.fillRect(x, y, 1, 1); }
      mmCanvas._base = g.getImageData(0, 0, MW, MH);
    }
    const g = mmCanvas.getContext("2d"); g.putImageData(mmCanvas._base, 0, 0);
    for (const p of getGame()?.players ?? []) if (!p.me && !p.bot && !p.gone) { g.fillStyle = "#ffffff"; g.fillRect(p.x - 1, p.y - 1, 3, 3); }
    g.fillStyle = "#ff3b6b"; g.fillRect(me.x - 1, me.y - 1, 3, 3);
    return mmCanvas;
  }

  // ---------- battles ----------
  // One battle screen for wild fights and the Showdown. The scene is a little canvas; panels and buttons are HTML.
  function battleUI(kind) {
    const scene = h("canvas", { class: "wb-scene", width: "240", height: "135", "aria-hidden": "true" });
    const foeP = h("div", { class: "wb-panel foe" }), myP = h("div", { class: "wb-panel mine" }), msg = h("div", { class: "wb-msg", role: "status", "aria-live": "polite" }), menuEl = h("div", { class: "wb-menu" });
    const timer = h("div", { class: "wb-timer" });
    const root = h("div", { class: "wb-battle " + kind }, h("div", { class: "wb-stage" }, scene, foeP, myP, timer), msg, menuEl);
    over.replaceChildren(root);
    const B = { kind, root, scene, foeP, myP, msg, menuEl, timer, mine: null, foe: null, shown: { mine: 0, foe: 0 }, fx: { mine: null, foe: null }, adv: null, bg: biome };
    return B;
  }
  function panel(el, c, shownHp, isMine, extra) {
    const mx = maxHp(c), pct = Math.max(0, Math.round((shownHp / mx) * 100)), ty = TYPES[SPECIES[c.s].type];
    el.replaceChildren(h("div", { class: "wb-ptop" }, h("b", { text: nm(c) }), h("span", { class: "wb-type", style: { background: ty.color }, text: ty.name.toUpperCase() }), h("span", { class: "wb-lv", text: `Lv ${c.lv}` })),
      h("div", { class: "wb-hp big" }, h("i", { style: { width: pct + "%", background: pct > 50 ? "#5fd067" : pct > 20 ? "#ffd23f" : "#ff5a5a" } })),
      isMine ? h("div", { class: "wb-pbot" }, h("small", { text: `${Math.max(0, Math.round(shownHp))} / ${mx} HP` }), c.xp !== undefined ? h("div", { class: "wb-xp" }, h("i", { style: { width: Math.round(((c.xp ?? 0) / xpNeed(c.lv)) * 100) + "%" } })) : null) : null,
      extra ?? null);
  }
  const BACKDROP = {
    meadow: ["#8fd3ff", "#c6ecff", "#6fbf4f", "#a7d86a"], lake: ["#a9dcff", "#d8f0ff", "#3f8fd6", "#ead59f"], forest: ["#2f5e3a", "#4a8a52", "#2f6b35", "#6fbf4f"],
    snow: ["#b9d8f5", "#e7f3ff", "#cfe0ee", "#ffffff"], cave: ["#1e1733", "#33284f", "#4b3f63", "#5c4f78"], village: ["#f6a15b", "#ffd08a", "#8a5ac0", "#d9a066"], arena: ["#f08a4b", "#ffcf7a", "#6b3d7a", "#d9a066"]
  };
  function drawScene(B, now) {
    const g = B.scene.getContext("2d"), c = BACKDROP[B.bg] ?? BACKDROP.meadow;
    g.imageSmoothingEnabled = false;
    const sky = g.createLinearGradient(0, 0, 0, 80); sky.addColorStop(0, c[0]); sky.addColorStop(1, c[1]); g.fillStyle = sky; g.fillRect(0, 0, 240, 80);
    if (B.bg === "arena" || B.bg === "village") { g.fillStyle = "#fff1b8"; g.beginPath(); g.arc(190, 62, 16, 0, 7); g.fill(); }
    g.fillStyle = c[2]; for (let x = 0; x < 240; x += 4) { const hgt = 8 + Math.sin(x / 19) * 5 + Math.sin(x / 7) * 2; g.fillRect(x, 80 - hgt, 4, hgt); }
    if (B.bg === "snow" || B.bg === "forest") { g.fillStyle = B.bg === "snow" ? "#2c6b4f" : "#1f4a2a"; for (let i = 0; i < 9; i++) { const x = 8 + i * 28, hh = 18 + (i % 3) * 6; g.beginPath(); g.moveTo(x, 80 - hh); g.lineTo(x - 8, 80); g.lineTo(x + 8, 80); g.fill(); } }
    if (B.bg === "cave") { g.fillStyle = "#9ee6ff"; for (let i = 0; i < 7; i++) { const x = 12 + i * 34; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 4, 0); g.lineTo(x - 1, 10 + (i % 3) * 6); g.fill(); } }
    g.fillStyle = c[3]; g.fillRect(0, 80, 240, 55);
    g.fillStyle = shade(c[3], 0.88); for (let i = 0; i < 30; i++) g.fillRect((i * 37) % 240, 84 + ((i * 13) % 48), 3, 1);
    // the two platforms
    const plat = (x, y, w) => { g.fillStyle = shade(c[3], 0.75); g.beginPath(); g.ellipse(x, y, w, w / 4, 0, 0, 7); g.fill(); g.fillStyle = shade(c[3], 1.08); g.beginPath(); g.ellipse(x, y - 1, w - 4, w / 4 - 2, 0, 0, 7); g.fill(); };
    plat(64, 112, 42); plat(178, 74, 36);
    const put = (who, x, y, flip) => {
      const c2 = B[who]; if (!c2) return;
      const fx = B.fx[who]; let dx = 0, dy = Math.sin(now / 260 + (flip ? 1 : 0)) > 0 ? 0 : 1, alpha = 1;
      if (fx) { const k = (now - fx.t) / fx.ms; if (k >= 1) B.fx[who] = null; else if (fx.kind === "lunge") dx = Math.sin(k * Math.PI) * 14 * (flip ? -1 : 1); else if (fx.kind === "hit") alpha = Math.floor(k * 8) % 2 ? 0.25 : 1, dx = Math.sin(k * 30) * 2; else if (fx.kind === "faint") { dy = k * 30; alpha = 1 - k; } else if (fx.kind === "in") { dx = (1 - k) * (flip ? 60 : -60); } else if (fx.kind === "shake") dx = Math.sin(k * Math.PI * 6) * 4; }
      if (fx?.kind === "gone" || (c2.hp <= 0 && !fx)) return;
      if (fx?.kind === "charm") { g.fillStyle = "#c8b6ff"; g.beginPath(); g.arc(x, y - 14, 7, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(x - 2, y - 18, 3, 3); return; }
      g.globalAlpha = alpha; g.save(); g.translate(Math.round(x + dx), Math.round(y - 60 + dy)); if (flip) { g.scale(-1, 1); g.translate(-64, 0); }
      g.drawImage(critterSprite(c2.s, Math.floor(now / 320) % 2), 0, 0, 64, 64); g.restore(); g.globalAlpha = 1;
    };
    put("mine", 32, 116, false); put("foe", 146, 78, true);
  }
  function refreshPanels(B) {
    if (B.foe) panel(B.foeP, B.foe, B.shown.foe, false, B.foeExtra ?? null);
    if (B.mine) panel(B.myP, B.mine, B.shown.mine, true);
  }
  async function tweenHp(B, who, to) {
    const from = B.shown[who], t0 = performance.now(), ms = 450;
    while (alive && B.root.isConnected) { const k = Math.min(1, (performance.now() - t0) / ms); B.shown[who] = from + (to - from) * k; refreshPanels(B); if (k >= 1) break; await sleep(30); }
  }
  // a line of text; waits a moment or until you press a key or tap
  function line(B, text, ms = 1100) {
    B.msg.textContent = text; B.menuEl.replaceChildren();
    return new Promise(res => { let done = false; const fin = () => { if (done) return; done = true; B.adv = null; res(); }; B.adv = fin; setTimeout(fin, ms); });
  }
  function battleKeys(k, e) {
    const B = battle; if (!B || !over.firstChild) return false;
    if ((k === " " || k === "enter" || k === "e") && B.adv) { e.preventDefault(); B.adv(); return true; }
    const n = Number(k); if (n >= 1 && n <= 6) { const b = B.menuEl.querySelectorAll("button:not(:disabled)")[n - 1]; if (b) { e.preventDefault(); b.click(); return true; } }
    return mode === "battle";
  }

  // ---- wild battles ----
  async function startWild(foe) {
    mode = "battle"; keys.clear(); addDex(foe.s); persist();
    sfx?.sample?.("whoosh_1", { vol: 0.5 });
    const B = battleUI("wild"); battle = B; B.bg = biome === "village" ? "meadow" : biome;
    const ai = leadIdx(); B.act = ai; B.mine = S.team[ai]; B.foe = foe; B.shown = { mine: B.mine.hp, foe: foe.hp };
    B.me = { c: B.mine, st: { atk: 0, def: 0 } }; B.them = { c: foe, st: { atk: 0, def: 0 } };
    B.fx.foe = { kind: "in", t: performance.now(), ms: 500 }; B.fx.mine = { kind: "in", t: performance.now(), ms: 500 };
    refreshPanels(B); drawHud();
    await line(B, `A wild ${SPECIES[foe.s].name} appeared!`, 1300);
    await line(B, `Go, ${nm(B.mine)}!`, 800);
    wildMenu(B);
  }
  function endWild(text) { mode = "walk"; battle = null; over.replaceChildren(); persist(); sendTeam(); if (text) say(text); drawHud(); canvas.focus({ preventScroll: true }); }
  function wildMenu(B) {
    B.msg.textContent = `What will ${nm(B.mine)} do?`;
    B.menuEl.replaceChildren(
      h("button", { class: "wb-b fight", text: "Fight", onclick: () => moveMenu(B) }),
      h("button", { class: "wb-b charm", text: `Charm (${S.charms})`, disabled: S.charms <= 0, onclick: () => throwCharm(B) }),
      h("button", { class: "wb-b berry", text: `Berry (${S.berries})`, disabled: S.berries <= 0 || B.mine.hp >= maxHp(B.mine), onclick: () => eatBerry(B) }),
      h("button", { class: "wb-b swap", text: "Swap", disabled: S.team.filter((c, i) => c.hp > 0 && i !== B.act).length === 0, onclick: () => swapMenu(B, false) }),
      h("button", { class: "wb-b run", text: "Run", onclick: () => runAway(B) }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  function moveButtons(B, c, pick, back) {
    const btns = movesAt(c.s, c.lv).map(m => { const M = MOVES[m], ty = TYPES[M.type];
      return h("button", { class: "wb-b mv", style: { "--tc": ty.color }, title: M.text ?? `${ty.name} move, power ${M.power}, ${M.acc}% accuracy`, onclick: () => pick(m) },
        h("b", { text: M.name }), h("small", { text: M.power ? `${ty.name} · ${M.power}` : M.text ?? "Status" })); });
    B.menuEl.replaceChildren(...btns, back ? h("button", { class: "wb-b back", text: "Back", onclick: back }) : null);
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  function moveMenu(B) { B.msg.textContent = "Pick a move."; moveButtons(B, B.mine, m => wildTurn(B, { mv: m }), () => wildMenu(B)); }
  function swapMenu(B, forced) {
    B.msg.textContent = forced ? "Who's next?" : "Swap to which critter?";
    B.menuEl.replaceChildren(...S.team.map((c, i) => h("button", { class: "wb-b", disabled: c.hp <= 0 || i === B.act, onclick: () => (forced ? sendIn(B, i, true) : wildTurn(B, { swap: i })) },
      h("b", { text: nm(c) }), h("small", { text: `Lv ${c.lv} · ${c.hp}/${maxHp(c)} HP` }))), forced ? null : h("button", { class: "wb-b back", text: "Back", onclick: () => wildMenu(B) }));
    B.menuEl.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
  }
  async function sendIn(B, i, forced) {
    B.act = i; B.mine = S.team[i]; B.me = { c: B.mine, st: { atk: 0, def: 0 } }; B.shown.mine = B.mine.hp; B.fx.mine = { kind: "in", t: performance.now(), ms: 450 }; refreshPanels(B);
    await line(B, `Go, ${nm(B.mine)}!`, 800);
    if (forced) wildMenu(B);
  }
  async function attack(B, who, mv) {
    const a = who === "mine" ? B.me : B.them, d = who === "mine" ? B.them : B.me, dw = who === "mine" ? "foe" : "mine";
    B.fx[who] = { kind: "lunge", t: performance.now(), ms: 320 };
    const r = useMove(a, d, mv, Math.random, who === "mine" ? `the wild ${SPECIES[B.foe.s].name}` : nm(B.mine));
    await line(B, r.lines[0], 700);
    if (r.hit) { B.fx[dw] = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.(r.mult > 1 ? "punch_2" : "punch", { vol: 0.5 }); await tweenHp(B, dw, d.c.hp); }
    for (const l of r.lines.slice(1)) { if (/fainted/.test(l)) { B.fx[dw] = { kind: "faint", t: performance.now(), ms: 600 }; sfx?.sample?.("pop_2", { vol: 0.5 }); } await line(B, l, 1000); }
    return r;
  }
  async function foeAttacks(B) { const mv = Math.random() < 0.65 ? bestMove(B.them, B.me, Math.random) : movesAt(B.foe.s, B.foe.lv)[Math.floor(Math.random() * movesAt(B.foe.s, B.foe.lv).length)]; return attack(B, "foe", mv); }
  async function wildTurn(B, pick) {
    B.menuEl.replaceChildren();
    if (pick.swap !== undefined) { await line(B, `Come back, ${nm(B.mine)}!`, 700); await sendIn(B, pick.swap, false); const r = await foeAttacks(B); return afterTurn(B, r, null); }
    const meFirst = first(B.me, B.them, Math.random);
    let rMine = null, rFoe = null;
    if (meFirst) { rMine = await attack(B, "mine", pick.mv); if (!rMine.fainted) rFoe = await foeAttacks(B); }
    else { rFoe = await foeAttacks(B); if (!rFoe.fainted) rMine = await attack(B, "mine", pick.mv); }
    return afterTurn(B, rFoe, rMine);
  }
  async function afterTurn(B, rFoe, rMine) {
    if (B.foe.hp <= 0) return winWild(B);
    if (B.mine.hp <= 0) {
      if (leadIdx() < 0) { await line(B, "You're out of critters that can battle! You hurry back to the campfire…", 1800); for (const c of S.team) c.hp = maxHp(c); me.x = me.fx = pal.x = pal.fx = 48; me.y = me.fy = 43; pal.y = pal.fy = 44; S.x = 48; S.y = 43; return endWild("Your critters are rested and ready again."); }
      return swapMenu(B, true);
    }
    wildMenu(B);
  }
  async function gainXp(B, c, amount) {
    c.xp = (c.xp ?? 0) + amount; await line(B, `${nm(c)} gained ${amount} XP!`, 900);
    while (c.xp >= xpNeed(c.lv) && c.lv < 40) {
      c.xp -= xpNeed(c.lv); const was = maxHp(c); c.lv++; c.hp = Math.min(maxHp(c), c.hp + (maxHp(c) - was));
      sfx?.sample?.("xylophone_chime_quick", { vol: 0.6 }); refreshPanels(B);
      await line(B, `${nm(c)} grew to level ${c.lv}!`, 1100);
      for (const m of learnsAt(c.s, c.lv)) await line(B, `${nm(c)} learned ${MOVES[m].name}!`, 1100);
    }
    refreshPanels(B);
  }
  async function winWild(B) {
    const xp = xpFrom(B.foe.lv);
    await gainXp(B, B.mine, xp);
    // the rest of the team picks up a little too
    for (const c of S.team) if (c !== B.mine && c.hp > 0) { c.xp = (c.xp ?? 0) + Math.floor(xp / 3); while (c.xp >= xpNeed(c.lv) && c.lv < 40) { c.xp -= xpNeed(c.lv); c.lv++; } }
    endWild(null);
  }
  async function throwCharm(B) {
    B.menuEl.replaceChildren(); S.charms--; persist();
    await line(B, "You tossed a charm!", 700);
    B.fx.foe = { kind: "charm", t: performance.now(), ms: 2600 }; sfx?.sample?.("glass_ping_small", { vol: 0.5 });
    const chance = catchChance(B.foe), ok = Math.random() < chance, wobbles = ok ? 3 : Math.max(0, Math.min(2, Math.floor(chance * 4 + Math.random())));
    for (let i = 0; i < wobbles; i++) { await line(B, "…", 550); }
    B.fx.foe = null;
    if (!ok) { B.fx.foe = { kind: "shake", t: performance.now(), ms: 400 }; await line(B, ["Oh no, it broke free!", "Almost had it!", "It shook the charm off!"][wobbles] ?? "It broke free!", 1000); const r = await foeAttacks(B); return afterTurn(B, r, null); }
    sfx?.sample?.("gem_collect", { vol: 0.7 });
    B.fx.foe = { kind: "gone", t: performance.now(), ms: 1e9 };
    S.catches++; addDex(B.foe.s);
    const caught = { s: B.foe.s, lv: B.foe.lv, xp: 0, hp: B.foe.hp, nick: null };
    await line(B, `Gotcha! ${SPECIES[caught.s].name} is yours!`, 1300);
    if (S.team.length < MAX_TEAM) { S.team.push(caught); await line(B, `${SPECIES[caught.s].name} joined your team.`, 1000); return endWild(null); }
    // the team's full: swap someone out, or let it go
    B.msg.textContent = `Your team is full. Send someone home to make room for ${SPECIES[caught.s].name}?`;
    B.menuEl.replaceChildren(...S.team.map((c, i) => h("button", { class: "wb-b", onclick: () => { S.team[i] = caught; endWild(`${nm(c)} headed home, and ${SPECIES[caught.s].name} joined your team.`); } }, h("b", { text: `Send ${nm(c)} home` }), h("small", { text: `Lv ${c.lv}` }))),
      h("button", { class: "wb-b back", text: `Let ${SPECIES[caught.s].name} go`, onclick: () => endWild(`${SPECIES[caught.s].name} scampered back into the wild. It still counts in your book!`) }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  async function eatBerry(B) {
    B.menuEl.replaceChildren(); S.berries--; const heal = Math.max(20, Math.round(maxHp(B.mine) * 0.45)); B.mine.hp = Math.min(maxHp(B.mine), B.mine.hp + heal); persist();
    sfx?.sample?.("munching_food", { vol: 0.5 }); await line(B, `${nm(B.mine)} munched a berry!`, 800); await tweenHp(B, "mine", B.mine.hp);
    const r = await foeAttacks(B); return afterTurn(B, r, null);
  }
  async function runAway(B) {
    B.menuEl.replaceChildren();
    const fast = stats(B.mine.s, B.mine.lv).spd >= stats(B.foe.s, B.foe.lv).spd;
    if (fast || Math.random() < 0.6) { sfx?.sample?.("whoosh_1", { vol: 0.4 }); await line(B, "You got away safely!", 900); return endWild(null); }
    await line(B, "Couldn't get away!", 900); const r = await foeAttacks(B); return afterTurn(B, r, null);
  }

  // ---------- the starter pick ----------
  let pickedLocal = null;
  function pickScreen(g) {
    const left = Math.max(0, Math.ceil((g.pickUntil - clock()) / 1000));
    const mine = meSeat()?.starter ?? pickedLocal;
    const card = (sp, i) => { const ty = TYPES[SPECIES[sp].type], ic = document.createElement("canvas"); ic.width = ic.height = 96; const c2 = ic.getContext("2d"); c2.imageSmoothingEnabled = false; c2.drawImage(critterSprite(sp), 0, 0, 96, 96);
      return h("button", { class: "wb-start" + (mine === sp ? " on" : ""), "aria-pressed": String(mine === sp), onclick: () => { pickedLocal = sp; S.team = [critter(sp, 5)]; S.team[0].xp = 0; addDex(sp); persist(); report({ type: "wb-pick", q: i }); sfx?.sample?.("pop_2", { vol: 0.6 }); render(true); } },
        ic, h("b", { text: SPECIES[sp].name }), h("span", { class: "wb-type", style: { background: ty.color }, text: ty.name.toUpperCase() }), h("small", { text: SPECIES[sp].blurb })); };
    over.replaceChildren(h("div", { class: "wb-pick" }, h("h2", { text: "Choose your partner" }),
      h("p", { text: "Ember beats Bloom, Bloom beats Tide, Tide beats Ember. You'll have five minutes to explore and catch more before the Showdown." }),
      h("div", { class: "wb-starts" }, ...STARTERS.map(card)), h("p", { class: "wb-count", text: mine ? `Good pick! Heading out in ${left}s…` : `${left}s to choose` })));
  }

  // ---------- the Showdown ----------
  let sd = null; // the battle screen for the Showdown, if one's showing
  function showdown(g) {
    const bt = g.battle;
    if (g.breakUntil || !bt || g.bye) return standings(g);
    if (!sd || sd.id !== bt.id) {
      const B = battleUI("pvp"); B.bg = "arena"; sd = { id: bt.id, B, turn: -1, playing: false };
      B.mine = { ...bt.mine[bt.act], xp: undefined }; B.foe = { ...bt.foe }; B.shown = { mine: B.mine.hp, foe: B.foe.hp }; B.fx.foe = { kind: "in", t: performance.now(), ms: 500 }; B.fx.mine = { kind: "in", t: performance.now(), ms: 500 };
      B.foeExtra = h("small", { class: "wb-left", text: `${bt.foeName} · ${"●".repeat(bt.foeLeft)}${"○".repeat(bt.foeTotal - bt.foeLeft)}` });
      battle = B; refreshPanels(B); sfx?.sample?.("whoosh_1", { vol: 0.5 });
    }
    if (sd.turn !== bt.turn && !sd.playing) playTurn(bt);
  }
  async function playTurn(bt) {
    const s = sd, B = s.B; s.playing = true;
    const firstTime = s.turn === -1; s.turn = bt.turn;
    B.foeExtra = h("small", { class: "wb-left", text: `${bt.foeName} · ${"●".repeat(bt.foeLeft)}${"○".repeat(bt.foeTotal - bt.foeLeft)}` });
    if (firstTime) { await line(B, bt.lines[0] ?? `${bt.foeName} wants to battle!`, 1300); }
    else {
      // replay what happened: the text, with the health bars catching up as it goes
      const newMine = bt.mine[bt.act], swappedMine = B.mine.s !== newMine.s || B.mine.lv !== newMine.lv, swappedFoe = B.foe.s !== bt.foe.s || B.foe.lv !== bt.foe.lv;
      for (const l of bt.lines) {
        if (/used /.test(l)) { const mineUsed = l.startsWith(nm(B.mine)); B.fx[mineUsed ? "mine" : "foe"] = { kind: "lunge", t: performance.now(), ms: 320 }; }
        await line(B, l, 950);
        if (/used /.test(l)) {
          const mineUsed = l.startsWith(nm(B.mine));
          if (mineUsed && !swappedFoe) { if (bt.foe.hp < B.shown.foe) { B.fx.foe = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.("punch", { vol: 0.5 }); } B.foe.hp = bt.foe.hp; await tweenHp(B, "foe", bt.foe.hp); }
          if (!mineUsed && !swappedMine) { if (newMine.hp < B.shown.mine) { B.fx.mine = { kind: "hit", t: performance.now(), ms: 420 }; sfx?.sample?.("punch", { vol: 0.5 }); } B.mine.hp = newMine.hp; await tweenHp(B, "mine", newMine.hp); }
        }
        if (/fainted/.test(l)) { const mineF = l.startsWith(nm(B.mine)); B.fx[mineF ? "mine" : "foe"] = { kind: "faint", t: performance.now(), ms: 600 }; await sleep(500); }
        if (/sent out|called back/.test(l)) {
          if (l.startsWith(bt.foeName)) { B.foe = { ...bt.foe }; B.shown.foe = bt.foe.hp; B.fx.foe = { kind: "in", t: performance.now(), ms: 450 }; }
          else { B.mine = { ...newMine }; B.shown.mine = newMine.hp; B.fx.mine = { kind: "in", t: performance.now(), ms: 450 }; }
          refreshPanels(B);
        }
      }
      B.mine = { ...newMine }; B.foe = { ...bt.foe }; B.shown = { mine: newMine.hp, foe: bt.foe.hp }; refreshPanels(B);
    }
    s.playing = false;
    const now = getGame()?.battle;
    if (now && now.id === s.id && now.turn !== s.turn) return playTurn(now); // more happened while we were showing this
    pvpMenu(now ?? bt);
  }
  function pvpMenu(bt) {
    const B = sd?.B; if (!B) return;
    if (bt.over) {
      B.menuEl.replaceChildren();
      B.msg.textContent = bt.won === true ? "You won this battle! 🏆" : bt.won === false ? `${bt.foeName} won this one. Next round!` : "A draw!";
      sfx?.play?.(bt.won ? "win" : "lose"); return;
    }
    if (bt.waiting) { B.msg.textContent = `Waiting for ${bt.foeName}…`; B.menuEl.replaceChildren(); return; }
    const c = bt.mine[bt.act];
    B.msg.textContent = `What will ${nm(c)} do?`;
    const fight = () => { B.msg.textContent = "Pick a move."; moveButtons(B, c, m => { report({ type: "wb-move", mv: m }); B.menuEl.replaceChildren(); B.msg.textContent = `Waiting for ${bt.foeName}…`; }, () => pvpMenu(getGame()?.battle ?? bt)); };
    const swap = () => {
      B.msg.textContent = "Swap to which critter?";
      B.menuEl.replaceChildren(...bt.mine.map((m, i) => h("button", { class: "wb-b", disabled: m.hp <= 0 || i === bt.act, onclick: () => { report({ type: "wb-swap", q: i }); B.menuEl.replaceChildren(); B.msg.textContent = `Waiting for ${bt.foeName}…`; } }, h("b", { text: nm(m) }), h("small", { text: `Lv ${m.lv} · ${m.hp}/${m.max} HP` }))),
        h("button", { class: "wb-b back", text: "Back", onclick: () => pvpMenu(getGame()?.battle ?? bt) }));
      B.menuEl.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    };
    B.menuEl.replaceChildren(h("button", { class: "wb-b fight", text: "Fight", onclick: fight }), h("button", { class: "wb-b swap", text: "Swap", disabled: bt.mine.filter((m, i) => m.hp > 0 && i !== bt.act).length === 0, onclick: swap }));
    B.menuEl.querySelector("button")?.focus({ preventScroll: true });
  }
  let standSig = "";
  function standings(g) {
    const sig = JSON.stringify([g.round, g.breakUntil > 0, g.bye, g.fights, g.players.map(p => [p.wins, p.losses])]);
    if (sig === standSig && over.firstChild?.classList?.contains("wb-stand")) return; standSig = sig; sd = null; battle = null;
    const rows = [...g.players].sort((a, b) => b.wins - a.wins || b.score - a.score).map(p => h("li", { class: p.me ? "me" : "" },
      h("span", { class: "wb-st-team" }, ...p.team.map(c => { const ic = document.createElement("canvas"); ic.width = ic.height = 32; ic.getContext("2d").drawImage(critterSprite(c.s), 0, 0); ic.title = `${SPECIES[c.s].name}, Lv ${c.lv}`; return ic; })),
      h("b", { text: p.name }), h("small", { text: `${p.wins}–${p.losses} · 📖 ${p.dex}` })));
    const title = g.breakUntil ? (g.round + 1 >= g.rounds ? "That's the last round!" : `Round ${g.round + 1} done. Next round soon…`) : g.bye ? "You sit this round out. Here's how the others are doing:" : "Showdown";
    over.replaceChildren(h("div", { class: "wb-stand" }, h("h2", { text: `⚔️ Showdown · Round ${Math.min(g.round + 1, g.rounds)} of ${g.rounds}` }), h("p", { text: title }),
      h("ul", { class: "wb-fights" }, ...g.fights.map(f => h("li", { text: f.over ? (f.winner ? `${f.winner} won (${f.a} vs ${f.b})` : `${f.a} and ${f.b} drew`) : `${f.a} vs ${f.b}: battling…` }))),
      h("ol", { class: "wb-table" }, ...rows)));
  }

  // ---------- keeping in step with the game ----------
  let lastPhase = null;
  function render(force) {
    const g = getGame(); if (!g) return;
    if (g.phase !== lastPhase) {
      const was = lastPhase; lastPhase = g.phase;
      if (g.phase === "explore") {
        over.replaceChildren(); mode = "walk";
        if (!S.team.length) { const sp = meSeat()?.starter ?? STARTERS[0]; S.team = [critter(sp, 5)]; S.team[0].xp = 0; addDex(sp); persist(); }
        sendTeam(true); banner = { text: BIOMES[biome], until: performance.now() + 2500 };
        if (sfx?.loop && !music) music = sfx.loop("bgm_day", 0.22);
        if (was === "pick") say("Welcome to Brambleton! Walk through tall grass, snow drifts, reeds and glowing moss to find wild critters. Weaken them, then toss a charm.");
        canvas.focus({ preventScroll: true });
      }
      if (g.phase === "showdown") { sendTeam(true); mode = "showdown"; keys.clear(); dialog = null; battle = null; sd = null; music?.set(0.12, 2); }
    }
    if (g.phase === "pick") { if (force || !over.firstChild) pickScreen(g); return; }
    if (g.phase === "showdown") showdown(g);
  }
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (!el.isConnected) { if (!offAt) offAt = now; else if (now - offAt > 4000) { destroy(); } return; }
    offAt = 0;
    if (canvas.width < 2 || Math.abs(canvas.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1) - canvas.width) > 2) resize();
    render(false);
    if (getGame()?.phase === "explore" && mode === "walk") walk(now);
    draw(now);
    if (battle?.root?.isConnected) drawScene(battle, now);
    if (getGame()?.phase === "explore") { drawHud(); const pos = me.x + "," + me.y; if (pos !== lastPos && (!loop.sent || now - loop.sent > 280)) { lastPos = pos; loop.sent = now; report({ type: "wb-pos", x: me.x, y: me.y }); } }
    else hud.replaceChildren();
    if (getGame()?.phase === "pick" && Math.floor(now / 500) !== loop.tick) { loop.tick = Math.floor(now / 500); pickScreen(getGame()); }
  }
  raf = requestAnimationFrame(loop);
  canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
  function destroy() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf);
    removeEventListener("keydown", onKey); removeEventListener("keyup", onKey); removeEventListener("resize", resize);
    music?.stop(); menu.done(); persist();
  }
  return { destroy };
}
