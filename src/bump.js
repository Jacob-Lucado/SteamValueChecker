// Bumps: any member can push their server back to the top of the community directory once an hour, from Discord
// (/server bump) or from the Communities page. The bot says in the channel when the next bump is ready, with a button.
import { UserError } from "./errors.js";

export const BUMP_EVERY = 3600_000;
export const BUMP_FRESH = 6 * 3600_000; // how long a bump keeps a server near the top of the directory
export const BUMP_GO = "bump_go";

export const bumpSchema = `
CREATE TABLE IF NOT EXISTS guild_bumps (
    guild_id   TEXT PRIMARY KEY,
    bumped_at  INTEGER NOT NULL,
    bumped_by  TEXT,
    channel_id TEXT,
    total      INTEGER NOT NULL DEFAULT 0,
    reminded   INTEGER NOT NULL DEFAULT 0
);`;

export function bumpStore({ run, get, all }) {
    const getBump = guildId => get("SELECT * FROM guild_bumps WHERE guild_id = ?", guildId) ?? null;
    const setBump = (guildId, userId, channelId, at) => run(`INSERT INTO guild_bumps (guild_id, bumped_at, bumped_by, channel_id, total, reminded) VALUES (?,?,?,?,1,0)
        ON CONFLICT(guild_id) DO UPDATE SET bumped_at = excluded.bumped_at, bumped_by = excluded.bumped_by, channel_id = COALESCE(excluded.channel_id, guild_bumps.channel_id),
        total = guild_bumps.total + 1, reminded = 0`, guildId, at, userId, channelId ?? null);
    const bumpsFor = ids => new Map((ids.length ? all(`SELECT guild_id, bumped_at, total FROM guild_bumps WHERE guild_id IN (${ids.map(() => "?").join(",")})`, ...ids) : []).map(r => [r.guild_id, r]));
    const dueBumpReminders = cutoff => all("SELECT * FROM guild_bumps WHERE reminded = 0 AND channel_id IS NOT NULL AND bumped_at <= ? LIMIT 50", cutoff);
    const markBumpReminded = guildId => run("UPDATE guild_bumps SET reminded = 1 WHERE guild_id = ?", guildId);
    const forgetBumpUser = userId => run("UPDATE guild_bumps SET bumped_by = NULL WHERE bumped_by = ?", userId);
    return { getBump, setBump, bumpsFor, dueBumpReminders, markBumpReminded, forgetBumpUser };
}

const minutes = ms => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m === 1 ? "a minute" : `${m} minutes`; };

/**
 * isListed(guildId): whether the server shows in the directory. reward(guildId, userId): shop points given, or 0.
 * post(channelId, payload): sends a message. guildName(guildId): its name, for the reminder.
 */
export function createBump({ db, isListed, reward = () => 0, post = null, guildName = () => null, publicUrl = null, now = () => Date.now(), log = () => {} }) {
    /** When a server can be bumped next, or 0 if it can be now. */
    const nextAt = guildId => { const b = db.getBump(guildId); return b && now() - b.bumped_at < BUMP_EVERY ? b.bumped_at + BUMP_EVERY : 0; };

    function bump(guildId, userId, channelId = null) {
        if (!isListed(guildId)) throw new UserError("This server isn't in the community directory, so there's nothing to bump. A manager can list it on the Communities page of the dashboard.");
        const wait = nextAt(guildId);
        if (wait) throw new UserError(`This server was bumped recently. Anyone can bump it again in ${minutes(wait - now())}.`);
        const at = now();
        db.setBump(guildId, userId, channelId, at);
        const points = reward(guildId, userId) || 0;
        return { at, nextAt: at + BUMP_EVERY, points, total: db.getBump(guildId).total };
    }

    /** The card in the channel after a bump. */
    function bumpedCard({ server, userId, points, total, nextAt: next }) {
        const dir = publicUrl ? `[community directory](${publicUrl}/communities)` : "community directory";
        return { embeds: [{
            color: 0x8b5cf6, title: "🚀 Bumped to the top",
            description: `**${server}** is at the top of the ${dir}, where gamers browse for new servers to join.`,
            fields: [
                { name: "Bumped by", value: `<@${userId}>`, inline: true },
                { name: "Total bumps", value: total.toLocaleString("en-US"), inline: true },
                ...(points ? [{ name: "Reward", value: `+${points} shop points`, inline: true }] : []),
                { name: "Next bump", value: `<t:${Math.floor(next / 1000)}:R>`, inline: true }
            ],
            footer: { text: "I'll say here when it's ready again." }
        }], allowedMentions: { parse: [] } };
    }

    /** Posts "ready to bump" in the channel of the last bump, once per bump. */
    async function remind() {
        if (!post) return 0;
        let sent = 0;
        for (const b of db.dueBumpReminders(now() - BUMP_EVERY)) {
            db.markBumpReminded(b.guild_id);
            if (!isListed(b.guild_id)) continue;
            const name = guildName(b.guild_id) ?? "this server";
            await post(b.channel_id, { embeds: [{ color: 0x3ddc97, title: "⏰ Ready to bump", description: `Anyone can bump **${name}** back to the top of the community directory now.` }],
                components: [{ type: 1, components: [{ type: 2, style: 1, label: "Bump now", emoji: { name: "🚀" }, custom_id: BUMP_GO }] }] })
                .then(() => sent++).catch(e => log(`reminder for ${b.guild_id}: ${e.message}`));
        }
        return sent;
    }
    return { bump, nextAt, bumpedCard, remind };
}
