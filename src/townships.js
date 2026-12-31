// The ship market: buying one ready built off the lot, and selling your own designs to everybody else who flies. One market for every island.
import { decode, encode, locked, worth, wrong, KIT } from "../public/town/shipkit.js";
import { alone, hear, say as share } from "./townbus.js";
import { CUT, KINDS, LOT, MOST, SLOTS, TOP_PRICE, alike, labor, lot } from "../public/town/showroom.js";
const { max, min, floor, round } = Math, plain = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), WEEK = 7 * 86_400_000, PAGE = 24;

export function makeShips({ db, send, say, credits, addCredits, person, progress, foul, boss, towns, book, tell, fit, shown, atYard, got }) {
  let M = null, late = null; const all = () => (M ??= (() => { let q = null; try { q = JSON.parse(db.getMeta("shipmarket") || "null"); } catch { /* starts again */ } return { n: 1, d: {}, owed: {}, trade: [], ...q }; })());
  hear("ships", () => { if (!late) M = null; });
  const save = () => { if (!alone()) { db.setMeta("shipmarket", JSON.stringify(M)); share("ships"); return; } late ??= setTimeout(() => { late = null; db.setMeta("shipmarket", JSON.stringify(M)); }, 1500); late.unref?.(); };
  const online = u => { for (const T of towns()) { const p = T.players.get(u); if (p && !p.bot) return [T, p]; } return null; };
  const live = () => Object.values(all().d).filter(q => !q.off), staff = p => boss(p.id);
  /** What somebody still has to pay for the parts. You never pay twice for the same amount of ship. */
  const parts = (c, code) => max(0, worth(decode(code)) - (c.paid ?? 0));
  function park(T, p, c, code, name, from) { const Y = c.yard ??= []; Y.push({ c: code, n: plain(name, 24) || "My ship", ...(from ? { from } : {}) }); c.hull = `#${code}`; c.paid = max(c.paid ?? 0, worth(decode(code))); fit(T, p); shown(T, p); T.dirty = true; return Y.length - 1; }
  const money = (p, n) => send(p, { t: "paid", credits: addCredits(p.id, n) });
  /** Everything that has to be true before you can take one home. */
  function stop(T, p, c, code, cost) {
    if (!atYard(p)) return "You need to be at the yard for that. It's by your ship on the island, or on any station."; const Y = c.yard ??= []; if (Y.some(q => q.c === code)) return "You've already got that one. It's in your yard.";
    if (Y.length >= SLOTS) return `Your yard's full. It holds ${SLOTS} ships, so scrap one first.`; const no = locked(decode(code), got(c)); if (no.length) return `It's got ${KIT[no[0]].name.toLowerCase()} on it, and you haven't found one. ${KIT[no[0]].need[2]}.`; if (credits(p.id) < cost) return `That's ${cost} credits and you have ${credits(p.id)}.`; return null;
  }
  function buyLot(T, p, d) {
    const q = lot(String(d.id)); if (!q) return; const c = book(person(T, p.id)), cost = parts(c, q.c) + labor(q.c), no = stop(T, p, c, q.c, cost); if (no) return say(p, no);
    money(p, -cost); const slot = park(T, p, c, q.c, q.name); progress(T, p, "shiplot"); tell(T, p, { built: "bought", slot, name: q.name }); view(T, p, {});
  }
  function buy(T, p, d) {
    const q = all().d[d.id]; if (!q || q.off) return say(p, "That one's been taken down."); if (q.u === p.id) return say(p, "That's yours already."); const c = book(person(T, p.id)), have = q.own?.includes(p.id), price = have ? 0 : q.p; if (Number(d.p) !== q.p) { view(T, p, {}); return say(p, `The price just changed. It's ${q.p} credits now.`); }
    const cost = price + parts(c, q.c), no = stop(T, p, c, q.c, cost); if (no) return say(p, no); if (cost) money(p, -cost); const slot = park(T, p, c, q.c, q.n, q.id);
    if (!have) {
      (q.own ??= []).push(p.id); if (q.own.length > 4000) q.own.shift(); q.s = (q.s ?? 0) + 1; const cut = price ? price - max(1, round(price * CUT)) : 0; if (cut) { q.e = (q.e ?? 0) + cut; const L = all().trade; L.push([Date.now(), q.id, price]); while (L.length && (L[0][0] < Date.now() - WEEK || L.length > 3000)) L.shift(); }
      const on = online(q.u); if (on) { const [S, s] = on; if (cut) money(s, cut); send(s, { t: "cosmos", sold: { n: q.n, by: p.name, c: cut } }); progress(S, s, "shipsold"); } else { if (cut) addCredits(q.u, cut); const o = all().owed[q.u] ??= { n: 0, c: 0 }; o.n++; o.c += cut; } save();
    }
    progress(T, p, "shiplot"); tell(T, p, { built: "bought", slot, name: q.n }); view(T, p, {});
  }
  function list(T, p, d) {
    const c = book(person(T, p.id)), s = c.yard?.[floor(Number(d.i))]; if (!s) return; const L = decode(s.c), bad = L ? wrong(L) : ["That doesn't look like a ship"]; if (bad.length) return say(p, `${bad[0]}.`); const code = encode(L), price = max(0, min(TOP_PRICE, round(Number(d.p)) || 0)), n = plain(d.n || s.n, 24) || "My ship", t = plain(d.say, 90), kind = Object.hasOwn(KINDS, d.kind ?? "") ? d.kind : "show";
    if (foul(n) || foul(t)) return say(p, "Not with that name on it."); if (L.length < 8) return say(p, "Give people a bit more than that. It needs at least 8 pieces."); const mine = live().filter(q => q.u === p.id); if (mine.length >= MOST) return say(p, `${MOST} designs is the most you can have up. Take one down first.`);
    if (mine.some(q => alike(q.c, code) > 0.97)) return say(p, "You've already got that one up."); const twin = LOT.find(q => alike(q.c, code) > 0.8)?.name ?? live().filter(q => q.u !== p.id).find(q => alike(q.c, code) > 0.8)?.n; if (twin) return say(p, `That's nearly the same ship as ${twin}. Make it your own first.`);
    const M_ = all(), id = (M_.n++).toString(36); if (live().length >= 2000) { const o = live().sort((a, b) => (a.s ?? 0) - (b.s ?? 0) || a.at - b.at)[0]; delete M_.d[o.id]; } M_.d[id] = { id, u: p.id, b: p.name, n, t, c: code, p: price, k: kind, at: Date.now(), s: 0, l: [] }; save(); progress(T, p, "shiplist"); say(p, price ? `${n} is up for ${price} credits. You get ${price - max(1, round(price * CUT))} every time one sells.` : `${n} is up, free for anybody.`); view(T, p, { tab: "mine" });
  }
  function change(T, p, d) {
    const q = all().d[d.id]; if (!q || (q.u !== p.id && !staff(p))) return; if (d.do === "shipoff") { if (q.own?.length) q.off = 1; else delete all().d[q.id]; say(p, `${q.n} is down. Anybody who bought one keeps it.`); } else { q.p = max(0, min(TOP_PRICE, round(Number(d.p)) || 0)); say(p, q.p ? `${q.n} is ${q.p} credits now.` : `${q.n} is free now.`); } save(); view(T, p, {});
  }
  function like(T, p, d) { const q = all().d[d.id]; if (!q || q.off || q.u === p.id) return; const i = q.l.indexOf(p.id); if (i < 0) q.l.push(p.id); else q.l.splice(i, 1); if (q.l.length > 3000) q.l.shift(); save(); send(p, { t: "cosmos", liked: [q.id, q.l.length, i < 0 ? 1 : 0] }); }
  const wire = (p, q) => ({ id: q.id, n: q.n, t: q.t, c: q.c, p: q.p, k: q.k, b: q.b, s: q.s ?? 0, l: q.l.length, at: q.at, ...(q.l.includes(p.id) ? { i: 1 } : {}), ...(q.u === p.id ? { m: 1, e: q.e ?? 0 } : {}), ...(q.own?.includes(p.id) ? { o: 1 } : {}), ...(staff(p) ? { x: 1 } : {}) });
  /** One page of the market, the way they asked for it. */
  function view(T, p, d) {
    const V = p.shipV = { sort: "hot", kind: "", find: "", page: 0, tab: "all", ...p.shipV, ...Object.fromEntries(["sort", "kind", "find", "page", "tab"].filter(k => d[k] !== undefined).map(k => [k, d[k]])) }, now = Date.now(), week = new Map(); for (const [at, id] of all().trade) if (at > now - WEEK) week.set(id, (week.get(id) ?? 0) + 1);
    const heat = q => ((week.get(q.id) ?? 0) * 4 + q.l.length + (q.s ?? 0) * 0.4 + 1) / ((now - q.at) / 86_400_000 + 2) ** 0.7, f = plain(V.find, 30).toLowerCase(), by = { hot: (a, b) => heat(b) - heat(a), new: (a, b) => b.at - a.at, sold: (a, b) => (b.s ?? 0) - (a.s ?? 0), liked: (a, b) => b.l.length - a.l.length, cheap: (a, b) => a.p - b.p || b.l.length - a.l.length }[V.sort] ?? ((a, b) => heat(b) - heat(a));
    const L = live().filter(q => (V.tab === "mine" ? q.u === p.id : V.tab === "bought" ? q.own?.includes(p.id) : V.tab === "free" ? !q.p : true) && (!V.kind || q.k === V.kind) && (!f || `${q.n} ${q.b} ${q.t}`.toLowerCase().includes(f))).sort(by), pages = max(1, Math.ceil(L.length / PAGE)), page = max(0, min(pages - 1, floor(Number(V.page)) || 0)); V.page = page;
    const makers = new Map(); for (const q of Object.values(all().d)) { const m = makers.get(q.u) ?? { b: q.b, s: 0, e: 0, me: q.u === p.id ? 1 : 0 }; m.s += q.s ?? 0; m.e += q.e ?? 0; makers.set(q.u, m); }
    send(p, { t: "cosmos", market: { ...V, find: f, page, pages, n: L.length, list: L.slice(page * PAGE, page * PAGE + PAGE).map(q => wire(p, q)), top: [...makers.values()].filter(m => m.s).sort((a, b) => b.e - a.e || b.s - a.s).slice(0, 8), week: all().trade.reduce((a, q) => a + (q[0] > now - WEEK ? q[2] : 0), 0) } });
  }
  return {
    /** What sold while you were away. */
    hello(T, p) { const o = all().owed[p.id]; if (!o) return; delete all().owed[p.id]; save(); progress(T, p, "shipsold", o.n); send(p, { t: "cosmos", sold: { away: o.n, c: o.c } }); },
    act(T, p, d) { switch (d.do) { case "lot": buyLot(T, p, d); return true; case "shipbuy": buy(T, p, d); return true; case "shipsell": list(T, p, d); return true; case "shipoff": case "shipprice": change(T, p, d); return true; case "shiplike": like(T, p, d); return true; case "ships": view(T, p, d); return true; default: return false; } }
  };
}
