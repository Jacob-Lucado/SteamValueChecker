// The public setlist of a stream, and the queue in a browser. They wear the same look as the viewers' music page.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const https = u => /^https:\/\//.test(u ?? "") ? u : "";
const GAP = 2.5 * 3600_000, BACK = 45 * 86400_000;
const many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;

const EXTRA = `
.top{display:grid;gap:6px;padding:8px 2px}.top h1{font-size:30px;line-height:1.1;color:var(--head);letter-spacing:-.02em;overflow-wrap:anywhere}.top p{color:var(--text)}
.love{display:grid;grid-template-columns:96px minmax(0,1fr);gap:16px;align-items:center}.love img,.love .ph{width:96px;height:96px;border-radius:14px}.love b{display:block;font-size:20px;line-height:1.2;color:var(--head);overflow-wrap:anywhere}.love span{color:var(--dim)}.love .for{color:var(--a)}
.row{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0}.row+.row{border-top:1px solid var(--line)}
.row b,.row span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row b{color:var(--head);font-weight:650}.row span{color:var(--dim);font-size:14px}.row span.for{font-size:13px;color:var(--a)}
.row .end{text-align:right;font-size:13px;color:var(--dim);font-variant-numeric:tabular-nums}.find{display:flex;gap:10px;justify-content:flex-end;margin-top:3px}.find a{color:var(--a);text-decoration:none;font-weight:600;font-size:13px;padding:4px 0}
.rank{display:flex;justify-content:space-between;gap:12px;padding:7px 0}.rank b{color:var(--head);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rank span{color:var(--dim);white-space:nowrap}
.others a{display:flex;justify-content:space-between;gap:12px;padding:10px 0;color:var(--head);font-weight:600;text-decoration:none}.others a span{color:var(--dim);font-weight:400}.others a:hover{color:var(--a)}
.acts{display:flex;gap:10px;flex-wrap:wrap}.acts .quiet{width:auto;margin:0;padding:11px 18px}.acts .btn{padding:12px 18px}
@media (min-width:860px){.top{grid-column:1/-1}.top h1{font-size:42px}}
.song4{grid-template-rows:auto auto;row-gap:0}.song4>img,.song4>.ph,.song4>div:nth-child(2){grid-row:1/3}.song4 .end{grid-column:3;grid-row:1;align-self:end}.song4 .find{grid-column:3;grid-row:2;align-self:start}
@media (max-width:640px){.song4>div:nth-child(2){grid-row:1}.song4>img,.song4>.ph{align-self:start;margin-top:3px}.song4 .end{align-self:start;padding-top:2px}.song4 .find{grid-column:2/4;justify-content:flex-start;gap:20px;margin:0}.find a{padding:7px 0}}
@media (max-width:859px){.col>section{order:4}.col>.first{order:1}.col>.main{order:3}}
@media print{#mood,.acts,.find,.others,footer{display:none!important}}`;

