// The public side of region share links: FanaticalGrabber posts a game's region list here and gets a 72-hour page back,
// which people drop into giveaways so entrants can see whether the key works where they live.
import { HttpError } from "./http.js";
import { pageCsp } from "./streamifyapi.js";

const STORES = {
    fanatical: { name: "Fanatical", host: /(^|\.)fanatical\.com$/, accent: "#ff9800", accent2: "#f57c00" },
    gmg: { name: "Green Man Gaming", host: /(^|\.)greenmangaming\.com$/, accent: "#3ddc84", accent2: "#16a34a" },
    humble: { name: "Humble Bundle", host: /(^|\.)humblebundle\.com$/, accent: "#a67bff", accent2: "#7c4dff" }
};
const GRABBER_URL = "https://chromewebstore.google.com/detail/fanaticalgrabber/kmbpdeglijkfbkifilcckkeljagcdbnb";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const httpsUrl = (s, max = 600) => { try { const u = new URL(String(s ?? "")); return u.protocol === "https:" && String(s).length <= max ? u : null; } catch { return null; } };

let regionNames = null;
const nameOf = code => {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    let n = code;
    try { n = regionNames.of(code) || code; } catch { /* keep the code */ }
    return n;
};
const named = codes => codes.map(code => ({ code, name: nameOf(code) })).sort((a, b) => a.name.localeCompare(b.name));
const andList = names => names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Checks what the extension sent. Countries come as two-letter codes so the page names them itself. */
function cleanShare(body) {
    const store = String(body?.store ?? "").toLowerCase();
    const s = STORES[store];
    if (!s) throw new HttpError(400, "That store isn't supported.");
    const page = httpsUrl(body?.url, 500);
    if (!page || !s.host.test(page.hostname)) throw new HttpError(400, `The link has to be a ${s.name} page.`);
    const title = clip(body?.title, 160);
    if (title.length < 2) throw new HttpError(400, "The game needs a name.");
    const codes = v => [...new Set((Array.isArray(v) ? v : []).map(c => String(c).toUpperCase()).filter(c => /^[A-Z]{2}$/.test(c)))].slice(0, 300);
    const works = codes(body?.works), blocked = codes(body?.blocked).filter(c => !works.includes(c));
    if (!works.length && !blocked.length) throw new HttpError(400, "There's no region list to share.");
    const image = httpsUrl(body?.image)?.href ?? null;
    return { title, store, url: page.href, image, works, blocked };
}

