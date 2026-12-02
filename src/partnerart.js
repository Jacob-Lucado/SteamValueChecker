// The Partners page's link picture: the site's own branding on one side, the featured partner front and center on the other,
// and the rest of the partners as a row of logos. Drawn as SVG and turned into a PNG, and redrawn whenever the list changes.

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Rough width of Inter text, so lines wrap before they run off the card.
const tw = (s, size) => [...String(s)].reduce((t, c) => t + (c === " " ? 0.28 : /[A-Z0-9MW]/.test(c) ? 0.66 : /[il.,'|:!]/.test(c) ? 0.27 : 0.54), 0) * size;
function wrap(text, size, width, maxLines) {
    const words = String(text ?? "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean), lines = [];
    let cur = "";
    for (const w of words) {
        const next = cur ? cur + " " + w : w;
        if (tw(next, size) <= width || !cur) { cur = next; continue; }
        lines.push(cur); cur = w;
        if (lines.length === maxLines) break;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    const used = lines.join(" ").split(" ").length;
    if (used < words.length && lines.length) { let last = lines[lines.length - 1]; while (last && tw(last + "…", size) > width) last = last.replace(/\s*\S+$/, ""); lines[lines.length - 1] = last + "…"; }
    return lines;
}

/**
 * featured: { name, kindLabel, emoji, description, logo, banner } with logo/banner as data: URIs (or null).
 * others: [{ name, emoji, logo }] for the strip along the bottom. siteLogo: data: URI of the site's logo.
 */
export function partnersShareSvg({ featured, others = [], total = 0, siteLogo, host = "steamvaluechecker.com" }) {
    const W = 1200, H = 630;
    const out = [`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#151a36"/><stop offset=".55" stop-color="#1d1a4a"/><stop offset="1" stop-color="#0d1a2e"/></linearGradient>
  <radialGradient id="g1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7c5cff" stop-opacity=".55"/><stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></radialGradient>
  <radialGradient id="g2" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2fa8e0" stop-opacity=".45"/><stop offset="1" stop-color="#2fa8e0" stop-opacity="0"/></radialGradient>
  <linearGradient id="title" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#67e8f9"/></linearGradient>
  <clipPath id="card"><rect x="620" y="96" width="540" height="420" rx="28"/></clipPath>
  <clipPath id="ban"><rect x="620" y="96" width="540" height="170"/></clipPath>
  <clipPath id="flogo"><rect x="648" y="214" width="104" height="104" rx="24"/></clipPath>
  <clipPath id="site"><rect x="56" y="50" width="52" height="52" rx="14"/></clipPath>
  <filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="20" flood-color="#000" flood-opacity=".45"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<ellipse cx="1060" cy="60" rx="560" ry="400" fill="url(#g1)"/><ellipse cx="140" cy="600" rx="640" ry="380" fill="url(#g2)"/>`];

    // left: whose page this is
    out.push(siteLogo ? `<image href="${siteLogo}" x="56" y="50" width="52" height="52" clip-path="url(#site)" preserveAspectRatio="xMidYMid slice"/>` : "");
    out.push(`<text x="124" y="84" font-family="Inter" font-weight="700" font-size="24" fill="#ffffff" letter-spacing="1">STEAM VALUE CHECKER</text>`);
    out.push(`<rect x="56" y="150" width="148" height="38" rx="19" fill="#ffffff" fill-opacity=".1" stroke="#ffffff" stroke-opacity=".2"/><text x="130" y="176" text-anchor="middle" font-family="Inter" font-weight="700" font-size="17" fill="#e9e5ff" letter-spacing="2.5">PARTNERS</text>`);
    out.push(`<text font-family="Inter" font-weight="700" font-size="58" fill="#ffffff" letter-spacing="-1.5"><tspan x="56" y="262">Friends of</tspan><tspan x="56" y="330" fill="url(#title)">Steam Value</tspan><tspan x="56" y="398" fill="url(#title)">Checker</tspan></text>`);
    out.push(`<text font-family="Inter" font-size="22" fill="#b9bde0">${wrap("Communities, creators and tools we team up with. Go say hi.", 22, 500, 2).map((l, i) => `<tspan x="56" y="${448 + i * 31}">${esc(l)}</tspan>`).join("")}</text>`);

    // right: the featured partner's card
    if (featured) {
        out.push(`<g filter="url(#sh)"><rect x="620" y="96" width="540" height="420" rx="28" fill="#141a2e" stroke="#f2b84b" stroke-opacity=".55" stroke-width="2"/></g>`);
        out.push(`<g clip-path="url(#card)">`);
        out.push(featured.banner
            ? `<image href="${featured.banner}" x="620" y="96" width="540" height="170" clip-path="url(#ban)" preserveAspectRatio="xMidYMid slice"/>`
            : `<rect x="620" y="96" width="540" height="170" fill="#262a5a"/><ellipse cx="1080" cy="110" rx="260" ry="150" fill="url(#g1)"/><ellipse cx="700" cy="260" rx="260" ry="120" fill="url(#g2)"/>`);
        out.push(`</g>`);
        out.push(`<rect x="644" y="210" width="112" height="112" rx="27" fill="#141a2e"/>`);
        out.push(featured.logo ? `<image href="${featured.logo}" x="648" y="214" width="104" height="104" clip-path="url(#flogo)" preserveAspectRatio="xMidYMid slice"/>`
            : `<rect x="648" y="214" width="104" height="104" rx="24" fill="#262b48"/><text x="700" y="285" text-anchor="middle" font-family="Inter" font-weight="700" font-size="52" fill="#ffffff">${esc((featured.name || "?").trim()[0].toUpperCase())}</text>`);
        const name = wrap(featured.name, 36, 360, 1)[0] ?? "";
        out.push(`<text x="776" y="306" font-family="Inter" font-weight="700" font-size="36" fill="#ffffff">${esc(name)}</text>`);
        const kind = `${featured.kindLabel || "Partner"}`, kw = tw(kind, 16) + 34;
        out.push(`<rect x="648" y="344" width="148" height="34" rx="17" fill="#f2b84b" fill-opacity=".16"/><text x="722" y="367" text-anchor="middle" font-family="Inter" font-weight="700" font-size="16" fill="#f5c46a">Featured partner</text>`);
        out.push(`<rect x="808" y="344" width="${kw}" height="34" rx="17" fill="#ffffff" fill-opacity=".08" stroke="#ffffff" stroke-opacity=".16"/><text x="${808 + kw / 2}" y="367" text-anchor="middle" font-family="Inter" font-weight="600" font-size="16" fill="#e5e7f5">${esc(kind)}</text>`);
        out.push(`<text font-family="Inter" font-size="20" fill="#b9bde0">${wrap(featured.description, 20, 476, 3).map((l, i) => `<tspan x="648" y="${416 + i * 29}">${esc(l)}</tspan>`).join("")}</text>`);
    }

    // bottom: everyone else, then the address
    const strip = others.slice(0, 6);
    if (strip.length) {
        out.push(`<text x="56" y="546" font-family="Inter" font-weight="600" font-size="16" fill="#8f94c4" letter-spacing="1.5">ALSO TEAMING UP</text>`);
        strip.forEach((p, i) => {
            const x = 56 + i * 58, id = `o${i}`;
            out.push(`<clipPath id="${id}"><rect x="${x}" y="562" width="46" height="46" rx="12"/></clipPath><rect x="${x - 2}" y="560" width="50" height="50" rx="14" fill="#ffffff" fill-opacity=".1"/>`);
            out.push(p.logo ? `<image href="${p.logo}" x="${x}" y="562" width="46" height="46" clip-path="url(#${id})" preserveAspectRatio="xMidYMid slice"/>` : `<text x="${x + 23}" y="593" text-anchor="middle" font-family="Inter" font-weight="700" font-size="22" fill="#ffffff">${esc((p.name || "?").trim()[0].toUpperCase())}</text>`);
        });
        const more = total - 1 - strip.length;
        if (more > 0) out.push(`<text x="${56 + strip.length * 58 + 6}" y="593" font-family="Inter" font-weight="700" font-size="20" fill="#c4c8ea">+${more}</text>`);
    }
    out.push(`<text x="1160" y="593" text-anchor="end" font-family="Inter" font-weight="600" font-size="22" fill="#d6d9f5">${esc(host)}/partners</text>`);
    out.push(`</svg>`);
    return out.join("\n");
}
