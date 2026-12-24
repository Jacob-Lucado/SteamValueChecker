// Streamify's help pages, served from the markdown in public/streamify-help. The desktop app links here for every
// "how do I set this up" question, so these pages work without signing in.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Sidebar order. The slug is the file name without .md. */
export const HELP_GROUPS = [
    ["Start here", [["getting-started", "Getting started"], ["spotify-setup", "Spotify setup"], ["twitch-setup", "Twitch setup"], ["song-requests", "Song requests"], ["every-source", "Requests from every source"], ["request-page", "Your music page"], ["queue-rules", "Queue rules"], ["find-a-song", "Find a song"], ["steam-value-checker-link", "Linking Steam Value Checker"]]],
    ["Music players", [["music-sources", "Music sources"], ["soundcloud", "SoundCloud"], ["radio", "Live radio"], ["pear-youtube-music", "Pear (YouTube Music)"], ["ytm-desktop", "YTM Desktop"], ["youtube-data-api-key", "YouTube Data API key"], ["spotify-fetching-test-mode-and-live-gating", "Spotify fetching and Test Mode"]]],
    ["Features", [["player-and-library", "Player, favorites and shortcuts"], ["themes", "Themes"], ["videos", "Video requests"], ["soundboard", "Soundboard"], ["counters", "Counters and timers"], ["co-host", "Co-host: voice, DJ and moments"], ["stream-plan", "Stream plan"], ["crowd", "Crowd games"], ["karaoke", "Karaoke night"], ["lights", "Lights"], ["recap", "Your year in music"], ["actions", "Actions"]]],
    ["Overlays", [["music-overlays", "Music overlays"], ["widget-and-obs", "Widget and OBS"], ["streaming-apps", "Streamlabs, XSplit and more"], ["web-server-and-api", "Web server and API"], ["websocket-commands", "WebSocket commands"], ["websocket-data", "WebSocket data stream"]]],
    ["Reference", [["settings-reference", "Settings reference"], ["twitch-commands", "Twitch commands"], ["troubleshooting", "Troubleshooting"]]]
];
const SLUGS = new Set(["index", ...HELP_GROUPS.flatMap(([, pages]) => pages.map(([s]) => s))]);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const headingId = s => String(s).toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");

/** Where a link in the docs should go: wiki-style page names become help pages, everything else stays as written. */
function href(url) {
    const u = url.trim();
    if (/^(https?:|mailto:)/i.test(u)) return { url: u, outside: !/^https:\/\/steamvaluechecker\.com\//i.test(u) };
    if (/^[a-z]+:/i.test(u)) return { url: "#", outside: false }; // javascript: and friends
    if (u.startsWith("#") || u.startsWith("/")) return { url: u, outside: false };
    const [page, hash] = u.split("#");
    const slug = page.replace(/\.md$/i, "").toLowerCase();
    return { url: `/streamify/help/${slug === "home" ? "" : slug}${hash ? "#" + hash : ""}`, outside: false };
}

function inline(text) {
    const keep = [];
    const hold = html => `\u0000${keep.push(html) - 1}\u0000`;
    let s = text.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => { const h = href(url); return /^https:/i.test(h.url) ? hold(`<img src="${esc(h.url)}" alt="${esc(alt)}" loading="lazy">`) : ""; });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => { const h = href(url); return hold(`<a href="${esc(h.url)}"${h.outside ? ' target="_blank" rel="noopener noreferrer"' : ""}>`) + label + hold("</a>"); });
    s = esc(s);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\w*])\*([^*\s][^*]*)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|\W)_([^_\s][^_]*)_(?!\w)/g, "$1<em>$2</em>");
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)]);
}

