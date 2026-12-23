// The song a live station is playing right now. Stations mix its name into the sound every few seconds; this takes it out,
// tells it apart from ads and jingles, and finds its cover and length.
import { Transform } from "node:stream";

/** Splits a station's stream into clean sound and the little notes in between. onNote gets each note's text. */
export function splitNotes(every, onNote) {
    let left = every, need = 0, note = [];
    return new Transform({
        transform(chunk, _enc, done) {
            const out = []; let i = 0;
            while (i < chunk.length) {
                if (left > 0) { const n = Math.min(left, chunk.length - i); out.push(chunk.subarray(i, i + n)); i += n; left -= n; continue; }
                if (need === 0 && !note.length) { need = chunk[i++] * 16; if (!need) left = every; else note = [Buffer.alloc(0)]; continue; }
                const n = Math.min(need, chunk.length - i); note.push(chunk.subarray(i, i + n)); i += n; need -= n;
                if (!need) { const b = Buffer.concat(note); note = []; left = every; try { onNote(readText(b)); } catch { /* a bad note never stops the music */ } }
            }
            done(null, out.length === 1 ? out[0] : Buffer.concat(out));
        }
    });
}
function readText(b) {
    const end = b.indexOf(0), raw = end < 0 ? b : b.subarray(0, end), t = raw.toString("utf8");
    return t.includes("\ufffd") ? raw.toString("latin1") : t; // older stations don't write UTF-8
}

const NOT_SONG = /\b(advert(isement|ising)?|ad ?break|commercials?|spot ?block|station id|jingle|sweeper|promo|news|weather|traffic|podcast|www\.|https?:|\.com\b|follow us|call us|studio line|now playing|unknown|untitled)\b/i;
const tidy = s => String(s ?? "").replace(/&amp;/gi, "&").replace(/&#0?39;|&apos;/gi, "'").replace(/&quot;/gi, "\"").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();

/** "StreamTitle='Artist - Song';" to { artist, title }, or null when it isn't a song. */
export function readSong(note, station = "") {
    const m = /StreamTitle='([\s\S]*?)';(?:\s*[A-Za-z]\w*='|\s*$)/.exec(note) ?? /StreamTitle='([\s\S]*?)'?;?\s*$/.exec(note);
    let raw = tidy(m?.[1]); if (!raw) return null;
    // some US stations put the parts in fields of their own: title="..." artist="..." song_spot="M"
    const part = k => tidy(new RegExp(`${k}=\\\\?"([^"\\\\]*)`, "i").exec(m[1])?.[1]);
    const spot = part("song_spot"); if (spot && !/^m/i.test(spot)) return null;
    let artist = part("artist"), title = part("title") || (spot ? part("text") : "");
    if (!title || !artist) {
        raw = tidy(raw.replace(/\s*-?\s*(text|song_spot|MediaBaseId|itunesTrackId|amgTrackId|spotInstanceId|length|cartcutId|unsID)=.*$/i, ""));
        const at = raw.search(/\s+[-–—]\s+/); if (at < 1) return null;
        artist = raw.slice(0, at).replace(/^\d{1,3}\.\s+/, "").trim(); title = raw.slice(at).replace(/^\s+[-–—]\s+/, "").trim();
    }
    title = title.replace(/\s*[\[(](official|radio edit|clean|explicit|main|album version|remaster)[^\])]*[\])]/gi, "").replace(/\s+-\s+\d+:\d\d$/, "").trim();
    if (!artist || !title || title.length > 120 || artist.length > 90 || NOT_SONG.test(`${artist} ${title}`)) return null;
    const flat = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (!flat(title) || !flat(artist) || (station && (flat(artist) === flat(station) || flat(title) === flat(station)))) return null;
    // ALL CAPS and all lower case read badly on a stream
    const nice = s => (s.length > 3 && s === s.toUpperCase()) || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s(/&.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
    return { artist: nice(artist), title: nice(title) };
}

const words = s => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[\[(].*?[\])]/g, " ").replace(/\b(feat|ft|featuring|with|and|the)\b\.?/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Finds a song's cover and length. Answers { found: false } when nobody knows the song, and null when it couldn't be checked. */
export function createSongFinder({ fetchImpl = globalThis.fetch, now = () => Date.now(), perMinute = 18 } = {}) {
    const known = new Map(), asked = [];
    return async function find(song) {
        const key = `${words(song.artist)}|${words(song.title)}`, had = known.get(key); if (had) return had;
        const t = now(); while (asked.length && t - asked[0] > 60_000) asked.shift();
        if (asked.length >= perMinute || !fetchImpl) return null;
        asked.push(t);
        try {
            const q = `${words(song.artist)} ${words(song.title)}`.slice(0, 160);
            const r = await fetchImpl(`https://itunes.apple.com/search?media=music&entity=song&limit=8&term=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(3500) });
            if (!r.ok) return null;
            const list = (await r.json()).results ?? [], a = words(song.artist), b = words(song.title);
            const near = (x, y) => Boolean(x && y) && (x === y || ` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `));
            const hit = list.find(x => near(words(x.trackName), b) && near(words(x.artistName), a));
            const art = String(hit?.artworkUrl100 ?? "").replace(/\/\d+x\d+bb\./, "/600x600bb.");
            const out = hit ? { found: true, cover: /^https:\/\/[a-z0-9-]+\.mzstatic\.com\//i.test(art) ? art : null, seconds: Math.round((hit.trackTimeMillis ?? 0) / 1000) || 0 } : { found: false, cover: null, seconds: 0 };
            known.set(key, out); if (known.size > 800) known.delete(known.keys().next().value);
            return out;
        } catch { return null; }
    };
}
