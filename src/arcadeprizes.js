// Game Night Arcade rewards: XP and levels for playing, and a prize shelf server managers fill with game keys (or any prize).
// XP is the player's own (it follows them to every server). When a server has levels switched on, Arcade games also give a
// little server XP. Prizes are won four ways: "weekly" goes to the server's top Arcade scorer each week, "wins" to the first
// player who reaches a number of Arcade wins after the prize was posted, "runner" to the week's farthest Relic Rush run,
// "strike" to the week's most Voxel Strike eliminations, "crypt" to the deepest Crypt Crawl run and "realm" to the most
// monsters slain in Blocklands. Keys are encrypted and only shown to the winner.
import { createDaily } from "./arcadedaily.js";
import { levelFromXp } from "./communitystore.js";
import { UserError } from "./errors.js";

export const arcadeRewardSchema = `
CREATE TABLE IF NOT EXISTS arcade_xp (
    user_id  TEXT PRIMARY KEY,
    name     TEXT,
    xp       INTEGER NOT NULL DEFAULT 0,
    games    INTEGER NOT NULL DEFAULT 0,
    wins     INTEGER NOT NULL DEFAULT 0,
    last_day TEXT
);
CREATE TABLE IF NOT EXISTS arcade_log (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id  TEXT NOT NULL,
    game     TEXT,
    points   INTEGER NOT NULL DEFAULT 0,
    won      INTEGER NOT NULL DEFAULT 0,
    at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS arcade_log_guild ON arcade_log(guild_id, at);
CREATE TABLE IF NOT EXISTS arcade_prizes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    title      TEXT NOT NULL,
    enc        TEXT,
    rule       TEXT NOT NULL,
    target     INTEGER NOT NULL DEFAULT 0,
    status     TEXT NOT NULL DEFAULT 'open',
    created_by TEXT,
    created_at INTEGER NOT NULL,
    ends_at    INTEGER,
    winner_id  TEXT,
    winner_name TEXT,
    won_at     INTEGER,
    claimed_at INTEGER
);
CREATE INDEX IF NOT EXISTS arcade_prizes_guild ON arcade_prizes(guild_id, status);
`;

export const MAX_PRIZES = 10;
// The weekly game prizes: which game, how its stat adds up over the week (best single game, or the total), and how to say it.
export const GAME_RULES = {
    runner: { game: "runner", agg: "max", label: "Farthest Relic Rush run this week", short: "farthest run this week", unit: n => `${Number(n).toLocaleString("en-US")} m`, story: n => `ran the **farthest in Relic Rush** this week: **${Number(n).toLocaleString("en-US")} m** in a single run` },
    stick: { game: "stick", agg: "sum", label: "Most monsters beaten in Stat Stick this week", short: "most Stat Stick monsters", unit: n => `${Number(n).toLocaleString("en-US")} monster${Number(n) === 1 ? "" : "s"}`, story: n => `beat the **most monsters in Stat Stick** this week: **${Number(n).toLocaleString("en-US")}**` },
    gp: { game: "gp", agg: "sum", label: "Most Desk Derby GP races won this week", short: "most Desk Derby GP wins", unit: n => `${Number(n).toLocaleString("en-US")} race${Number(n) === 1 ? "" : "s"}`, story: n => `won the **most Desk Derby GP races** this week: **${Number(n).toLocaleString("en-US")}**` },
    derby: { game: "derby", agg: "max", label: "Farthest Desk Derby run this week", short: "farthest Desk Derby run", unit: n => `${Number(n).toLocaleString("en-US")} m`, story: n => `went the **farthest in Desk Derby** this week: **${Number(n).toLocaleString("en-US")} m** in a single run` },
    crypt: { game: "crypt", agg: "max", label: "Deepest Crypt Crawl run this week", short: "deepest Crypt Crawl run", unit: n => `${Number(n).toLocaleString("en-US")} room${Number(n) === 1 ? "" : "s"}`, story: n => `went the **deepest in Crypt Crawl** this week: **${Number(n).toLocaleString("en-US")} rooms** cleared in a single run` },
    realm: { game: "realm", agg: "sum", label: "Most monsters slain in Blocklands this week", short: "most monsters slain in Blocklands", unit: n => `${Number(n).toLocaleString("en-US")} monster${Number(n) === 1 ? "" : "s"}`, story: n => `slew the **most monsters in Blocklands** this week: **${Number(n).toLocaleString("en-US")}** in all` },
    strike: { game: "fps", agg: "sum", label: "Most Voxel Strike eliminations this week", short: "most Voxel Strike eliminations", unit: n => `${Number(n).toLocaleString("en-US")} elimination${Number(n) === 1 ? "" : "s"}`, story: n => `took out the **most players in Voxel Strike** this week: **${Number(n).toLocaleString("en-US")} eliminations** across every match` }
};
const timed = rule => rule === "weekly" || Boolean(GAME_RULES[rule]);
const WEEK = 7 * 86400_000;
/** Next Monday at midnight UTC: when a weekly prize is decided. */
export function nextMonday(t) {
    const d = new Date(t); d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + (((8 - d.getUTCDay()) % 7) || 7));
    return d.getTime();
}
/** XP for one finished game: showing up, how well you did, a win, and the first game of the day. */
export function xpFor({ score, won, firstToday }) {
    return 30 + Math.min(120, Math.round(Math.max(0, score) / 40)) + (won ? 80 : 0) + (firstToday ? 50 : 0);
}

