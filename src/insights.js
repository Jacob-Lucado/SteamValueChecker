// Server insights: how a server is doing, for its managers. Messages, voice time, joins and leaves per day, who was active,
// the busiest channels, and the hours people are around, so events can go when people are actually online.
// Only counts are kept (never message text), and everything older than 60 days is dropped.
export const KEEP_DAYS = 60;

export const insightsSchema = `
CREATE TABLE IF NOT EXISTS guild_activity (
    guild_id TEXT NOT NULL,
    day      TEXT NOT NULL,
    joins    INTEGER NOT NULL DEFAULT 0,
    leaves   INTEGER NOT NULL DEFAULT 0,
    messages INTEGER NOT NULL DEFAULT 0,
    voice    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, day)
);
CREATE TABLE IF NOT EXISTS guild_active (
    guild_id   TEXT NOT NULL,
    day        TEXT NOT NULL,
    discord_id TEXT NOT NULL,
    PRIMARY KEY (guild_id, day, discord_id)
);
CREATE TABLE IF NOT EXISTS guild_hours (
    guild_id TEXT NOT NULL,
    day      TEXT NOT NULL,
    hour     INTEGER NOT NULL,
    messages INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, day, hour)
);
CREATE TABLE IF NOT EXISTS guild_channel_day (
    guild_id   TEXT NOT NULL,
    day        TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    messages   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, day, channel_id)
);`;

const dayOf = ms => new Date(ms).toISOString().slice(0, 10);

export function insightsStore({ run, all, get }) {
    const bump = (guildId, day, col, n) => run(`INSERT INTO guild_activity (guild_id, day, ${col}) VALUES (?,?,?) ON CONFLICT(guild_id, day) DO UPDATE SET ${col} = ${col} + excluded.${col}`, guildId, day, n);
    const bumpHour = (guildId, day, hour, n) => run("INSERT INTO guild_hours (guild_id, day, hour, messages) VALUES (?,?,?,?) ON CONFLICT(guild_id, day, hour) DO UPDATE SET messages = messages + excluded.messages", guildId, day, hour, n);
    const bumpChannel = (guildId, day, ch, n) => run("INSERT INTO guild_channel_day (guild_id, day, channel_id, messages) VALUES (?,?,?,?) ON CONFLICT(guild_id, day, channel_id) DO UPDATE SET messages = messages + excluded.messages", guildId, day, ch, n);
    const markActive = (guildId, day, userId) => run("INSERT OR IGNORE INTO guild_active (guild_id, day, discord_id) VALUES (?,?,?)", guildId, day, userId);
    const activityDays = (guildId, from) => all("SELECT * FROM guild_activity WHERE guild_id = ? AND day >= ? ORDER BY day", guildId, from);
    const activeCounts = (guildId, from) => all("SELECT day, COUNT(*) AS n FROM guild_active WHERE guild_id = ? AND day >= ? GROUP BY day", guildId, from);
    const activeBetween = (guildId, from, to) => get("SELECT COUNT(DISTINCT discord_id) AS n FROM guild_active WHERE guild_id = ? AND day >= ? AND day < ?", guildId, from, to).n;
    const hourRows = (guildId, from) => all("SELECT day, hour, messages FROM guild_hours WHERE guild_id = ? AND day >= ?", guildId, from);
    const topChannels = (guildId, from, limit = 8) => all("SELECT channel_id, SUM(messages) AS messages FROM guild_channel_day WHERE guild_id = ? AND day >= ? GROUP BY channel_id ORDER BY messages DESC LIMIT ?", guildId, from, limit);
    /** Members active in the 30 days before `from` who haven't been seen since: the people drifting away. */
    const drifted = (guildId, from, before) => get(`SELECT COUNT(DISTINCT a.discord_id) AS n FROM guild_active a WHERE a.guild_id = ? AND a.day >= ? AND a.day < ?
        AND NOT EXISTS (SELECT 1 FROM guild_active b WHERE b.guild_id = a.guild_id AND b.discord_id = a.discord_id AND b.day >= ?)`, guildId, before, from, from).n;
    function pruneInsights(today) {
        const cut = dayOf(Date.parse(today) - KEEP_DAYS * 86400_000);
        for (const t of ["guild_activity", "guild_active", "guild_hours", "guild_channel_day"]) run(`DELETE FROM ${t} WHERE day < ?`, cut);
    }
    const forgetInsightsUser = userId => run("DELETE FROM guild_active WHERE discord_id = ?", userId);
    return { bumpActivity: bump, bumpHour, bumpChannel, markActive, activityDays, activeCounts, activeBetween, hourRows, topChannels, drifted, pruneInsights, forgetInsightsUser };
}