let look = null;
const shell = (publicDir, title, meta, body, script = "") => {
    look ??= readFileSync(join(publicDir, "songpage.css"), "utf8") + EXTRA;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title><meta name="robots" content="noindex">${meta}<link rel="icon" type="image/png" href="/streamify/logo.png"><style>${look}</style></head><body><div id="mood"></div><main>${body}<footer>Made with <a href="https://steamvaluechecker.com/streamify">Streamify</a></footer></main>${script ? `<script>${script}</script>` : ""}</body></html>`;
};
const art = u => https(u) ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph">♪</div>`;

/** Plays split wherever the music stopped for a while, newest first. A stream that runs past midnight stays in one piece. */
export function sessions(plays) {
    const out = [];
    for (const p of plays) { const last = out.at(-1); if (last && p.at - last.at(-1).at <= GAP) last.push(p); else out.push([p]); }
    return out.reverse();
}
const tally = list => [...list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);

const SET_JS = `(function(){var $=function(s){return document.querySelectorAll(s)};
$("[data-at]").forEach(function(t){t.textContent=new Date(+t.dataset.at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})});
$("[data-day]").forEach(function(t){t.textContent=new Date(+t.dataset.day).toLocaleDateString([],{weekday:t.dataset.long?"long":"short",month:t.dataset.long?"long":"short",day:"numeric"})});
var m=document.getElementById("mood"),i=document.querySelector("main img");if(i){m.style.backgroundImage="url("+JSON.stringify(i.src)+")";m.classList.add("on")}
var c=document.getElementById("copy");if(c)c.addEventListener("click",function(){var l=[];$(".main .row").forEach(function(r){l.push(r.dataset.song)});navigator.clipboard.writeText(l.join("\\n")).then(function(){c.textContent="Copied"},function(){c.textContent="Your browser didn't allow it"});setTimeout(function(){c.textContent="Copy the list"},2500)});
})();`;

/** A stream's setlist for viewers. Only when the streamer turned it on. */
export function setlistPage(publicDir, db, link, uuid, params, now = Date.now()) {
    if (!db) return shell(publicDir, "Setlist · Streamify", "", `<div class="top"><h1>This setlist isn't public</h1><p>The streamer can turn it on from their Streamify page.</p></div>`);
    const all = sessions(db.streamifyPlaysBetween(link.user_id, now - BACK, now + 60_000, 15000)), at = Number(params.get("s")), day = params.get("day");
    const dayAt = /^\d{4}-\d{2}-\d{2}$/.test(day ?? "") ? Date.parse(day + "T00:00:00Z") : NaN;
    const set = (at ? all.find(l => l[0].at === at) : Number.isFinite(dayAt) ? all.find(l => l.at(-1).at >= dayAt && l[0].at < dayAt + 86400_000) : all.find(l => l.length > 2) ?? all[0]) ?? null;
    const who = db.getMeta?.(`sfyname:${link.user_id}`) || "", open = db.getMeta?.(`sfyreq:${link.user_id}`) === "1";
    const others = all.filter(l => l !== set && l.length > 2).slice(0, 12);
    const otherBox = others.length ? `<section class="others"><h2>More setlists</h2>${others.map(l => `<a href="/streamify/setlist/${esc(uuid)}?s=${l[0].at}"><time data-day="${l[0].at}">${new Date(l[0].at).toISOString().slice(0, 10)}</time><span>${many(l.length, "song")}</span></a>`).join("")}</section>` : "";
    if (!set) return shell(publicDir, "Setlist · Streamify", "", `<div class="top"><h1>${at || day ? "No setlist for that stream" : "No songs yet"}</h1><p>${others.length ? "Try one of these." : "Songs show up here as they play."}</p></div>${otherBox}`, SET_JS);

    const first = set[0].at, mins = Math.round((set.at(-1).at - first) / 60_000), asked = set.filter(p => p.requester), fans = tally(asked.map(p => p.requester)), acts = tally(set.map(p => p.artist).filter(Boolean)).filter(a => a[1] > 1).slice(0, 5);
    const love = set.filter(p => p.likes > p.dislikes).sort((a, b) => (b.likes - b.dislikes) - (a.likes - a.dislikes))[0] ?? null;
    const long = mins >= 90 ? ` over ${many(Math.round(mins / 60), "hour")}` : mins >= 10 ? ` in ${mins} minutes` : "";
    const line = `${many(set.length, "song")}${long}.${asked.length ? ` Viewers picked ${asked.length}.` : ""}`;
    const cover = https((love ?? set.findLast(p => https(p.cover)))?.cover), q = p => encodeURIComponent(`${p.title} ${p.artist ?? ""}`.trim());
    const title = `${who ? who + "'s setlist" : "Setlist"} · ${new Date(first).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
    const meta = `<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(`${line} ${set.slice(0, 4).map(p => p.title).join(", ")}${set.length > 4 ? " and more" : ""}`)}"><meta property="og:site_name" content="Streamify">${cover ? `<meta property="og:image" content="${esc(cover)}">` : ""}<meta name="theme-color" content="#4da3ff">`;
    const rows = set.map(p => `<li class="row song4" data-song="${esc(p.artist ? `${p.artist} - ${p.title}` : p.title)}">${art(p.cover)}<div><b>${esc(p.title)}</b><span>${esc(p.artist ?? "")}</span>${p.requester ? `<span class="for">Picked by ${esc(p.requester)}</span>` : ""}</div><div class="end"><time data-at="${p.at}">${new Date(p.at).toISOString().slice(11, 16)}</time>${p.likes ? ` 👍 ${p.likes}` : ""}</div><div class="find">${open ? `<a href="/streamify/request/${esc(uuid)}?q=${q(p)}">Request</a>` : ""}<a href="https://open.spotify.com/search/${q(p)}" target="_blank" rel="noopener" aria-label="Find ${esc(p.title)} on Spotify">Spotify</a><a href="https://music.youtube.com/search?q=${q(p)}" target="_blank" rel="noopener" aria-label="Find ${esc(p.title)} on YouTube Music">YouTube</a></div></li>`).join("");
    return shell(publicDir, title, meta, `<div class="top"><h1>${who ? `${esc(who)}'s setlist` : "Setlist"}</h1><p><time data-day="${first}" data-long="1">${new Date(first).toISOString().slice(0, 10)}</time>. ${esc(line)}</p><div class="acts">${open ? `<a class="btn" href="/streamify/request/${esc(uuid)}">Request a song</a>` : ""}<button class="quiet" id="copy" type="button">Copy the list</button></div></div>
<div class="col"><section class="main"><h2>Songs</h2><ol>${rows}</ol></section></div>
<div class="col">${love ? `<section class="first"><h2>Chat's favorite</h2><div class="love">${art(love.cover)}<div><b>${esc(love.title)}</b><span>${esc(love.artist ?? "")}</span><div class="for">👍 ${love.likes}${love.requester ? `, picked by ${esc(love.requester)}` : ""}</div></div></div></section>` : ""}
${fans.length ? `<section><h2>Who picked the music</h2>${fans.slice(0, 8).map(([n, c]) => `<div class="rank"><b>${esc(n)}</b><span>${many(c, "song")}</span></div>`).join("")}</section>` : ""}
${acts.length ? `<section><h2>Played the most</h2>${acts.map(([n, c]) => `<div class="rank"><b>${esc(n)}</b><span>${many(c, "song")}</span></div>`).join("")}</section>` : ""}${otherBox}</div>`, SET_JS);
}

const QUEUE_JS = `(function(){var id=new URLSearchParams(location.search).get("id")||"",$=function(i){return document.getElementById(i)},was="";
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function load(){if(!/^[0-9a-f]{32}$/i.test(id)){$("sub").textContent="This link is missing its queue id. Open it again from Streamify.";return}
fetch("/api/streamify/v1/queue?uuid="+encodeURIComponent(id),{cache:"no-store"}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(l){
$("sub").textContent=l.length?l.length+(l.length===1?" song":" songs")+" waiting.":"Nothing's waiting. Requests show up here by themselves.";$("box").hidden=!l.length;var k=JSON.stringify(l);if(k===was)return;was=k;
var c=l.length&&/^https:/.test(l[0].albumcover||"")?l[0].albumcover:"";$("mood").style.backgroundImage=c?"url("+JSON.stringify(c)+")":"";$("mood").classList.toggle("on",!!c);
$("list").replaceChildren.apply($("list"),l.map(function(s,i){var li=el("li","row"),d=el("div"),p;if(/^https:/.test(s.albumcover||"")){p=el("img");p.src=s.albumcover;p.alt="";p.referrerPolicy="no-referrer"}else p=el("div","ph","♪");
d.append(el("b",null,s.title||"Unknown song"),el("span",null,s.artist||""));if(s.requester)d.append(el("span","for","Picked by "+s.requester));li.append(p,d,el("div","end",i?String(i+1):"Next"));return li}))
}).catch(function(){$("sub").textContent="Couldn't load the queue. Trying again."})}
load();setInterval(function(){if(!document.hidden)load()},6000);document.addEventListener("visibilitychange",function(){if(!document.hidden)load()});})();`;

/** The app's "open the queue in a browser" page. */
export const queuePage = publicDir => shell(publicDir, "Song requests · Streamify", "", `<div class="top"><h1>Song requests</h1><p id="sub">Loading the queue…</p></div><section id="box" hidden><ol id="list"></ol></section>`, QUEUE_JS);
