// Tournaments: the tables and queries. The bracket maths is in tourney.js, the Discord side in tourneysvc.js.

export const tourneySchema = `
CREATE TABLE IF NOT EXISTS tournaments (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id    TEXT NOT NULL,
    channel_id  TEXT NOT NULL,
    message_id  TEXT,
    host_id     TEXT NOT NULL,
    title       TEXT NOT NULL,
    game        TEXT,
    format      TEXT NOT NULL DEFAULT 'single',
    max_players INTEGER NOT NULL DEFAULT 16,
    prize       TEXT,
    status      TEXT NOT NULL DEFAULT 'signup',
    winner_id   TEXT,
    created_at  INTEGER NOT NULL,
    started_at  INTEGER,
    ended_at    INTEGER
);
CREATE INDEX IF NOT EXISTS tournaments_guild ON tournaments(guild_id, status);
CREATE TABLE IF NOT EXISTS tourney_players (
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    discord_id    TEXT NOT NULL,
    name          TEXT NOT NULL,
    seed          INTEGER,
    joined_at     INTEGER NOT NULL,
    PRIMARY KEY (tournament_id, discord_id)
);
CREATE TABLE IF NOT EXISTS tourney_matches (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round         INTEGER NOT NULL,
    pos           INTEGER NOT NULL,
    p1            TEXT,
    p2            TEXT,
    s1            INTEGER,
    s2            INTEGER,
    winner        TEXT,
    status        TEXT NOT NULL DEFAULT 'waiting',
    report_by     TEXT,
    report_s1     INTEGER,
    report_s2     INTEGER,
    message_id    TEXT,
    finished_at   INTEGER,
    UNIQUE (tournament_id, round, pos)
);`;

export function tourneyStore({ run, get, all, clean, now }) {
    const getTourney = id => clean(get("SELECT * FROM tournaments WHERE id = ?", Number(id)));
    const createTourney = t => getTourney(run(
        "INSERT INTO tournaments (guild_id, channel_id, host_id, title, game, format, max_players, prize, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        t.guild_id, t.channel_id, t.host_id, t.title, t.game ?? null, t.format, t.max_players, t.prize ?? null, now()).lastInsertRowid);
    const setTourneyMessage = (id, messageId) => run("UPDATE tournaments SET message_id = ? WHERE id = ?", messageId, id);
    const setTourneyStatus = (id, status, extra = {}) => run("UPDATE tournaments SET status = ?, winner_id = COALESCE(?, winner_id), started_at = COALESCE(?, started_at), ended_at = COALESCE(?, ended_at) WHERE id = ?",
        status, extra.winner_id ?? null, extra.started_at ?? null, extra.ended_at ?? null, id);
    const listTourneys = (guildId, limit = 20) => all("SELECT * FROM tournaments WHERE guild_id = ? ORDER BY CASE status WHEN 'running' THEN 0 WHEN 'signup' THEN 1 ELSE 2 END, id DESC LIMIT ?", guildId, limit).map(clean);
    const countOpenTourneys = guildId => get("SELECT COUNT(*) AS n FROM tournaments WHERE guild_id = ? AND status IN ('signup','running')", guildId).n;

    const tourneyPlayers = id => all("SELECT * FROM tourney_players WHERE tournament_id = ? ORDER BY COALESCE(seed, 9999), joined_at", id).map(clean);
    const addTourneyPlayer = (id, userId, name) => run("INSERT OR IGNORE INTO tourney_players (tournament_id, discord_id, name, joined_at) VALUES (?,?,?,?)", id, userId, String(name).slice(0, 40), now()).changes > 0;
    const removeTourneyPlayer = (id, userId) => run("DELETE FROM tourney_players WHERE tournament_id = ? AND discord_id = ?", id, userId).changes > 0;
    const setSeed = (id, userId, seed) => run("UPDATE tourney_players SET seed = ? WHERE tournament_id = ? AND discord_id = ?", seed, id, userId);

    const addMatch = (id, m) => run("INSERT INTO tourney_matches (tournament_id, round, pos, p1, p2) VALUES (?,?,?,?,?)", id, m.round, m.pos, m.p1 ?? null, m.p2 ?? null).lastInsertRowid;
    const tourneyMatches = id => all("SELECT * FROM tourney_matches WHERE tournament_id = ? ORDER BY round, pos", id).map(clean);
    const getMatch = id => clean(get("SELECT * FROM tourney_matches WHERE id = ?", Number(id)));
    const matchAt = (id, round, pos) => clean(get("SELECT * FROM tourney_matches WHERE tournament_id = ? AND round = ? AND pos = ?", id, round, pos));
    const setMatchSlot = (matchId, slot, userId) => run(`UPDATE tourney_matches SET ${slot === "p2" ? "p2" : "p1"} = ? WHERE id = ?`, userId, matchId);
    const setMatchStatus = (matchId, status) => run("UPDATE tourney_matches SET status = ? WHERE id = ?", status, matchId);
    const setMatchMessage = (matchId, messageId) => run("UPDATE tourney_matches SET message_id = ? WHERE id = ?", messageId, matchId);
    const reportMatch = (matchId, by, s1, s2) => run("UPDATE tourney_matches SET report_by = ?, report_s1 = ?, report_s2 = ? WHERE id = ?", by, s1, s2, matchId);
    const clearReport = matchId => run("UPDATE tourney_matches SET report_by = NULL, report_s1 = NULL, report_s2 = NULL WHERE id = ?", matchId);
    const finishMatch = (matchId, s1, s2, winner) => run("UPDATE tourney_matches SET s1 = ?, s2 = ?, winner = ?, status = 'done', finished_at = ?, report_by = NULL, report_s1 = NULL, report_s2 = NULL WHERE id = ?", s1, s2, winner, now(), matchId);
    /** Open matches someone is in across a server, for "your next match". */
    const openMatchesFor = (guildId, userId) => all(`SELECT m.*, t.title, t.channel_id FROM tourney_matches m JOIN tournaments t ON t.id = m.tournament_id
        WHERE t.guild_id = ? AND t.status = 'running' AND m.status = 'ready' AND (m.p1 = ? OR m.p2 = ?)`, guildId, userId, userId).map(clean);

    /** Someone asked to be forgotten: they leave sign-ups, keep a placeholder name in finished brackets. */
    function forgetTourneyUser(userId) {
        run("DELETE FROM tourney_players WHERE discord_id = ? AND tournament_id IN (SELECT id FROM tournaments WHERE status = 'signup')", userId);
        run("UPDATE tourney_players SET name = 'Former member' WHERE discord_id = ?", userId);
    }
    return { getTourney, createTourney, setTourneyMessage, setTourneyStatus, listTourneys, countOpenTourneys, tourneyPlayers, addTourneyPlayer, removeTourneyPlayer, setSeed,
        addMatch, tourneyMatches, getMatch, matchAt, setMatchSlot, setMatchStatus, setMatchMessage, reportMatch, clearReport, finishMatch, openMatchesFor, forgetTourneyUser };
}
