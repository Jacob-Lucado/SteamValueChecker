// Who has which badges. They follow you from island to island; the ones an island makes for itself only show there.
import { hear, say } from "./townbus.js";
import { randomBytes } from "node:crypto";
import { BADGES, SHAPES, FX, SHOWN } from "../public/town/badgelist.js";
const HEX = /^#[0-9a-f]{6}$/i, words = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n);
export function makeBadges({ db, credits, addCredits, send, emit, ownerId, isSupporter = () => false, main }) {
  const read = (k, d) => { try { return JSON.parse(db.getMeta(k) ?? "") ?? d; } catch { return d; } }, bag = id => { const b = read(`townbadges:${id}`, {}); return { own: b.own ?? {}, show: Array.isArray(b.show) ? b.show : [] }; }, save = (id, b) => db.setMeta(`townbadges:${id}`, JSON.stringify(b));
  let made = read("townbadgesmade", []); const keep = () => { db.setMeta("townbadgesmade", JSON.stringify(made)); say("made"); }, here = gid => made.filter(b => b.gid === main || b.gid === gid), find = id => (Object.hasOwn(BADGES, id) ? { id, ...BADGES[id] } : made.find(b => b.id === id) ?? null);
  hear("made", () => { made = read("townbadgesmade", []); });
  const view = b => ({ id: b.id, name: b.name, text: b.text, how: b.how, price: b.price, shape: b.shape, c1: b.c1, c2: b.c2, icon: b.icon, fx: b.fx, image: b.image, local: b.gid !== main });
  const fits = (id, gid) => Boolean(BADGES[id]) || here(gid).some(b => b.id === id), shown = (id, gid) => bag(id).show.filter(k => fits(k, gid)).slice(0, SHOWN);
  const tell = (T, p) => { const b = bag(p.id); send(p, { t: "badges", own: Object.keys(b.own).filter(k => fits(k, T.gid)), show: shown(p.id, T.gid), made: here(T.gid).map(view) }); }, wear = (T, p) => emit(T, { e: "wearbadge", id: p.id, b: shown(p.id, T.gid) });
  /** Hands somebody a badge. The first few go straight on. */
  function give(T, uid, k, quiet) { const b = bag(uid), d = find(k); if (!d || b.own[k]) return false; b.own[k] = Date.now(); if (b.show.length < SHOWN) b.show.push(k); save(uid, b); const p = T.players.get(uid); if (p) { tell(T, p); wear(T, p); if (!quiet) send(p, { t: "badge", b: view(d) }); } return true; }
  function take(T, uid, k) { const b = bag(uid); if (!b.own[k]) return false; delete b.own[k]; b.show = b.show.filter(q => q !== k); save(uid, b); const p = T.players.get(uid); if (p) { tell(T, p); wear(T, p); } return true; }
  /** Anything they've earned and don't have yet. */
  function check(T, p, stats, stat = null, quiet = false, now = Date.now()) {
    if (p.bot) return; const b = bag(p.id); for (const [k, d] of Object.entries(BADGES)) { if (b.own[k]) continue; if (stat ? d.stat === stat && stats[stat] >= d.goal : d.how === "earn" ? stats[d.stat] >= d.goal : d.how === "own" ? String(p.id) === String(ownerId) : d.how === "role" ? isSupporter(p.id) : d.how === "date" ? now >= Date.parse(d.from) && now < Date.parse(d.to) : d.how === "level" ? (p.lv ?? 1) >= d.goal : false) give(T, p.id, k, quiet && d.how === "earn"); }
  }
  /** Something a player asked for. */
  function act(T, p, d) {
    const b = bag(p.id); if (d.do === "show") { b.show = [...new Set((Array.isArray(d.ids) ? d.ids : []).map(String))].filter(k => b.own[k] && fits(k, T.gid)).slice(0, SHOWN); save(p.id, b); tell(T, p); return wear(T, p); }
    if (d.do === "buy") { const q = find(String(d.id)); if (!q || q.how !== "shop" || !fits(q.id, T.gid) || b.own[q.id]) return; if (credits(p.id) < q.price) return send(p, { t: "toast", text: `That costs ${q.price} credits. Quests, chests and fish all pay.` }); const left = addCredits(p.id, -q.price); send(p, { t: "paid", credits: left }); give(T, p.id, q.id); }
  }
  /** A new badge from the crew panel. Pictures only come from our own uploads. */
  function make(T, by, d) { const name = words(d.name, 24); if (!name) return { error: "Give it a name first." }; if (made.filter(b => b.gid === T.gid).length >= 60) return { error: "That's 60 badges. Take one down first." }; const image = /^\/ads\/m\/[a-f0-9]{24}\.(png|jpg|gif|webp)$/.test(d.image ?? "") ? d.image : undefined, price = Math.max(0, Math.min(1e6, Math.round(Number(d.price)) || 0)), b = { id: `b_${randomBytes(5).toString("hex")}`, gid: T.gid, by, at: Date.now(), name, text: words(d.text, 90), how: price ? "shop" : "staff", ...(price ? { price } : {}), shape: SHAPES.includes(d.shape) ? d.shape : "circle", c1: HEX.test(d.c1) ? d.c1 : "#ffd84a", c2: HEX.test(d.c2) ? d.c2 : "#e0457f", icon: /^[a-z_0-9]{2,12}$/.test(d.icon ?? "") ? d.icon : "star", fx: FX[d.fx] ? d.fx : "none", ...(image ? { image } : {}) }; made.push(b); keep(); for (const p of T.players.values()) if (!p.bot) tell(T, p); return { b }; }
  function drop(T, id, all) { const b = made.find(q => q.id === id); if (!b || (b.gid !== T.gid && !all)) return null; made = made.filter(q => q !== b); keep(); for (const p of T.players.values()) if (!p.bot) { tell(T, p); wear(T, p); } return b; }
  return { give, take, check, act, make, drop, tell, shown, find, fits, has: id => Object.keys(bag(id).own) };
}
