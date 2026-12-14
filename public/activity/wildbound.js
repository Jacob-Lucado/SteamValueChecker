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

// ---------- the art packs ----------
// Everything in the world comes from one atlas cut out of the Pixel Crawler and Pixel Art Top Down packs: ground
// textures, trees, rocks, houses, props, the campfire and the people. Each frame is [x, y, w, h, anchorX, anchorY],
// where the anchor is the spot that stands on the ground.
const ART = {"frames":{"house_wood":[0,0,128,133,64.0,133],"house_teal":[129,0,128,133,64.0,133],"house_log":[258,0,128,133,64.0,133],"tree_green":[387,0,48,96,24.0,96],"tree_lime":[436,0,48,96,24.0,96],"tree_bare":[485,0,48,96,24.0,96],"tree_ice":[534,0,48,96,24.0,96],"tree_red":[583,0,48,96,24.0,96],"tree_gold":[632,0,48,96,24.0,96],"pillar":[681,0,32,77,16.0,77],"pine_teal":[714,0,37,76,18.5,76],"pine_dark":[752,0,37,76,18.5,76],"pine_green":[790,0,37,76,18.5,76],"statue":[828,0,37,72,18.5,72],"pillar_broken":[866,0,32,57,16.0,57],"runestone":[899,0,26,52,13.0,52],"chest_open":[926,0,32,49,16.0,49],"well":[959,0,55,49,27.5,49],"crates":[0,134,32,46,16.0,46],"bigbush0":[33,134,43,43,21.5,43],"bigbush1":[77,134,43,43,21.5,43],"bigbush2":[121,134,43,43,21.5,43],"bigbush3":[165,134,43,43,21.5,43],"rock_big":[209,134,28,43,14.0,43],"rock_gbig":[238,134,28,43,14.0,43],"bigrock":[267,134,57,42,28.5,42],"bench":[325,134,56,41,28.0,41],"crate":[382,134,26,39,13.0,39],"lantern":[409,134,22,37,11.0,37],"barrel":[432,134,28,36,14.0,36],"wizard_run1":[461,134,25,35,13,35],"wizard_run2":[487,134,25,35,13,35],"wizard_run4":[513,134,25,35,13,35],"wizard_run5":[539,134,25,35,13,35],"vase":[565,134,21,34,10.5,34],"wizard_run0":[587,134,26,34,13,34],"wizard_run3":[614,134,25,34,13,34],"flame3":[640,134,23,33,11.5,33],"sign_e":[664,134,27,32,13.5,32],"sign_w":[692,134,27,32,13.5,32],"flame2":[720,134,22,32,11.0,32],"rogue_run1":[743,134,18,32,10,32],"rogue_run4":[762,134,18,32,10,32],"wizard_idle0":[781,134,25,32,12.0,32],"cattail0":[807,134,11,31,5.5,31],"chest":[819,134,32,31,16.0,31],"flame1":[852,134,22,31,11.0,31],"knight_run1":[875,134,17,31,8,31],"knight_run4":[893,134,17,31,8,31],"rogue_run2":[911,134,18,31,10,31],"rogue_run5":[930,134,18,31,10,31],"wizard_idle3":[949,134,25,31,12.0,31],"peasant_run2":[975,134,16,31,8,31],"peasant_run5":[992,134,16,31,8,31],"knight_run2":[0,181,18,30,9,30],"knight_run5":[19,181,18,30,9,30],"rogue_run0":[38,181,24,30,11,30],"rogue_run3":[63,181,23,30,11,30],"rogue_idle0":[87,181,19,30,9.0,30],"wizard_idle1":[107,181,25,30,12.0,30],"wizard_idle2":[133,181,25,30,12.0,30],"peasant_run0":[159,181,16,30,8,30],"peasant_run1":[176,181,16,30,8,30],"peasant_run3":[193,181,16,30,8,30],"peasant_run4":[210,181,16,30,8,30],"peasant_idle0":[227,181,16,30,8.0,30],"fire_ring0":[244,181,30,29,15.0,29],"fire_ring1":[275,181,30,29,15.0,29],"fire_ring2":[306,181,30,29,15.0,29],"fire_ring3":[337,181,30,29,15.0,29],"knight_run0":[368,181,24,29,11,29],"knight_run3":[393,181,24,29,11,29],"knight_idle0":[418,181,19,29,11.0,29],"rogue_idle3":[438,181,19,29,9.0,29],"peasant_idle1":[458,181,16,29,8.0,29],"peasant_idle3":[475,181,16,29,8.0,29],"knight_idle3":[492,181,19,28,11.0,28],"rogue_idle1":[512,181,19,28,9.0,28],"rogue_idle2":[532,181,19,28,9.0,28],"peasant_idle2":[552,181,16,28,8.0,28],"bush0":[569,181,29,27,14.5,27],"bush1":[599,181,29,27,14.5,27],"bush2":[629,181,29,27,14.5,27],"bush3":[659,181,29,27,14.5,27],"cattail1":[689,181,9,27,4.5,27],"rock_mid":[699,181,26,27,13.0,27],"rock_gmid":[726,181,26,27,13.0,27],"pot":[753,181,25,27,12.5,27],"knight_idle1":[779,181,19,27,11.0,27],"knight_idle2":[799,181,19,27,11.0,27],"plant0":[819,181,32,26,16.0,26],"plant1":[852,181,15,26,7.5,26],"crystal0":[868,181,12,25,6.0,25],"flame0":[881,181,21,25,10.5,25],"grass0":[903,181,16,16,0,0],"grass1":[920,181,16,16,0,0],"grass2":[937,181,16,16,0,0],"grass3":[954,181,16,16,0,0],"grass4":[971,181,16,16,0,0],"grass5":[988,181,16,16,0,0],"dirt0":[1005,181,16,16,0,0],"dirt1":[0,212,16,16,0,0],"dirt2":[17,212,16,16,0,0],"cob0":[34,212,16,16,0,0],"cob1":[51,212,16,16,0,0],"cob2":[68,212,16,16,0,0],"snow0":[85,212,16,16,0,0],"snow1":[102,212,16,16,0,0],"snow2":[119,212,16,16,0,0],"snow3":[136,212,16,16,0,0],"sand0":[153,212,16,16,0,0],"sand1":[170,212,16,16,0,0],"sand2":[187,212,16,16,0,0],"sand3":[204,212,16,16,0,0],"cave0":[221,212,16,16,0,0],"cave1":[238,212,16,16,0,0],"cave2":[255,212,16,16,0,0],"ice0":[272,212,16,16,0,0],"ice1":[289,212,16,16,0,0],"water0":[306,212,16,16,0,0],"water1":[323,212,16,16,0,0],"water2":[340,212,16,16,0,0],"water3":[357,212,16,16,0,0],"waterb0":[374,212,16,16,0,0],"waterb1":[391,212,16,16,0,0],"waterb2":[408,212,16,16,0,0],"waterb3":[425,212,16,16,0,0],"plant3":[442,212,9,16,4.5,16],"fence":[452,212,36,16,18.0,16],"plant2":[489,212,14,15,7.0,15],"crystal1":[504,212,8,15,4.0,15],"crystal2":[513,212,10,15,5.0,15],"pebble0":[524,212,15,10,7.5,10],"pebble1":[540,212,15,10,7.5,10],"flower0":[556,212,8,7,4.0,7],"flower1":[565,212,8,7,4.0,7],"flower2":[574,212,8,7,4.0,7],"flower3":[583,212,8,7,4.0,7],"flowers0":[592,212,7,6,3.5,6],"flowers1":[600,212,7,6,3.5,6],"flowers2":[608,212,7,6,3.5,6],"flowers3":[616,212,7,6,3.5,6]},"counts":{"knight":6,"rogue":6,"wizard":6,"peasant":6,"knight_idle":4,"rogue_idle":4,"wizard_idle":4,"peasant_idle":4}};
const ATLAS_URL = "./art/wild-atlas.png?v=1";
let atlasImg = null, atlasData = null;
function loadAtlas() {
  if (atlasImg) return Promise.resolve();
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      atlasImg = im; atlasData = g.getImageData(0, 0, im.width, im.height); res();
    }; im.onerror = rej; im.src = ATLAS_URL;
  });
}
/** draw a named sprite with its feet at (x, y) */
function spr(g, name, x, y, { flip = false, scale = 1, alpha = 1 } = {}) {
  const f = ART.frames[name]; if (!f || !atlasImg) return;
  const [sx, sy, w, h, ax, ay] = f;
  if (alpha !== 1) g.globalAlpha = alpha;
  if (flip) { g.save(); g.translate(Math.round(x), 0); g.scale(-1, 1); g.drawImage(atlasImg, sx, sy, w, h, Math.round(-ax * scale), Math.round(y - ay * scale), w * scale, h * scale); g.restore(); }
  else g.drawImage(atlasImg, sx, sy, w, h, Math.round(x - ax * scale), Math.round(y - ay * scale), w * scale, h * scale);
  if (alpha !== 1) g.globalAlpha = 1;
}
const LOOKS = ["knight", "rogue", "wizard", "peasant"];
const VOICE_OF = { knight: ["ian", "sean"], rogue: ["sean", "ian"], wizard: ["sean", "ian"], peasant: ["karen", "meghan"] };
/** a person, running or standing, facing left or right */
function person(g, look, x, y, moving, faceLeft, t, alpha = 1) {
  const n = moving ? ART.counts[look] : ART.counts[look + "_idle"];
  const fr = Math.floor(t / (moving ? 90 : 180)) % n;
  spr(g, `${look}_${moving ? "run" : "idle"}${fr}`, x, y, { flip: !faceLeft, alpha }); // the pack draws people facing left
}

