// Chat, the parts that only need words: what places are called and whose name was typed.
import { byDim } from "./planets.js";
/** What a place is called, for the chat's first tab. */
export const placeCalled = d => (d >= 100 ? "Space" : d === 0 ? "The island" : d === 1 ? "The other side" : d === 2 ? "In here" : byDim(d)?.name ?? "This planet");
/** Picks somebody's name off the front of what was typed, the longest one that fits. */
export function nameIn(text, L) { const low = text.toLowerCase(); return [...L].sort((a, b) => b.name.length - a.name.length).find(p => { const n = p.name.toLowerCase(); return low === n || low.startsWith(`${n} `); }) ?? null; }
