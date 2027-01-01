// Things changing hands: a bag dropped on the ground that anybody can pick up, and what people put in a trade.
// A tool is written "g:bow". It keeps its level and its charm wherever it goes.
import * as G from "../public/town/gear.js";
const { max, min, floor, hypot } = Math, MOST = 80, EACH = 10, LAST = 15 * 60_000, own = (o, k) => Object.hasOwn(o, k);
const tool = k => (typeof k === "string" && k.startsWith("g:") && own(G.TOOLS, k.slice(2)) ? k.slice(2) : null);
export const have = (B, k) => { const t = tool(k); return t ? (t !== "pick" && B.gear?.[t] ? 1 : 0) : own(G.MATS, k) ? B.inv?.[k] ?? 0 : own(G.ITEMS, k) && k !== "board" ? B.items?.[k] ?? 0 : 0; };
export const nameOf = k => { const t = tool(k); return t ? G.TOOLS[t].name : G.MATS[k]?.[0] ?? G.ITEMS[k]?.name ?? "something"; };
/** How many more of something would fit. */
export const room = (B, k) => { const t = tool(k); return t ? (B.gear?.[t] ? 0 : 1) : own(G.MATS, k) ? max(0, G.MAT_MAX - (B.inv?.[k] ?? 0)) : own(G.ITEMS, k) ? max(0, G.ITEMS[k].max - (B.items?.[k] ?? 0)) : 0; };
/** Takes some out. Gives back what came out, ready for put. */
export function take(B, k, n) { const t = tool(k); if (t) { const o = { k, n: 1, lv: B.gear[t], ...(B.charm?.[t] ? { ch: B.charm[t] } : {}) }; delete B.gear[t]; if (B.charm) delete B.charm[t]; return o; } const at = own(G.MATS, k) ? B.inv : B.items; at[k] -= n; if (!at[k]) delete at[k]; return { k, n }; }
export function put(B, o) { const t = tool(o.k); if (t) { B.gear[t] = o.lv; if (o.ch) (B.charm ??= {})[t] = o.ch; } else { const at = own(G.MATS, o.k) ? (B.inv ??= {}) : (B.items ??= {}); at[o.k] = (at[o.k] ?? 0) + o.n; } }
/** What somebody says they're putting in, cut down to what they really have. */
export const offered = (B, L) => { const out = {}; if (L && typeof L === "object") for (const [k, n] of Object.entries(L).slice(0, 12)) { const q = min(have(B, k), floor(Number(n)) || 0); if (q > 0) out[k] = q; } return out; };

export function makeSacks({ emit, send, bagOf, bagView, groundAt }) {
    const all = T => (T.sacks ??= new Map()), view = s => ({ id: s.id, x: s.x, y: s.y, z: s.z, d: s.d, k: s.o.k, n: s.o.n, ...(s.o.lv ? { lv: s.o.lv } : {}), by: s.by }), say = (p, text) => send(p, { t: "toast", text });
    const rest = (g, y) => (y - g > 3 ? y : g); // over deep water or off a ledge it floats where you let go
    const gone = (T, s) => { all(T).delete(s.id); emit(T, { e: "sackgone", id: s.id }); };
    return {
        act(T, p, d) {
            if (p.dead || p.bot) return; if (p.run || p.pit || p.kit) return say(p, "Not during a run."); const B = bagOf(T, p);
            if (d.do === "drop") {
                const k = String(d.k ?? ""), n = min(have(B, k), max(1, floor(Number(d.n)) || 1)); if (n < 1) return say(p, "You don't have that."); const mine = [...all(T).values()].filter(s => s.who === p.id); if (mine.length >= EACH) return say(p, `You've got ${EACH} things on the ground already. Pick some up first.`); if (all(T).size >= MOST) gone(T, [...all(T).values()].sort((a, b) => a.at - b.at)[0]);
                const x = Math.round((p.x - Math.sin(p.yaw) * 1.2) * 100) / 100, z = Math.round((p.z - Math.cos(p.yaw) * 1.2) * 100) / 100, s = { id: T.sackN = (T.sackN ?? 0) + 1, x, z, y: Math.round(rest(groundAt(x, z, p.y + 1), p.y) * 100) / 100, d: p.dim ?? 0, o: take(B, k, n), by: p.name, who: p.id, at: Date.now() }; all(T).set(s.id, s); T.dirty = true; emit(T, { e: "sack", s: view(s) }); send(p, { t: "bag", bag: bagView(B) }); return;
            }
            if (d.do === "take") {
                const s = all(T).get(Number(d.id)); if (!s) return; if (s.d !== (p.dim ?? 0) || hypot(s.x - p.x, s.z - p.z) > 4 || Math.abs(s.y - p.y) > 4) return say(p, "Get a bit closer."); const n = min(s.o.n, room(B, s.o.k)); if (n < 1) return say(p, tool(s.o.k) ? `You already have a ${nameOf(s.o.k).toLowerCase()}.` : "You can't carry any more of that.");
                put(B, { ...s.o, n }); s.o.n -= n; T.dirty = true; if (s.o.n > 0) emit(T, { e: "sack", s: view(s) }); else gone(T, s); send(p, { t: "bag", bag: bagView(B) }); say(p, `${n > 1 ? `${n} ` : ""}${nameOf(s.o.k)} picked up.`);
            }
        },
        clear(T) { const n = all(T).size; for (const s of [...all(T).values()]) gone(T, s); T.dirty = true; return n; },
        hello(T, p) { send(p, { e: "sacks", L: [...all(T).values()].map(view) }); }, tick(T, now) { for (const s of all(T).values()) if (now - s.at > LAST) gone(T, s); }
    };
}
