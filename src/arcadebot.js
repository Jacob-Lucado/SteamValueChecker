// The Discord side of Game Night Arcade: /together arcade posts the menu, and its game buttons open the
// Activity in the voice channel you're in, with that game already picked for the host.
import { MessageFlags } from "discord.js";
import { GAMES, GROUPS } from "./arcade.js";

export function arcadeMenu({ publicUrl = null } = {}) {
    const base = publicUrl ? String(publicUrl).replace(/\/$/, "") : null;
    const embed = {
        color: 0x3ddc97,
        author: { name: "Steam Value Checker · Activities" },
        title: "🕹️ Game Night Arcade",
        description: "Party games you play together right inside a voice channel. Join a voice channel, then tap a game below to launch it or the 🚀 **Activities** button in the call. Everyone in the channel can jump in.",
        fields: [
            ...Object.entries(GROUPS).map(([gid, label]) => ({ name: label, value: Object.values(GAMES).filter(g => g.group === gid).map(g => `${g.emoji} **${g.name}**: ${g.blurb}`).join("\n"), inline: false })),
            { name: "🤖 No crowd? No problem", value: "Add up to 5 bots from the lobby to try any game, even on your own.", inline: false },
            { name: "🏆 Bragging rights", value: "Every game counts toward this server's Arcade leaderboard. Up to 16 players, with real games and prices from Steam.", inline: false }
        ],
        ...(base ? { thumbnail: { url: `${base}/logo.png` } } : {}),
        footer: { text: "Game Night Arcade · a Discord Activity by Steam Value Checker" }
    };
    const buttons = Object.entries(GAMES).map(([id, g]) => ({ type: 2, style: 3, label: g.name, emoji: { name: g.emoji }, custom_id: `arcade:${id}` }));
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
