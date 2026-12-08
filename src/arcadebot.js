// The Discord side of Game Night Arcade: /together arcade posts the menu, and its game buttons open the
// Activity in the voice channel you're in, with that game already picked for the host.
import { MessageFlags } from "discord.js";
import { GAMES, GROUPS } from "./arcade.js";

// The bot's own app emojis (uploaded in the Developer Portal), one per game. Anything missing falls back to the game's plain emoji.
export const APP_EMOJI = {
    arcade: "1579592046266548384", price: "1579592048322027664", year: "1579592050171449454", meta: "1579592052063346790", hilo: "1579592053476556882",
    quick: "1579592054831321198", blurb: "1579592056836333568", dev: "1579592058438557768", timeline: "1579592060053225642", guess: "1579592061534077058",
    zoom: "1579592063949738035", sketch: "1579592065795498187", mix: "1579592067418689606", pool8: "1579592070958686218", pool9: "1579592073084928061",
    pool10: "1579592074796339241", blackjack: "1579592076016754859", connect4: "1579592077468106873", liars: "1579592078508294236", poker: "1579592079875772446"
};
// Launch links made in the Developer Portal: anyone who taps one in a voice channel opens the Arcade on that game.
export const ACTIVITY_LINK = "https://discord.com/activities/1564149488426164324?link_id=";
export const LAUNCH_LINKS = {
    pool8: "0-1579592264143867914", poker: "0-1579592316929310720", blackjack: "0-1579592355139420342",
    connect4: "0-1579592375532265502", liars: "0-1579592396432212098", sketch: "0-1579592415759700101", arcade: "0-1579592436198547598"
};
const emojiObj = id => (APP_EMOJI[id] ? { id: APP_EMOJI[id], name: `arcade_${id}` } : { name: GAMES[id]?.emoji ?? "🎮" });
const emojiText = id => (APP_EMOJI[id] ? `<:arcade_${id}:${APP_EMOJI[id]}>` : GAMES[id]?.emoji ?? "🎮");

// A field holds at most 1024 characters, so a long group carries on in an untitled field below it.
function fieldsFor(name, lines) {
    const out = [];
    for (const line of lines) {
        const last = out.at(-1);
        if (last && last.value.length + 1 + line.length <= 1024) last.value += "\n" + line;
        else out.push({ name: out.length ? "\u200b" : name, value: line, inline: false });
    }
    return out;
}

export function arcadeMenu({ publicUrl = null } = {}) {
    const base = publicUrl ? String(publicUrl).replace(/\/$/, "") : null;
    const embed = {
        color: 0x3ddc97,
        author: { name: "Steam Value Checker · Activities" },
        title: `${emojiText("arcade")} Game Night Arcade`,
        description: "Party games you play together right inside a voice channel. Join a voice channel, then tap a game below to launch it or the 🚀 **Activities** button in the call. Everyone in the channel can jump in.",
        fields: [
            ...Object.entries(GROUPS).flatMap(([gid, label]) => fieldsFor(label, Object.entries(GAMES).filter(([, g]) => g.group === gid).map(([id, g]) => `${emojiText(id)} **${g.name}**: ${g.blurb}`))),
            { name: "🔗 Share a game", value: Object.entries(LAUNCH_LINKS).map(([id, link]) => `${emojiText(id)} [${GAMES[id]?.name ?? "Whole Arcade"}](${ACTIVITY_LINK}${link})`).join(" · "), inline: false },
            { name: "🤖 No crowd? No problem", value: "Add up to 5 bots from the lobby to try any game, even on your own.", inline: false },
            { name: "❓ Trivia in a text channel", value: "Not in a call? `/together trivia` starts Arcade trivia right in this channel. It earns Arcade XP and counts toward prizes too.", inline: false },
            { name: "🏆 Bragging rights", value: "Every game counts toward this server's Arcade leaderboard. Up to 16 players, with real games and prices from Steam.", inline: false }
        ],
        ...(base ? { thumbnail: { url: `${base}/logo.png` } } : {}),
        footer: { text: "Game Night Arcade · a Discord Activity by Steam Value Checker" }
    };
    const buttons = Object.entries(GAMES).map(([id, g]) => ({ type: 2, style: 3, label: g.name, emoji: emojiObj(id), custom_id: `arcade:${id}` }));
    const rows = [];
    for (let i = 0; i < buttons.length; i += 5) rows.push({ type: 1, components: buttons.slice(i, i + 5) });
    return { embeds: [embed], components: rows };
}

const notReady = "The Arcade isn't switched on for this bot yet. Its owner needs to enable Activities in the Discord Developer Portal.";

export function createArcadeHandlers({ publicUrl = null, log = () => {} } = {}) {
    async function launch(i) {
        try { await i.launchActivity(); return true; }
        catch (e) {
            log(`arcade launch failed: ${e?.code ?? ""} ${e?.message ?? e}`);
            const msg = /activit/i.test(String(e?.message)) || e?.code === 50234 ? notReady : "Couldn't open the Arcade here. Join a voice channel first, then try again.";
            if (!i.replied && !i.deferred) await i.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => {});
            return false;
        }
    }
    return {
        /** /together arcade: the menu, posted in the channel for everyone. */
        async handleCommand(i) {
            await i.reply(arcadeMenu({ publicUrl }));
        },
        /** A Quick Launch button: the Activity opens for whoever pressed it. Its custom id tells the Activity which game to pick. */
        async handleButton(i) {
            if (!GAMES[i.customId.slice(7)]) return;
            await launch(i);
        }
    };
}