const CSS = `
:root{--bg:#0d0f14;--panel:#161a22;--panel2:#1d222c;--line:rgba(255,255,255,.1);--text:#e7ebf1;--muted:#9aa3b2;--good:#3ddc97;--bad:#ff6b6b;--a:#ff9800;--a2:#f57c00}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(900px 500px at 15% -10%,color-mix(in srgb,var(--a) 18%,transparent),transparent 60%),var(--bg);color:var(--text);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh}
a{color:var(--a)}
.top{display:flex;align-items:center;gap:10px;max-width:1080px;margin:0 auto;padding:16px 20px}
.top a.brand{display:flex;align-items:center;gap:9px;color:var(--text);text-decoration:none;font-weight:700}
.top a.brand img{width:28px;height:28px;border-radius:8px}
.top .pill{margin-left:auto;font-size:12px;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:4px 10px}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px 48px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:22px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:18px}
.game{display:grid;grid-template-columns:230px minmax(0,1fr);gap:20px;padding:18px;align-items:center}
.game.flat{padding:0}.game .cover{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;background:linear-gradient(135deg,var(--a),var(--a2));display:block}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--a)}
h1{margin:4px 0 8px;font-size:28px;line-height:1.2}
.sub{color:var(--muted);font-size:14px}.sub a{font-weight:600}
.verdict{display:flex;gap:14px;align-items:center;margin-top:18px;padding:16px 18px;border-radius:16px;border:1px solid}
.verdict .ic{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-weight:800}
.verdict b{display:block;font-size:19px}.verdict span{color:var(--muted);font-size:14px}
.v-good{background:rgba(61,220,151,.08);border-color:rgba(61,220,151,.35)}.v-good .ic{background:rgba(61,220,151,.18);color:var(--good)}.v-good b{color:var(--good)}
.v-warn{background:rgba(255,184,77,.08);border-color:rgba(255,184,77,.35)}.v-warn .ic{background:rgba(255,184,77,.18);color:#ffb84d}.v-warn b{color:#ffb84d}
.v-bad{background:rgba(255,107,107,.08);border-color:rgba(255,107,107,.35)}.v-bad .ic{background:rgba(255,107,107,.18);color:var(--bad)}.v-bad b{color:var(--bad)}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px}
.tile{padding:12px 16px;background:var(--panel2);border:1px solid var(--line);border-radius:14px}
.tile i{display:block;font-style:normal;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.tile strong{font-size:26px}.good{color:var(--good)}.bad{color:var(--bad)}
.meter{height:8px;margin-top:14px;border-radius:99px;background:var(--bad);overflow:hidden}.meter span{display:block;height:100%;background:var(--good)}
.you{display:flex;gap:14px;align-items:center;margin-top:16px;padding:14px 16px;border-radius:14px;border:1px solid var(--line);background:var(--panel2)}
.you .av{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:18px}
.you b{display:block;font-size:16px}.you span{color:var(--muted);font-size:13px}.you a.btn{margin-left:auto;flex:none;padding:8px 14px;border-radius:99px;font-size:13px;font-weight:700;text-decoration:none;color:#fff;background:#5865f2}
.you.yes{border-color:rgba(61,220,151,.45);background:rgba(61,220,151,.1)}.you.yes .av{background:rgba(61,220,151,.2);color:var(--good)}.you.yes b{color:var(--good)}
.you.no{border-color:rgba(255,107,107,.45);background:rgba(255,107,107,.1)}.you.no .av{background:rgba(255,107,107,.2);color:var(--bad)}.you.no b{color:var(--bad)}
.you.ask .av{background:rgba(88,101,242,.2);color:#8f9bff}
.find{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:16px}
.find input{flex:1;min-width:200px;padding:11px 14px;font:inherit;color:var(--text);background:var(--panel2);border:1px solid var(--line);border-radius:12px;outline:none}
.find input:focus{border-color:var(--a)}
.answer{font-weight:700;font-size:14px;padding:7px 13px;border-radius:99px;color:var(--muted)}.answer.y{background:rgba(61,220,151,.15);color:var(--good)}.answer.n{background:rgba(255,107,107,.15);color:var(--bad)}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:16px}.cols.one{grid-template-columns:1fr}
.pane{padding:14px 16px;background:var(--panel2);border:1px solid var(--line);border-radius:14px;min-width:0}
.pane h2{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:15px}.pane h2 em{font-style:normal;font-size:12px;color:var(--text);background:rgba(255,255,255,.08);border-radius:99px;padding:1px 9px}
.chips{display:flex;flex-wrap:wrap;gap:6px;max-height:340px;overflow:auto}
.chip{font-size:13px;padding:3px 10px;border-radius:99px;border:1px solid var(--line);background:rgba(255,255,255,.03)}
.p-good .chip{border-color:rgba(61,220,151,.3)}.p-bad .chip{border-color:rgba(255,107,107,.35)}
.main{padding:20px}
.note{margin-top:14px;font-size:13px;color:var(--muted)}
aside{display:flex;flex-direction:column;gap:14px}
.ad{position:relative;display:block;padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--panel);color:var(--text);text-decoration:none;overflow:hidden;transition:border-color .15s,transform .15s}
.ad:hover{border-color:var(--a);transform:translateY(-2px)}
.ad small{position:absolute;top:10px;right:12px;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.ad .ico{width:40px;height:40px;border-radius:11px;display:grid;place-items:center;font-size:20px;margin-bottom:10px}
.ad b{display:block;font-size:15px;margin-bottom:4px}.ad p{margin:0 0 12px;font-size:13px;color:var(--muted)}
.ad .cta{display:inline-block;padding:7px 14px;border-radius:99px;font-size:13px;font-weight:700;color:#111;background:linear-gradient(90deg,var(--a),var(--a2))}
.ad.blue .ico{background:rgba(77,163,255,.15)}.ad.blue .cta{background:linear-gradient(90deg,#4da3ff,#7c6cff);color:#fff}
.ad.disc .ico{background:rgba(88,101,242,.18)}.ad.disc .cta{background:#5865f2;color:#fff}
.ad.acc .ico{background:color-mix(in srgb,var(--a) 18%,transparent)}
.band{grid-column:1/-1;display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:16px 20px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(90deg,color-mix(in srgb,var(--a) 14%,var(--panel)),var(--panel))}
.band b{font-size:16px}.band span{color:var(--muted);font-size:14px}.band a.cta{margin-left:auto;padding:9px 16px;border-radius:99px;font-weight:700;color:#111;text-decoration:none;background:linear-gradient(90deg,var(--a),var(--a2))}
footer{grid-column:1/-1;text-align:center;color:var(--muted);font-size:12px;padding-top:8px}footer a{color:var(--muted)}
.wrap.solo{grid-template-columns:1fr}.gap{margin-top:20px}.ad.inl{display:inline-block;text-align:left}.gone{max-width:560px;margin:12vh auto;padding:32px;text-align:center}.gone h1{font-size:24px}
@media (max-width:860px){.wrap{grid-template-columns:1fr}.game{grid-template-columns:1fr}.cols{grid-template-columns:1fr}.tiles{grid-template-columns:repeat(3,1fr)}h1{font-size:23px}}
`;

