// The New Year's party: what the server and the browser have to agree on.
import { themeOf } from "./seasons.js";
/** Twenty-seven gold balloons, tied up all over the island. */
export const BALLOONS = [[29.9, -6.2], [240.4, 80.8], [-263.1, 137.9], [-267.7, -103.9], [-39.3, -274.2], [264.8, -202.5], [-345.5, 108.1], [298.8, 218], [400.6, -41.5], [-320.8, 313.7], [-151.9, -226.8], [572.7, -518], [-459.1, -565], [-662.9, -157.9], [122.2, -669.2], [637.1, 89.3], [568.9, 529.2], [341.3, 553.9], [-314.3, 574.3], [-123.7, -572.1], [269.4, -540.5], [-613.4, 170.2], [400.4, 218.6], [617.2, -130], [-636.8, -433.7], [621.6, 351.7], [-664, 312.5]];
export const RACK = [7, 34], GIFT = [-7, 26];
/** What you can put in the sky, and what it costs. words: you type it. */
export const SHAPES = { burst: ["Big one", 10], heart: ["Heart", 15], star: ["Star", 15], smile: ["Smile", 15], cat: ["Cat", 20], year: ["2027", 20], spiral: ["Spiral", 15], crown: ["Crown", 20], words: ["Your own words", 40] };
export const HUES = ["#ffcf4a", "#ff5a76", "#5fd0ff", "#8ee06a", "#c58aff", "#ffffff", "#ff9a3a"], WORDS_MAX = 12, PAY = { balloon: 15, all: 400, gift: 500 };
const Z = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "numeric", day: "numeric", year: "numeric" });
/** The year the present by the ball is for, from midnight on January 1 to the end of the 6th, Eastern time. 0 the rest of the time. */
export function giftYear(now) { const p = Object.fromEntries(Z.formatToParts(new Date(now)).map(q => [q.type, Number(q.value)])); return p.month === 1 && p.day <= 6 ? p.year : 0; }
export const partyOn = (pick, now) => themeOf(pick, now) === "newyear";
export const cleanWords = t => String(t ?? "").toUpperCase().replace(/[^A-Z0-9 !?&'.+-]/g, "").replace(/\s+/g, " ").trim().slice(0, WORDS_MAX);
