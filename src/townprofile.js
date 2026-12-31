// What people say about themselves on the island: a few words, a color, a pattern, and what they'd rather keep to themselves.
const HEX = /^#[0-9a-f]{6}$/i;
import { hear, say } from "./townbus.js";
export const PATTERNS = 16, BIO = 160, STATUS = 48, SPOT = 32;
export function makeProfiles({ db, send, emit, person, badges, credits, plotOf, foul, plain, levelOf, rank, palOf, wildOf, isSupporter = () => false, junkie = () => null }) {
    const seen = new Map(); hear("profile", id => seen.delete(id)); const read = id => { let q = seen.get(id); if (q) return q; try { q = JSON.parse(db.getMeta(`townprofile:${id}`) ?? "") ?? {}; } catch { q = {}; } if (seen.size > 3000) seen.clear(); seen.set(id, q); return q; };
    const words = (v, n) => { const s = plain(String(v ?? "")).replace(/https?:\S+|www\.\S+|discord\.gg\S*/gi, "").trim().slice(0, n); return foul(s) ? null : s; };
    const color = id => read(id).c ?? null;
    /** Everything the card shows about somebody. What they've hidden never leaves the server. */
    function card(T, o, mine) {
        const q = read(o.id), P = person(T, o.id), S = P.stats ?? {}, L = levelOf(o.id), hide = q.hide ?? {}, slot = plotOf(T, o.id), show = !hide.stats || mine, j = !hide.junkies || mine ? junkie(o.id) : null;
        return { id: o.id, name: o.name, mine, r: o.ghost ? 0 : rank(T, o), lv: o.lv ?? 1, rank: L?.rank ?? "Newcomer", have: L?.have ?? 0, need: L?.need ?? 100, bio: q.bio ?? "", status: q.status ?? "", spot: q.spot ?? "", c: q.c ?? null, pat: q.pat ?? 0, pose: q.pose ?? "idle", hide: mine ? hide : undefined, supporter: Boolean(isSupporter(o.id)),
            badges: badges.shown(o.id, T.gid), owned: badges.has(o.id).length, pal: palOf(T, o), wild: wildOf(T, o), home: slot, junkies: j?.handle ?? j?.name ?? null,
            stats: show ? { wins: L?.wins ?? 0, runs: L?.runs ?? 0, kills: L?.kills ?? 0, races: L?.races ?? 0, quests: Object.keys(P.done ?? {}).length, fish: Object.keys(P.fish ?? {}).length, wilds: P.wild?.got?.length ?? S.wilds ?? 0, crops: S.harvested ?? 0, built: S.placed ?? 0, treasure: S.dug ?? S.treasure ?? 0 } : null, medals: show ? (L?.medals ?? []).slice(0, 8) : [] };
    }
    function look(T, p, id) { const o = T.players.get(id); if (T.crowd?.has(id)) return send(p, { t: "toast", text: "Their profile's set to private." }); if (!o || o.bot || (o.ghost && o !== p && !rank(T, p))) return send(p, { t: "toast", text: "They've left the island." }); send(p, { t: "who", card: card(T, o, o === p) }); }
    function save(T, p, d) {
        const q = { ...read(p.id) }; for (const [k, n] of [["bio", BIO], ["status", STATUS], ["spot", SPOT]]) if (d[k] !== undefined) { const s = words(d[k], n); if (s === null) return send(p, { t: "toast", text: "Keep it friendly. Try different words." }); q[k] = s; }
        if (d.c !== undefined) q.c = HEX.test(d.c ?? "") ? d.c.toLowerCase() : null; if (d.pat !== undefined) q.pat = Math.max(0, Math.min(PATTERNS, Math.floor(Number(d.pat)) || 0)); if (d.pose !== undefined && /^[a-z]{2,12}$/.test(String(d.pose))) q.pose = String(d.pose);
        if (d.hide && typeof d.hide === "object") q.hide = { stats: Boolean(d.hide.stats), junkies: Boolean(d.hide.junkies) }; seen.set(p.id, q); db.setMeta(`townprofile:${p.id}`, JSON.stringify(q)); say("profile", p.id); emit(T, { e: "namecolor", id: p.id, c: q.c ?? null }); look(T, p, p.id); send(p, { t: "saved" });
    }
    return { color, look, save, card, read };
}