const SCRIPT = `
(function(){
  var d=document.getElementById("data"),all=JSON.parse(d.textContent),inp=document.getElementById("q"),out=document.getElementById("ans");
  if(inp)inp.addEventListener("input",function(){
    var q=inp.value.trim().toLowerCase();
    if(q.length<2){out.className="answer";out.textContent="Type your country to check it.";return}
    var hit=all.find(function(c){return c.c.toLowerCase()===q||c.n.toLowerCase()===q})||all.find(function(c){return c.n.toLowerCase().indexOf(q)===0})||all.find(function(c){return c.n.toLowerCase().indexOf(q)>=0});
    if(!hit){out.className="answer";out.textContent="No country by that name.";return}
    out.className="answer "+(hit.ok?"y":"n");out.textContent=hit.n+(hit.ok?": can enter":": can't enter");
  });
  var bar=document.getElementById("bar");if(bar)bar.style.width=bar.getAttribute("data-pct")+"%";
  var ex=document.getElementById("exp");
  if(ex){var t=Number(ex.getAttribute("data-t"));var tick=function(){var ms=t-Date.now();if(ms<=0){ex.textContent="This list has expired.";return}var h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000);ex.textContent="Link expires in "+(h>=24?Math.floor(h/24)+"d "+(h%24)+"h":h+"h "+m+"m")+" ("+new Date(t).toLocaleString([], {dateStyle:"medium",timeStyle:"short"})+").";};tick();setInterval(tick,30000)}
})();`;

const ads = (s, origin) => {
    const invite = `${origin}/invite?src=region-page`;
    return `<aside aria-label="From Steam Value Checker">
<a class="ad acc" href="${GRABBER_URL}" target="_blank" rel="noopener"><small>Free</small><div class="ico">🧩</div><b>Check any game's regions in one click</b><p>FanaticalGrabber shows every country a key works in, right on Fanatical, Green Man Gaming and Humble. Plus key export, price checks and more.</p><span class="cta">Add to Chrome</span></a>
<a class="ad disc" href="${invite}" target="_blank" rel="noopener"><small>Discord bot</small><div class="ico">🤖</div><b>Steam Value Checker for Discord</b><p>Free games, deal alerts, wishlist sales and price checks posted right in your server.</p><span class="cta">Add to Discord</span></a>
<a class="ad blue" href="${origin}/" target="_blank" rel="noopener"><small>Free</small><div class="ico">💸</div><b>Never pay full price</b><p>Track your Steam wishlist across every store and get pinged when it hits your price.</p><span class="cta">Open the dashboard</span></a>
</aside>`;
};

/** The "can you enter?" box for whoever is looking, worked out from the country on their linked Steam profile. */
function youBox(share, viewer, origin) {
    const loginUrl = `${origin}/auth/login?next=regions-${share.id}`;
    if (!viewer) return `<div class="you ask"><div class="av">?</div><div><b>Can you enter?</b><span>Sign in with Discord and link Steam to find out at a glance, every time.</span></div><a class="btn" href="${esc(loginUrl)}">Sign in</a></div>`;
    if (!viewer.steam) return `<div class="you ask"><div class="av">?</div><div><b>Link Steam to check yourself</b><span>Link your Steam account and this page tells you whether you can enter.</span></div><a class="btn" href="${origin}/connect">Link Steam</a></div>`;
    if (!viewer.country) return `<div class="you ask"><div class="av">?</div><div><b>We can't see your country</b><span>Your Steam profile doesn't show a country. Set one on Steam (Edit Profile, then Location) or check your country in the box below.</span></div></div>`;
    const name = nameOf(viewer.country), works = share.works.includes(viewer.country), blocked = share.blocked.includes(viewer.country);
    // A country on neither list: the store's rule is "listed countries only" when there's a works list, else "everywhere but the blocked list"
    const ok = works || (!blocked && !share.works.length);
    return ok
        ? `<div class="you yes"><div class="av">✓</div><div><b>You can enter</b><span>The key activates in ${esc(name)}, the country on your linked Steam account.</span></div></div>`
        : `<div class="you no"><div class="av">✕</div><div><b>You can't enter</b><span>The key doesn't activate in ${esc(name)}, the country on your linked Steam account.</span></div></div>`;
}