// the ground: each biome's texture from the packs, blended into its neighbors with ragged natural edges, then the
// banks and foam where land meets water, and little details like grass tufts, flowers and snow drifts on top
const G_WATER = 0, G_ICE = 1, G_SAND = 2, G_DIRT = 3, G_CAVE = 4, G_COB = 5, G_GRASS = 6, G_SNOW = 7;
function groundOf(t, x, y) {
  switch (t) {
    case T.WATER: case T.BRIDGE: return G_WATER;
    case T.ICE: return G_ICE;
    case T.SAND: return G_SAND;
    case T.PATH: return G_DIRT;
    case T.PLAZA: return G_COB;
    case T.SNOW: case T.DRIFT: case T.PINE: return G_SNOW;
    case T.CAVE: case T.MOSS: case T.CRYSTAL: case T.ROCK: return biomeAt(x, y) === "cave" ? G_CAVE : G_GRASS;
    default: return G_GRASS;
  }
}
function vnoise(seed) {
  const N = 64, v = new Float32Array(N * N); let a = seed >>> 0;
  for (let i = 0; i < v.length; i++) { a = (a * 1664525 + 1013904223) >>> 0; v[i] = a / 4294967296; }
  const at = (x, y) => v[((y & (N - 1)) * N) + (x & (N - 1))];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const p = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, q = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx; return p + (q - p) * sy; };
}
function buildGround(map, seed) {
  const W = MW * TILE, H = MH * TILE, cls = new Uint8Array(W * H), tileCls = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) tileCls[y * MW + x] = groundOf(map.tiles[y * MW + x], x, y);
  const nx = vnoise(seed + 11), ny = vnoise(seed + 29);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const jx = (nx(px / 6, py / 6) - 0.5) * 10, jy = (ny(px / 6, py / 6) - 0.5) * 10;
    const tx = Math.max(0, Math.min(MW - 1, (px + jx) >> 4)), ty = Math.max(0, Math.min(MH - 1, (py + jy) >> 4));
    cls[py * W + px] = tileCls[ty * MW + tx];
  }
  // texture for each ground kind (and which variants: the woods get the darker grass)
  const TEX = { [G_ICE]: ["ice0", "ice1"], [G_SAND]: ["sand0", "sand1", "sand2", "sand3"], [G_DIRT]: ["dirt0", "dirt1", "dirt2"], [G_CAVE]: ["cave0", "cave1", "cave2"], [G_COB]: ["cob0", "cob1", "cob2"], [G_SNOW]: ["snow0", "snow1", "snow2", "snow3"] };
  const src = atlasData.data, SW = atlasData.width;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d"), img = g.createImageData(W, H), d = img.data;
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, c = cls[i], o = i * 4;
    if (c === G_WATER) {
      // a bank of earth under the land's edge, and a line of foam where the water touches it
      const up1 = py > 0 ? cls[i - W] : c, up2 = py > 1 ? cls[i - 2 * W] : c, up3 = py > 2 ? cls[i - 3 * W] : c;
      if (up1 !== G_WATER && up1 !== G_ICE) { d[o] = 107; d[o + 1] = 74; d[o + 2] = 43; d[o + 3] = 255; continue; }
      if (up2 !== G_WATER && up2 !== G_ICE) { d[o] = 74; d[o + 1] = 48; d[o + 2] = 32; d[o + 3] = 255; continue; }
      if (up3 !== G_WATER && up3 !== G_ICE) { d[o] = 220; d[o + 1] = 240; d[o + 2] = 255; d[o + 3] = 170; continue; }
      const side = (px > 0 && cls[i - 1] !== G_WATER) || (px < W - 1 && cls[i + 1] !== G_WATER) || (py < H - 1 && cls[i + W] !== G_WATER);
      if (side) { d[o] = 220; d[o + 1] = 240; d[o + 2] = 255; d[o + 3] = 150; continue; }
      d[o + 3] = 0; continue; // open water is drawn underneath, moving
    }
    const tx = px >> 4, ty = py >> 4, hsh = hash(tx, ty);
    let name;
    if (c === G_GRASS) { const dark = biomeAt(tx, ty) === "forest"; name = "grass" + ((dark ? 3 : 0) + (hsh % 3)); }
    else { const list = TEX[c]; name = list[hsh % list.length]; }
    const f = ART.frames[name], so = ((f[1] + (py & 15)) * SW + f[0] + (px & 15)) * 4;
    let r = src[so], gg = src[so + 1], b = src[so + 2];
    // a darker rim where this ground sits on top of a lower one, like the packs' own edges
    const lower = (j) => j >= 0 && j < W * H && cls[j] < c && cls[j] !== G_WATER;
    if (lower(i + W) || lower(i - 1) || lower(i + 1) || lower(i - W)) { r *= 0.72; gg *= 0.72; b *= 0.78; }
    d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // little things on the ground
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const t = map.tiles[ty * MW + tx], h0 = hash(tx * 7, ty * 13), x = tx * TILE, y = ty * TILE;
    if (t === T.TALL) { spr(g, "plant2", x + 4 + (h0 % 4), y + 9); spr(g, "plant2", x + 12 - (h0 % 3), y + 16, { flip: true }); if (h0 % 3 === 0) spr(g, "plant3", x + 9, y + 14); }
    else if (t === T.FLOWER) { spr(g, "flower" + (h0 % 4), x + 5, y + 8); spr(g, "flowers" + ((h0 >> 3) % 4), x + 11, y + 14); }
    else if (t === T.GRASS && h0 % 23 === 0 && biomeAt(tx, ty) !== "village") spr(g, "flowers" + (h0 % 4), x + 8, y + 10);
    else if (t === T.REEDS) { spr(g, "cattail" + (h0 % 2), x + 5, y + 15); spr(g, "cattail" + ((h0 >> 2) % 2), x + 11, y + 13, { flip: true }); }
    else if (t === T.DRIFT) { g.fillStyle = "#c7d7ec"; g.fillRect(x + 2, y + 9, 9, 3); g.fillRect(x + 7, y + 4, 7, 3); g.fillStyle = "#ffffff"; g.fillRect(x + 3, y + 8, 7, 1); g.fillRect(x + 8, y + 3, 5, 1); g.fillStyle = "#9ee6ff"; g.fillRect(x + (h0 % 12) + 2, y + (h0 % 9) + 3, 1, 1); }
    else if (t === T.MOSS) { for (let k = 0; k < 5; k++) { const mx = x + ((h0 >> (k * 3)) % 14) + 1, my = y + ((h0 >> (k * 2 + 1)) % 13) + 1; g.fillStyle = "#2f6f58"; g.fillRect(mx, my, 3, 2); g.fillStyle = "#7ff0c0"; g.fillRect(mx + 1, my, 1, 1); } }
    else if (t === T.BRIDGE) { g.fillStyle = "#5e3d1c"; g.fillRect(x, y + 1, 16, 14); g.fillStyle = "#a8763e"; g.fillRect(x, y + 2, 16, 12); g.fillStyle = "#7d5429"; for (let k = 0; k < 4; k++) g.fillRect(x + k * 4, y + 2, 1, 12); g.fillStyle = "#c99a5c"; g.fillRect(x, y + 2, 16, 1); }
    else if ((t === T.GRASS || t === T.SNOW || t === T.CAVE) && h0 % 31 === 0) spr(g, "pebble" + (h0 % 2), x + 8, y + 12);
  }
  return cv;
}
/** what stands in the world: trees, rocks, houses, props and the folks of Brambleton, sorted later by where they stand */
function buildThings(map) {
  const out = [], hash = (x, y) => ((x * 2654435761) ^ (y * 40503)) >>> 0, P = map.props;
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const t = map.tiles[ty * MW + tx], h0 = hash(tx, ty), b = biomeAt(tx, ty), x = tx * TILE + 8, y = ty * TILE + 14;
    const flip = (h0 & 1) === 1;
    if (t === T.TREE) {
      const big = b === "forest" ? ["tree_green", "tree_gold", "tree_red", "pine_green", "pine_dark"] : b === "lake" ? ["tree_lime", "tree_green"] : ["tree_green", "tree_lime", "tree_gold"];
      if (h0 % 3 === 0 || tx === 0 || ty === 0 || tx === MW - 1 || ty === MH - 1) out.push({ x, y, s: big[(h0 >> 3) % big.length], flip });
      else out.push({ x, y: y + 1, s: (b === "forest" ? "bigbush" : "bush") + ((h0 >> 4) % (b === "forest" ? 4 : 2)), flip });
    } else if (t === T.PINE) out.push({ x, y, s: h0 % 4 === 0 ? "tree_ice" : "pine_teal", flip });
    else if (t === T.ROCK) out.push({ x, y, s: biomeAt(tx, ty) === "cave" ? (h0 % 2 ? "rock_gbig" : "rock_gmid") : "rock_mid", flip });
    else if (t === T.CRYSTAL) { out.push({ x: x - 3, y, s: "crystal0" }); out.push({ x: x + 4, y: y + 1, s: "crystal" + (1 + (h0 % 2)), flip }); }
  }
  for (const hs of P.houses) out.push({ x: hs.x * TILE + 56, y: (hs.y + 3) * TILE - 1, s: hs.kind });
  for (const lp of P.lamps) out.push({ x: lp.x * TILE + 8, y: lp.y * TILE + 14, s: "lantern" });
  for (const d of P.decor) out.push({ x: d.x * TILE + (d.w ?? 1) * 8, y: d.y * TILE + 15, s: d.s });
  for (const sg of P.signs) out.push({ x: sg.x * TILE + 8, y: sg.y * TILE + 15, s: sg.dir === "w" ? "sign_w" : "sign_e" });
  { const st = P.stall; out.push({ x: st.x * TILE - 4, y: st.y * TILE + 15, s: "crate" }); out.push({ x: st.x * TILE + 12, y: st.y * TILE + 15, s: "barrel" }); out.push({ x: st.x * TILE + 26, y: st.y * TILE + 15, s: "pot" }); }
  const rows = Array.from({ length: MH + 12 }, () => []);
  for (const o of out) rows[Math.max(0, Math.min(MH + 11, Math.floor(o.y / TILE)))].push(o);
  return rows;
}

