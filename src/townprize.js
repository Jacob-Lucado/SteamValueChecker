// What the hidden coin can be worth: game keys, handed to whoever finds it. A key goes in encrypted and only ever comes out for the person it belongs to.
import { randomBytes } from "node:crypto";
const text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), MAX = 60;
/** Pictures: something uploaded here, or Steam's own art. */
const picture = v => { const s = String(v ?? ""); if (/^\/ads\/m\/[a-f0-9]{24}\.(png|jpe?g|webp|gif)$/.test(s)) return s; try { const u = new URL(s); return u.protocol === "https:" && /(^|\.)(steamstatic\.com|steampowered\.com)$/.test(u.hostname) ? u.href.slice(0, 400) : null; } catch { return null; } };
export const isSteamKey = k => /^[A-Z0-9]{5}(-[A-Z0-9]{5}){2,4}$/i.test(k);

export function createPrizes({ db, vault, dm = null, publicUrl = "", now = Date.now, log = () => {} }) {
  const read = () => { try { return JSON.parse(db.getMeta("townprizes")) ?? []; } catch { return []; } }, write = L => db.setMeta("townprizes", JSON.stringify(L.slice(-200))), link = q => `${publicUrl}/prize/${q.token}`;
  async function tell(q) {
    if (!dm) return false; const pic = q.image ? (q.image.startsWith("/") ? publicUrl + q.image : q.image) : null;
    try { await dm(q.to, { embeds: [{ color: 0xffc93c, title: "You found the hidden coin!", description: `It was hiding a copy of **${q.game}**, and it's yours.\n\nPress the button, sign in with this Discord account, and your key is waiting. Nobody else can open it.`, ...(pic ? { image: { url: pic } } : {}), thumbnail: { url: `${publicUrl}/creator.png` }, footer: { text: "Hometown, Steam Value Checker" } }], components: [{ type: 1, components: [{ type: 2, style: 5, label: "Claim your key", url: link(q) }] }] }); return true; } catch (e) { log("town prize dm", e?.message ?? e); return false; }
  }
  const mark = (id, more) => { const L = read(), q = L.find(x => x.id === id); if (q) { Object.assign(q, more); write(L); } return q; };
  return {
    /** Adds one. Returns what's wrong with it, or nothing. */
    add(b) { const game = text(b.game, 80), key = text(b.key, 200), image = picture(b.image); if (!vault) return "Keys can't be stored on this server yet."; if (!game) return "Which game is it?"; if (key.length < 5) return "Paste the key."; if (b.image && !image) return "That picture didn't work. Upload one, or pick the game from Steam."; const L = read(); if (L.filter(q => !q.to).length >= MAX) return "That's plenty of prizes. Give some out first."; if (L.some(q => { try { return vault.decrypt(q.enc) === key; } catch { return false; } })) return "You've already added that key."; L.push({ id: randomBytes(5).toString("hex"), game, image, enc: vault.encrypt(key), at: now() }); write(L); return null; },
    remove(id) { const L = read(), q = L.find(x => x.id === id); if (!q) return null; write(L.filter(x => x !== q)); return q; },
    next: () => { const q = read().find(x => !x.to); return q ? { game: q.game, image: q.image ?? null } : null; },
    /** The next prize goes to somebody. */
    award(p) { const L = read(), q = L.find(x => !x.to); if (!q) return null; Object.assign(q, { to: String(p.id), name: p.name, won: now(), token: randomBytes(24).toString("base64url") }); write(L); void tell(q).then(ok => mark(q.id, { sent: ok })); return { game: q.game, image: q.image ?? null, url: `/prize/${q.token}` }; },
    again: async id => { const q = read().find(x => x.id === id && x.to); return q ? tell(q).then(ok => { mark(id, { sent: ok }); return ok; }) : false; },
    /** Everything one person has won, for the Claim page in the game. */
    mine: id => read().filter(q => q.to === String(id)).map(q => ({ id: q.id, kind: "game", name: q.game, image: q.image ?? null, at: q.won, claimed: q.claimed ?? null, token: q.token, told: Boolean(q.told) })).reverse(),
    /** Puts one back that its winner hasn't opened. */
    back(id, by) { const q = read().find(x => x.id === id && x.to === String(by) && !x.claimed); if (!q) return null; const L = read(), n = L.find(x => x.id === id); for (const k of ["to", "name", "won", "token", "sent"]) delete n[k]; write(L); return q; },
    /** For the owner. The keys stay out of it. */
    list: () => read().map(({ enc, token, ...q }) => { void enc; void token; return q; }).reverse(),
    /** What the claim page shows. */
    look(token, user) { const q = read().find(x => x.token && x.token === token); return q ? { game: q.game, image: q.image ?? null, won: q.won, claimed: q.claimed ?? null, told: Boolean(q.told), yours: Boolean(user) && q.to === String(user) } : null; },
    /** The winner says they've got it. Once per prize, and only after they've seen the key. */
    told(token, user) { const q = read().find(x => x.token && x.token === token); if (!q || !user || q.to !== String(user) || !q.claimed || q.told) return null; mark(q.id, { told: now() }); return { name: q.name, game: q.game, image: q.image ?? null }; },
    open(token, user) { const q = read().find(x => x.token && x.token === token); if (!q || !user || q.to !== String(user)) return null; const key = vault?.decrypt(q.enc); if (!key) return null; if (!q.claimed) mark(q.id, { claimed: now() }); return { key, steam: isSteamKey(key) }; }
  };
}
