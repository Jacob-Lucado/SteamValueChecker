// Which eight things are on your bar, and what goes there by itself.
import * as G from "./gear.js";

export const SLOTS = 8;
export const KIT = { hands: ["Empty hands", "hand", "Put everything away. Handy for waving at people."], rod: ["Fishing rod", "rod", "Stand by the water, cast, and wait for the bite."], net: ["Critter net", "net", "Swing it at anything small and quick."], snow: ["Snowballs", "snow", "Throw them at your friends."], build: ["Builder", "block", "Opens the builder on your own land."], editor: ["Map editor", "wrench", "Move, add, recolor or take away anything on the island. Staff only."] };
export const nameOf = k => G.TOOLS[k]?.name ?? G.ITEMS[k]?.name ?? KIT[k]?.[0] ?? k;
/** Things that only ever go in your other hand. */
export const only = k => Boolean(G.ITEMS[k]?.off) && k !== "torch";
/** What goes on the bar by itself, first things first. */
export const ORDER = B => ["pick", ...Object.keys(G.TOOLS).filter(k => k !== "pick" && B.gear?.[k]).sort((a, b) => B.gear[b] - B.gear[a]), ...Object.keys(G.ITEMS).filter(k => k !== "board" && !only(k) && B.items?.[k] > 0), "rod", "net", "build", "editor", "snow"];
export const owns = (B, k, land = false) => (KIT[k] ? (k === "editor" ? Boolean(B.editor) : k !== "build" || land) : G.TOOLS[k] ? Boolean(B.gear?.[k]) : k !== "board" && (B.items?.[k] ?? 0) > 0);

/** A first bar with a bit of everything: the pickaxe, your four best weapons, something to patch you up and the fishing rod. */
const start = (B, land) => { const L = ORDER(B).filter(k => owns(B, k, land)), gear = L.filter(k => G.TOOLS[k]).slice(0, 5), kit = L.filter(k => G.ITEMS[k] && (G.ITEMS[k].heal || G.ITEMS[k].shield)).slice(0, 2); return [...gear, ...kit, "rod"].slice(0, SLOTS); };
/** The bar itself. Things you've run out of keep their spot until something else needs it. */
export function makeBar(saved = null) {
  const at = Array.from({ length: SLOTS }, (_, i) => (saved?.at?.[i] === "hands" ? null : saved?.at?.[i]) ?? null), seen = new Set(saved?.seen ?? []);
  return {
    at, seen,
    /** Puts new things in the first free slot. */
    sync(B, land) { let n = 0; if (!seen.size) for (const k of start(B, land)) at[at.indexOf(null)] = k; for (const k of ORDER(B)) { if (seen.has(k) || !owns(B, k, land)) continue; if (k === "snow") continue; seen.add(k); n++; if (at.includes(k)) continue; let i = at.indexOf(null); if (i < 0) i = at.findIndex(q => !owns(B, q, land)); if (i >= 0) at[i] = k; } return n > 0; },
    /** Puts something in a slot. If it was in another one, the two swap. */
    put(k, i) { if (!(i >= 0 && i < SLOTS) || k === "hands" || only(k)) return; const was = at.indexOf(k); if (was === i) return; if (was >= 0) at[was] = at[i]; at[i] = k; if (k) seen.add(k); },
    drop(i) { at[i] = null; },
    view: (B, land) => at.map(k => (k && owns(B, k, land) ? k : null)),
    save: () => ({ at: [...at], seen: [...seen] })
  };
}
