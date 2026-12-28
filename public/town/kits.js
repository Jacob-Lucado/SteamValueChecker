// Whole packs of pieces to build places from: Kenney's (kenney.nl), Ankers Assets', VNB-Leo's and Kay Lousberg's. Shared by the server and the browser.
// Every piece is named after its pack: cs_wall, gy_crypt, wc_ship_large and so on. tools/town/kits.py makes them.
export const PACKS = { cs: "Castle", gy: "Graveyard", dg: "Dungeon", gf: "Mini golf", sv: "Survival", wc: "Boats", cr: "Cars", md: "Buildings", bk: "Rooms", fd: "Food", hh: "Household", hs: "Home extras", cn: "Construction", hb: "Homes", sw: "Swords", ar: "Arena", pf: "Obstacles" };
export let KIT = {};
/** Hands over what tools/town/kits.py wrote down: how big each piece is and what you bump into. */
export const setKits = (j, walls) => { KIT = j; if (walls) for (const [k, v] of Object.entries(j)) if (v.b.length || v.r?.length) walls[k] = { b: v.b, r: v.r ?? [] }; return walls; };
export const packOf = m => (/^[a-z]{2}_/.test(m) && PACKS[m.slice(0, 2)] ? m.slice(0, 2) : null);
/** A name people can read: cs_tower_square_roof is "Tower square roof". */
export const kitName = m => { const s = m.slice(3).replace(/_/g, " "); return s[0].toUpperCase() + s.slice(1); };
