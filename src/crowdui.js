// The crowd games in Discord: the menu to start one, the post everyone plays on, and what its buttons do.
import { MessageFlags } from "discord.js";
import { UserError } from "./errors.js";
import { GAMES } from "./crowdgames.js";
import { CATEGORIES } from "./stations.js";
import { fancy } from "./musicrender.js";

const COLOR = 0x8b6cff, BAR = 14;
const md = s => String(s ?? "").replace(/([*_`~|\\[\]])/g, "\\$1");
const btn = (id, label, style = 2, extra = {}) => ({ type: 2, style, label: String(label).slice(0, 80), custom_id: `cg:${id}`, ...extra });
const row = (...c) => ({ type: 1, components: c.filter(Boolean) });
const bar = (n, all) => { const k = all ? Math.round(n / all * BAR) : 0; return "▰".repeat(k) + "▱".repeat(BAR - k); };
const until = ms => `<t:${Math.round((Date.now() + ms) / 1000)}:R>`;
const rank = b => b.map(([n, p], i) => `${["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} ${md(n)} **${p}**`).join("\n");

/** The post for a game that's on, or how it ended. */
export function gamePost(info, st, { stage = null } = {}) {
    const game = info.game ?? info.ended?.game, m = GAMES[game], over = !info.game, lines = [], rows = [];
    const words = info.note ? [info.note, ""] : [];
    if (over) return { embeds: [{ color: COLOR, title: `${m.icon} ${m.name}`, description: info.ended.words || "That's the game!", footer: { text: "Crowd games" } }], components: [row(btn(`again:${game}`, "Play again", 1), btn("menu", "Another game")), ...(info.hero ? [row(btn("pick", `${info.hero.name}, pick what plays`, 3))] : [])], allowed_mentions: { parse: [] } };
    if (game === "quiz") {
        const q = st.quiz;
        if (q?.said) lines.push(`Next one in a moment.`);
        else if (q?.left) lines.push(`\`\`\`\n${q.blanks.replace(/_/g, "_ ").replace(/ {2,}/g, "   ").trim()}\n\`\`\``, q.hint ? `💡 ${md(q.hint)}` : "Type it in chat, or press Guess.", `Time's up ${until(q.left)}`);
        else lines.push("Finding a song…");
        if (q?.board?.length) lines.push("", rank(q.board));
        rows.push(row(btn("guess", "Guess", 1, { disabled: !q?.left || Boolean(q?.said) }), btn("skip", "Skip song"), btn("stop", "Stop", 4)));
    }
    if (game === "boss") {
        const b = st.boss; if (!b.end) { lines.push(`**${b.name}**  ${b.hp} / ${b.max}`, bar(b.hp, b.max), `Gets away ${until(b.left)}`); rows.push(row(btn("hit", "Attack", 4, { emoji: { name: "⚔️" } }), btn("stop", "Stop"))); }
        else if (info.hero) rows.push(row(btn("pick", `${info.hero.name}, pick what plays`, 3)));
        if (b.top.length) lines.push("", rank(b.top));
    }
    if (game === "vote") {
        const v = st.vote, all = v.opts.reduce((a, o) => a + o.n, 0); v.opts.forEach((o, i) => lines.push(`${v.won === i ? "✅" : ["1️⃣", "2️⃣", "3️⃣"][i]} **${md(o.title)}** ${md(o.artist)}`, `${bar(o.n, all)} ${o.n}`));
        if (v.won < 0) { lines.push("", `Closes ${until(v.left)}`); rows.push(row(...v.opts.map((o, i) => btn(`vote:${i}`, `${i + 1}. ${o.title}`, 1)), btn("stop", "Stop", 4))); }
    }
    if (game === "cup") {
        const k = st.cup; if (k.champ) lines.push(`👑 **${md(k.champ.title)}** ${md(k.champ.artist)}`);
        else { const all = k.a.n + k.b.n; lines.push(`**${k.round}**${k.of > 1 ? `, match ${k.match} of ${k.of}` : ""}`, "", `${k.won === 0 ? "✅" : "🅰️"} **${md(k.a.title)}** ${md(k.a.artist)}`, `${bar(k.a.n, all)} ${k.a.n}`, `${k.won === 1 ? "✅" : "🅱️"} **${md(k.b.title)}** ${md(k.b.artist)}`, `${bar(k.b.n, all)} ${k.b.n}`);
            if (k.won < 0) lines.push("", `Closes ${until(k.left)}`); rows.push(row(btn("vote:0", k.a.title, 1, { disabled: k.won >= 0 }), btn("vote:1", k.b.title, 1, { disabled: k.won >= 0 }), btn("stop", "Stop", 4))); }
    }
    if (game === "aux") {
        const a = st.aux; if (a.step === "hat") lines.push(`${a.hat} in the hat. Drawing ${until(a.left)}`);
        if (a.step === "pick") lines.push(`Waiting for a pick, ${until(a.left)}`);
        if (a.step === "play") lines.push(`🎧 **${md(a.title)}**`, `Keep ${a.keep}  ${bar(a.keep, a.keep + a.pass)}  Pass ${a.pass}`, `Decided ${until(a.left)}`);
        if (a.hat && a.step !== "hat") lines.push(`${a.hat} waiting in the hat`);
        rows.push(row(a.step === "pick" ? btn("pick", "Pick what plays", 3) : null, ...(a.step === "play" ? [btn("vote:0", "Keep", 3), btn("vote:1", "Pass", 4)] : []), btn("join", "Join the hat", 1), btn("stop", "Stop")));
    }
    if (game === "sing") {
        const k = st.sing; if (k?.votes) lines.push(`⭐ **${k.avg}** from ${k.votes} vote${k.votes === 1 ? "" : "s"}`); if (k?.line_up?.length) lines.push("", "**In line**", ...k.line_up.map((n, i) => `${i + 1}. ${md(n)}`)); else if (!k?.stars) lines.push("", "Nobody's in line yet.");
        rows.push(row(...[1, 2, 3, 4, 5].map(n => btn(`rate:${n}`, "⭐".repeat(n), 2, { disabled: !k || Boolean(k.wait || k.stars) }))), row(btn("join", "Get in line", 1, { emoji: { name: "🎤" } }), btn("stop", "Stop", 4)));
    }
    if (game === "bingo") {
        const b = st.bingo, s = b.size; b.cells.forEach((c, i) => lines.push(`${c.on ? "✅" : `\`${String(i + 1).padStart(2)}\``} ${md(c.t)}${!c.on && c.n ? ` (${c.n} called it)` : ""}`));
        if (!b.line.length) { lines.push("", "Press a number to call it. The host's press ticks it off."); for (let r = 0; r < s; r++) rows.push(row(...Array.from({ length: s }, (_, k) => r * s + k).map(i => btn(`cell:${i}`, b.cells[i].on ? "✓" : i + 1, b.cells[i].on ? 3 : 2)))); rows.push(row(btn("stop", "Stop", 4))); }
    }
    return { embeds: [{ color: COLOR, title: `${m.icon} ${m.name}${game === "quiz" && st.quiz ? `, song ${st.quiz.round} of ${st.quiz.of}` : ""}`, description: [...words, ...lines].join("\n").slice(0, 4000), footer: { text: `Started by ${info.by || "someone"}` } }], components: rows, allowed_mentions: { parse: [] } };
}

export function createCrowdUi({ db, games, music, api, site = null, twitchSync = () => {} }) {
    const posts = new Map(), busy = new Set(); // guild -> { channelId, messageId }
    /** Keeps the game's post up to date. A new game gets a new post. */
    async function show(gid, r) {
        if (busy.has(gid)) { const x = games.room(gid); if (x) x.dirty = true; return; }
        busy.add(gid);
        try {
            const live = games.room(gid), info = { ...games.info(gid), ended: r.ended }; if (!info.game && !r.ended) return;
            const p = gamePost(info, r.state), had = posts.get(gid);
            if (live?.fresh || !had) {
                if (live) live.fresh = false; if (!info.game && !had) return;
                if (had) api.editMessage(had.channelId, had.messageId, { components: [] }).catch(() => {});
                const to = r.channelId ?? db.getMusicSettings(gid).channel_id ?? music.status(gid).channelId; if (!to) return;
                const m = await api.sendMessage(to, p); if (m?.id) { posts.set(gid, { channelId: String(to), messageId: m.id }); if (live) live.postIn = String(to); }
            } else await api.editMessage(had.channelId, had.messageId, p);
            if (!info.game) twitchSync();
        } finally { busy.delete(gid); }
    }
    function menu(gid) {
        const top = db.topCrowd(gid, 5), style = games.style(gid), now = games.info(gid);
        return {
            embeds: [{ color: COLOR, title: "🎮 Crowd games", description: [...Object.values(GAMES).map(g => `${g.icon} **${g.name}**\n${g.blurb}`), ...(now.game ? ["", `**${GAMES[now.game].name}** is on right now.`] : [])].join("\n"),
                ...(top.length ? { fields: [{ name: "Best players", value: top.map((t, i) => `${["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`} <@${t.user_id}> ${[t.quiz && `${t.quiz} quiz points`, t.wins && `${t.wins} won`, t.damage && `${t.damage} damage`].filter(Boolean).join(", ")}`).join("\n") }] } : {}),
                footer: { text: "People can play from chat, the buttons, the web player and Twitch chat" } }],
            components: [
                row({ type: 3, custom_id: "cg:start", placeholder: "Pick a game to start", options: Object.entries(GAMES).map(([value, g]) => ({ value, label: g.name, description: g.blurb.slice(0, 100), emoji: { name: g.icon } })) }),
                row({ type: 3, custom_id: "cg:style", placeholder: "Kind of music", options: [{ value: "any", label: "Any kind of music", default: !style }, ...CATEGORIES.map(([value, label]) => ({ value, label, default: value === style }))].slice(0, 25) }),
                row(btn("walks", `Walk-ups: ${{ "": "off", 1: "on", 2: "on, own lines" }[games.walks(gid)]}`, games.walks(gid) ? 3 : 2, { emoji: { name: "🚪" } }), games.walks(gid) === "2" ? btn("hello", "Write my entrance line") : null, site ? { type: 2, style: 5, label: "Show it on stream", url: `${site}/overlays` } : null)
            ], allowed_mentions: { parse: [] }
        };
    }
    const who = i => ({ id: i.user.id, name: i.member?.displayName ?? i.user.globalName ?? i.user.username });
    const eph = (i, text, bad = false) => { const p = { ...fancy(text, bad), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } }; return i.replied || i.deferred ? i.followUp(p) : i.reply(p); };
    const toJs = p => { const { allowed_mentions: _a, ...rest } = p; return { ...rest, allowedMentions: { parse: [] } }; };
    const ask = (i, id, title, label, hint, max) => i.showModal({ custom_id: `cg:${id}`, title, components: [row({ type: 4, custom_id: "text", style: 1, label, placeholder: hint, min_length: 1, max_length: max, required: true })] });

    async function start(i, game) {
        await i.deferUpdate(); await games.start(i.guildId, who(i), game, { channelId: i.channelId }); twitchSync();
        if (i.message?.flags?.has?.(MessageFlags.Ephemeral)) await i.editReply({ ...fancy(`${GAMES[game].icon} **${GAMES[game].name}** is starting.`), components: [] }).catch(() => {});
    }
    async function handleCommand(i) {
        if (!i.inGuild()) return eph(i, "Crowd games work in servers.", true);
        return i.reply({ ...toJs(menu(i.guildId)), flags: MessageFlags.Ephemeral });
    }
    const isMine = id => typeof id === "string" && id.startsWith("cg:");
    async function handle(i) {
        const [, action, arg = ""] = i.customId.split(":"), gid = i.guildId;
        try {
            if (!gid) return;
            if (i.isModalSubmit()) {
                const text = i.fields.getTextInputValue("text");
                if (action === "guess") { if (!games.secret(gid)) throw new UserError("That one's over. Get the next one!"); const r = games.said(gid, who(i), text.replace(/^!+/, "")); return eph(i, r === "title" ? "🎉 That's it!" : r === "artist" ? "👏 That's the artist. What's the song?" : "Not that one. Try again."); }
                if (action === "pick") { await i.deferReply({ flags: MessageFlags.Ephemeral }); const t = await games.pick(gid, who(i), text); return i.editReply({ ...fancy(`🎧 Putting on **${t.title}**.`), allowedMentions: { parse: [] } }); }
                if (action === "hello") { const t = games.setHello(gid, i.user.id, text); return eph(i, t ? `When you come in, the overlay says "${t}" above your name.` : "Back to the usual line."); }
                return;
            }
            if (action === "walks") { if (!games.mayRun(gid, i.user.id)) throw new UserError("Only DJs and managers can change this."); games.setWalks(gid, { "": "1", 1: "2", 2: "" }[games.walks(gid)]); return i.update(toJs(menu(gid))); }
            if (action === "hello") return ask(i, "hello", "Your entrance", "Shown above your name when you come in", "The legend returns", 40);
            if (action === "menu") return i.reply({ ...toJs(menu(gid)), flags: MessageFlags.Ephemeral });
            if (action === "start") return await start(i, i.values[0]);
            if (action === "again") return await start(i, arg);
            if (action === "style") { if (!games.mayRun(gid, i.user.id)) throw new UserError("Only DJs and managers can change this."); games.setStyle(gid, i.values[0]); return i.update(toJs(menu(gid))); }
            if (action === "guess") return ask(i, "guess", "Name that tune", "What's the song called?", "The title, or the artist for one point", 100);
            if (action === "pick") { if (!games.mayPick(gid, i.user.id)) throw new UserError("It isn't your turn to pick."); return ask(i, "pick", "Pick what plays", "A station or a kind of music", "lofi, jazz, Hot 97, synthwave…", 200); }
            const words = games.press(gid, who(i), action, arg); return words ? eph(i, words) : i.deferUpdate();
        } catch (err) { if (!(err instanceof UserError)) throw err; return eph(i, err.message, true); }
    }
    return { show, handleCommand, handle, isMine, menu };
}
