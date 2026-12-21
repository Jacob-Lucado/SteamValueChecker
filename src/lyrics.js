// Synced lyrics from LRCLIB (free and open, no key), shared by the stream overlays, the request page and the music bot.

// SoundCloud and YouTube titles carry extras: "Artist - Song (Official Video) [HEYZ Flip]". Strip those to find the real song.
const tidy = t => String(t ?? "").replace(/\s*[([][^)\]]*(official|video|audio|lyrics?|visuali[sz]er|remaster|hd|4k|mv|flip|remix|edit|bootleg|vip|free download|prod\.?)[^)\]]*[)\]]/gi, "").replace(/\s+(ft\.?|feat\.?)\s.*$/i, "").replace(/\s{2,}/g, " ").trim();
function guesses(title, artist) {
    const out = [], t = tidy(title), a = tidy(artist);
    const dash = t.match(/^(.+?)\s+[-–—]\s+(.+)$/); // "Artist - Song" in the title (uploads often do this)
    if (dash) out.push([dash[2], dash[1].split(/\s*,\s*|\s+(?:&|x|and)\s+/i)[0]]);
    out.push([t, a.split(/\s*[,&]\s*/)[0]]);
    return out.filter(([x]) => x);
}
const parseLrc = lrc => {
    const lines = [];
    for (const raw of String(lrc ?? "").split(/\r?\n/)) {
        const tags = [...raw.matchAll(/\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/g)];
        const text = raw.replace(/\[[^\]]*\]/g, "").trim();
        for (const m of tags) lines.push([Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text.slice(0, 200)]);
    }
    return lines.sort((x, y) => x[0] - y[0]).slice(0, 400);
};
export async function findLyrics(title, artist, dur, fetchImpl = fetch) {
    const H = { "User-Agent": "SteamValueChecker Streamify (https://steamvaluechecker.com/streamify)" };
    for (const [t, a] of guesses(title, artist)) {
        try {
            const q = new URLSearchParams({ track_name: t, artist_name: a }); if (dur) q.set("duration", String(Math.round(dur)));
            let r = await fetchImpl(`https://lrclib.net/api/get?${q}`, { headers: H, signal: AbortSignal.timeout(6000) });
            let hit = r.ok ? await r.json() : null;
            if (!hit?.syncedLyrics && !hit?.instrumental) {
                r = await fetchImpl(`https://lrclib.net/api/search?${new URLSearchParams({ q: `${a} ${t}`.trim() })}`, { headers: H, signal: AbortSignal.timeout(6000) });
                const list = r.ok ? await r.json() : [];
                // closest length wins, so the timing lines up with the version that's playing
                hit = (Array.isArray(list) ? list : []).filter(x => x.syncedLyrics).sort((x, y) => Math.abs((x.duration || 0) - dur) - Math.abs((y.duration || 0) - dur))[0] ?? hit;
            }
            if (hit?.instrumental) return { instrumental: true, lines: [] };
            if (hit?.syncedLyrics) return { lines: parseLrc(hit.syncedLyrics), match: `${hit.trackName} · ${hit.artistName}` };
            if (hit?.plainLyrics) return { plain: String(hit.plainLyrics).split(/\r?\n/).filter(Boolean).slice(0, 120).map(x => x.slice(0, 200)), lines: [] };
        } catch { /* try the next guess */ }
    }
    return { lines: [] };
}
