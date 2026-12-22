// The live music page viewers open on their phone: what the streamer's app shares with it (their own songs and the real order of the
// queue) and what viewers tap back (votes and bets, which reach the app like a chat message).
const cut = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const pic = v => (typeof v === "string" && /^https:\/\/[^\s"<>]{4,300}$/.test(v) ? v : "");
const SONG = /^https:\/\/(api\.soundcloud\.com\/tracks\/\d{1,20}|(www\.|m\.)?soundcloud\.com\/[\w\-/.]{3,200}|open\.spotify\.com\/track\/[A-Za-z0-9]{10,40}|(music|www)\.youtube\.com\/watch\?v=[\w-]{11}|youtu\.be\/[\w-]{11})$/;
/** Everything a viewer can send from the page, apart from songs. Nothing here is free text. */
export const TAP = /^(1|2|3|keep|pass|clap|hit|!aux|!(hit|miss) [1-9]\d{0,6}|!bingo ([1-9]|1[0-6]))$/;
export const MAX_SONGS = 600;

export function createStreamifyPage({ db, now = () => Date.now() }) {
    const queues = new Map(), seen = new Map(), taps = new Map(), last = new Map(), books = new Map();
    const book = userId => {
        const id = String(userId); if (books.has(id)) return books.get(id);
        let b = { songs: [], lookup: true }; try { b = { ...b, ...JSON.parse(db.getMeta?.(`sfysongs:${id}`) || "{}") }; } catch { /* starts empty */ }
        if (books.size > 500) books.clear(); books.set(id, b); return b;
    };
    return {
        /** What the app sends: its queue as it will really play, now and then the streamer's songs, and whether it can look names up. */
        share(userId, body) {
            const id = String(userId);
            if (Array.isArray(body?.queue)) queues.set(id, { at: now(), list: body.queue.slice(0, 30).map(q => ({ title: cut(q?.t, 150), artist: cut(q?.a, 80), cover: pic(q?.c), requester: cut(q?.r, 40), length: /^\d{1,3}:\d\d$/.test(q?.l ?? "") ? q.l : "" })).filter(q => q.title) });
            if (Array.isArray(body?.songs)) {
                const seenUrl = new Set(), b = { lookup: body.lookup !== false, at: now(), songs: body.songs.slice(0, MAX_SONGS).map(s => ({ t: cut(s?.t, 110), a: cut(s?.a, 60), c: pic(s?.c), u: String(s?.u ?? "") })).filter(s => s.t && SONG.test(s.u) && !seenUrl.has(s.u) && seenUrl.add(s.u)) };
                books.set(id, b); db.setMeta?.(`sfysongs:${id}`, JSON.stringify(b));
            } else if (typeof body?.lookup === "boolean" && book(id).lookup !== body.lookup) { const b = { ...book(id), lookup: body.lookup }; books.set(id, b); db.setMeta?.(`sfysongs:${id}`, JSON.stringify(b)); }
        },
        book,
        queue(userId) { const q = queues.get(String(userId)); return q && now() - q.at < 15 * 60_000 ? q.list : null; },
        /** Someone has the page open. */
        look(userId, who) { const id = String(userId), m = seen.get(id) ?? new Map(); m.set(who, now()); if (m.size > 3000) m.clear(); seen.set(id, m); if (seen.size > 5000) seen.clear(); },
        watching(userId) { const m = seen.get(String(userId)); if (!m) return 0; for (const [k, at] of m) if (now() - at > 40_000) m.delete(k); return m.size; },
        tap(userId, who, name, say) {
            const id = String(userId), k = `${id}|${who}`; if (now() - (last.get(k) ?? 0) < 600) return false; last.set(k, now()); if (last.size > 20_000) last.clear();
            const l = taps.get(id) ?? []; if (l.length >= 300) return false; l.push({ who: name, say, at: now() }); taps.set(id, l); if (taps.size > 5000) taps.clear(); return true;
        },
        /** Hands the taps over once. Old ones are about a game that's over. */
        takeTaps(userId) { const l = taps.get(String(userId)); if (!l?.length) return []; taps.delete(String(userId)); return l.filter(t => now() - t.at < 20_000).map(({ who, say }) => ({ who, say })); },
        forget(userId) { const id = String(userId); for (const m of [queues, seen, taps, books]) m.delete(id); db.setMeta?.(`sfysongs:${id}`, ""); }
    };
}