export function arcadeRewardStore({ run, get, all }) {
    return {
        arcadeXp: user => get("SELECT * FROM arcade_xp WHERE user_id = ?", String(user)) ?? null,
        addArcadeXp: (user, name, xp, won, day) => run(
            "INSERT INTO arcade_xp (user_id, name, xp, games, wins, last_day) VALUES (?,?,?,1,?,?) ON CONFLICT(user_id) DO UPDATE SET name = excluded.name, xp = xp + excluded.xp, games = games + 1, wins = wins + excluded.wins, last_day = excluded.last_day",
            String(user), String(name ?? "").slice(0, 40), Math.max(0, Math.round(xp)), won ? 1 : 0, day),
        logArcade: (guild, user, game, points, won, at, stat = null) => run("INSERT INTO arcade_log (guild_id, user_id, game, points, won, at, stat) VALUES (?,?,?,?,?,?,?)", String(guild), String(user), game, Math.round(points), won ? 1 : 0, at, stat === null || stat === undefined ? null : Math.round(stat)),
        // the week's best at one game's stat: the single best game ("max") or everything added up ("sum")
        arcadeStatTop: (guild, game, agg, since, until, limit = 10) => all(`SELECT user_id, ${agg === "sum" ? "SUM" : "MAX"}(stat) AS value FROM arcade_log WHERE guild_id = ? AND game = ? AND stat IS NOT NULL AND at >= ? AND at < ? GROUP BY user_id ORDER BY value DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`, String(guild), game, since, until),
        arcadeWinsSince: (guild, since) => all("SELECT user_id, SUM(won) AS wins FROM arcade_log WHERE guild_id = ? AND at >= ? GROUP BY user_id ORDER BY wins DESC", String(guild), since),
        arcadeTopSince: (guild, since, until, limit = 10) => all(`SELECT user_id, SUM(points) AS points, SUM(won) AS wins FROM arcade_log WHERE guild_id = ? AND at >= ? AND at < ? GROUP BY user_id ORDER BY points DESC, wins DESC LIMIT ${Math.max(1, Math.min(500, Math.floor(limit)))}`, String(guild), since, until),
        addArcadePrize: p => Number(run("INSERT INTO arcade_prizes (guild_id, title, enc, rule, target, created_by, created_at, ends_at) VALUES (?,?,?,?,?,?,?,?)", p.guild, p.title, p.enc, p.rule, p.target, p.by, p.at, p.ends ?? null).lastInsertRowid),
        arcadePrizes: (guild, statuses = ["open", "won", "claimed"]) => all(`SELECT * FROM arcade_prizes WHERE guild_id = ? AND status IN (${statuses.map(() => "?").join(",")}) ORDER BY id DESC LIMIT 50`, String(guild), ...statuses),
        arcadePrize: id => get("SELECT * FROM arcade_prizes WHERE id = ?", Number(id)) ?? null,
        openArcadePrizes: () => all("SELECT * FROM arcade_prizes WHERE status = 'open'"),
        awardArcadePrize: (id, user, name, at) => run("UPDATE arcade_prizes SET status = 'won', winner_id = ?, winner_name = ?, won_at = ? WHERE id = ? AND status = 'open'", String(user), String(name ?? "").slice(0, 40), at, Number(id)).changes > 0,
        moveArcadePrize: (id, ends) => run("UPDATE arcade_prizes SET ends_at = ? WHERE id = ?", ends, Number(id)),
        claimArcadePrize: (id, at) => run("UPDATE arcade_prizes SET status = 'claimed', claimed_at = ? WHERE id = ?", at, Number(id)),
        removeArcadePrize: (guild, id) => run("DELETE FROM arcade_prizes WHERE guild_id = ? AND id = ? AND status = 'open'", String(guild), Number(id)).changes > 0,
        wonArcadePrizes: user => all("SELECT * FROM arcade_prizes WHERE winner_id = ? ORDER BY won_at DESC LIMIT 50", String(user))
    };
}

