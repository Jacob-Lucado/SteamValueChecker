// Points from the music bot's crowd games, for each server.
export const crowdSchema = `
CREATE TABLE IF NOT EXISTS crowd_points (
    guild_id TEXT NOT NULL,
    user_id  TEXT NOT NULL,
    quiz     INTEGER NOT NULL DEFAULT 0,
    damage   INTEGER NOT NULL DEFAULT 0,
    wins     INTEGER NOT NULL DEFAULT 0,
    at       INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id)
);
`;
export function crowdStore({ run, all, now }) {
    return {
        addCrowd(guildId, userId, { quiz = 0, damage = 0, wins = 0 }) {
            run("INSERT INTO crowd_points (guild_id, user_id, quiz, damage, wins, at) VALUES (?,?,?,?,?,?) ON CONFLICT(guild_id, user_id) DO UPDATE SET quiz = quiz + excluded.quiz, damage = damage + excluded.damage, wins = wins + excluded.wins, at = excluded.at",
                String(guildId), String(userId), quiz, damage, wins, now());
        },
        /** The best players: quiz points count most, then games won and boss damage. */
        topCrowd: (guildId, n = 10) => all("SELECT user_id, quiz, damage, wins FROM crowd_points WHERE guild_id = ? ORDER BY quiz * 10 + wins * 50 + damage DESC LIMIT ?", String(guildId), n),
        crowdOf: userId => all("SELECT guild_id, quiz, damage, wins FROM crowd_points WHERE user_id = ?", String(userId)),
        forgetCrowd: userId => run("DELETE FROM crowd_points WHERE user_id = ?", String(userId))
    };
}