function page({ share, origin, viewer }) {
    const s = STORES[share.store] ?? STORES.fanatical;
    const works = named(share.works), blocked = named(share.blocked), total = works.length + blocked.length;
    const global = blocked.length === 0, none = works.length === 0, pct = total ? (works.length / total) * 100 : 0;
    const mode = global ? "good" : none ? "bad" : blocked.length < works.length ? "warn" : "bad";
    const short = blocked.slice(0, 6).map(c => c.name), more = blocked.length - short.length;
    const verdict = global ? ["✓", "Everyone can enter", `The key activates in all ${total} countries.`]
        : none ? ["✕", "Nobody can enter", "This key doesn't activate in any country on the list."]
        : blocked.length <= works.length ? ["!", `Can't enter from ${blocked.length} ${blocked.length === 1 ? "country" : "countries"}`, `Everyone else can. The key works in ${works.length} of ${total} countries.`]
        : ["!", `Only ${works.length} ${works.length === 1 ? "country" : "countries"} can enter`, `The key works in ${works.length} of ${total} countries.`];
    const desc = global ? `Works worldwide: all ${total} countries can enter.` : none ? "This key doesn't activate anywhere."
        : blocked.length <= works.length ? `Works in ${works.length} of ${total} countries. Not in ${andList(more > 0 ? [...short, `${more} more`] : short)}.` : `Only works in ${works.length} of ${total} countries.`;
    const pane = (cls, label, list) => `<div class="pane ${cls}"><h2 class="${cls === "p-good" ? "good" : "bad"}">${label} <em>${list.length}</em></h2><div class="chips">${list.map(c => `<span class="chip">${esc(c.name)}</span>`).join("")}</div></div>`;
    // The short list is what entrants look for, so it goes first
    const panes = global || none ? "" : `<div class="cols">${blocked.length <= works.length ? pane("p-bad", "Can't enter from", blocked) + pane("p-good", "Can enter from", works) : pane("p-good", "Can enter from", works) + pane("p-bad", "Can't enter from", blocked)}</div>`;
    const data = JSON.stringify([...works.map(c => ({ c: c.code, n: c.name, ok: true })), ...blocked.map(c => ({ c: c.code, n: c.name, ok: false }))]).replace(/</g, "\\u003c");
    const link = `${origin}/regions/${share.id}`; // og:url stays the full page address
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(share.title)} · Who can enter</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="Steam Value Checker">
<meta property="og:title" content="${esc(share.title)} · Region list"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(link)}">
${share.image ? `<meta property="og:image" content="${esc(share.image)}"><meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`}
<meta name="theme-color" content="${s.accent}"><link rel="icon" href="/favicon.png">
<style>${CSS.replace("--a:#ff9800;--a2:#f57c00", `--a:${s.accent};--a2:${s.accent2}`)}</style></head><body>
<div class="top"><a class="brand" href="${origin}/" target="_blank" rel="noopener"><img src="/icon-192.png" alt="">Steam Value Checker</a><span class="pill">Giveaway region list</span></div>
<div class="wrap">
<main class="card main">
  <section class="game flat">
    ${share.image ? `<img class="cover" src="${esc(share.image)}" alt="" referrerpolicy="no-referrer">` : `<div class="cover"></div>`}
    <div><div class="eyebrow">Who can enter</div><h1>${esc(share.title)}</h1>
    <div class="sub">Region list from the store's own data</div></div>
  </section>
  <div class="verdict v-${mode}"><div class="ic">${verdict[0]}</div><div><b>${esc(verdict[1])}</b><span>${esc(verdict[2])}</span></div></div>
  ${youBox(share, viewer, origin)}
  <div class="tiles"><div class="tile"><i>Can enter</i><strong class="good">${works.length}</strong></div><div class="tile"><i>Can't enter</i><strong class="${blocked.length ? "bad" : ""}">${blocked.length}</strong></div><div class="tile"><i>Countries checked</i><strong>${total}</strong></div></div>
  <div class="meter" title="${Math.round(pct)}% of countries"><span id="bar" data-pct="${pct.toFixed(2)}"></span></div>
  ${global || none ? "" : `<div class="find"><input id="q" type="text" placeholder="Check your country, like Germany or JP" spellcheck="false" autocomplete="off" aria-label="Check your country"><span id="ans" class="answer" aria-live="polite">Type your country to check it.</span></div>`}
  ${panes}
  <div class="note">Steam keys are locked to the country of the Steam account that redeems them. Region lists can change, so check the store page if you're not sure. <span id="exp" data-t="${share.expires}"></span></div>
