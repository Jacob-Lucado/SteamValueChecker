// Server move: a button in the old server that brings people to the new one in one click, with their permission (Discord's "Join servers for you").
import { randomBytes } from "node:crypto";
import { HttpError } from "./http.js";
import { DiscordApiError } from "./discord.js";

export function createMoveRoutes({ db, rest, session, isManager, origin, now = Date.now, log = () => {} }) {
    const get = token => { try { return JSON.parse(db.getMeta(`move:${token}`) ?? "null"); } catch { return null; } };
    const managed = (s, id, what) => {
        const g = s.guilds.find(x => x.id === String(id ?? ""));
        if (!g || !isManager(g)) throw new HttpError(403, `You need the Manage Server permission in ${what}.`);
        return g;
    };

    /** After they said yes on Discord: add them to the new server (with the welcome role), and count it. */
    async function finish(token, userId, accessToken) {
        const m = get(token);
        if (!m) return null;
        try {
            await rest.addMember(m.to, userId, accessToken, m.role ? [m.role] : []);
            if (m.role) await rest.addRole(m.to, userId, m.role).catch(() => {}); // already a member: the role still gets added
            db.bumpMeta?.(`movecount:${token}`);
            return { to: m.to, ok: true };
        } catch (err) {
            log(`Server move failed (${err.status ?? err.name})`, "warn");
            return { to: m.to, ok: false };
        }
    }

    return {
        get, finish,
        routes: {
            "GET /api/move/roles": async (req, _b, url) => {
                const s = session(req);
                const g = managed(s, url.searchParams.get("guild"), "that server");
                try { return { roles: (await rest.listRoles(g.id)).filter(r => r.name !== "@everyone" && !r.managed).map(r => ({ id: r.id, name: r.name })) }; }
                catch { throw new HttpError(400, "The bot isn't in that server yet. Invite it there first."); }
            },
            "GET /api/move/list": async (req, _b, url) => {
                const s = session(req);
                const g = managed(s, url.searchParams.get("guild"), "that server");
                const list = (db.listMetaPrefix?.("move:") ?? []).map(r => { try { return { token: r.key.slice(5), ...JSON.parse(r.value) }; } catch { return null; } })
                    .filter(m => m && m.from === g.id).map(m => ({ toName: m.toName, at: m.at, moved: Number(db.getMeta(`movecount:${m.token}`) ?? 0), url: `${origin}/move/${m.token}` }));
                return { moves: list.sort((a, b) => b.at - a.at) };
            },
            "POST /api/move/post": async (req, body) => {
                const s = session(req);
                const from = managed(s, body.from, "the old server"), to = managed(s, body.to, "the new server");
                if (from.id === to.id) throw new HttpError(400, "Pick two different servers.");
                const channels = await rest.listChannels(from.id).catch(() => { throw new HttpError(400, "The bot isn't in the old server. Invite it there first."); });
                const ch = channels.find(c => c.id === String(body.channel ?? ""));
                if (!ch) throw new HttpError(400, "Pick a channel in the old server.");
                await rest.listRoles(to.id).catch(() => { throw new HttpError(400, "The bot needs to be in the new server too, so it can add people."); });
                const token = randomBytes(9).toString("base64url");
                const role = /^\d{5,25}$/.test(String(body.role ?? "")) ? String(body.role) : null;
                db.setMeta(`move:${token}`, JSON.stringify({ from: from.id, to: to.id, toName: to.name, role, by: s.userId, at: now() }));
                const msg = String(body.message ?? "").trim().slice(0, 1500) || `We're moving to **${to.name}**. Press the button and you'll be in, no invite link needed. Discord asks you once to let us add you.`;
                try {
                    await rest.sendMessage(ch.id, {
                        embeds: [{ color: 0x4da3ff, title: `🚚  We're moving to ${to.name}`, description: msg, thumbnail: to.icon ? { url: `https://cdn.discordapp.com/icons/${to.id}/${to.icon}.png?size=256` } : undefined,
                            footer: { text: "One click. You keep your Discord account, nothing else changes." } }],
                        components: [{ type: 1, components: [{ type: 2, style: 5, label: `Move me to ${to.name}`.slice(0, 80), url: `${origin}/move/${token}`, emoji: { name: "➡️" } }] }]
                    });
                } catch (err) {
                    db.setMeta(`move:${token}`, "null");
                    if (err instanceof DiscordApiError && err.status === 403) throw new HttpError(400, "The bot can't post in that channel. Give it Send Messages there.");
                    throw err;
                }
                return { url: `${origin}/move/${token}` };
            }
        }
    };
}
