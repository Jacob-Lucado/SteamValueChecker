// Tournaments: sign-ups, starting the bracket, score reports both players agree on, and moving winners along.
// The Discord side posts one sign-up card that turns into the live bracket, plus one small card per match that is ready to play.
import { UserError } from "./errors.js";
import { FORMATS, LIMITS, buildRobin, buildSingle, nextSlot, robinTable, roundName, roundsFor, shuffle } from "./tourney.js";
import { bracketSvg, tableSvg } from "./tourneysvg.js";
import { svgToPng } from "./imgrender.js";

export const TN = { join: "tn_join:", leave: "tn_leave:", start: "tn_start:", report: "tn_report:", modal: "tn_m:", ok: "tn_ok:", no: "tn_no:" };
export const MAX_OPEN_PER_SERVER = 5;
const GOLD = 0xf2b84b, PURPLE = 0x7c6cff;

export function createTourneyService({ db, discord, onChampion = null, publicUrl = null, now = () => Date.now(), rand = Math.random, log = () => {} }) {
    const must = id => { const t = db.getTourney(id); if (!t) throw new UserError("That tournament doesn't exist."); return t; };
    const names = id => new Map(db.tourneyPlayers(id).map(p => [p.discord_id, p.name]));
    const pageUrl = t => (publicUrl ? `${publicUrl}/tournaments/${t.id}` : null);
    const mention = id => (id ? `<@${id}>` : "—");

    /** The picture of the bracket or table, as a PNG buffer. */
    function picture(t) {
        const matches = db.tourneyMatches(t.id), n = names(t.id);
        const svg = t.format === "robin" ? tableSvg(t, db.tourneyPlayers(t.id).map(p => p.discord_id), matches, n) : bracketSvg(t, matches, n);
        return svgToPng(svg, t.format === "robin" ? 900 : Math.min(1800, 40 + Math.max(...matches.map(m => m.round), 1) * 290));
    }

    /** The main card: sign-ups while open, then the live bracket, then the champion. */
    function card(t) {
        const players = db.tourneyPlayers(t.id), url = pageUrl(t);
        const meta = [t.game ? `🎮 **${t.game}**` : null, `📐 ${FORMATS[t.format]}`, t.prize ? `🎁 Prize: **${t.prize}**` : null, `👤 Hosted by <@${t.host_id}>`].filter(Boolean).join("\n");
        if (t.status === "signup") {
            const list = players.length ? players.map((p, i) => `\`${String(i + 1).padStart(2)}\` ${p.name}`).join("\n").slice(0, 1000) : "*Nobody yet. Be the first!*";
            return {
                embeds: [{ color: PURPLE, title: `🏆 ${t.title}`, description: `${meta}\n\nPress **Join** to sign up. The host starts the bracket when everyone's in.`,
                    fields: [{ name: `Players · ${players.length}/${t.max_players}`, value: list }], ...(url ? { url } : {}), footer: { text: `Tournament #${t.id}` } }],
                components: [{ type: 1, components: [
                    { type: 2, style: 3, label: "Join", emoji: { name: "✋" }, custom_id: TN.join + t.id, disabled: players.length >= t.max_players },
                    { type: 2, style: 2, label: "Leave", custom_id: TN.leave + t.id },
                    { type: 2, style: 1, label: "Start (host)", emoji: { name: "▶️" }, custom_id: TN.start + t.id, disabled: players.length < LIMITS[t.format].min },
                    ...(url ? [{ type: 2, style: 5, label: "Bracket page", url }] : [])] }],
                attachments: []
            };
        }
        const live = db.tourneyMatches(t.id).filter(m => m.status === "ready");
        const lines = t.status === "done"
            ? `👑 **Champion: ${mention(t.winner_id)}**${t.prize ? ` wins ${t.prize}` : ""}. GG everyone!`
            : t.status === "cancelled" ? "This tournament was called off." : live.length ? `**Up now**\n${live.slice(0, 8).map(m => `${mention(m.p1)} vs ${mention(m.p2)}`).join("\n")}` : "Waiting on results.";
        return {
            embeds: [{ color: t.status === "done" ? GOLD : PURPLE, title: `🏆 ${t.title}`, description: `${meta}\n\n${lines}`, image: { url: "attachment://bracket.png" }, ...(url ? { url } : {}), footer: { text: `Tournament #${t.id} · ${players.length} players` } }],
            components: url ? [{ type: 1, components: [{ type: 2, style: 5, label: "Live bracket", url }] }] : [],
            files: t.status === "cancelled" ? [] : [{ attachment: picture(t), name: "bracket.png" }], attachments: []
        };
    }

    async function refresh(t) {
        if (!t.message_id) return;
        try { await discord.edit(t.channel_id, t.message_id, card(t)); } catch (e) { log(`could not update tournament ${t.id}: ${e.message}`); }
    }

    function matchCard(t, m) {
        const n = names(t.id), rounds = roundsFor(db.tourneyPlayers(t.id).length);
        const stage = t.format === "robin" ? `Round ${m.round}` : roundName(m.round, rounds);
        const pending = m.report_by ? `\n\n📝 ${mention(m.report_by)} reported **${m.report_s1}–${m.report_s2}** (${n.get(m.p1)} first). ${mention(m.report_by === m.p1 ? m.p2 : m.p1)}, confirm it or dispute it.` : "";
        const done = m.status === "done";
        return {
            content: done ? null : `${mention(m.p1)} ${mention(m.p2)}`,
            embeds: [{ color: done ? 0x3ddc97 : PURPLE, title: `${stage} · ${t.title}`,
                description: done ? `✅ **${n.get(m.winner)}** wins ${m.s1}–${m.s2}.` : `**${n.get(m.p1)}** vs **${n.get(m.p2)}**\nPlay your match, then either of you reports the score.${pending}` }],
            components: done ? [] : [{ type: 1, components: [
                { type: 2, style: 1, label: "Report score", emoji: { name: "📝" }, custom_id: TN.report + m.id },
                ...(m.report_by ? [{ type: 2, style: 3, label: "Confirm", custom_id: TN.ok + m.id }, { type: 2, style: 4, label: "Dispute", custom_id: TN.no + m.id }] : [])] }],
            allowedMentions: { users: done ? [] : [m.p1, m.p2].filter(Boolean) }
        };
    }

    async function announce(t, m) {
        try { const msg = await discord.post(t.channel_id, matchCard(t, m)); db.setMatchMessage(m.id, msg.id); }
        catch (e) { log(`could not post match ${m.id}: ${e.message}`); }
    }
    async function redrawMatch(t, m) {
        if (!m.message_id) return announce(t, m);
        try { await discord.edit(t.channel_id, m.message_id, matchCard(t, m)); } catch (e) { log(`could not update match ${m.id}: ${e.message}`); }
    }

    async function create({ guildId, channelId, hostId, title, game, format = "single", max, prize }) {
        title = String(title ?? "").trim().slice(0, 80);
        if (!title) throw new UserError("Give the tournament a name.");
        if (!FORMATS[format]) throw new UserError("Pick single elimination or round robin.");
        const lim = LIMITS[format], cap = Math.round(Number(max ?? (format === "robin" ? 8 : 16)));
        if (!(cap >= lim.min && cap <= lim.max)) throw new UserError(`${FORMATS[format]} takes ${lim.min} to ${lim.max} players.`);
        if (db.countOpenTourneys(guildId) >= MAX_OPEN_PER_SERVER) throw new UserError(`This server already has ${MAX_OPEN_PER_SERVER} tournaments going. Finish or cancel one first.`);
        const t = db.createTourney({ guild_id: guildId, channel_id: channelId, host_id: hostId, title, game: String(game ?? "").trim().slice(0, 60) || null, format, max_players: cap, prize: String(prize ?? "").trim().slice(0, 80) || null });
        const msg = await discord.post(channelId, card(t));
        db.setTourneyMessage(t.id, msg.id);
        return db.getTourney(t.id);
    }

    async function join(id, userId, name) {
        const t = must(id);
        if (t.status !== "signup") throw new UserError("Sign-ups are closed for this one.");
        const players = db.tourneyPlayers(id);
        if (players.some(p => p.discord_id === userId)) throw new UserError("You're already signed up.");
        if (players.length >= t.max_players) throw new UserError("It's full.");
        db.addTourneyPlayer(id, userId, name || "Player");
        await refresh(t);
        return { players: players.length + 1 };
    }

    async function leave(id, userId) {
        const t = must(id);
        if (t.status !== "signup") throw new UserError("The bracket has started, so you can't leave now. Ask the host if you need to drop out.");
        if (!db.removeTourneyPlayer(id, userId)) throw new UserError("You weren't signed up.");
        await refresh(t);
    }

    /** Seeds the players at random, builds the bracket, settles byes and posts the first matches. */
    async function start(id, userId, { canManage = false } = {}) {
        const t = must(id);
        if (t.host_id !== userId && !canManage) throw new UserError("Only the host (or a server manager) can start it.");
        if (t.status !== "signup") throw new UserError("It has already started.");
        const players = db.tourneyPlayers(id).map(p => p.discord_id), lim = LIMITS[t.format];
        if (players.length < lim.min) throw new UserError(`You need at least ${lim.min} players.`);
        const order = shuffle(players, rand);
        order.forEach((p, i) => db.setSeed(id, p, i + 1));
        const plan = t.format === "robin" ? buildRobin(order) : buildSingle(order);
        for (const m of plan) db.addMatch(id, m);
        db.setTourneyStatus(id, "running", { started_at: now() });
        const fresh = must(id);
        if (t.format === "single") for (const m of db.tourneyMatches(id).filter(m => m.round === 1)) {
            if (m.p1 && m.p2) continue;
            const w = m.p1 ?? m.p2; // a bye: straight through
            db.finishMatch(m.id, null, null, w);
            await advance(fresh, db.getMatch(m.id), { quiet: true });
        }
        for (const m of db.tourneyMatches(id)) if (m.status === "waiting" && m.p1 && m.p2 && (t.format === "single" || m.round === 1)) { db.setMatchStatus(m.id, "ready"); await announce(fresh, db.getMatch(m.id)); }
        if (t.format === "robin") for (const m of db.tourneyMatches(id).filter(m => m.round > 1)) db.setMatchStatus(m.id, "ready");
        await refresh(must(id));
        return must(id);
    }

    /** Moves a finished match's winner on, opens the next match when both sides are known, and ends the tournament at the final. */
    async function advance(t, m, { quiet = false } = {}) {
        if (t.format === "robin") {
            const all = db.tourneyMatches(t.id);
            // the next round's cards go out once the current round is done
            const open = all.filter(x => x.round === m.round && x.status !== "done");
            if (!open.length) for (const x of all.filter(x => x.round === m.round + 1 && !x.message_id)) await announce(t, x);
            if (all.every(x => x.status === "done")) {
                const top = robinTable(db.tourneyPlayers(t.id).map(p => p.discord_id), all)[0];
                db.setTourneyStatus(t.id, "done", { winner_id: top.id, ended_at: now() });
                await celebrate(must(t.id));
            }
            return;
        }
        const rounds = Math.max(...db.tourneyMatches(t.id).map(x => x.round));
        const next = nextSlot(m.round, m.pos, rounds);
        if (!next) {
            db.setTourneyStatus(t.id, "done", { winner_id: m.winner, ended_at: now() });
            await celebrate(must(t.id));
            return;
        }
        const target = db.matchAt(t.id, next.round, next.pos);
        db.setMatchSlot(target.id, next.slot, m.winner);
        const ready = db.getMatch(target.id);
        if (ready.p1 && ready.p2 && ready.status === "waiting") { db.setMatchStatus(ready.id, "ready"); if (!quiet) await announce(t, db.getMatch(ready.id)); }
        // a second-round match that only got one side because the other first-round match was a double bye can't happen: byes only pair with players
    }

    async function celebrate(t) {
        await refresh(t);
        let pts = 0;
        try { pts = Number(await onChampion?.(t.guild_id, t.winner_id, t)) || 0; } catch (e) { log(`champion prize for ${t.id}: ${e.message}`); }
        try { await discord.post(t.channel_id, { content: `<@${t.winner_id}>`, embeds: [{ color: GOLD, title: `👑 ${t.title}: we have a champion!`, description: `Congratulations <@${t.winner_id}>${t.prize ? `, you win **${t.prize}**` : ""}!${pts ? ` That's also **${pts.toLocaleString()} shop points**.` : ""} Thanks to everyone who played.` }], allowedMentions: { users: [t.winner_id] } }); }
        catch (e) { log(`could not post the champion for ${t.id}: ${e.message}`); }
    }

    function checkScore(t, s1, s2) {
        if (![s1, s2].every(n => Number.isInteger(n) && n >= 0 && n <= 999)) throw new UserError("Scores are whole numbers from 0 to 999.");
        if (t.format === "single" && s1 === s2) throw new UserError("Knockout matches need a winner, so the scores can't be level.");
    }

    async function settle(t, m, s1, s2) {
        const winner = s1 === s2 ? null : s1 > s2 ? m.p1 : m.p2;
        db.finishMatch(m.id, s1, s2, winner);
        const done = db.getMatch(m.id);
        await redrawMatch(t, done);
        await advance(t, done);
        await refresh(must(t.id));
        return done;
    }

    /**
     * A player reports their match. `mine`/`theirs` are from the reporter's side. If the other player already reported the same
     * result, or the reporter is the host or a manager, it counts at once; otherwise it waits for the other player to confirm.
     */
    async function report(matchId, userId, mine, theirs, { canManage = false } = {}) {
        const m = db.getMatch(matchId);
        if (!m) throw new UserError("That match doesn't exist.");
        const t = must(m.tournament_id);
        if (t.status !== "running" || m.status !== "ready") throw new UserError("That match isn't open.");
        const inIt = userId === m.p1 || userId === m.p2, boss = userId === t.host_id || canManage;
        if (!inIt && !boss) throw new UserError("Only the two players (or the host) can report this match.");
        mine = Math.round(Number(mine)); theirs = Math.round(Number(theirs));
        // the host reports from player one's side unless they're playing in it
        const [s1, s2] = userId === m.p2 ? [theirs, mine] : [mine, theirs];
        checkScore(t, s1, s2);
        if (boss && !inIt) return { result: "final", match: await settle(t, m, s1, s2) };
        if (m.report_by && m.report_by !== userId && m.report_s1 === s1 && m.report_s2 === s2) return { result: "final", match: await settle(t, m, s1, s2) };
        db.reportMatch(m.id, userId, s1, s2);
        await redrawMatch(t, db.getMatch(m.id));
        return { result: "waiting", match: db.getMatch(m.id) };
    }

    async function confirm(matchId, userId) {
        const m = db.getMatch(matchId);
        if (!m || m.status !== "ready" || !m.report_by) throw new UserError("There's nothing to confirm on that match.");
        const t = must(m.tournament_id);
        const other = m.report_by === m.p1 ? m.p2 : m.p1;
        if (userId !== other && userId !== t.host_id) throw new UserError(userId === m.report_by ? "The other player has to confirm your score." : "Only the other player (or the host) can confirm this.");
        return settle(t, m, m.report_s1, m.report_s2);
    }

    async function dispute(matchId, userId) {
        const m = db.getMatch(matchId);
        if (!m || m.status !== "ready" || !m.report_by) throw new UserError("There's nothing to dispute on that match.");
        const t = must(m.tournament_id);
        if (userId !== m.p1 && userId !== m.p2) throw new UserError("Only the players can dispute a score.");
        db.clearReport(m.id);
        await redrawMatch(t, db.getMatch(m.id));
        try { await discord.post(t.channel_id, { content: `<@${t.host_id}>, the score for **${names(t.id).get(m.p1)} vs ${names(t.id).get(m.p2)}** in ${t.title} is disputed. Please sort it out and report the result.`, allowedMentions: { users: [t.host_id] } }); } catch { /* the match card already shows it */ }
    }

    async function cancel(id, userId, { canManage = false } = {}) {
        const t = must(id);
        if (t.host_id !== userId && !canManage) throw new UserError("Only the host (or a server manager) can call it off.");
        if (t.status === "done" || t.status === "cancelled") throw new UserError("It's already over.");
        db.setTourneyStatus(id, "cancelled", { ended_at: now() });
        await refresh(must(id));
    }

    /** Everything a page needs to draw the bracket. No user ids leave unless `withIds`. */
    function view(id, { viewerId = null } = {}) {
        const t = must(id), players = db.tourneyPlayers(id), n = new Map(players.map(p => [p.discord_id, p.name]));
        const alias = new Map(players.map((p, i) => [p.discord_id, "p" + (i + 1)]));
        const matches = db.tourneyMatches(id);
        const side = uid => (uid ? alias.get(uid) : null);
        const out = {
            id: t.id, title: t.title, game: t.game, format: t.format, formatName: FORMATS[t.format], prize: t.prize, status: t.status, max: t.max_players,
            created_at: t.created_at, started_at: t.started_at, ended_at: t.ended_at,
            players: players.map(p => ({ key: alias.get(p.discord_id), name: p.name, seed: p.seed, you: p.discord_id === viewerId })),
            matches: matches.map(m => ({ id: m.id, round: m.round, pos: m.pos, p1: side(m.p1), p2: side(m.p2), s1: m.s1, s2: m.s2, winner: side(m.winner), status: m.status,
                reported: m.report_by ? { by: side(m.report_by), s1: m.report_s1, s2: m.report_s2 } : null, mine: Boolean(viewerId) && (m.p1 === viewerId || m.p2 === viewerId) })),
            winner: t.winner_id ? n.get(t.winner_id) ?? null : null,
            rounds: t.format === "single" && matches.length ? Math.max(...matches.map(m => m.round)) : null,
            table: t.format === "robin" && t.status !== "signup" ? robinTable(players.map(p => p.discord_id), matches).map(r => ({ ...r, id: undefined, key: alias.get(r.id), name: n.get(r.id) })) : null,
            joined: Boolean(viewerId) && players.some(p => p.discord_id === viewerId), host: viewerId === t.host_id
        };
        return out;
    }

    return { create, join, leave, start, report, confirm, dispute, cancel, view, card, matchCard, picture };
}
