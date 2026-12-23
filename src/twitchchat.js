// Lets viewers type !enter in a streamer's Twitch chat to join that streamer's running stream giveaway.
// Reading chat needs no login. Answering in chat needs a Twitch account for the bot (TWITCH_BOT_LOGIN and TWITCH_BOT_TOKEN); without it
// the entries still count for linked viewers, the bot just stays quiet.
// A chat name is not a Discord account, so only viewers who linked their Twitch to the bot (the dashboard Account page) are entered.
import { UserError } from "./errors.js";
import { wantedChannels, record as recordTwitchEvent, eventFrom } from "./twitchevents.js";

const URL_IRC = "wss://irc-ws.chat.twitch.tv:443";
const plain = t => String(t).replace(/<t:(\d+):[a-zA-Z]>/g, (_, s) => `in ${Math.max(1, Math.round(Number(s) - Date.now() / 1000))}s`).replace(/<@&\d+>/g, "the required role").replace(/<[@#][!&]?\d+>/g, "someone").replace(/[*_`~|]/g, "").replace(/\s+/g, " ").trim().slice(0, 300);
const unescapeTag = v => String(v ?? "").replace(/\\s/g, " ").replace(/\\:/g, ";").replace(/\\\\/g, "\\");

/** One chat line -> { tags, nick, command, channel, text }. Returns null for anything that isn't well formed. */
export function parseIrc(line) {
    let rest = String(line).replace(/[\r\n]+$/, ""), tags = {};
    if (rest.startsWith("@")) {
        const sp = rest.indexOf(" "); if (sp < 0) return null;
        for (const kv of rest.slice(1, sp).split(";")) { const i = kv.indexOf("="); tags[i < 0 ? kv : kv.slice(0, i)] = i < 0 ? "" : unescapeTag(kv.slice(i + 1)); }
        rest = rest.slice(sp + 1);
    }
    let nick = null;
    if (rest.startsWith(":")) { const sp = rest.indexOf(" "); if (sp < 0) return null; nick = rest.slice(1, sp).split("!")[0]; rest = rest.slice(sp + 1); }
    const m = /^(\S+)(?: (\S+))?(?: :(.*)| (.*))?$/.exec(rest);
    if (!m) return null;
    return { tags, nick, command: m[1], channel: m[2]?.startsWith("#") ? m[2].slice(1).toLowerCase() : null, text: m[3] ?? m[4] ?? "", raw: rest };
}

export function createTwitchChat({ db, giveaways, streamGw, crowd = () => null, live = () => null, member, site = "", env = {}, log = () => {}, WS = globalThis.WebSocket, now = () => Date.now(), sayEveryMs = 1_600 }) {
    const botLogin = String(env.TWITCH_BOT_LOGIN ?? "").trim().toLowerCase(), botToken = String(env.TWITCH_BOT_TOKEN ?? "").trim().replace(/^oauth:/i, "");
    const canSay = Boolean(botLogin && botToken);
    let ws = null, ready = false, backoff = 5_000, retryAt = 0, timer = null;
    const joined = new Set(), wanted = new Map(), cool = new Map(), told = new Map(), refreshed = new Map(), queue = [];
    let sayTimer = null;

    const crowdSeen = l => Boolean(db.getOverlay?.(l.guild_id, l.user_id) && crowd()?.watched(l.guild_id));
    /** Channels to sit in right now: streamers with a running giveaway that allows chat entry and a Twitch channel linked in the same server. */
    function wantedNow() {
        const out = new Map();
        for (const l of db.allStreamLinks()) {
            if (l.platform !== "twitch") continue;
            const g = streamGw.latest(l.user_id);
            if (!g || g.guild_id !== l.guild_id || (g.status !== "active") || g.ends_at <= now()) continue;
            const chat = streamGw.chatFor(g.id);
            if (chat) out.set(String(l.handle).toLowerCase(), { giveawayId: g.id, guildId: g.guild_id, hostId: l.user_id, invite: chat.invite ?? null });
        }
        // Channels with an overlay open that follows subs, raids and cheers (read only, no login needed)
        for (const ch of wantedChannels(now())) if (!out.has(ch)) out.set(ch, { events: true }); else out.get(ch).events = true;
        // A crowd game from the music bot: viewers of whoever started it, or has its overlay up, can play along from Twitch chat
        const playing = crowd()?.active() ?? [];
        if (playing.length) for (const l of db.allStreamLinks()) { if (l.platform !== "twitch") continue; const g = playing.find(x => x.guildId === l.guild_id && (x.by === l.user_id || crowdSeen(l))); if (g) { const key = String(l.handle).toLowerCase(); out.set(key, { ...(out.get(key) ?? {}), crowd: g.guildId }); } }
        // Streamers who turned on song commands, while Streamify is actually reporting music (the last two hours)
        if (canSay) for (const l of db.allStreamLinks()) {
            if (l.platform !== "twitch" || db.getMeta?.(`sfychat:${l.user_id}`) !== "1") continue;
            const np = db.streamifyNow?.(l.user_id);
            if (!np?.title || now() - np.at > 2 * 3600_000) continue;
            const key = String(l.handle).toLowerCase();
            out.set(key, { ...(out.get(key) ?? {}), sfy: l.user_id });
        }
        // Streamers who turned on !specs and !game, while Lucado Booster is open on their PC
        if (canSay) for (const l of db.allStreamLinks()) {
            if (l.platform !== "twitch" || db.getMeta?.(`boostchat:${l.user_id}`) !== "1") continue; const b = db.boosterOf?.(l.user_id); if (!b || now() - (b.seen ?? 0) > 15 * 60_000) continue;
            const key = String(l.handle).toLowerCase(); out.set(key, { ...(out.get(key) ?? {}), pc: l.user_id });
        }
        return out;
    }

    const send = line => { try { ws?.send(line); } catch { /* socket closing */ } };
    function say(channel, text) {
        if (!canSay || !ready) return;
        if (queue.length >= 15) return;
        queue.push(`PRIVMSG #${channel} :${text}`);
        if (!sayTimer) sayTimer = setInterval(() => { const next = queue.shift(); if (next) send(next); else { clearInterval(sayTimer); sayTimer = null; } }, sayEveryMs);
    }

    function connect() {
        if (ws || !WS || now() < retryAt) return;
        let sock;
        try { sock = ws = new WS(URL_IRC); } catch (e) { log(`twitch chat: could not open (${e?.message})`); ws = null; retryAt = now() + backoff; return; }
        ready = false;
        ws.onopen = () => {
            send("CAP REQ :twitch.tv/tags twitch.tv/commands");
            if (canSay) { send(`PASS oauth:${botToken}`); send(`NICK ${botLogin}`); } else send(`NICK justinfan${Math.floor(10000 + Math.random() * 80000)}`);
        };
        ws.onmessage = ev => { for (const line of String(ev.data).split("\n")) if (line.trim()) onLine(line); };
        ws.onclose = () => { if (sock !== ws) return; ws = null; ready = false; joined.clear(); retryAt = now() + backoff; backoff = Math.min(backoff * 2, 120_000); };
        ws.onerror = () => { /* onclose follows */ };
    }
    function disconnect() { try { ws?.close(); } catch { /* already closed */ } ws = null; ready = false; joined.clear(); queue.length = 0; }

    function sync() {
        const w = wantedNow();
        wanted.clear(); for (const [k, v] of w) wanted.set(k, v);
        if (!w.size) { if (ws) disconnect(); return; }
        if (!ws) { connect(); return; }
        if (!ready) return;
        for (const c of w.keys()) if (!joined.has(c)) { send(`JOIN #${c}`); joined.add(c); }
        for (const c of [...joined]) if (!w.has(c)) { send(`PART #${c}`); joined.delete(c); }
    }

    function onLine(line) {
        const m = parseIrc(line);
        if (!m) return;
        if (m.command === "PING") return send(`PONG :${m.text || "tmi.twitch.tv"}`);
        if (m.command === "001") { ready = true; backoff = 5_000; return sync(); }
        if (m.command === "NOTICE" && /authentication failed|login unsuccessful/i.test(m.text)) { log("twitch chat: the bot login was refused, check TWITCH_BOT_TOKEN"); return disconnect(); }
        if (m.command === "RECONNECT") return disconnect();
        const ev = eventFrom(m); if (ev) recordTwitchEvent(m.channel, ev, now());
        if (m.command !== "PRIVMSG" || !m.channel) return;
        if (m.nick === botLogin) return;
        const inGame = wanted.get(m.channel)?.crowd; if (inGame && m.text) crowd()?.said(inGame, { id: `tw:${m.tags?.["user-id"] ?? m.nick}`, name: m.tags?.["display-name"] || m.nick || "viewer" }, m.text);
        const cmd = /^!(enter|attack|hit|song|lastsong|prevsong|queue|songlist|setlist|playlist|requestpage|srpage|mysongs|mytop|specs|pc|game|fps)\b/i.exec(m.text.trim())?.[1]?.toLowerCase();
        if (!cmd) return;
        if (cmd === "attack" || cmd === "hit") { if (wanted.get(m.channel)?.giveawayId && db.getMeta?.(`gwboss:${wanted.get(m.channel).giveawayId}`)) handleEnter(m).catch(err => log(`twitch chat: ${err?.message ?? err}`)); return; }
        if (cmd === "enter") { if (wanted.get(m.channel)?.giveawayId) handleEnter(m).catch(err => log(`twitch chat: ${err?.message ?? err}`)); return; }
        const w = wanted.get(m.channel);
        if (["specs", "pc", "game", "fps"].includes(cmd)) {
            if (!w?.pc || now() - (cool.get(`${m.channel}:pc:${cmd}`) ?? 0) < 10_000) return; cool.set(`${m.channel}:pc:${cmd}`, now());
            const b = db.boosterOf?.(w.pc), g = live(w.pc), r = b?.rig; if (!b) return;
            if (cmd === "specs" || cmd === "pc") return say(m.channel, r ? `🖥️ ${[r.gpu, r.cpu, r.ramGB ? r.ramGB + " GB RAM" : "", r.screen].filter(Boolean).join(" | ")}` : "The PC's parts aren't shared right now.");
            const mins = g ? Math.round((now() - g.since) / 60_000) : 0; return say(m.channel, g ? `🎮 ${g.title}${mins > 1 ? ` for ${mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`}` : ""}${g.fps ? `, running at ${g.fps} FPS` : ""}` : "No game running right now.");
        }
        if (!w?.sfy) return;
        const key = `${m.channel}:${cmd}${cmd === "mysongs" || cmd === "mytop" ? ":" + (m.tags?.["user-id"] ?? m.nick) : ""}`; if (now() - (cool.get(key) ?? 0) < 10_000) return; cool.set(key, now());
        const clip = (t, n = 80) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, n);
        const song = r => `${clip(r.title)}${r.artist ? " by " + clip(r.artist, 60) : ""}`;
        if (cmd === "song") {
            const np = db.streamifyNow?.(w.sfy);
            if (!np?.title || now() - np.at > 10 * 60_000) return say(m.channel, "No music playing right now.");
            return say(m.channel, `🎵 Now playing: ${song(np)}${np.requester ? ` (requested by ${clip(np.requester, 30)})` : ""}`);
        }
        if (cmd === "mysongs" || cmd === "mytop") {
            // Per viewer, so the cooldown above (per channel) is loosened: this answer only fits the person who asked.
            const who = m.tags?.["display-name"] || m.nick || "";
            const v = db.streamifyViewer?.(w.sfy, who);
            if (!v) return say(m.channel, `@${clip(who, 30)} you haven't had a song played here yet. Request one!`);
            const fav = v.top.slice(0, 3).map(song).join(", ");
            return say(m.channel, `@${clip(who, 30)} ${v.n} song${v.n === 1 ? "" : "s"} played for you here since ${new Date(v.first).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. Your top picks: ${fav}`);
        }
        if (cmd === "lastsong" || cmd === "prevsong") {
            const last = (db.streamifyRecent?.(w.sfy, 2) ?? [])[1];
            return say(m.channel, last ? `⏮️ Last song: ${song(last)}${last.requester ? ` (requested by ${clip(last.requester, 30)})` : ""}` : "Nothing before this one yet.");
        }
        if (cmd === "requestpage" || cmd === "srpage") {
            const link = db.streamifyLink?.(w.sfy);
            if (!link?.uuid || db.getMeta?.(`sfyreq:${w.sfy}`) !== "1") return say(m.channel, "The song request page is closed right now.");
            return say(m.channel, `🎵 Send a song request from your browser or phone: ${site || "https://steamvaluechecker.com"}/streamify/request/${link.uuid}`);
        }
        if (cmd === "setlist" || cmd === "playlist") {
            const link = db.streamifyLink?.(w.sfy);
            if (!link?.uuid || db.getMeta?.(`sfyset:${w.sfy}`) !== "1") return say(m.channel, "The setlist isn't public on this channel.");
            return say(m.channel, `🎶 Every song from today's stream: ${site || "https://steamvaluechecker.com"}/streamify/setlist/${link.uuid}`);
        }
        const q = db.streamifyQueue?.(w.sfy, 5) ?? [];
        say(m.channel, q.length ? `📋 Up next: ${q.slice(0, 3).map((r, i) => `${i + 1}. ${song(r)}`).join(" | ")}${q.length > 3 ? ` (+${q.length - 3} more)` : ""}` : "The request queue is empty. Ask for a song with !sr");
    }

    async function handleEnter(m) {
        const w = wanted.get(m.channel), uid = m.tags["user-id"], name = m.tags["display-name"] || m.nick || "friend";
        if (!w || !uid || m.nick === botLogin) return;
        const key = m.channel + ":" + uid;
        if (now() - (cool.get(key) ?? 0) < 15_000) return;
        cool.set(key, now()); if (cool.size > 5000) for (const [k, t] of cool) if (now() - t > 60_000) cool.delete(k);
        const where = w.invite ? ` (${w.invite})` : "";
        const link = db.twitchLinkByTwitchId(uid);
        if (!link) {
            if (now() - (told.get(key) ?? 0) > 120_000) { told.set(key, now()); say(m.channel, `@${name} to enter, join the Discord${w.invite ? " " + w.invite : ""} and link your Twitch to the bot at ${site || "the bot's website"}/#/steam. Then type !enter again.`); }
            return;
        }
        const info = await member(w.guildId, link.discord_id);
        if (!info) return say(m.channel, `@${name} you need to join the Discord first${where}. Then type !enter again.`);
        const bossFight = Boolean(db.getMeta?.(`gwboss:${w.giveawayId}`));
        if (!bossFight && db.getEntry(w.giveawayId, link.discord_id)) return say(m.channel, `@${name} you're already in. Good luck!`);
        try {
            const r = await giveaways.enter(w.giveawayId, { userId: link.discord_id, roleIds: info.roleIds ?? [], boosting: Boolean(info.boosting), joinedAt: info.joinedAt ?? null, createdAt: info.createdAt ?? null });
            if (r.boss) say(m.channel, r.defeated ? `@${name} landed the final blow! ${r.name} is down. Winners get drawn in Discord now.` : `@${name} ${r.crit ? "CRITICAL HIT!" : "hit"} ${r.name} for ${r.hit}. ${r.hp}/${r.max} HP left. You have ${r.entries} entr${r.entries === 1 ? "y" : "ies"}. Type !attack again in 20s.`);
            else say(m.channel, `@${name} you're in the giveaway! ${r.total} ${r.total === 1 ? "person has" : "people have"} entered.${r.steps?.length ? " Make sure you did the required steps." : ""}`);
            if (now() - (refreshed.get(w.giveawayId) ?? 0) > 20_000) { refreshed.set(w.giveawayId, now()); giveaways.refresh?.(w.giveawayId)?.catch?.(() => {}); }
        } catch (e) {
            if (e instanceof UserError) say(m.channel, `@${name} ${plain(e.message)}`);
            else throw e;
        }
    }

    return {
        canSay,
        start() { if (timer) return; timer = setInterval(sync, 30_000); timer.unref?.(); sync(); },
        stop() { clearInterval(timer); timer = null; clearInterval(sayTimer); sayTimer = null; disconnect(); },
        sync, onLine, wantedNow, handleEnter,
        get joined() { return [...joined]; }
    };
}
