// Play together: looking for group, the calendar, game night, Santa, trivia and co-op.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { HttpError } from "./http.js";
import { KINDS, calendarEntries } from "../calendar.js";
import { roster, slotsOf } from "../eventrsvp.js";
import { UserError } from "../errors.js";
import { compareLibraries } from "../compare.js";
import { createEvent, drawEvent, endEvent, eventEmbed, joinEvent, leaveEvent, myAssignment, revealEmbed } from "../santa.js";
import { gameNight } from "../gamenight.js";
import { whoIsPlaying } from "../nowplaying.js";

import { GAMES as ARCADE_GAMES } from "../arcade.js";

export function createPlayRoutes(ctx) {
    const { arcadeRewards = null, guildList, softSession, botGuilds, calendar, cooldown, db, dm, guildFor, hilo, isManager, isOwner, itad, lfg, pact, pledge, managerGuild, now, nowPlaying, origin, rest, session, trivia, userRow } = ctx;
    /** An event's sign-ups for the Calendar page: counts per role and what the viewer picked. Names stay in Discord. */
    const signupOf = (eventId, userId) => {
        const ev = db.getCalEvent(eventId);
        if (!ev?.rsvp) return null;
        const rows = db.listRsvps(ev.id), r = roster(ev, rows), me = rows.find(x => x.discord_id === userId) ?? null;
        return { slots: slotsOf(ev).map(x => ({ name: x.name, max: x.max, count: r.slots.find(y => y.name === x.name)?.people.length ?? 0 })), going: r.going.length, cap: r.cap, maybe: r.maybe.length, wait: r.wait.length, mine: me ? { status: me.status, slot: me.slot } : null };
    };
    return {
        // Game night on the dashboard: pick opted-in members of a server and see what they can play and buy together.
        "GET /api/gamenight/members": async (req, _b, url) => {
            const s = session(req); const g = guildFor(s, url.searchParams.get("guild"));
            const ids = db.sharingMembers(g.id).slice(0, 60);
            return { members: await Promise.all(ids.map(async id => ({ id, name: (await rest.memberName(g.id, id)) || "Member " + id.slice(-4) }))) };
        },
        "GET /api/santa": async (req, _b, url) => {
            const s = session(req), g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const ev = db.getSanta(g.id), canManage = isManager(g) || isOwner(s);
            const channels = canManage ? (await rest.listChannels(g.id).catch(() => [])).filter(c => c.type === undefined || c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name })) : [];
            if (!ev) return { event: null, canManage, channels };
            const entries = db.santaEntries(ev.id);
            const people = await Promise.all(entries.map(async e => ({ userId: e.user_id, name: (await rest.memberName(g.id, e.user_id).catch(() => null)) || "Member " + String(e.user_id).slice(-4) })));
            const mine = db.santaEntry(ev.id, s.userId);
            return { event: { id: ev.id, title: ev.title, budget: ev.budget, currency: ev.currency, status: ev.status, channel: ev.channel_id }, people, joined: Boolean(mine), drawn: Boolean(mine?.giftee_id), canManage, channels };
        },
        "POST /api/santa": async (req, body) => {
            const s = session(req), g = guildFor(s, String(body.guild_id ?? ""));
            const manager = isManager(g) || isOwner(s);
            const nameOf = async id => (await rest.memberName(g.id, id).catch(() => null)) || `<@${id}>`;
            const fail = e => { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; };
            try {
                switch (body.action) {
                    case "join": return { ok: true, joined: joinEvent(db, g.id, s.userId).joined };
                    case "leave": return { ok: true, left: leaveEvent(db, g.id, s.userId).left };
                    case "ideas": {
                        const dm_ = await myAssignment({ db, itad, guildId: g.id, userId: s.userId, nameOf, guildName: g.name });
                        return { ok: true, text: dm_.embeds[0].description, title: dm_.embeds[0].title };
                    }
                }
                if (!manager) throw new HttpError(403, "You need the Manage Server permission for that.");
                if (body.action === "create") {
                    const channelId = String(body.channel_id ?? "");
                    if (channelId && !(await rest.listChannels(g.id).catch(() => [])).some(c => c.id === channelId)) throw new HttpError(400, "That channel isn't in this server.");
                    const ev = createEvent(db, { guildId: g.id, channelId: channelId || null, title: body.title, budget: body.budget, region: userRow(s).region || "US", by: s.userId });
                    if (channelId) await rest.sendMessage(channelId, { embeds: [eventEmbed(ev, [], { guildName: g.name })], allowed_mentions: { parse: [] } }).catch(() => {});
                    return { ok: true };
                }
                if (body.action === "draw") {
                    if (!dm) throw new HttpError(400, "Sending messages isn't available here.");
                    const r = await drawEvent({ db, itad, sendDm: (id, p) => dm(id, p), nameOf, guildName: g.name, guildId: g.id });
                    return { ok: true, count: r.count, failed: r.failed.length };
                }
                if (body.action === "reveal") {
                    const { event, entries } = endEvent(db, g.id);
                    if (event.channel_id) await rest.sendMessage(event.channel_id, { embeds: [revealEmbed(event, entries)], allowed_mentions: { parse: [] } }).catch(() => {});
                    return { ok: true };
                }
            } catch (e) { fail(e); }
            throw new HttpError(400, "Unknown action.");
        },
        "GET /api/trivia": async (req, _b, url) => {
            const s = session(req), g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const canManage = isManager(g) || isOwner(s);
            const channels = canManage ? (await rest.listChannels(g.id).catch(() => [])).filter(c => c.type === undefined || c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name })) : [];
            const hiloTop = await Promise.all(db.hiloTop(g.id, 5).map(async r => ({ name: (await rest.memberName(g.id, r.user_id).catch(() => null)) || "Member " + String(r.user_id).slice(-4), best: r.best })));
            const hiloInfo = { available: Boolean(hilo), top: hiloTop, mine: db.hiloBest(g.id, s.userId) };
            if (!trivia) return { enabled: false, canManage, channels, active: null, top: [], hilo: hiloInfo };
            const top = await Promise.all(trivia.top(g.id, 10).map(async r => ({ userId: r.user_id, name: (await rest.memberName(g.id, r.user_id).catch(() => null)) || "Member " + String(r.user_id).slice(-4), points: r.points, correct: r.correct, wins: r.wins })));
            return { enabled: true, canManage, channels, active: trivia.active(g.id), top, mine: db.triviaRank(g.id, s.userId), hilo: hiloInfo };
        },
        // Game Night Arcade (the voice channel Activity): its games and this server's leaderboard.
        "GET /api/arcade": async (req, _b, url) => {
            const s = session(req), g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const canManage = isManager(g) || isOwner(s);
            return { games: ARCADE_GAMES, top: (db.arcadeTop?.(g.id, 10) ?? []).map(r => ({ name: r.name || "Player", wins: r.wins, points: r.points, games: r.games })),
                level: arcadeRewards ? arcadeRewards.level(s.userId) : null, mine: arcadeRewards ? arcadeRewards.mine(s.userId) : [],
                canManage, prizes: arcadeRewards ? (canManage ? arcadeRewards.shelf(g.id) : arcadeRewards.showcase(g.id)) : [] };
        },
        // Managers fill the Arcade prize shelf: a title, an optional key (encrypted) and how it's won.
        "POST /api/arcade/prizes": async (req, body) => {
            const s = session(req), g = managerGuild(s, String(body.guild_id ?? ""));
            if (!arcadeRewards) throw new HttpError(400, "Arcade prizes aren't available here.");
            if (body.remove) { arcadeRewards.remove(g.id, Number(body.remove)); return { prizes: arcadeRewards.shelf(g.id) }; }
            cooldown(s.userId, "arcadeprize");
            arcadeRewards.add({ guildId: g.id, by: s.userId, title: body.title, key: body.key, rule: String(body.rule ?? ""), target: body.target });
            return { prizes: arcadeRewards.shelf(g.id) };
        },
        // The winner reveals their prize's key. Nobody else can.
        "POST /api/arcade/reveal": async (req, body) => {
            const s = session(req);
            if (!arcadeRewards) throw new HttpError(400, "Arcade prizes aren't available here.");
            return arcadeRewards.reveal(s.userId, Number(body.id));
        },
        // Higher or lower. No token starts a round; a token and "h" or "l" answers it. Streaks count for the chosen server.
        "POST /api/hilo": async (req, body) => {
            const s = session(req), g = guildFor(s, String(body.guild_id ?? ""));
            if (!hilo) throw new HttpError(400, "Higher or lower isn't available right now.");
            try { return await hilo.webStep({ guildId: g.id, userId: s.userId, token: body.token, dir: body.dir }); }
            catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; }
        },
        "POST /api/trivia": async (req, body) => {
            const s = session(req), g = guildFor(s, String(body.guild_id ?? ""));
            if (!(isManager(g) || isOwner(s))) throw new HttpError(403, "You need the Manage Server permission to run trivia.");
            if (!trivia) throw new HttpError(400, "Trivia isn't available right now.");
            try {
                if (body.action === "start") {
                    const channelId = String(body.channel_id ?? "");
                    if (!(await rest.listChannels(g.id).catch(() => [])).some(c => c.id === channelId)) throw new HttpError(400, "Pick a channel in this server.");
                    const r = await trivia.start({ guildId: g.id, channelId, rounds: body.rounds, by: s.userId });
                    return { ok: true, rounds: r.rounds };
                }
                if (body.action === "stop") { trivia.stop(g.id); return { ok: true }; }
            } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; }
            throw new HttpError(400, "Unknown action.");
        },
        "GET /api/nowplaying": async (req, _b, url) => {
            // Same rules as /together nowplaying: members who turned it on (/alerts nowplaying) and share their library.
            const s = session(req);
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            if (!nowPlaying?.enabled) return { enabled: false, games: [], watching: 0 };
            const r = await whoIsPlaying(db, nowPlaying, g.id);
            const games = await Promise.all(r.games.map(async x => ({ appid: x.appid, game: x.game, players: await Promise.all(x.players.map(async p => ({ userId: p.userId, name: (await rest.memberName(g.id, p.userId).catch(() => null)) || p.name || "Member " + String(p.userId).slice(-4) }))) })));
            return { enabled: true, games, watching: r.watching };
        },
        "GET /api/compare": async (req, _b, url) => {
            // Same rules as /together compare: a friend in one of your servers who turned on sharing (/alerts share).
            const s = session(req);
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const them = String(url.searchParams.get("user") ?? "");
            if (them === s.userId) throw new HttpError(400, "Pick someone else.");
            if (!db.sharingMembers(g.id).includes(them)) throw new HttpError(403, "That member has not opted in with /alerts share.");
            const r = compareLibraries(db, s.userId, them);
            const name = (await rest.memberName(g.id, them).catch(() => null)) || "Member " + them.slice(-4);
            return { name, ...r, shared: r.shared.slice(0, 300), onlyA: r.onlyA.slice(0, 300), onlyB: r.onlyB.slice(0, 300) };
        },
        "GET /api/lfg": async (req, _b, url) => {
            const s = session(req);
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const posts = db.listOpenLfg(g.id);
            const ids = [...new Set(posts.flatMap(p => [p.creator_id, ...db.lfgMembers(p.id)]))].slice(0, 40);
            const names = Object.fromEntries(await Promise.all(ids.map(async id => [id, (await rest.memberName(g.id, id).catch(() => null)) || "Member " + id.slice(-4)])));
            return { me: s.userId, manageable: isManager(g), networkChannel: db.getCommunity(g.id).lfg_network_channel ?? null, posts: posts.map(p => {
                const members = db.lfgMembers(p.id);
                return { id: p.id, network: Boolean(p.network), game: p.game, starts_at: p.starts_at, slots: p.slots, note: p.note, host: names[p.creator_id] ?? p.creator_id, members: members.map(m => names[m] ?? "Member " + m.slice(-4)),
                    joined: members.includes(s.userId), canClose: p.creator_id === s.userId || isManager(g), url: p.message_id ? `https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id}` : null };
            }) };
        },
        "POST /api/lfg": async (req, body) => {
            const s = session(req);
            if (!lfg) throw new HttpError(503, "Looking for group is not available.");
            const g = managerGuild(s, String(body.guild_id));
            let channels;
            try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
            const channelId = String(body.channel_id ?? "");
            if (!channels.some(c => c.id === channelId)) throw new HttpError(400, "Pick one of the server's text channels.");
            const startsAt = Number(body.starts_at);
            const { post, eventError, shared } = await lfg.create({ guildId: g.id, channelId, creatorId: s.userId, game: body.game, startsAt, slots: body.slots, note: body.note, event: body.event === true, network: body.network === true });
            return { id: post.id, eventError, shared };
        },
        "POST /api/lfg/network": async (req, body) => {
            const s = session(req);
            const g = managerGuild(s, String(body.guild_id));
            const channelId = body.channel_id ? String(body.channel_id) : null;
            if (channelId) {
                let channels;
                try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
                if (!channels.some(c => c.id === channelId)) throw new HttpError(400, "Pick one of the server's text channels.");
            }
            db.setCommunity(g.id, { lfg_network_channel: channelId });
            return { networkChannel: channelId };
        },
        // The public Find players board: open network posts from every server, joinable by anyone signed in.
        "GET /api/public/lfg": async req => {
            const s = softSession(req);
            const names = new Map((guildList?.() ?? []).map(g => [g.id, g.name]));
            const posts = db.listNetworkLfg(60).filter(p => p.starts_at > now() - 3 * 3600_000);
            return { signedIn: Boolean(s), now: now(), servers: db.lfgNetworkChannels().length, posts: posts.map(p => {
                const members = db.lfgMembers(p.id);
                return { id: p.id, game: p.game, starts_at: p.starts_at, slots: p.slots, count: members.length, note: p.note, server: names.get(p.guild_id) ?? "A server",
                    joined: Boolean(s) && members.includes(s.userId), host: Boolean(s) && p.creator_id === s.userId };
            }) };
        },
        "POST /api/public/lfg/join": async (req, body) => {
            const s = session(req);
            if (!lfg) throw new HttpError(503, "Looking for group is not available.");
            const p = db.getLfg(Number(body.id));
            if (!p || !p.network) throw new HttpError(404, "I can't find that post.");
            cooldown(s.userId, "lfgjoin");
            try {
                if (body.leave) { await lfg.leave(p.id, s.userId); return { result: "left", count: db.lfgMembers(p.id).length }; }
                const r = await lfg.join(p.id, s.userId);
                return { result: r.result, count: db.lfgMembers(p.id).length };
            } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; }
        },
        "POST /api/lfg/join": async (req, body) => {
            const s = session(req);
            if (!lfg) throw new HttpError(503, "Looking for group is not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getLfg(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that post.");
            return { result: (await lfg.join(p.id, s.userId)).result };
        },
        "POST /api/lfg/leave": async (req, body) => {
            const s = session(req);
            if (!lfg) throw new HttpError(503, "Looking for group is not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getLfg(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that post.");
            await lfg.leave(p.id, s.userId);
            return { ok: true };
        },
        "POST /api/lfg/close": async (req, body) => {
            const s = session(req);
            if (!lfg) throw new HttpError(503, "Looking for group is not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getLfg(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that post.");
            await lfg.close(p.id, s.userId, { canManage: isManager(g), guildId: g.id });
            return { ok: true };
        },
        // Buy pacts: any member can start one, like /games pact in Discord
        "GET /api/pacts": async (req, _b, url) => {
            const s = session(req);
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const pacts = db.listPactsGuild(g.id);
            return { pacts: pacts.map(p => {
                const members = db.pactMembers(p.id);
                return { id: p.id, title: p.title, target: p.target, currency: p.currency, need: p.min_players, count: members.length, joined: members.includes(s.userId), canCancel: p.creator_id === s.userId || isManager(g), expires_at: p.expires_at, url: p.message_id ? `https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id}` : null };
            }) };
        },
        "POST /api/pacts": async (req, body) => {
            const s = session(req);
            if (!pact) throw new HttpError(503, "Buy pacts are not available.");
            const g = guildFor(s, String(body.guild_id));
            let channels;
            try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
            const channelId = String(body.channel_id ?? "");
            if (!channels.some(c => c.id === channelId)) throw new HttpError(400, "Pick one of the server's text channels.");
            cooldown(s.userId, "pact");
            const r = await pact.create({ guildId: g.id, channelId, creatorId: s.userId, title: body.game, target: body.price, minPlayers: body.players ?? 2, country: userRow(s)?.region || "US" });
            return { id: r.pact.id, now: r.now };
        },
        "POST /api/pacts/join": async (req, body) => {
            const s = session(req);
            if (!pact) throw new HttpError(503, "Buy pacts are not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getPact(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that pact.");
            return { result: (await pact.join(p.id, s.userId)).result };
        },
        "POST /api/pacts/leave": async (req, body) => {
            const s = session(req);
            if (!pact) throw new HttpError(503, "Buy pacts are not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getPact(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that pact.");
            await pact.leave(p.id, s.userId);
            return { ok: true };
        },
        "POST /api/pacts/cancel": async (req, body) => {
            const s = session(req);
            if (!pact) throw new HttpError(503, "Buy pacts are not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getPact(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that pact.");
            await pact.cancel(p.id, s.userId, { canManage: isManager(g) });
            return { ok: true };
        },
        // Backlog pledges: same as /games pledge, plus the server board
        "GET /api/pledges": async (req, _b, url) => {
            const s = session(req);
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const lib = db.listLibrary(s.userId);
            return {
                linked: lib.length > 0,
                pledges: db.listPledgesGuild(g.id).map(p => {
                    const votes = db.pledgeVotes(p.id), mine = votes.find(v => v.user_id === s.userId)?.side ?? null;
                    const minutes = db.listLibrary(p.user_id).find(x => x.itad_id === p.itad_id)?.minutes ?? p.base_minutes;
                    return { id: p.id, title: p.title, hours: p.hours, done: Math.round(Math.max(0, minutes - p.base_minutes) / 6) / 10, due_at: p.due_at, backers: votes.filter(v => v.side === "back").length, doubters: votes.filter(v => v.side === "doubt").length, mine, own: p.user_id === s.userId, canCancel: p.user_id === s.userId || isManager(g), url: p.message_id ? `https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id}` : null };
                }),
                board: await Promise.all(db.pledgeBoard(g.id, 10).map(async r => ({ ...r, name: (await rest.memberName(g.id, r.user_id).catch(() => null)) || "Member " + String(r.user_id).slice(-4) })))
            };
        },
        "POST /api/pledges": async (req, body) => {
            const s = session(req);
            if (!pledge) throw new HttpError(503, "Pledges are not available.");
            const g = guildFor(s, String(body.guild_id));
            let channels;
            try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
            const channelId = String(body.channel_id ?? "");
            if (!channels.some(c => c.id === channelId)) throw new HttpError(400, "Pick one of the server's text channels.");
            const p = await pledge.create({ guildId: g.id, channelId, userId: s.userId, title: body.game, hours: body.hours, days: body.days ?? 14 });
            cooldown(s.userId, "pledge");
            return { id: p.id };
        },
        ...Object.fromEntries([["back", "back"], ["doubt", "doubt"]].map(([path, side]) => [`POST /api/pledges/${path}`, async (req, body) => {
            const s = session(req);
            if (!pledge) throw new HttpError(503, "Pledges are not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getPledge(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that pledge.");
            return { result: (await pledge.vote(p.id, s.userId, side)).result };
        }])),
        "POST /api/pledges/cancel": async (req, body) => {
            const s = session(req);
            if (!pledge) throw new HttpError(503, "Pledges are not available.");
            const g = guildFor(s, String(body.guild_id));
            const p = db.getPledge(Number(body.id));
            if (!p || p.guild_id !== g.id) throw new HttpError(404, "I can't find that pledge.");
            await pledge.cancel(p.id, s.userId, { canManage: isManager(g) });
            return { ok: true };
        },
        "GET /api/coop": async (req, _b, url) => {
            const s = session(req); const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const title = String(url.searchParams.get("game") ?? "").trim().slice(0, 100);
            if (!title) throw new HttpError(400, "Type a game name first.");
            const [hit] = await itad.lookupTitles([title]);
            if (!hit?.id) throw new HttpError(404, `I could not find a game called ${title}.`);
            const owners = await Promise.all(db.ownersOf(g.id, hit.id).map(async o => ({ name: (await rest.memberName(g.id, o.discord_id)) || "Member " + o.discord_id.slice(-4), hours: Math.round((o.minutes ?? 0) / 60) })));
            return { game: hit.approx ? hit.matched : title, owners };
        },
        "POST /api/gamenight": async (req, body) => {
            const s = session(req); const g = guildFor(s, String(body.guild_id));
            const allowed = new Set(db.sharingMembers(g.id));
            const ids = (Array.isArray(body.user_ids) ? body.user_ids : []).map(String).filter(id => allowed.has(id));
            const r = await gameNight({ db, itad, userIds: ids, region: userRow(s).region }).catch(e => { if (e.constructor?.name === "UserError") throw new HttpError(400, e.message); throw e; });
            const names = Object.fromEntries(await Promise.all(r.people.map(async id => [id, (await rest.memberName(g.id, id)) || "Member " + id.slice(-4)])));
            const n = id => names[id] ?? id;
            return { people: r.people.map(n), hidden: r.hidden, allOwn: r.allOwn.map(x => x.title), coop: [...r.allOwn, ...r.almost, ...r.buy].filter(x => x.coop).map(x => x.title), almost: r.almost.map(x => ({ title: x.title, missing: x.missing.map(n) })),
                buy: r.buy.map(b => ({ title: b.title, wanters: b.wanters.map(n), price: b.now?.price ?? null, currency: b.now?.currency ?? "USD", shop: b.now?.shop ?? null, discount: b.now?.discount ?? 0 })) };
        },
        "GET /api/calendar": async (req, _b, url) => {
            // One list for the member: wishlist release dates, Steam sales, events and group games from their servers.
            const s = session(req);
            const days = Math.min(365, Math.max(1, Math.round(Number(url.searchParams.get("days"))) || 60));
            const t = now();
            const mine = s.guilds.filter(g => !botGuilds || botGuilds(g.id));
            const wanted = String(url.searchParams.get("guild") ?? "");
            const guildIds = (wanted ? mine.filter(g => g.id === wanted) : mine).map(g => g.id);
            const kinds = String(url.searchParams.get("kinds") ?? "").split(",").filter(k => KINDS.includes(k));
            const entries = calendarEntries(db, s.userId, { from: t - 86400_000, to: t + days * 86400_000, guildIds, kinds: kinds.length ? kinds : KINDS });
            const names = Object.fromEntries(mine.map(g => [g.id, g.name]));
            const feed = db.getCalFeed(s.userId);
            return { now: t, servers: mine.map(g => ({ id: g.id, name: g.name, manageable: isManager(g) })),
                entries: entries.map(e => ({ ...e, server: e.guild_id ? names[e.guild_id] ?? null : null, canRemove: e.kind === "event" && isManager(mine.find(g => g.id === e.guild_id) ?? {}), signup: e.kind === "event" ? signupOf(e.id, s.userId) : null })),
                feed: feed ? { created_at: feed.created_at, used_at: feed.used_at } : null };
        },
        "POST /api/calendar/rsvp": async (req, body) => {
            const s = session(req);
            if (!calendar) throw new HttpError(503, "The calendar is not available.");
            const ev = db.getCalEvent(Number(body.id));
            if (!ev) throw new HttpError(404, "That event is gone.");
            guildFor(s, ev.guild_id);
            cooldown(s.userId, "rsvp");
            try { const r = await calendar.rsvp(ev.id, s.userId, ["going", "maybe", "no"].includes(body.choice) ? body.choice : "going", body.slot ? String(body.slot) : null); return { status: r.status, slot: r.slot, signup: signupOf(ev.id, s.userId) }; }
            catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; }
        },
        "POST /api/calendar/events": async (req, body) => {
            const s = session(req);
            if (!calendar) throw new HttpError(503, "The calendar is not available.");
            const g = managerGuild(s, String(body.guild_id));
            let channelId = null;
            if (body.channel_id) {
                let channels;
                try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
                channelId = String(body.channel_id);
                if (!channels.some(c => c.id === channelId)) throw new HttpError(400, "Pick one of the server's text channels.");
            }
            const r = await calendar.create({ guildId: g.id, creatorId: s.userId, title: body.title, notes: body.notes, startsAt: Number(body.starts_at), channelId, remindMin: body.remind_min === undefined ? 60 : Number(body.remind_min),
                signup: body.signup ? { on: true, slots: body.slots, cap: body.cap || null } : null }).catch(e => { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; });
            return r;
        },
        "POST /api/calendar/events/delete": async (req, body) => {
            const s = session(req);
            if (!calendar) throw new HttpError(503, "The calendar is not available.");
            const g = managerGuild(s, String(body.guild_id));
            if (!calendar.remove(Number(body.id), g.id)) throw new HttpError(404, "I can't find that event.");
            return { ok: true };
        },
        "POST /api/calendar/feed": async (req, body) => {
            // An optional private link for Google, Apple or Outlook calendar. The link is shown once; only its hash is kept.
            const s = session(req);
            if (body.action === "off") return { off: db.revokeCalFeed(s.userId) };
            cooldown(s.userId, "grabbertoken");
            const mine = s.guilds.filter(g => !botGuilds || botGuilds(g.id)).map(g => g.id);
            const token = db.createCalFeed(s.userId, mine.slice(0, 20));
            return { url: `${origin}/calendar/feed/${token}.ics` };
        },
    };
}