const LIST = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const startsBlock = l => /^\s*```/.test(l) || /^#{1,6}\s/.test(l) || /^\s*(-{3,}|\*{3,})\s*$/.test(l) || /^\s*>/.test(l) || LIST.test(l) || /^\s*\|/.test(l);
const cells = row => row.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());

/** A small Markdown renderer for our own docs: headings, paragraphs, lists, code, tables, quotes and inline marks. */
export function renderMarkdown(md) {
    const lines = String(md).replace(/^﻿/, "").replace(/\r\n?/g, "\n").split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) { i++; continue; }
        const fence = line.match(/^\s*```\s*([\w-]*)/);
        if (fence) {
            const code = []; i++;
            while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
            i++;
            out.push(`<pre><code${fence[1] ? ` class="lang-${esc(fence[1])}"` : ""}>${esc(code.join("\n"))}</code></pre>`);
            continue;
        }
        const head = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
        if (head) {
            const n = head[1].length, html = inline(head[2]);
            out.push(n === 1 ? `<h1>${html}</h1>` : `<h${n} id="${esc(headingId(head[2]))}">${html}</h${n}>`);
            i++; continue;
        }
        if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { out.push("<hr>"); i++; continue; }
        if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
            const head = cells(line); i += 2;
            const rows = [];
            while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
            out.push(`<div class="tbl"><table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
            continue;
        }
        if (/^\s*>/.test(line)) {
            const q = [];
            while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ""));
            out.push(`<blockquote>${renderMarkdown(q.join("\n"))}</blockquote>`);
            continue;
        }
        const item = line.match(LIST);
        if (item) {
            const base = item[1].length, ordered = /\d/.test(item[2]);
            const items = [];
            while (i < lines.length) {
                const m = lines[i].match(LIST);
                if (!m || m[1].length !== base || /\d/.test(m[2]) !== ordered) break;
                const pad = m[1].length + m[2].length + 1, body = [m[3]];
                i++;
                // Everything indented past the marker (and blank lines inside it) belongs to this item
                while (i < lines.length) {
                    const l = lines[i];
                    if (!l.trim()) { if (i + 1 < lines.length && /^\s+/.test(lines[i + 1]) && lines[i + 1].search(/\S/) > base) { body.push(""); i++; continue; } break; }
                    const ind = l.search(/\S/);
                    if (ind > base) { body.push(l.slice(Math.min(ind, pad))); i++; continue; }
                    if (startsBlock(l)) break;
                    body.push(l.trim()); i++; // a wrapped line of the same item
                }
                let html = renderMarkdown(body.join("\n"));
                const lone = html.match(/^<p>([\s\S]*?)<\/p>(?![\s\S]*<p>)/); // tight item: drop the wrapping paragraph
                if (lone) html = lone[1] + html.slice(lone[0].length);
                items.push(`<li>${html}</li>`);
            }
            out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
            continue;
        }
        const para = [];
        while (i < lines.length && lines[i].trim() && !(para.length && startsBlock(lines[i]))) para.push(lines[i++]);
        out.push(`<p>${para.map((l, k) => inline(l.trim()) + (k < para.length - 1 && / {2,}$/.test(l) ? "<br>" : "")).join(" ")}</p>`);
    }
    return out.join("\n");
}

const CSS = `
@font-face{font-family:"Inter Var";src:url(/fonts/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}@font-face{font-family:"Bricolage";src:url(/fonts/bricolage.woff2) format("woff2");font-weight:200 800;font-display:swap}
:root{--bg:#0b1320;--glow:#142a45;--panel:#111b2b;--panel2:#162338;--line:rgba(150,180,220,.12);--text:#d3deea;--muted:#93a4b9;--accent:#4da3ff;--accent2:#7c6cff;--head:#eef4fb}
@media (prefers-color-scheme:light){:root{--bg:#e4eaf3;--glow:#cbd9ec;--panel:#f4f7fb;--panel2:#e6edf6;--line:rgba(20,40,80,.2);--text:#1f2d44;--muted:#4a5c75;--accent:#165fc0;--accent2:#6a55ec;--head:#0f1b2d}}
*{box-sizing:border-box}html{scroll-padding-top:80px}
body{margin:0;background:radial-gradient(1200px 600px at 10% -10%,var(--glow),transparent 60%),var(--bg);background-attachment:fixed;color:var(--text);font:15.5px/1.65 "Inter Var",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
h1,h2{font-family:"Bricolage","Inter Var",system-ui,sans-serif;letter-spacing:-.02em}
a{color:var(--accent);text-underline-offset:2px}a:hover{color:var(--head)}
header{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:14px;padding:12px 24px;background:color-mix(in srgb,var(--bg) 82%,transparent);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
header .brand{display:flex;align-items:center;gap:10px;color:var(--head);font-weight:700;text-decoration:none;font-size:17px}
header .brand img{width:30px;height:30px;border-radius:8px}header .brand span{color:var(--muted);font-weight:500}
header nav{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--text);text-decoration:none;font-size:14px;font-weight:600}
.btn:hover{border-color:var(--accent);color:var(--head)}.btn.main{background:linear-gradient(135deg,var(--accent),var(--accent2));border:0;color:#fff}
.wrap{display:grid;grid-template-columns:250px minmax(0,1fr);gap:28px;max-width:1180px;margin:0 auto;padding:28px 24px 64px}
aside{position:sticky;top:78px;align-self:start;max-height:calc(100vh - 100px);overflow:auto;padding-right:6px}
aside h4{margin:18px 0 6px;font-size:13px;font-weight:650;color:var(--muted)}aside h4:first-child{margin-top:0}
aside a{display:block;padding:5px 10px;border-radius:8px;color:var(--text);text-decoration:none;font-size:14px}
aside a:hover{background:var(--panel)}aside a.on{background:var(--panel2);color:var(--head);box-shadow:inset 3px 0 0 var(--accent)}
main{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:34px 42px;min-width:0}
main h1{margin:0 0 14px;font-size:30px;line-height:1.2;color:var(--head)}
main h2{margin:34px 0 10px;font-size:21px;color:var(--head)}main h3{margin:26px 0 8px;font-size:17px;color:var(--head)}main h4{margin:20px 0 6px;color:var(--head)}
main h2 a.hash,main h3 a.hash{opacity:0;margin-left:6px;text-decoration:none}main h2:hover a.hash,main h3:hover a.hash{opacity:.6}
main hr{border:0;border-top:1px solid var(--line);margin:26px 0}
main code{font:13.5px ui-monospace,SFMono-Regular,Consolas,monospace;background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:1px 6px;color:var(--head)}
main pre{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:14px 16px;overflow:auto;position:relative}
main pre code{background:none;border:0;padding:0;font-size:13.5px;color:var(--text)}
main pre button{position:absolute;top:8px;right:8px;font:600 12px system-ui;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:var(--panel);color:var(--text);cursor:pointer;opacity:.75}
main pre button:hover{opacity:1;border-color:var(--accent)}
main blockquote{margin:16px 0;padding:10px 16px;border-left:3px solid var(--accent);background:var(--panel2);border-radius:0 10px 10px 0}main blockquote p{margin:6px 0}
main ul,main ol{padding-left:24px}main li{margin:4px 0}main li>ul,main li>ol{margin:4px 0}
main img{max-width:100%;border-radius:10px;border:1px solid var(--line)}
.tbl{overflow:auto;margin:14px 0;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:9px 12px;text-align:left;vertical-align:top;border-bottom:1px solid var(--line)}th{background:var(--panel2);color:var(--head)}tr:last-child td{border-bottom:0}
.pager{display:flex;justify-content:space-between;gap:12px;margin-top:36px;padding-top:20px;border-top:1px solid var(--line)}
.pager a{flex:1;padding:12px 16px;border:1px solid var(--line);border-radius:12px;text-decoration:none;background:var(--panel2)}.pager a:hover{border-color:var(--accent)}
.pager small{display:block;color:var(--muted);font-size:12px}.pager .next{text-align:right}
#menu{display:none}
@media (max-width:860px){.wrap{grid-template-columns:1fr;padding:16px}aside{position:static;max-height:none;display:none}aside.open{display:block}#menu{display:inline-flex}main{padding:22px 18px}header{padding:10px 16px}header .brand span{display:none}}@media (max-width:560px){header{gap:8px}header nav{flex-wrap:nowrap;gap:6px}header nav .btn{padding-inline:12px;font-size:13px;white-space:nowrap}header nav a:not(.main){display:none}}
`;

const ORDER = HELP_GROUPS.flatMap(([, pages]) => pages);

function page({ slug, title, body, desc }) {
    const nav = HELP_GROUPS.map(([group, pages]) => `<h4>${esc(group)}</h4>${pages.map(([s, t]) => `<a href="/streamify/help/${s}"${s === slug ? ' class="on" aria-current="page"' : ""}>${esc(t)}</a>`).join("")}`).join("");
    const at = ORDER.findIndex(([s]) => s === slug), prev = at > 0 ? ORDER[at - 1] : slug === "index" ? null : at === 0 ? ["", "Help home"] : null, next = at >= 0 ? ORDER[at + 1] : slug === "index" ? ORDER[0] : null;
    const pager = prev || next ? `<nav class="pager" aria-label="More help">${prev ? `<a href="/streamify/help/${prev[0]}"><small>Previous</small>${esc(prev[1])}</a>` : "<span></span>"}${next ? `<a class="next" href="/streamify/help/${next[0]}"><small>Next</small>${esc(next[1])}</a>` : ""}</nav>` : "";
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Streamify help</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://steamvaluechecker.com/streamify/help/${slug === "index" ? "" : slug}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="article"><meta property="og:site_name" content="Streamify"><meta property="og:title" content="${esc(title)} · Streamify help"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="https://steamvaluechecker.com/streamify/help/${slug === "index" ? "" : slug}"><meta property="og:image" content="https://steamvaluechecker.com/page-streamify.jpg"><meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "TechArticle", headline: `${title} · Streamify help`, description: desc, url: `https://steamvaluechecker.com/streamify/help/${slug === "index" ? "" : slug}`, about: { "@type": "SoftwareApplication", name: "Streamify", operatingSystem: "Windows 10, Windows 11", applicationCategory: "MultimediaApplication" }, author: { "@type": "Person", name: "Jacob Lucado" } }).replace(/</g, "\\u003c")}</script>
<link rel="icon" type="image/png" href="/streamify/logo.png"><style>${CSS}</style></head><body>
<header><a class="brand" href="/streamify/help/"><img src="/streamify/logo.png" alt="">Streamify <span>Help</span></a>
<nav><button class="btn" id="menu" type="button" aria-expanded="false" aria-controls="side">Pages</button><a class="btn" href="/streamify">Your Streamify page</a><a class="btn main" href="/streamify/download">Download</a></nav></header>
<div class="wrap"><aside id="side" aria-label="Help pages"><h4>Help</h4><a href="/streamify/help/"${slug === "index" ? ' class="on" aria-current="page"' : ""}>Help home</a>${nav}</aside>
<main>${body}${pager}</main></div>
<script>
document.querySelectorAll("main h2[id],main h3[id]").forEach(h=>{const a=document.createElement("a");a.className="hash";a.href="#"+h.id;a.textContent="#";a.setAttribute("aria-label","Link to this section");h.append(a)});
document.querySelectorAll("main pre").forEach(p=>{const b=document.createElement("button");b.type="button";b.textContent="Copy";b.onclick=async()=>{try{await navigator.clipboard.writeText(p.querySelector("code").innerText);b.textContent="Copied"}catch{b.textContent="Press Ctrl+C"}setTimeout(()=>b.textContent="Copy",1500)};p.append(b)});
const m=document.getElementById("menu"),s=document.getElementById("side");m.onclick=()=>{const o=s.classList.toggle("open");m.setAttribute("aria-expanded",String(o))};
</script></body></html>`;
}

/** Builds the help pages, caching each one after the first read. */
export function createStreamifyHelp({ publicDir }) {
    const cache = new Map();
    return {
        /** Returns the page's HTML, or null if there's no such page. */
        async render(slug) {
            const key = (slug || "index").toLowerCase();
            if (!SLUGS.has(key)) return null;
            if (cache.has(key)) return cache.get(key);
            const md = await readFile(join(publicDir, "streamify-help", key + ".md"), "utf8").catch(() => null);
            if (md === null) return null;
            const title = md.match(/^﻿?#\s+(.+)$/m)?.[1]?.trim() ?? "Streamify help";
            // the first real paragraph makes the search snippet: "Streamify help: X." told searchers nothing
            const first = md.split(/\r?\n\s*\r?\n/).map(x => x.trim()).find(x => x && !/^(#|---|\||- |\* |\d+\.|!\[|<)/.test(x)) ?? "";
            const plain = first.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
            const desc = (plain.length > 158 ? plain.slice(0, 155).replace(/\s+\S*$/, "") + "…" : plain) || `Streamify help: ${title}.`;
            const html = page({ slug: key, title: title.replace(/[*`_]/g, ""), body: renderMarkdown(md), desc });
            cache.set(key, html);
            return html;
        }
    };
}