/** Collects counts in memory and writes them once a minute, so a busy server doesn't mean a database write per message. */
export function createInsights({ db, now = () => Date.now() }) {
    let pend = new Map();
    const slot = (g, d) => { const k = g + "|" + d; let s = pend.get(k); if (!s) { s = { g, d, joins: 0, leaves: 0, messages: 0, voice: 0, hours: new Map(), chans: new Map(), users: new Set() }; pend.set(k, s); } return s; };
    const onMessage = (guildId, channelId, userId) => {
        const t = now(), s = slot(guildId, dayOf(t)), hr = new Date(t).getUTCHours();
        s.messages++; s.hours.set(hr, (s.hours.get(hr) ?? 0) + 1); s.chans.set(channelId, (s.chans.get(channelId) ?? 0) + 1); s.users.add(userId);
    };
    const onJoin = guildId => { slot(guildId, dayOf(now())).joins++; };
    const onLeave = guildId => { slot(guildId, dayOf(now())).leaves++; };
    const onVoice = (guildId, userIds) => { const s = slot(guildId, dayOf(now())); s.voice += userIds.length; for (const u of userIds) s.users.add(u); };
    function flush() {
        const batch = pend; pend = new Map();
        for (const s of batch.values()) {
            for (const c of ["joins", "leaves", "messages", "voice"]) if (s[c]) db.bumpActivity(s.g, s.d, c, s[c]);
            for (const [h, n] of s.hours) db.bumpHour(s.g, s.d, h, n);
            for (const [c, n] of s.chans) db.bumpChannel(s.g, s.d, c, n);
            for (const u of s.users) db.markActive(s.g, s.d, u);
        }
        return batch.size;
    }
    /** Everything the Insights page draws, for the last `days` days, compared with the days before that. */
    function report(guildId, days = 30) {
        flush();
        const t = now(), today = dayOf(t), from = dayOf(t - (days - 1) * 86400_000), prevFrom = dayOf(t - (2 * days - 1) * 86400_000);
        const rows = new Map(db.activityDays(guildId, prevFrom).map(r => [r.day, r]));
        const act = new Map(db.activeCounts(guildId, prevFrom).map(r => [r.day, r.n]));
        const series = [];
        for (let i = days - 1; i >= 0; i--) { const d = dayOf(t - i * 86400_000), r = rows.get(d) ?? {}; series.push({ day: d, joins: r.joins ?? 0, leaves: r.leaves ?? 0, messages: r.messages ?? 0, voice: r.voice ?? 0, active: act.get(d) ?? 0 }); }
        const sum = (list, k) => list.reduce((a, r) => a + (r[k] ?? 0), 0);
        const prev = [...rows.values()].filter(r => r.day >= prevFrom && r.day < from);
        const totals = { messages: sum(series, "messages"), voice: sum(series, "voice"), joins: sum(series, "joins"), leaves: sum(series, "leaves"), active: db.activeBetween(guildId, from, dayOf(t + 86400_000)) };
        const before = { messages: sum(prev, "messages"), voice: sum(prev, "voice"), joins: sum(prev, "joins"), leaves: sum(prev, "leaves"), active: db.activeBetween(guildId, prevFrom, from) };
        const tracking = series.some(r => r.messages || r.voice || r.joins || r.leaves) || prev.length > 0;
        return { days, today, series, totals, before, hours: db.hourRows(guildId, dayOf(t - 27 * 86400_000)), channels: db.topChannels(guildId, from), drifted: db.drifted(guildId, from, prevFrom), tracking };
    }
    return { onMessage, onJoin, onLeave, onVoice, flush, report };
}

/** The hours (in a time zone offset, minutes east of UTC) that are busiest, as [{ dow, hour, messages }] best first. */
export function bestTimes(hourRows, offsetMin = 0, top = 3) {
    const grid = new Map();
    for (const r of hourRows) {
        const at = Date.parse(r.day + "T00:00:00Z") + r.hour * 3600_000 + offsetMin * 60_000, d = new Date(at);
        const k = d.getUTCDay() * 24 + d.getUTCHours();
        grid.set(k, (grid.get(k) ?? 0) + r.messages);
    }
    return [...grid].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, n]) => ({ dow: Math.floor(k / 24), hour: k % 24, messages: n }));
}
