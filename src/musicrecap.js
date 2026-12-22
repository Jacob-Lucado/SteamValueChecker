// What the music bot has played lately in each server: the last stretch of songs with no gap over 90 minutes. The credits,
// album art wall and top requesters overlays are built from it. It's kept through a restart and dropped 12 hours after the
// music stops.
const GAP_MS = 90 * 60_000, KEEP_MS = 12 * 3600_000, MAX = 200;

export function createMusicRecap({ db, now = () => Date.now() }) {
    const key = gid => `mrecap:${gid}`;
    let swept = 0;
    const read = gid => { try { const v = JSON.parse(db.getMeta(key(gid)) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
    function sweep() {
        if (now() - swept < 3600_000) return;
        swept = now();
        for (const r of db.listMetaPrefix("mrecap:")) { let last = 0; try { last = JSON.parse(r.value).at(-1)?.at ?? 0; } catch { /* unreadable: drop it */ } if (now() - last > KEEP_MS) db.delMeta(r.key); }
    }
    return {
        /** A song started. Radio stations don't count, and neither does the same song starting again right away. */
        note(gid, t) {
            sweep();
            if (!t?.title || t.live) return;
            let list = read(gid); const last = list.at(-1);
            if (last && now() - last.at > GAP_MS) list = [];
            if (last && last.title === t.title && last.artist === (t.artist ?? "") && now() - last.at < 20_000) return;
            list.push({ title: String(t.title).slice(0, 150), artist: String(t.artist ?? "").slice(0, 80), cover: typeof t.thumb === "string" && t.thumb.startsWith("https://") ? t.thumb : null, by: t.requestedBy && !t.auto ? String(t.requestedBy) : null, at: now() });
            db.setMeta(key(gid), JSON.stringify(list.slice(-MAX)));
        },
        /** The same shape the Streamify overlays read. nameOf turns a Discord id into the name shown on screen. */
        get(gid, nameOf = () => "") {
            let list = read(gid);
            if (list.length && now() - list.at(-1).at > KEEP_MS) list = [];
            const songs = list.map(s => ({ title: s.title, artist: s.artist, requester: s.by ? nameOf(s.by) || "" : "", cover: s.cover, at: s.at }));
            const count = f => { const m = new Map(); for (const x of songs) { const k = f(x); if (k) m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, n]) => ({ name, n })); };
            return { songs, requesters: count(x => x.requester), artists: count(x => x.artist), requested: songs.filter(x => x.requester).length, from: songs[0]?.at ?? null, to: songs.at(-1)?.at ?? null };
        }
    };
}
