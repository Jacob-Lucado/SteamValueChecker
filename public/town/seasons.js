// Which look the island wears, and when. The server and the browser both read this.
const Z = "America/New_York", clock = new Intl.DateTimeFormat("en-US", { timeZone: Z, month: "numeric", day: "numeric", year: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" });
let readAt = -1, read = null; /* this gets asked many times a frame, so the answer keeps for the second it's good for */ const D = n => { const s = Math.floor(n / 1000); if (s !== readAt) { read = clock.formatToParts(new Date(n)).reduce((o, p) => ({ ...o, [p.type]: Number(p.value) }), {}); readAt = s; } return read; };
/** id: [name, first day, last day] as month * 100 + day, or no days for the ones only staff can pick. */
export const THEMES = {
  newyear: ["New Year's", 1226, 106], love: ["Valentine's", 207, 215], spring: ["Spring", 315, 430], summer: ["Summer", 601, 831], stars: ["Fourth of July", 701, 705], spooky: ["Halloween", 1008, 1101], harvest: ["Harvest", 1102, 1130], winter: ["Christmas", 1201, 1225],
  party: ["Birthday party"], disco: ["Disco night"], plain: ["No decorations"]
};
/** What the date asks for. */
export function seasonAt(now) { const d = D(now), n = d.month * 100 + d.day; for (const k of ["stars", ...Object.keys(THEMES)]) { const [, a, b] = THEMES[k]; if (a && (a <= b ? n >= a && n <= b : n >= a || n <= b)) return k; } return "plain"; }
export const themeOf = (pick, now) => (THEMES[pick] ? pick : seasonAt(now));
/** How long until the ball lands, in milliseconds (Eastern time), and which year it brings. For an hour after, it's how long ago that was, below zero. */
export function newYear(now) { const d = D(now), since = ((d.month - 1) * 31 + d.day - 1) * 864e5 + (d.hour * 3600 + d.minute * 60 + d.second) * 1000 + now % 1000; if (since < 36e5) return { left: -since, year: d.year }; const days = Math.round((Date.UTC(d.year + 1, 0, 1) - Date.UTC(d.year, d.month - 1, d.day)) / 864e5); return { left: days * 864e5 - (d.hour * 3600 + d.minute * 60 + d.second) * 1000 - now % 1000, year: d.year + 1 }; }