</main>
${ads(s, origin)}
<div class="band"><div><b>Running a giveaway?</b> <span>Make a page like this for any Fanatical, Green Man Gaming or Humble game with the free FanaticalGrabber extension.</span></div><a class="cta" href="${GRABBER_URL}" target="_blank" rel="noopener">Get FanaticalGrabber</a></div>
<footer>Made with FanaticalGrabber · <a href="${origin}/" target="_blank" rel="noopener">steamvaluechecker.com</a></footer>
</div>
<script type="application/json" id="data">${data}</script>
<script>${SCRIPT}</script>
</body></html>`;
}

function gonePage(origin) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Region list expired</title><meta name="robots" content="noindex">
<style>${CSS}</style></head><body><div class="top"><a class="brand" href="${origin}/"><img src="/icon-192.png" alt="">Steam Value Checker</a></div>
<div class="wrap solo"><div class="card gone"><h1>This region list has expired</h1><p class="sub">Region lists made with FanaticalGrabber last 72 hours. Ask whoever shared it for a fresh link, or check the game yourself.</p>
<p class="gap"><a class="ad acc inl" href="${GRABBER_URL}" target="_blank" rel="noopener"><b>Check regions yourself</b><p>The free FanaticalGrabber extension shows every country a key works in, right on the store page.</p><span class="cta">Add to Chrome</span></a></p></div></div>
<script type="application/json" id="data">[]</script><script>${SCRIPT}</script></body></html>`;
}

/** Handles POST /api/region-share (from the extension) and GET /regions/<id> (the page). Returns true when it answered. */
export function createRegionShare({ db, readJson, send, json, clientIp, limiter, origin, session = null, countryLookup = null, shorten = null }) {
    /** Who's looking: null when signed out, else whether they linked Steam and the country on that profile. */
    async function viewerOf(req) {
        let userId = null;
        try { userId = session?.(req)?.userId ?? null; } catch { return null; }
        if (!userId) return null;
        let link = db.getSteamLink?.(userId);
        if (!link?.steamid) return { steam: false };
        if (!link.country && countryLookup) {
            const cc = await countryLookup(link.steamid).catch(() => null);
            if (cc) { db.setSteamCountry?.(userId, cc); link = { ...link, country: cc }; }
        }
        return { steam: true, country: link.country ?? null };
    }

    return async function handle(req, res, url) {
        const path = url.pathname;
        if (req.method === "POST" && path === "/api/region-share") {
            const lim = limiter.hit(clientIp(req));
            if (!lim.ok) throw new HttpError(429, `You've made a lot of links. Try again in ${Math.ceil(lim.retryAfterS / 60)} minutes.`);
            const share = db.createRegionShare(cleanShare(await readJson(req, 20_000)));
            const full = `${origin}/regions/${share.id}`;
            let link = full;
            try { if (shorten) link = shorten(full, { expires: share.expires }); } catch { /* the full address works too */ }
            json(res, 200, { ok: true, url: link, page: full, expires: share.expires });
            return true;
        }
        const m = req.method === "GET" && path.match(/^\/regions\/([A-Za-z0-9_-]{6,16})\/?$/);
        if (m) {
            const share = db.regionShare(m[1]);
            const html = share ? page({ share, origin, viewer: await viewerOf(req) }) : gonePage(origin);
            if (share && !/bot|crawl|spider|preview|discord|slack|telegram|whatsapp|facebookexternalhit|twitter/i.test(String(req.headers["user-agent"] ?? ""))) db.countRegionShareView(share.id);
            send(res, share ? 200 : 410, html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", "Vary": "Cookie", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", "Content-Security-Policy": pageCsp(html) });
            return true;
        }
        return false;
    };
}
