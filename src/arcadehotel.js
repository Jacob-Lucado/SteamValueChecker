// Lucado Hotel inside Game Night Arcade. A Discord Activity can only load its own address, so the hotel's client,
// its files and its game connection come through here: this server fetches them from the hotel and passes them on,
// and points the client's settings at this address instead of the hotel's. Signing in needs no password: the Arcade
// hands the hotel a one-time code, the hotel asks us whose it is, and sends back a ticket for that player's account
// (made for them, linked to their Discord, the first time).
import { randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { gzipSync, brotliCompressSync, createGzip, constants as Z } from "node:zlib";
import { WebSocketServer, WebSocket } from "ws";

export const HOTEL_URL = (process.env.HOTEL_URL || "https://retro.steamvaluechecker.com").replace(/\/+$/, "");
// The hotel's own paths the client asks for: the client itself, its files, photos, voice notes and a few data feeds.
const PATHS = /^\/(?:client(?:\/|$)|hotel-files\/|camera\/|usercontent\/|api\/gamedata\/|api\/badges\/leaderboard$|api\/public\/rooms\/|hotel-gfonts\/|hotel-gstatic\/|hotel-arcade\.js$)/;
// more of the hotel's own paths, only answered inside the Activity (the bot's site may use the same names)
const ACTIVITY_ONLY = /^\/(?:images\/|api\/(?:online-count|online-users|user\/|users\/search))/;
// the client's fonts come from Google, which Discord blocks too, so they come through here as well
const FONTS = { "/hotel-gfonts/": "https://fonts.googleapis.com/", "/hotel-gstatic/": "https://fonts.gstatic.com/" };
const TEXT = /^(?:text\/html|text\/css|application\/json|text\/plain)/;
// files we change on the way through: a browser's copy from before the change must never be reused, so these always
// come fresh from the hotel and carry a tag of our own
const REWRITTEN = /(?:\.(?:css|html?|json|jsonc)|\/client\/?|\/css2?)$/;
const WS_PATH = "/hotel-ws";
// A small script the client's page gets in the Arcade. A stylesheet the client can't fully load (a browser may still
// hold one from before we rewrote it) would otherwise stop the whole client from starting; this lets it carry on.
const ARCADE_JS = `addEventListener("vite:preloadError", e => { e.preventDefault(); console.warn("[Arcade] a stylesheet didn't load; carrying on without it", e.payload); });
// a few addresses reach the client from the game server itself, still pointing at the hotel's own site: send them here
(() => {
  const from = ${JSON.stringify(HOTEL_URL)}, fix = u => (typeof u === "string" && u.startsWith(from) ? u.slice(from.length) || "/" : u);
  const f = window.fetch; window.fetch = (input, init) => f.call(window, typeof input === "string" ? fix(input) : input instanceof URL ? fix(input.href) : input, init);
  const open = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u, ...rest) { return open.call(this, m, fix(String(u)), ...rest); };
  for (const El of [HTMLImageElement, HTMLAudioElement, HTMLSourceElement]) {
    const d = Object.getOwnPropertyDescriptor(El.prototype, "src"); if (!d?.set) continue;
    Object.defineProperty(El.prototype, "src", { ...d, set(v) { d.set.call(this, fix(String(v))); } });
  }
})();`;

export function createHotel({ clientId, publicUrl = null, now = () => Date.now(), fetchImpl = fetch, log = () => {} } = {}) {
  const allowedOrigins = publicUrl ? [new URL(publicUrl).origin] : [];
  const activityHost = clientId ? `${clientId}.discordsays.com` : null;
  const codes = new Map(), packed = new Map();

  /** A ticket into the hotel for a player the Arcade has signed in. */
  async function ticket(user) {
    for (const [c, v] of codes) if (now() - v.at > 60_000) codes.delete(c);
    const code = randomBytes(24).toString("base64url");
    codes.set(code, { user, at: now() });
    try {
      const r = await fetchImpl(`${HOTEL_URL}/api/arcade/ticket`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ code }), signal: AbortSignal.timeout(20_000) });
      const data = await r.json().catch(() => null);
      if (!r.ok || typeof data?.sso !== "string") { const e = new Error(data?.message || "The hotel didn't answer. Try again in a moment."); e.status = r.status === 403 ? 403 : 503; throw e; }
      return { sso: data.sso, username: String(data.username ?? ""), created: Boolean(data.created) };
    } catch (e) {
      if (e.status) throw e;
      log(`hotel ticket: ${e?.message ?? e}`);
      const err = new Error("The hotel is closed right now. Try again in a moment."); err.status = 503; throw err;
    } finally { codes.delete(code); }
  }
  /** The hotel asking whose code this is. Each code works once, for a minute. */
  function whose(code) {
    const c = codes.get(String(code ?? "")); if (!c || now() - c.at > 60_000) return null;
    codes.delete(String(code));
    const u = c.user, avatar = /\/avatars\/\d+\/([a-f0-9_]+)\.png/.exec(String(u.avatar ?? ""))?.[1] ?? null;
    return { id: String(u.id), name: String(u.name ?? "Player"), username: String(u.username ?? u.name ?? "Player"), avatar };
  }

  // the client's settings name the hotel's address; inside Discord everything has to come from ours
  const rewrite = text => {
    text = text.split("https://fonts.googleapis.com/").join("/hotel-gfonts/").split("https://fonts.gstatic.com/").join("/hotel-gstatic/");
    if (!text.includes("retro.steamvaluechecker.com") && !text.includes(HOTEL_URL)) return text;
    const wsTo = activityHost ? `wss://${activityHost}${WS_PATH}` : WS_PATH;
    const host = HOTEL_URL.replace(/^https?:\/\//, "");
    return text.split(`wss://${host}/ws`).join(wsTo).split(`ws://${host}/ws`).join(wsTo).split(HOTEL_URL).join("").split(`http://${host}`).join("");
  };
  const wanted = (pathname, inActivity = false) => PATHS.test(pathname) || (inActivity && ACTIVITY_ONLY.test(pathname));
  /** Pass one of the hotel's pages or files through. Returns false for paths that aren't the hotel's. */
  async function proxy(req, res, url, inActivity = false) {
    if (!wanted(url.pathname, inActivity) || !["GET", "HEAD"].includes(req.method)) return false;
    if (url.pathname === "/hotel-arcade.js") { res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" }); res.end(ARCADE_JS); return true; }
    let up;
    const font = Object.keys(FONTS).find(k => url.pathname.startsWith(k));
    const target = font ? FONTS[font] + url.pathname.slice(font.length) + url.search : HOTEL_URL + url.pathname + url.search;
    try { up = await fetchImpl(target, { headers: { Accept: String(req.headers.accept ?? "*/*"), "User-Agent": String(req.headers["user-agent"] ?? "Mozilla/5.0"), ...(req.headers["if-none-match"] && !REWRITTEN.test(url.pathname) ? { "If-None-Match": String(req.headers["if-none-match"]) } : {}) }, redirect: "manual", signal: AbortSignal.timeout(60_000) }); }
    catch { res.writeHead(502, { "Content-Type": "text/plain" }); res.end("The hotel didn't answer."); return true; }
    const type = up.headers.get("content-type") ?? "application/octet-stream";
    const head = { "Content-Type": type, "Cache-Control": up.headers.get("cache-control") ?? "no-cache", "X-Content-Type-Options": "nosniff" };
    for (const k of ["etag", "last-modified", "expires"]) { const v = up.headers.get(k); if (v) head[k] = v; }
    // a redirect inside the hotel stays inside the hotel
    const loc = up.headers.get("location"); if (loc) head.Location = loc.startsWith(HOTEL_URL) ? loc.slice(HOTEL_URL.length) || "/" : loc;
    if (TEXT.test(type) && up.body) {
      // rewritten once per version of the file, and sent compressed (the client's stylesheet alone is 2.6 MB)
      const accept = String(req.headers["accept-encoding"] ?? ""), enc = /\bbr\b/.test(accept) ? "br" : /\bgzip\b/.test(accept) ? "gzip" : null;
      const tag = up.headers.get("etag") || up.headers.get("last-modified");
      const key = tag && up.status === 200 ? `${target}|${tag}|${enc}` : null;
      let body = key ? packed.get(key) : null;
      if (!body) {
        let text = rewrite(await up.text());
        if (/^text\/html/.test(type) && /\/client\/(index\.html)?$/.test(url.pathname)) text = text.replace(/<head>/i, '<head><script src="/hotel-arcade.js"></script>');
        const plain = Buffer.from(text);
        body = enc === "br" ? brotliCompressSync(plain, { params: { [Z.BROTLI_PARAM_QUALITY]: 5 } }) : enc === "gzip" ? gzipSync(plain, { level: 6 }) : plain;
        if (key) { packed.set(key, body); if (packed.size > 80) packed.delete(packed.keys().next().value); }
      } else await up.body.cancel().catch(() => {});
      if (head.etag) head.etag = `W/"r3-${String(head.etag).replace(/^W\//, "").replace(/"/g, "")}"`;
      delete head["last-modified"]; delete head.expires;
      // always checked with us before use, so the next change to how we rewrite reaches everyone at once
      head["Cache-Control"] = "no-cache";
      if (head.etag && String(req.headers["if-none-match"] ?? "") === head.etag) { await up.body?.cancel().catch(() => {}); res.writeHead(304, head); res.end(); return true; }
      res.writeHead(up.status, { ...head, "Content-Length": body.length, Vary: "Accept-Encoding", ...(enc ? { "Content-Encoding": enc } : {}) });
      res.end(req.method === "HEAD" ? undefined : body); return true;
    }
    // scripts and other text-like files go out gzipped on the fly; pictures and furni bundles as they are
    const zip = /javascript|wasm|svg|xml/.test(type) && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""));
    res.writeHead(up.status, zip ? { ...head, "Content-Encoding": "gzip", Vary: "Accept-Encoding" } : head);
    if (!up.body || req.method === "HEAD") { res.end(); return true; }
    const stream = Readable.fromWeb(up.body).on("error", () => res.destroy());
    (zip ? stream.pipe(createGzip({ level: 5 })) : stream).pipe(res);
    return true;
  }

  /** The game connection: the player's browser to us, us to the hotel, every message passed straight through. */
  function attach(server) {
    const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 4 * 1024 * 1024 });
    server.on("upgrade", (req, socket, head) => {
      let url; try { url = new URL(req.url, "http://x"); } catch { return; }
      if (url.pathname !== WS_PATH && url.pathname !== "/activity" + WS_PATH) return;
      // only the Activity's own pages may open it, the same rule the hotel has for its own site
      const origin = String(req.headers.origin ?? "");
      if (activityHost && origin !== `https://${activityHost}` && !allowedOrigins.includes(origin)) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
      wss.handleUpgrade(req, socket, head, client => {
        const player = randomBytes(8).toString("hex"); // each relayed player counts on its own against the hotel's per-address limit
        const upstream = new WebSocket(HOTEL_URL.replace(/^http/, "ws") + "/ws", { headers: { Origin: HOTEL_URL, "X-Arcade-Player": player }, perMessageDeflate: false });
        const waiting = [];
        upstream.on("open", () => { for (const [d, bin] of waiting.splice(0)) upstream.send(d, { binary: bin }); });
        upstream.on("message", (d, bin) => { if (client.readyState === 1) client.send(d, { binary: bin }); });
        client.on("message", (d, bin) => { if (upstream.readyState === 1) upstream.send(d, { binary: bin }); else if (waiting.length < 200) waiting.push([d, bin]); });
        const end = (code, why) => { for (const s of [client, upstream]) { try { s.readyState === 1 ? s.close(code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000, String(why ?? "").slice(0, 100)) : s.terminate(); } catch { /* gone */ } } };
        upstream.on("unexpected-response", (_q, r) => { log(`relay: hotel answered ${r.statusCode}`); end(1011, "hotel"); });
        upstream.on("close", (c, r) => end(c, r)); client.on("close", (c, r) => end(c, r));
        upstream.on("error", e => { log(`relay: ${e?.message ?? e}`); end(1011, "hotel"); }); client.on("error", () => end(1000, ""));
      });
    });
    log("hotel: Arcade relay ready");
  }
  return { ticket, whose, proxy, attach, wanted };
}
