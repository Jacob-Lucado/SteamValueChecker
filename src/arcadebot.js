// The Discord side of Game Night Arcade: /together arcade posts the menu, and its Quick Launch buttons open the
// Activity in the voice channel you're in, with that game already picked for the host.
import { MessageFlags } from "discord.js";
import { GAMES } from "./arcade.js";

const ORDER = ["price", "hilo", "guess"];

export function arcadeMenu({ publicUrl = null } = {}) {
    const base = publicUrl ? String(publicUrl).replace(/\/$/, "") : null;
    const embed = {
        color: 0x3ddc97,
        author: { name: "Steam Value Checker · Activities" },
        title: "🕹️ Game Night Arcade",
        description: "Party games you play together right inside a voice channel. Join a voice channel, then hit a **Quick Launch** button below or the 🚀 **Activities** button in the call. Everyone in the channel can jump in.",
        fields: [
            ...ORDER.map(id => ({ name: `${GAMES[id].emoji} ${GAMES[id].name}`, value: GAMES[id].blurb, inline: false })),
            { name: "🏆 Bragging rights", value: "Every game counts toward this server's Arcade leaderboard. Up to 16 players, with real games and prices from Steam.", inline: false }
        ],
        ...(base ? { thumbnail: { url: `${base}/logo.png` } } : {}),
        footer: { text: "Game Night Arcade · a Discord Activity by Steam Value Checker" }
    };
    const buttons = ORDER.map(id => ({ type: 2, style: 3, label: `Quick Launch ${GAMES[id].name}`, emoji: { name: GAMES[id].emoji }, custom_id: `arcade:${id}` }));
    return { embeds: [embed], components: [{ type: 1, components: buttons }] };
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
            if (!/^arcade:(price|hilo|guess)$/.test(i.customId)) return;
            await launch(i);
        }
    };
}
