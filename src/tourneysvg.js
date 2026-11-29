// The bracket as a picture for Discord: columns of matches joined by lines, winners in bold, or the table for a round robin.
import { roundName, robinTable } from "./tourney.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const C = { bg: "#0f1724", panel: "#162134", line: "#2a3b5a", text: "#e6eef8", muted: "#8396ad", win: "#3ddc97", accent: "#7c6cff", gold: "#f2b84b" };

function frame(w, h, t, body) {
    const sub = [t.game, t.format === "robin" ? "Round robin" : "Single elimination", t.status === "done" ? "Finished" : t.status === "running" ? "In progress" : "Sign-ups open"].filter(Boolean).join("  ·  ");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d2f6b"/><stop offset=".5" stop-color="#4a3aa8"/><stop offset="1" stop-color="#1b6fb5"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="${C.bg}"/><rect width="${w}" height="92" fill="url(#g)"/>
<text x="32" y="48" font-family="Inter" font-weight="700" font-size="30" fill="#fff">${esc(clip(t.title, 60))}</text>
<text x="32" y="76" font-family="Inter" font-size="16" fill="#dfe6ff">${esc(sub)}</text>
${body}</svg>`;
}

/** Single elimination: one column per round. `names` maps user id to a display name. */
export function bracketSvg(t, matches, names) {
    const rounds = Math.max(...matches.map(m => m.round), 1);
    const first = matches.filter(m => m.round === 1).length || 1;
    const BW = 230, BH = 58, GAP = 18, COL = 290, TOP = 140;
    const w = 40 + rounds * COL, h = Math.max(320, TOP + first * (BH + GAP) + 30);
    const y = (round, pos) => { const span = (BH + GAP) * 2 ** (round - 1); return TOP + pos * span + span / 2 - (BH + GAP) / 2; };
    const parts = [];
    for (let r = 1; r <= rounds; r++) parts.push(`<text x="${32 + (r - 1) * COL}" y="${TOP - 16}" font-family="Inter" font-weight="600" font-size="15" fill="${C.muted}">${esc(roundName(r, rounds).toUpperCase())}</text>`);
    for (const m of matches) {
        const x = 32 + (m.round - 1) * COL, top = y(m.round, m.pos);
        if (m.round < rounds) { // a line to the next match
            const nx = x + COL, ny = y(m.round + 1, Math.floor(m.pos / 2)) + BH / 2, my = top + BH / 2;
            parts.push(`<path d="M${x + BW} ${my} H${x + BW + 30} V${ny} H${nx}" fill="none" stroke="${C.line}" stroke-width="2"/>`);
        }
        const live = m.status === "ready";
        parts.push(`<rect x="${x}" y="${top}" width="${BW}" height="${BH}" rx="10" fill="${C.panel}" stroke="${live ? C.accent : C.line}" stroke-width="${live ? 2.5 : 1.5}"/>`);
        parts.push(`<line x1="${x + 8}" y1="${top + BH / 2}" x2="${x + BW - 8}" y2="${top + BH / 2}" stroke="${C.line}"/>`);
        [["p1", "s1"], ["p2", "s2"]].forEach(([p, s], i) => {
            const id = m[p], won = m.winner && m.winner === id, ty = top + 20 + i * 27;
            const name = id ? names.get(id) ?? "Player" : (m.round === 1 && m.status === "done" ? "bye" : "—");
            parts.push(`<text x="${x + 12}" y="${ty}" font-family="Inter" font-weight="${won ? 700 : 400}" font-size="15" fill="${won ? C.win : id ? C.text : C.muted}">${esc(clip(name, 22))}</text>`);
            if (m[s] != null) parts.push(`<text x="${x + BW - 12}" y="${ty}" text-anchor="end" font-family="Inter" font-weight="700" font-size="15" fill="${won ? C.win : C.muted}">${m[s]}</text>`);
        });
    }
    if (t.winner_id) parts.push(`<text x="${w - 32}" y="58" text-anchor="end" font-family="Inter" font-weight="700" font-size="20" fill="${C.gold}">Champion: ${esc(clip(names.get(t.winner_id), 24))}</text>`);
    return frame(w, h, t, parts.join("\n"));
}

/** Round robin: the table, with points. */
export function tableSvg(t, players, matches, names) {
    const rows = robinTable(players, matches), w = 900, h = 170 + rows.length * 40 + 30;
    const cols = [["#", 32], ["Player", 70], ["P", 470], ["W", 530], ["D", 590], ["L", 650], ["+/-", 720], ["Pts", 820]];
    const parts = cols.map(([k, x]) => `<text x="${x}" y="138" font-family="Inter" font-weight="600" font-size="14" fill="${C.muted}">${k}</text>`);
    rows.forEach((r, i) => {
        const y = 175 + i * 40;
        parts.push(`<rect x="20" y="${y - 26}" width="${w - 40}" height="36" rx="8" fill="${i === 0 && t.status === "done" ? "#2a2410" : C.panel}"/>`);
        const v = [i + 1, clip(names.get(r.id) ?? "Player", 30), r.played, r.won, r.drawn, r.lost, (r.gf - r.ga > 0 ? "+" : "") + (r.gf - r.ga), r.points];
        cols.forEach(([, x], k) => parts.push(`<text x="${x}" y="${y}" font-family="Inter" font-weight="${k === 1 || k === 7 ? 700 : 400}" font-size="16" fill="${k === 7 ? C.win : C.text}">${esc(v[k])}</text>`));
    });
    return frame(w, h, t, parts.join("\n"));
}