export function createArcadeRewards({ db, vault = null, dm = null, announce = null, playUrl = null, publicUrl = null, guildName = () => null, serverXp = null, now = () => Date.now(), log = () => {} }) {
    const base = publicUrl ? String(publicUrl).replace(/\/$/, "") : null;
    const day = t => new Date(t).toISOString().slice(0, 10);
    const daily = createDaily({ db, now });
    const level = user => { const row = db.arcadeXp(user); const L = levelFromXp(row?.xp ?? 0); return { xp: row?.xp ?? 0, level: L.level, into: L.into, need: L.need, games: row?.games ?? 0, wins: row?.wins ?? 0 }; };

    function tell(prize) {
        if (!dm || !prize.winner_id) return;
        const where = guildName(prize.guild_id);
        const how = GAME_RULES[prize.rule] ? `having the ${GAME_RULES[prize.rule].short}` : prize.rule === "weekly" ? "topping the Game Night Arcade this week" : `reaching ${prize.target} Arcade win${prize.target === 1 ? "" : "s"} first`;
        dm(prize.winner_id, { embeds: [{ color: 0xfbbf24, title: "🏆 You won an Arcade prize!", description: `You won **${prize.title}**${where ? ` in **${where}**` : ""} by ${how}. Nice playing!`,
            fields: [{ name: "Get your prize", value: base ? `Open [your Arcade prizes](${base}/arcade) on the dashboard and press Decrypt. It's only shown to you.` : "Open the dashboard's Arcade page and press Decrypt." }] }],
            ...(base ? { components: [{ type: 1, components: [{ type: 2, style: 5, label: "Open my prize vault", url: `${base}/arcade` }] }] } : {}) }).catch(e => log(`arcade prize DM failed: ${e?.message ?? e}`));
    }
    // A public "we have a winner" post in the server's giveaway channel, saying exactly how they earned it.
    function shout(prize, how) {
        if (!announce || !prize.winner_id) return;
        const user = `<@${prize.winner_id}>`;
        const story = GAME_RULES[prize.rule]
            ? `${user} ${GAME_RULES[prize.rule].story(how?.value ?? 0)}. Every ${({ runner: "Relic Rush race", derby: "Desk Derby run", gp: "Desk Derby GP race", stick: "Stat Stick session", strike: "Voxel Strike match", crypt: "Crypt Crawl run", realm: "Blocklands session" })[prize.rule]} played in this server during the week counted.`
            : prize.rule === "weekly"
            ? `${user} finished the week as the **top scorer in Game Night Arcade**${how?.points ? ` with **${Number(how.points).toLocaleString("en-US")} points**` : ""}. Every game played in this server since the prize went up counted toward it.`
            : `${user} was the **first to win ${prize.target} Arcade game${prize.target === 1 ? "" : "s"}** in this server since this prize went up.`;
        const embed = { color: 0xfbbf24, author: { name: "Game Night Arcade · Prize won" }, title: "🏆 We have a winner!",
            description: `${user} just won **${prize.title}**! 🎉`,
            fields: [
                { name: "🎮 How they won it", value: story, inline: false },
                { name: "🎁 The prize", value: `**${prize.title}**${prize.enc ? "\nThe key went to the winner privately. Only they can reveal it." : ""}`, inline: true },
                { name: "📅 Won", value: `<t:${Math.floor((prize.won_at ?? now()) / 1000)}:R>`, inline: true },
                { name: "Want the next one?", value: "Start **Game Night Arcade** in any voice channel: trivia, poker, pool, Blackjack and more. Every game you play earns XP and counts toward prizes.", inline: false }
            ],
            ...(base ? { thumbnail: { url: `${base}/activity/art/emoji-arcade.png` }, image: { url: `${base}/activity/art/link-arcade.jpg` } } : {}),
            footer: { text: "Prizes are set by this server's managers on the dashboard's Arcade page." } };
        const buttons = [playUrl && { type: 2, style: 5, label: "Play Game Night Arcade", url: playUrl }, base && { type: 2, style: 5, label: "See the prizes", url: `${base}/arcade` }].filter(Boolean);
        Promise.resolve(announce(prize.guild_id, { content: `🏆 Congrats ${user}!`, embeds: [embed], components: buttons.length ? [{ type: 1, components: buttons }] : [], allowed_mentions: { users: [String(prize.winner_id)] } }))
            .catch(e => log(`arcade prize announcement failed: ${e?.message ?? e}`));
    }
    function award(prize, user, name, how = null) {
        if (!db.awardArcadePrize(prize.id, user, name, now())) return null;
        const p = db.arcadePrize(prize.id); tell(p); shout(p, how);
        return { id: p.id, title: p.title, winner: name };
    }

    /** After a game: logs it, gives XP (and server XP where levels are on), and hands out any "wins" prize someone just reached. */
    function onFinish({ guildId, game, ranked }) {
        const out = { players: {}, prizes: [] };
        const people = ranked.filter(p => !p.bot);
        const top = ranked[0]?.score ?? 0;
        const t = now(), today = day(t);
        for (const p of people) {
            const won = top > 0 && p.score === top;
            const before = level(p.id);
            const firstToday = db.arcadeXp(p.id)?.last_day !== today;
            const xp = xpFor({ score: p.score, won, firstToday });
            try {
                db.addArcadeXp(p.id, p.name, xp, won, today);
                // the game's own stat rides along: metres for Relic Rush, eliminations for Voxel Strike
                const stat = game === "runner" || game === "derby" ? p.dist : game === "gp" ? p.wins : game === "fps" || game === "stick" ? p.kills : game === "crypt" ? p.rooms : null; // Blocklands writes its monster kills down live, as they happen
                if (guildId) db.logArcade(guildId, p.id, game, p.score, won, t, Number.isFinite(stat) ? stat : null);
            } catch (e) { log(`arcade xp: ${e.message}`); continue; }
            const after = level(p.id);
            out.players[p.id] = { xp, firstToday, level: after.level, into: after.into, need: after.need, leveled: after.level > before.level };
            try { const d = daily.played(p.id, { game, score: p.score, won, dist: p.dist, kills: p.kills, rooms: p.rooms, wins: p.wins }); if (d) out.players[p.id].daily = d; } catch (e) { log(`arcade daily: ${e.message}`); }
            if (guildId && serverXp) Promise.resolve(serverXp(guildId, p.id, Math.round(xp / 2))).catch(() => {});
        }
        if (guildId) {
            for (const prize of db.arcadePrizes(guildId, ["open"]).filter(x => x.rule === "wins").reverse()) {
                const wins = new Map(db.arcadeWinsSince(guildId, prize.created_at).map(r => [r.user_id, Number(r.wins)]));
                // the player who just reached the mark gets it (the best placed one if two did at once)
                const hit = people.find(p => (wins.get(p.id) ?? 0) >= prize.target);
                if (hit) { const a = award(prize, hit.id, hit.name); if (a) out.prizes.push(a); }
            }
        }
        return out;
    }

    /** Weekly prizes: when the week ends, the top scorer since the prize was posted wins it. Nobody played? It rolls over a week. */
    function tick() {
        const t = now();
        for (const prize of db.openArcadePrizes()) {
            if (!timed(prize.rule) || !prize.ends_at || prize.ends_at > t) continue;
            const gr = GAME_RULES[prize.rule];
            if (gr) {
                const [top] = db.arcadeStatTop(prize.guild_id, gr.game, gr.agg, Math.max(prize.created_at, prize.ends_at - WEEK), prize.ends_at);
                if (!top || !(Number(top.value) > 0)) { db.moveArcadePrize(prize.id, prize.ends_at + WEEK); continue; }
                award(prize, top.user_id, db.arcadeXp(top.user_id)?.name || "a player", { value: top.value });
                continue;
            }
            const [best] = db.arcadeTopSince(prize.guild_id, Math.max(prize.created_at, prize.ends_at - WEEK), prize.ends_at);
            if (!best || !(Number(best.points) > 0)) { db.moveArcadePrize(prize.id, prize.ends_at + WEEK); continue; }
            const name = db.arcadeXp(best.user_id)?.name || "a player";
            award(prize, best.user_id, name, { points: best.points });
        }
    }

    // ---- server managers' prize shelf ----
    function add({ guildId, by, title, key, rule, target }) {
        const name = String(title ?? "").trim().slice(0, 80);
        if (!name) throw new UserError("Say what the prize is, like a game's name.");
        if (!["weekly", "wins", ...Object.keys(GAME_RULES)].includes(rule)) throw new UserError("Pick how the prize is won.");
        const n = rule === "wins" ? Math.round(Number(target)) : 0;
        if (rule === "wins" && !(n >= 1 && n <= 100)) throw new UserError("Pick a number of wins from 1 to 100.");
        const secret = String(key ?? "").trim().slice(0, 500);
        if (secret && !vault) throw new UserError("Keys can't be stored safely here, so leave the key out and hand the prize over yourself.");
        if (db.arcadePrizes(guildId, ["open"]).length >= MAX_PRIZES) throw new UserError(`Up to ${MAX_PRIZES} prizes can be waiting at once.`);
        const t = now();
        return db.addArcadePrize({ guild: guildId, title: name, enc: secret ? vault.encrypt(secret) : null, rule, target: n, by, at: t, ends: timed(rule) ? nextMonday(t) : null });
    }
    // who's ahead right now on a weekly prize (name and how much), so players can see what they're chasing
    function leader(p) {
        if (p.status !== "open" || !timed(p.rule) || !p.ends_at) return null;
        const since = Math.max(p.created_at, p.ends_at - WEEK), gr = GAME_RULES[p.rule];
        const [top] = gr ? db.arcadeStatTop(p.guild_id, gr.game, gr.agg, since, p.ends_at) : db.arcadeTopSince(p.guild_id, since, p.ends_at);
        const v = Number(gr ? top?.value : top?.points); if (!top || !(v > 0)) return null;
        return { name: nameOf(top.user_id), value: v, text: gr ? gr.unit(v) : `${v.toLocaleString("en-US")} points` };
    }
    // a name for anyone on a board, including people who've only ever played Blocklands (it notes theirs as they play)
    const nameOf = id => db.arcadeXp(id)?.name || (db.getMeta ? db.getMeta(`arcade:name:${id}`) : null) || "a player";
    /** The live race for every prize this server has up: the top ten, and where you stand if you're further down. */
    function standings(guildId, me = null) {
        if (!guildId) return [];
        return db.arcadePrizes(guildId, ["open"]).map(p => {
            const gr = GAME_RULES[p.rule], timedRule = timed(p.rule) && p.ends_at;
            let rows;
            if (timedRule) {
                const since = Math.max(p.created_at, p.ends_at - WEEK);
                rows = gr ? db.arcadeStatTop(p.guild_id, gr.game, gr.agg, since, p.ends_at, 100).map(r => ({ id: r.user_id, value: Number(r.value) }))
                    : db.arcadeTopSince(p.guild_id, since, p.ends_at, 100).map(r => ({ id: r.user_id, value: Number(r.points) }));
            } else rows = db.arcadeWinsSince(p.guild_id, p.created_at).map(r => ({ id: r.user_id, value: Number(r.wins) }));
            rows = rows.filter(r => r.value > 0);
            const fmt = v => (gr ? gr.unit(v) : p.rule === "wins" ? `${v} of ${p.target} win${p.target === 1 ? "" : "s"}` : `${v.toLocaleString("en-US")} points`);
            const top = rows.slice(0, 10).map((r, i) => ({ rank: i + 1, name: nameOf(r.id), text: fmt(r.value), value: r.value, me: r.id === me }));
            const at = me ? rows.findIndex(r => r.id === me) : -1;
            const mine = at >= 10 ? { rank: at + 1, name: nameOf(me), text: fmt(rows[at].value), value: rows[at].value, me: true } : null;
            return { id: p.id, title: p.title, rule: p.rule, label: gr?.label ?? (p.rule === "wins" ? `First to ${p.target} win${p.target === 1 ? "" : "s"}` : "Top scorer this week"), game: gr?.game ?? null, endsAt: p.ends_at, top, mine, players: rows.length };
        });
    }
    const shelf = guildId => db.arcadePrizes(guildId).map(p => ({ id: p.id, title: p.title, rule: p.rule, target: p.target, status: p.status, hasKey: Boolean(p.enc), endsAt: p.ends_at, winner: p.winner_name, wonAt: p.won_at, claimedAt: p.claimed_at, leader: leader(p) }));
    const remove = (guildId, id) => { if (!db.removeArcadePrize(guildId, id)) throw new UserError("Only a prize nobody has won yet can be taken down."); };
    /** Prizes this player won, with where they came from. */
    const mine = user => db.wonArcadePrizes(user).map(p => ({ id: p.id, title: p.title, server: guildName(p.guild_id), hasKey: Boolean(p.enc), wonAt: p.won_at, claimed: p.status === "claimed" }));
    /** The winner (and only the winner) sees the key. */
    function reveal(user, id) {
        const p = db.arcadePrize(id);
        if (!p || p.winner_id !== String(user)) throw new UserError("That prize isn't yours.");
        if (p.status !== "claimed") db.claimArcadePrize(p.id, now());
        if (!p.enc) return { title: p.title, key: null, note: "This prize has no code. The server's staff will hand it over, so reach out to them." };
        let key = null; try { key = vault?.decrypt(p.enc) ?? null; } catch { key = null; }
        if (!key) throw new UserError("That key couldn't be opened. Ask the server's staff for it.");
        return { title: p.title, key };
    }
    /** What the Activity shows: this server's open prizes (no keys). */
    const showcase = guildId => (guildId ? db.arcadePrizes(guildId, ["open"]).map(p => ({ title: p.title, rule: p.rule, target: p.target, endsAt: p.ends_at, leader: leader(p) })) : []);

    return { daily: daily.view, onFinish, tick, add, shelf, remove, mine, reveal, showcase, level, standings };
}
