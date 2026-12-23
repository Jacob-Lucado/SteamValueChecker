/** Runs in the page: finds text that runs out of the card or button it sits in, and pages wider than the screen.
 *  Boxes that scroll or cut their text off on purpose are fine. */
export function findSpills() {
    const out = [], seen = new Set(), shows = el => { const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
    const isBox = s => (parseFloat(s.borderLeftWidth) > 0 && !/rgba?\([^)]*, 0\)|transparent/.test(s.borderLeftColor) && s.borderLeftStyle !== "none") || (s.backgroundColor !== "rgba(0, 0, 0, 0)" && s.backgroundColor !== "transparent") || s.backgroundImage !== "none";
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = n.data.trim(), host = n.parentElement; if (!text || !host || host.closest("script,style,noscript,option,svg,[hidden],[inert],.sr-only,.visually-hidden") || !shows(host)) continue;
        const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.right < 0) continue;
        for (let el = host; el && el !== document.body; el = el.parentElement) {
            const s = getComputedStyle(el), e = el.getBoundingClientRect(); if (s.position === "fixed" && !isBox(s)) break;
            if (el !== host && s.overflowX !== "visible") break; // it scrolls or is cut off on purpose
            if (isBox(s) && e.width > 8 && s.display !== "inline" && (b.right > e.right + 3 || b.left < e.left - 3)) { const key = (el.className || el.tagName) + "|" + text.slice(0, 40); if (!seen.has(key)) { seen.add(key); out.push(`"${text.slice(0, 50)}" runs ${Math.round(Math.max(b.right - e.right, e.left - b.left))}px out of ${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`); } break; }
            if (s.overflowX !== "visible" || (isBox(s) && s.display !== "inline")) break; // it fits here, or it's cut off on purpose
        }
    }
    const wide = document.documentElement.scrollWidth - innerWidth; if (wide > 2) out.push(`the page is ${wide}px wider than the screen`);
    return out;
}

/** Test data is short and tidy, and real names and addresses aren't. This puts a long one into everything that shows a value, so a box
 *  that only fits "path /admin" gets caught before someone's real address runs out of it. */
export function stretch() {
    const long = "admin.steamvaluechecker.com"; let n = 0;
    for (const el of document.querySelectorAll(".tile .v, .tile .big, .tile b, .tile .s, td, td b, td strong, .game-link, .chip, .badge, .stat b, .row-line b, .row-line span, .game-line b, .hm-near-t .t, .panel strong, .fy-card b, .free-info strong")) {
        if (el.children.length || !el.textContent.trim() || el.closest("[hidden]")) continue; el.textContent = long; n++;
    }
    return n;
}
