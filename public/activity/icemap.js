// The arenas in Ice Breakers: which tiles each floor has and which ones are special. The server keeps the ice and the browser
// draws it, so both read this file. No drawing in here.
export const TILE = { plain: 1, thick: 2, spring: 3 }; // a thick tile holds for three seconds, a spring throws you up a floor
const ring = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
const mix = (a, b, c, d) => { let h = (Math.imul(a + 37, 374761393) ^ Math.imul(b + 91, 668265263) ^ Math.imul(c + 53, 2147483647) ^ Math.imul(d + 11, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const arm = (q, r) => Math.min(Math.abs(q), Math.abs(r), Math.abs(-q - r));
const { plain, thick, spring } = TILE;
export const ARENAS = [
  { id: "ice", name: "Frozen Lake", about: "Four full floors. Nothing fancy", fell: "fell into the water", word: "SPLASH!", at: () => plain },
  { id: "lava", name: "Cinder Deck", about: "Mind the hole in the middle. Dark tiles hold longer", fell: "fell into the lava", word: "TOAST!", at: (l, q, r) => (l && ring(q, r) < l + 0 ? 0 : arm(q, r) === 0 && ring(q, r) > 3 ? thick : plain) },
  { id: "candy", name: "Cookie Jar", about: "Jump on a jelly to bounce back up a floor", fell: "fell into the milk", word: "DUNKED!", at: (l, q, r, s) => (l && mix(l, q, r, s) > 0.945 ? spring : plain) },
  { id: "neon", name: "Grid Drop", about: "The lower you go, the less floor there is", fell: "logged off", word: "OFFLINE!", at: (l, q, r) => { const d = ring(q, r), a = arm(q, r); if (l < 1) return plain; if (l === 1) return d === 4 && a > 0 ? 0 : plain; if (l === 2) return a <= 1 || d >= 6 ? (a === 0 && d === 5 ? thick : plain) : 0; return d <= 3 || a === 0 ? plain : 0; } },
  { id: "cloud", name: "Skyfall", about: "Islands and bridges, a long way up", fell: "fell out of the sky", word: "BYE!", at: (l, q, r) => { if (!l) return plain; const c = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5], [5, -5], [-5, 5]], near = c.some(([a, b]) => ring(q - a, r - b) <= 2); return near ? plain : arm(q, r) === 0 ? thick : 0; } },
  { id: "pond", name: "Lily Pond", about: "Pads with gaps, and flowers that throw you up", fell: "fell in the pond", word: "RIBBIT!", at: (l, q, r, s) => { if (!l) return plain; const n = mix(l, q, r, s); return n < 0.13 + l * 0.03 ? 0 : n > 0.965 ? spring : n > 0.88 ? thick : plain; } }
];
export const HOLD = { [plain]: 1000, [thick]: 3000, [spring]: 700 };
export const boardOf = (arena, seed, radius) => { const A = ARENAS[arena] ?? ARENAS[0], s = seed % 9973; return (l, q, r) => (ring(q, r) <= radius ? A.at(l, q, r, s) : 0); };
