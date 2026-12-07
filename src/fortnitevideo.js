// Epic's own render videos for Fortnite cosmetics: the turntable clip fortnite.com plays on each item's page (the emote
// dancing, the outfit turning). Epic serves them from its cosmo video host, but the only place that says which video
// belongs to which item is the item's page on fortnite.com, so we read that page's data once per item and keep the answer.
// Videos don't change for an item, so each page is read once, then again only if it had no video (a few days later).
// One page at a time with a pause between, an honest user agent, and if fortnite.com says no (a 403 or a challenge)
// we back right off for hours instead of retrying. No video simply means the picture stays.

export const COSMO = "https://cosmo.fdeb.live.use1a.on.epicgames.com/v1/item/";
const PAGE = /^https:\/\/www\.fortnite\.com\/item-shop\/(outfits|pickaxes|emotes|back-bling)\/[a-z0-9-]{1,90}-[0-9a-f]{8}$/;
const RECHECK = 3 * 86400_000, BACKOFF = 6 * 3600_000;

export const fnVideoSchema = `
CREATE TABLE IF NOT EXISTS fortnite_videos (
    page       TEXT PRIMARY KEY,
    token      TEXT,
    checked_at INTEGER NOT NULL
);`;

export function fnVideoStore({ run, get, now }) {
    const getFnVideo = page => get("SELECT token, checked_at FROM fortnite_videos WHERE page = ?", page) ?? null;
    const setFnVideo = (page, token) => run(`INSERT INTO fortnite_videos (page, token, checked_at) VALUES (?,?,?)
        ON CONFLICT(page) DO UPDATE SET token = excluded.token, checked_at = excluded.checked_at`, page, token || null, now());
    const fnVideoCount = () => get("SELECT COUNT(*) AS n, COUNT(token) AS v FROM fortnite_videos") ?? { n: 0, v: 0 };
    return { getFnVideo, setFnVideo, fnVideoCount };
}

export const isItemPage = u => PAGE.test(String(u ?? ""));
/** The video id in an item page's data: the first cosmo clip it lists. */
export function videoToken(text) {
    const m = /cosmo\.fdeb\.live\.use1a\.on\.epicgames\.com\/v1\/item\/([A-Za-z0-9_-]{43})\/(?:webm|mp4)-/.exec(String(text ?? ""));
    return m ? m[1] : null;
}
/** The three sizes Epic serves, for a <video> to choose from. */
export const videoUrls = token => (token ? { sm: `${COSMO}${token}/webm-sm`, md: `${COSMO}${token}/webm-md`, lg: `${COSMO}${token}/webm-lg` } : null);

export function createFnVideos({ store = null, fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {}, gapMs = 2500, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    const mem = new Map(), queue = new Set();
    let blockedUntil = 0, running = false, lastStatus = null, fetched = 0, found = 0;

    function known(page) {
        if (mem.has(page)) return mem.get(page);
        const row = store?.getFnVideo?.(page);
        const v = row ? { token: row.token ?? null, at: row.checked_at } : null;
        if (v) mem.set(page, v);
        return v;
    }
    const stale = v => !v || (!v.token && now() - v.at > RECHECK);
    /** The video id for an item page, if we already know it. */
    const get = page => (isItemPage(page) ? known(page)?.token ?? null : null);

    async function fetchOne(page) {
        let res;
        try { res = await fetchImpl(page + ".data", { headers: { "User-Agent": "Mozilla/5.0 (compatible; SteamValueChecker/1.0; +https://steamvaluechecker.com)", Accept: "*/*" }, signal: AbortSignal.timeout(10_000) }); }
        catch (e) { lastStatus = "error: " + e.message; return undefined; }
        lastStatus = res.status; fetched++;
        if (res.status === 403 || res.status === 429 || res.status === 503) {
            if (!blockedUntil || now() >= blockedUntil) log(`fortnite.com answered ${res.status}, pausing video lookups for a few hours`);
            blockedUntil = now() + BACKOFF; return undefined;
        }
        if (!res.ok) { remember(page, null); return null; }
        const token = videoToken(await res.text().catch(() => ""));
        if (token) found++;
        remember(page, token); return token;
    }
    function remember(page, token) { mem.set(page, { token, at: now() }); try { store?.setFnVideo?.(page, token); } catch { /* the memory copy is enough */ } }

    async function pump() {
        if (running) return;
        running = true;
        try {
            while (queue.size && now() >= blockedUntil) {
                const page = queue.values().next().value; queue.delete(page);
                if (!stale(known(page))) continue;
                if ((await fetchOne(page)) === undefined && now() < blockedUntil) { queue.add(page); break; } // turned away: it stays waiting (the owner can add it by hand)
                if (queue.size) await sleep(gapMs);
            }
        } finally { running = false; }
    }
    /** Queue pages to look up in the background (the shop calls this each time it loads). */
    function want(pages) {
        for (const p of pages) if (isItemPage(p) && stale(known(p))) queue.add(p);
        if (queue.size) pump().catch(e => log("video lookups: " + e.message));
    }
    /** Look one page up now, for someone who opened an item the shop hasn't covered. */
    async function lookup(page) {
        if (!isItemPage(page)) return null;
        const v = known(page);
        if (!stale(v)) return v.token;
        if (now() < blockedUntil) return null;
        queue.delete(page);
        const token = await fetchOne(page);
        if (token === undefined) queue.add(page); // turned away: keep it waiting for the owner
        return token ?? null;
    }
    /** Pages still waiting for a video id (what the owner's browser should look up while the server is shut out). */
    const wanted = () => [...queue];
    /** Ids handed in by the owner's browser. Each one is checked against Epic's video host before it's kept. */
    async function put(list) {
        let saved = 0;
        for (const { page, token } of list.slice(0, 400)) {
            if (!isItemPage(page)) continue;
            if (token === null) { remember(page, null); queue.delete(page); continue; }
            if (!/^[A-Za-z0-9_-]{43}$/.test(String(token))) continue;
            const ok = await fetchImpl(COSMO + token + "/webm-sm", { method: "HEAD", signal: AbortSignal.timeout(8000) }).then(r => r.ok && /video\//.test(r.headers.get("content-type") ?? "")).catch(() => false);
            if (!ok) continue;
            remember(page, token); queue.delete(page); found++; saved++;
        }
        return saved;
    }
    const status = () => ({ fetched, found, queued: queue.size, blocked: now() < blockedUntil, lastStatus, ...(store?.fnVideoCount ? { stored: store.fnVideoCount() } : {}) });
    return { get, want, lookup, status, pump, wanted, put };
}
