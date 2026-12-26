// Today's three: three small Arcade jobs a day, the same for everyone. Each pays credits to spend in Hometown, and doing all
// three keeps a streak going. Kept per person in `arcday:<id>`.
import { GAMES } from "./arcade.js";

export const PAY = 15, FULL = 40, STREAK_STEP = 10, STREAK_TOP = 7;
const DAY = 86400_000;
export const dayKey = t => new Date(t).toISOString().slice(0, 10);

const nm = k => GAMES[k].name;
// one from each shelf a day: a game to try, something to do well at, and something anybody can do anywhere
const TRY = ["runner", "derby", "gp", "fps", "crypt", "stick", "wild", "ice", "hop", "connect4", "blackjack", "liars", "poker", "pool8", "price", "guess", "zoom", "timeline", "blurb"];
const WELL = [
    { k: "dist", game: "runner", n: 1500, text: () => `Run 1,500 m in one go in ${nm("runner")}` },
    { k: "dist", game: "derby", n: 1200, text: () => `Get 1,200 m down the road in ${nm("derby")}` },
    { k: "kills", game: "fps", n: 8, text: () => `Take out 8 people in one ${nm("fps")} match` },
    { k: "rooms", game: "crypt", n: 5, text: () => `Reach room 5 in ${nm("crypt")}` },
    { k: "kills", game: "stick", n: 20, text: () => `Beat 20 monsters in one ${nm("stick")} session` },
    { k: "wins", game: "gp", n: 1, text: () => `Win a race in ${nm("gp")}` },
    { k: "score", game: "price", n: 2500, text: () => `Score 2,500 in ${nm("price")}` },
    { k: "score", game: "quick", n: 2500, text: () => `Score 2,500 in ${nm("quick")}` }
];
const ANY = [
    { k: "won", n: 1, text: () => "Win any game" }, { k: "won", n: 2, text: () => "Win two games" }, { k: "games", n: 3, text: () => "Finish three games" },
    { k: "kinds", n: 2, text: () => "Finish two different games" }, { k: "points", n: 3000, text: () => "Score 3,000 points, all games together" }
];

/** The day's three. The same day always gives the same ones, and two of them never ask for the same game. */
export function dailyFor(day) {
    const n = Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY), at = (list, step, off) => list[(((n * step + off) % list.length) + list.length) % list.length];
    const well = at(WELL, 3, 1); let game = at(TRY, 7, 0); if (game === well.game) game = at(TRY, 7, 5);
    return [{ k: "play", game, n: 1, text: `Finish a game of ${nm(game)}` }, { ...well, text: well.text() }, { ...at(ANY, 2, 0), text: at(ANY, 2, 0).text() }];
}

export function createDaily({ db, now = () => Date.now() }) {
    const read = uid => { let v; try { v = JSON.parse(db.getMeta(`arcday:${uid}`) || "{}"); } catch { v = {}; } const d = dayKey(now()); return v.d === d ? v : { d, p: [0, 0, 0], done: [false, false, false], kinds: [], streak: v.last === dayKey(now() - DAY) ? v.streak ?? 0 : 0, last: v.last ?? null, best: v.best ?? 0 }; };
    const pay = (uid, n) => db.setMeta(`towncr:${uid}`, String((Number(db.getMeta(`towncr:${uid}`)) || 0) + n));
    /** One finished game. Gives back what it finished off, for the results screen. */
    function played(uid, r) {
        const s = read(uid), jobs = dailyFor(s.d), got = []; let credits = 0; if (!s.kinds.includes(r.game)) s.kinds.push(r.game);
        jobs.forEach((j, i) => {
            if (s.done[i]) return;
            const v = Number(r[j.k]) || 0, mine = !j.game || j.game === r.game;
            s.p[i] = j.k === "kinds" ? s.kinds.length : j.k === "play" ? (mine ? 1 : s.p[i]) : j.k === "won" ? s.p[i] + (r.won ? 1 : 0) : j.k === "games" ? s.p[i] + 1 : j.k === "points" ? s.p[i] + Math.max(0, r.score) : mine ? Math.max(s.p[i], v) : s.p[i];
            if (s.p[i] >= j.n) { s.p[i] = j.n; s.done[i] = true; credits += PAY; got.push(j.text); }
        });
        let all = false;
        if (got.length && s.done.every(Boolean)) { all = true; s.streak = (s.streak ?? 0) + 1; s.last = s.d; s.best = Math.max(s.best ?? 0, s.streak); credits += FULL + STREAK_STEP * (Math.min(STREAK_TOP, s.streak) - 1); }
        db.setMeta(`arcday:${uid}`, JSON.stringify(s)); if (credits) pay(uid, credits);
        return got.length ? { got, all, credits, streak: s.streak } : null;
    }
    /** What the lobby shows. */
    function view(uid) { const s = read(uid); return { jobs: dailyFor(s.d).map((j, i) => ({ text: j.text, game: j.game ?? null, n: j.n, p: Math.round(s.p[i]), done: s.done[i] })), streak: s.streak ?? 0, best: s.best ?? 0, pay: PAY, full: FULL + STREAK_STEP * (Math.min(STREAK_TOP, (s.streak ?? 0) + (s.done.every(Boolean) ? 0 : 1)) - 1), ends: Date.parse(`${s.d}T00:00:00Z`) + DAY }; }
    return { played, view };
}
