// The owner's side of the FAQ: answers written in the admin panel, changes to the built-in ones, the questions nobody had an answer for, and
// whether people said an answer helped. Everything that uses the FAQ (the page, live chat and the AI) reads the result.
import { randomBytes } from "node:crypto";
import { UserError } from "./errors.js";
import { FAQ, FAQ_GROUPS, setOwnFaq } from "./faq.js";

export const faqSchema = `
CREATE TABLE IF NOT EXISTS faq_own ( id TEXT PRIMARY KEY, grp TEXT NOT NULL, q TEXT NOT NULL, a TEXT NOT NULL, words TEXT NOT NULL DEFAULT '', link TEXT, hidden INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL );
CREATE TABLE IF NOT EXISTS faq_missed ( k TEXT PRIMARY KEY, q TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, why TEXT, last INTEGER NOT NULL );
CREATE TABLE IF NOT EXISTS faq_votes ( id TEXT PRIMARY KEY, yes INTEGER NOT NULL DEFAULT 0, no INTEGER NOT NULL DEFAULT 0 );
`;

const line = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);
/** A question kept for later loses anything that could point at a person: mentions, addresses, long numbers and keys. */
export const scrub = t => line(t, 240).replace(/\n+/g, " ").replace(/<@!?\d+>|@[\w.]{2,32}/g, "@someone").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/https?:\/\/\S+/g, "[link]").replace(/\d{7,}/g, "[number]");

export function createFaqDesk({ run, get, all, now = () => Date.now() }) {
    const rows = () => all("SELECT * FROM faq_own ORDER BY at").map(r => ({ ...r }));
    function refresh() {
        setOwnFaq(rows().map(r => ({ id: r.id, group: r.grp, q: r.q, a: r.a, words: r.words ? r.words.split("\n") : [], link: r.link ? JSON.parse(r.link) : null, hidden: Boolean(r.hidden) })));
    }
    refresh();
    function save(b) {
        const q = line(b.q, 160).replace(/\n+/g, " "), a = line(b.a, 1500), group = FAQ_GROUPS.some(([k]) => k === b.group) ? b.group : null, words = [...new Set(line(b.words, 800).split(/\n|,/).map(x => x.trim().toLowerCase()).filter(x => x.length > 2))].slice(0, 12);
        if (q.length < 5) throw new UserError("Write the question."); if (a.length < 5) throw new UserError("Write the answer."); if (!group) throw new UserError("Pick where it belongs.");
        let link = null; const to = line(b.linkTo, 300), name = line(b.linkText, 40);
        if (to) { if (!/^\/[\w\-/?=&#.]*$/.test(to)) throw new UserError("The button's link has to be a page on this site, like /alerts."); link = JSON.stringify([name || "Open it", to]); }
        const id = /^[a-z0-9-]{2,40}$/.test(b.id ?? "") ? b.id : "own-" + randomBytes(4).toString("hex"); if (!get("SELECT 1 AS x FROM faq_own WHERE id = ?", id) && get("SELECT COUNT(*) AS n FROM faq_own").n >= 200) throw new UserError("That's 200 answers. Remove one first.");
        run("INSERT INTO faq_own (id, grp, q, a, words, link, hidden, at) VALUES (?,?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET grp = excluded.grp, q = excluded.q, a = excluded.a, words = excluded.words, link = excluded.link, hidden = 0", id, group, q, a, words.join("\n"), link, now());
        if (b.missed) run("DELETE FROM faq_missed WHERE k = ?", String(b.missed)); refresh(); return id;
    }
    /** Your own answer goes. A built-in one goes back to how it was, or out of sight. */
    function remove(id, hide = false) {
        const built = FAQ.find(f => f.id === id); if (hide && built) run("INSERT INTO faq_own (id, grp, q, a, hidden, at) VALUES (?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET hidden = 1", id, built.group, built.q, built.a, now()); else run("DELETE FROM faq_own WHERE id = ?", String(id)); refresh();
    }
    /** Someone asked something the helper couldn't answer, or said its answer didn't help. */
    function miss(text, why) {
        const q = scrub(text), k = q.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 160); if (k.length < 8 || k.split(" ").length < 2) return;
        run("INSERT INTO faq_missed (k, q, why, last) VALUES (?,?,?,?) ON CONFLICT(k) DO UPDATE SET n = n + 1, why = excluded.why, last = excluded.last", k, q, why, now());
        run("DELETE FROM faq_missed WHERE k NOT IN (SELECT k FROM faq_missed ORDER BY last DESC LIMIT 200)");
    }
    const vote = (id, yes) => { if (/^[a-z0-9-]{2,40}$/.test(id ?? "")) run(`INSERT INTO faq_votes (id, ${yes ? "yes" : "no"}) VALUES (?, 1) ON CONFLICT(id) DO UPDATE SET ${yes ? "yes" : "no"} = ${yes ? "yes" : "no"} + 1`, id); };
    const view = () => ({ groups: FAQ_GROUPS, missed: all("SELECT * FROM faq_missed ORDER BY n DESC, last DESC LIMIT 60").map(r => ({ ...r })), votes: Object.fromEntries(all("SELECT * FROM faq_votes").map(r => [r.id, [r.yes, r.no]])),
        own: rows().map(r => ({ id: r.id, group: r.grp, q: r.q, a: r.a, words: r.words, link: r.link ? JSON.parse(r.link) : null, hidden: Boolean(r.hidden), built: FAQ.some(f => f.id === r.id) })), built: FAQ.map(f => ({ id: f.id, group: f.group, q: f.q, a: f.a, link: f.link ?? null })) });
    return { save, remove, miss, vote, view, dismiss: k => run("DELETE FROM faq_missed WHERE k = ?", String(k)) };
}