// ---------- the game ----------
export function mountWild(el, { h, sfx, clock, getGame, report, toast }) {
  const first0 = getGame(); if (!first0) return { destroy() {} };
  const seed = first0.seed, map = makeMap(seed);
  let ground = null, things = null; // built once the art has loaded
  const wet = new Uint8Array(MW * MH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = map.get(x + dx, y + dy); if (t === T.WATER || t === T.BRIDGE) wet[y * MW + x] = 1; }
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
  const myHash = hash(meSeat()?.id ?? "me"), myLook = LOOKS[myHash % 4], myVoice = VOICE_OF[myLook][(myHash >> 3) % 2];
  let faceLeft = false;
  const voice = (who, line) => sfx?.sample?.(`vo_${who}_${line}`, { vol: 0.95 });
  sfx?.preload?.(["vo_meghan_completion1", "vo_karen_greeting6", "vo_karen_refusal3", "vo_ian_greeting3", "vo_sean_greeting1", `vo_${myVoice}_confirmation7`]);
  loadAtlas().then(() => { ground = buildGround(map, seed); things = buildThings(map); }).catch(() => { el.querySelector(".wb")?.append(h("div", { class: "rr-loading", text: "The world's art didn't load. Try reopening the game." })); });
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
  const npcNear = () => { const [dx, dy] = DIRS[me.dir]; return map.props.npcs.find(n => (n.x === me.x + dx && n.y === me.y + dy) || (Math.abs(n.x - me.x) + Math.abs(n.y - me.y) === 1)); };
  const TIPS = ["Wild critters hide in tall grass, reeds, snow drifts and glowing cave moss.", "Knock a critter's health down before you toss a charm. The weaker it is, the better your odds.",
    "The caves to the east are where the rare ones live. Kilnox, and if you're very lucky, a Rimeling.", "The Showdown is three on three. Bring a mix of types so nothing walks all over you."];
  const LORE = ["Ember beats Bloom and Frost. Tide beats Ember. Bloom beats Tide.", "Spark is great against Tide and Frost, but Bloom just shrugs it off.", "Frost bites hard against Bloom, but Ember melts it.", "A critter fighting with its own type of move hits a little harder."];
  function interact() {
    const P = map.props, [dx, dy] = DIRS[me.dir], fx = me.x + dx, fy = me.y + dy;
    const npc = npcNear();
    if (npc) {
      if (npc.role === "healer") {
        for (const c of S.team) c.hp = maxHp(c); persist(); voice("meghan", "completion1"); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.5 });
        say(`${npc.name}: "All done! Your critters are fully healed. Come back any time."`); return;
      }
      if (npc.role === "shop") {
        const wait = Math.ceil((S.stallAt + 45_000 - Date.now()) / 1000);
        if (wait > 0) { voice("karen", "refusal3"); say(`${npc.name}: "Sorry, I'm all out! Fresh charms in ${wait} seconds."`); return; }
        S.stallAt = Date.now(); S.charms += 3; S.berries += 1; persist(); voice("karen", "greeting6"); sfx?.sample?.("coin_collect", { vol: 0.5 });
        say(`${npc.name}: "Welcome! Here, on the house: 3 charms and a berry. Good luck out there!"`); return;
      }
      if (npc.role === "guide") { voice("ian", "greeting3"); say(`${npc.name}: "Hey! ${TIPS[(Date.now() >> 12) % TIPS.length]}"`); return; }
      voice("sean", "greeting1"); say(`${npc.name}: "Hello there. ${LORE[(Date.now() >> 12) % LORE.length]}"`); return;
    }
    const chest = P.chests.find(c => !S.opened.includes(c.id) && ((c.x === fx && c.y === fy) || (Math.abs(c.x - me.x) + Math.abs(c.y - me.y) === 1)));
    if (chest) {
      S.opened.push(chest.id); const ch = 2 + (chest.id % 2), be = 1; S.charms += ch; S.berries += be; persist();
      sfx?.sample?.("chest_open", { vol: 0.7 }); say(`You opened a chest: ${ch} charms and a berry!`); return;
    }
    if (near(P.fire.x, P.fire.y, 1)) {
      for (const c of S.team) c.hp = maxHp(c); persist(); sfx?.sample?.("harpsichord_chime_positive", { vol: 0.6 });
      say(S.team.length ? "Your critters warm up by the fire. Everyone's fully healed!" : "The fire crackles. Nice and warm."); return;
    }
    const sign = P.signs.find(sg => sg.x === fx && sg.y === fy);
    if (sign) { say(sign.text); return; }
  }
  function hint() {
    const P = map.props, npc = npcNear();
    if (npc) return `Talk to ${npc.name}`;
    if (P.chests.some(c => !S.opened.includes(c.id) && Math.abs(c.x - me.x) + Math.abs(c.y - me.y) <= 1)) return "Open the chest";
    if (near(P.fire.x, P.fire.y, 1)) return "Rest by the fire";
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
    if (P.npcs.some(n => n.x === x && n.y === y)) return true;
    if (P.lamps.some(l => l.x === x && l.y === y)) return true;
    if (P.decor.some(d => d.y === y && x >= d.x && x < d.x + (d.w ?? 1))) return true;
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
    me.dir = d; if (d === "left") faceLeft = true; else if (d === "right") faceLeft = false;
    const [dx, dy] = DIRS[d], nx = me.x + dx, ny = me.y + dy;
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
    if (!ground) { ctx.fillStyle = "#fff3d6"; ctx.font = "16px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Drawing the world…", W / 2, H / 2); ctx.textAlign = "left"; return; }
    const vw = W / z, vh = H / z;
    const cx = Math.round(Math.max(0, Math.min(MW * TILE - vw, me.fx * TILE + 8 - vw / 2))), cy = Math.round(Math.max(0, Math.min(MH * TILE - vh, me.fy * TILE + 8 - vh / 2)));
    ctx.save(); ctx.scale(z, z); ctx.translate(-cx, -cy);
    const x0 = Math.max(0, Math.floor(cx / TILE) - 1), x1 = Math.min(MW - 1, Math.ceil((cx + vw) / TILE) + 1), y0 = Math.max(0, Math.floor(cy / TILE) - 1), y1 = Math.min(MH - 1, Math.ceil((cy + vh) / TILE) + 1);
    // moving water underneath, then the ground on top
    const wf = Math.floor(now / 260) % 4;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) { if (wet[ty * MW + tx]) spr(ctx, ((tx * 7 + ty * 3) % 5 === 0 ? "waterb" : "water") + ((wf + tx + ty) % 4), tx * TILE, ty * TILE); }
    ctx.drawImage(ground, x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE, x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    // everything that stands up, sorted by where its feet are
    const ents = [];
    for (let r = y0; r <= Math.min(MH + 11, y1 + 9); r++) for (const o of things[r] ?? []) if (o.x > cx - 80 && o.x < cx + vw + 80) ents.push({ y: o.y, draw: () => spr(ctx, o.s, o.x, o.y, { flip: o.flip }) });
    for (const c of map.props.chests) { const op = S.opened.includes(c.id); ents.push({ y: c.y * TILE + 15, draw: () => spr(ctx, op ? "chest_open" : "chest", c.x * TILE + 8, c.y * TILE + 15) }); }
    { const f = map.props.fire, k = Math.floor(now / 110) % 4, fx = f.x * TILE + 8, fy = f.y * TILE + 15;
      ents.push({ y: fy, draw: () => { ctx.fillStyle = "rgba(255,170,80,.10)"; ctx.beginPath(); ctx.arc(fx, fy - 6, 34 + (k % 2) * 2, 0, 7); ctx.fill(); spr(ctx, "fire_ring" + k, fx, fy + 2); spr(ctx, "flame" + k, fx, fy - 1); } }); }
    for (const n of map.props.npcs) ents.push({ y: n.y * TILE + 15, draw: () => { person(ctx, n.look, n.x * TILE + 8, n.y * TILE + 15, false, Boolean(n.flip) !== (me.x < n.x), now + n.x * 97); } });
    const g = getGame();
    for (const p of g?.players ?? []) {
      if (p.me || p.bot || p.gone || g.phase !== "explore") continue;
      let gh = ghosts.get(p.id); if (!gh) { gh = { x: p.x, y: p.y, px: p.x, py: p.y + 1, left: false }; ghosts.set(p.id, gh); }
      const dx = p.x - gh.x, dy = p.y - gh.y; if (Math.abs(dx) > 0.05) gh.left = dx < 0;
      gh.x += dx * 0.18; gh.y += dy * 0.18; gh.px += (gh.x - gh.px) * 0.1; gh.py += (gh.y - gh.py) * 0.1;
      const moving = Math.abs(dx) + Math.abs(dy) > 0.1, look = LOOKS[hash(p.id) % 4];
      ents.push({ y: gh.py * TILE + 14, draw: () => drawCritter(p.lead, gh.px, gh.py, now, 0.8) });
      ents.push({ y: gh.y * TILE + 15, draw: () => { person(ctx, look, gh.x * TILE + 8, gh.y * TILE + 15, moving, gh.left, now, 0.85); tag(p.name, gh.x * TILE + 8, gh.y * TILE - 12); } });
    }
    const lead = S.team[leadIdx()];
    if (lead) ents.push({ y: pal.fy * TILE + 14, draw: () => drawCritter(lead.s, pal.fx, pal.fy, now, 1) });
    ents.push({ y: me.fy * TILE + 15, draw: () => { ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(me.fx * TILE + 8, me.fy * TILE + 15, 6, 2.5, 0, 0, 7); ctx.fill(); person(ctx, myLook, me.fx * TILE + 8, me.fy * TILE + 15, Boolean(me.moving) || ["up", "down", "left", "right"].some(d => keys.has(d)), faceLeft, now); } });
    ents.sort((a, b) => a.y - b.y).forEach(e => e.draw());
    ctx.restore();
    // the snow and the caves get their own light
    const b = biomeAt(me.x, me.y);
    if (b === "cave") { const gr = ctx.createRadialGradient(W / 2, H / 2, 40 * z, W / 2, H / 2, 170 * z); gr.addColorStop(0, "rgba(20,10,40,0)"); gr.addColorStop(1, "rgba(20,10,40,.7)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
    if (b === "snow") { ctx.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 46; i++) { const sx = ((i * 97 + now * 0.02 * (1 + (i % 3))) % W), sy = ((i * 53 + now * 0.04 * (1 + (i % 2))) % H); ctx.fillRect(sx, sy, z, z); } }
    if (banner && now < banner.until) {
      const a = Math.min(1, (banner.until - now) / 500);
      ctx.globalAlpha = a; ctx.font = `${12 * z}px "Bebas", Impact, sans-serif`; ctx.textAlign = "center"; const tw = ctx.measureText(banner.text).width;
      ctx.fillStyle = "rgba(14,12,28,.8)"; ctx.fillRect(W / 2 - tw / 2 - 10 * z, 10 * z, tw + 20 * z, 17 * z); ctx.fillStyle = "#fff3d6"; ctx.fillText(banner.text, W / 2, 23 * z); ctx.globalAlpha = 1; ctx.textAlign = "left";
    }
    function drawCritter(sp, x, y, t, a) { const im = critterSprite(sp, Math.floor(t / 300) % 2); ctx.globalAlpha = a; ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x * TILE + 8, y * TILE + 14, 7, 2.5, 0, 0, 7); ctx.fill(); ctx.drawImage(im, Math.round(x * TILE - 4), Math.round(y * TILE - 8), 24, 24); ctx.globalAlpha = 1; }
    function tag(text, x, y) { ctx.font = "7px Inter, sans-serif"; ctx.textAlign = "center"; const w = ctx.measureText(text).width + 6; ctx.fillStyle = "rgba(14,12,28,.75)"; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 7), Math.ceil(w), 9); ctx.fillStyle = "#fff"; ctx.fillText(text, x, y); ctx.textAlign = "left"; }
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
  // battle backdrops, built from the same art as the world: the ground of where you are, things on the horizon
  const BACKDROP = {
    meadow: { sky: ["#8fd3ff", "#d6f1ff"], tile: "grass", n: 3, far: ["tree_green", "tree_lime", "bigbush0", "tree_gold"] },
    lake: { sky: ["#a9dcff", "#e2f4ff"], tile: "sand", n: 4, far: ["tree_lime", "cattail0", "cattail1", "bush0"], water: true },
    forest: { sky: ["#3d6b45", "#7fae6a"], tile: "grass", n: 3, off: 3, far: ["tree_green", "pine_dark", "tree_red", "pine_green", "tree_gold"] },
    snow: { sky: ["#b9d8f5", "#eef7ff"], tile: "snow", n: 4, far: ["pine_teal", "tree_ice", "pine_teal"] },
    cave: { sky: ["#1e1733", "#3a2d5a"], tile: "cave", n: 3, far: ["rock_gbig", "crystal0", "rock_gmid", "crystal0"] },
    village: { sky: ["#ffb36b", "#ffe1a3"], tile: "cob", n: 3, far: ["house_wood", "tree_green", "house_teal"] },
    arena: { sky: ["#f08a4b", "#ffd08a"], tile: "sand", n: 4, far: ["pillar", "statue", "pillar_broken", "pillar"] }
  };
  const bgCache = new Map();
  function backdrop(kind) {
    if (bgCache.has(kind)) return bgCache.get(kind);
    const D = BACKDROP[kind] ?? BACKDROP.meadow, cv = document.createElement("canvas"); cv.width = 240; cv.height = 135; const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
    const sky = g.createLinearGradient(0, 0, 0, 84); sky.addColorStop(0, D.sky[0]); sky.addColorStop(1, D.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, 240, 84);
    if (kind === "arena" || kind === "village") { g.fillStyle = "#fff1b8"; g.beginPath(); g.arc(196, 56, 17, 0, 7); g.fill(); }
    if (kind === "cave") { g.fillStyle = "#9ee6ff"; for (let i = 0; i < 8; i++) { const x = 10 + i * 31; g.beginPath(); g.moveTo(x - 4, 0); g.lineTo(x + 4, 0); g.lineTo(x, 10 + (i % 3) * 7); g.fill(); } }
    // the horizon line of trees or stones, a little smaller for distance
    for (let i = 0, x = -6; x < 250; i++) { const n = D.far[i % D.far.length], f = ART.frames[n], k = n.startsWith("house") ? 0.45 : 0.7; spr(g, n, x + f[2] * k / 2, 84, { scale: k, alpha: 0.92, flip: i % 2 === 1 }); x += f[2] * k + 4 + (i * 7) % 11; }
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, 0, 240, 84);
    for (let y = 80; y < 135; y += 16) for (let x = 0; x < 240; x += 16) spr(g, D.tile + ((((x * 7 + y * 3) >> 4) % D.n) + (D.off ?? 0)), x, y);
    if (D.water) for (let x = 0; x < 240; x += 16) spr(g, "water" + ((x >> 4) % 4), x, 72);
    g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 80, 240, 2);
    bgCache.set(kind, cv); return cv;
  }
  function drawScene(B, now) {
    const g = B.scene.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.drawImage(backdrop(B.bg), 0, 0);
    // the two spots the critters stand on
    const plat = (x, y, w) => { g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.ellipse(x, y + 2, w, w / 4, 0, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.ellipse(x, y - 1, w - 5, w / 4 - 3, 0, 0, 7); g.fill(); };
    plat(64, 114, 42); plat(178, 80, 36);
    const put = (who, x, y, flip) => {
      const c2 = B[who]; if (!c2) return;
      const fx = B.fx[who]; let dx = 0, dy = Math.sin(now / 260 + (flip ? 1 : 0)) > 0 ? 0 : 1, alpha = 1;
      if (fx) { const k = (now - fx.t) / fx.ms; if (k >= 1) B.fx[who] = null; else if (fx.kind === "lunge") dx = Math.sin(k * Math.PI) * 14 * (flip ? -1 : 1); else if (fx.kind === "hit") alpha = Math.floor(k * 8) % 2 ? 0.25 : 1, dx = Math.sin(k * 30) * 2; else if (fx.kind === "faint") { dy = k * 30; alpha = 1 - k; } else if (fx.kind === "in") { dx = (1 - k) * (flip ? 60 : -60); } else if (fx.kind === "shake") dx = Math.sin(k * Math.PI * 6) * 4; }
      if (fx?.kind === "gone" || (c2.hp <= 0 && !fx)) return;
      if (fx?.kind === "charm") { g.fillStyle = "#c8b6ff"; g.beginPath(); g.arc(x, y - 14, 7, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(x - 2, y - 18, 3, 3); return; }
      g.globalAlpha = alpha; g.save(); g.translate(Math.round(x + dx), Math.round(y - 60 + dy)); if (flip) { g.scale(-1, 1); g.translate(-64, 0); }
      g.drawImage(critterSprite(c2.s, Math.floor(now / 320) % 2), 0, 0, 64, 64); g.restore(); g.globalAlpha = 1;
    };
    put("mine", 32, 118, false); put("foe", 146, 84, true);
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
      h("div", { class: "wb-starts" }, ...STARTERS.map(card)), h("p", { class: "wb-count", text: mine ? `Good pick! Heading out in ${left}s…` : `${left}s to choose` }),
      h("small", { class: "wb-credits", text: "World art: Pixel Crawler by Anokolisa and Pixel Art Top Down by Cainos. Voices: Super Dialogue Audio Pack by Dillon Becker (CC BY 4.0)." })));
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
      const fh = hash(bt.foeName); sd.foeVoice = VOICE_OF[LOOKS[fh % 4]][(fh >> 3) % 2]; voice(sd.foeVoice, "confirmation7");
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
      if (!sd.ended) { sd.ended = true; sfx?.play?.(bt.won ? "win" : "lose"); setTimeout(() => (bt.won ? voice(myVoice, "confirmation6") : bt.won === false ? voice(sd.foeVoice, "confirmation6") : null), 700); }
      return;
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
        if (was === "pick") { voice(myVoice, "confirmation7"); }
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
