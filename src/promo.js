// The advertisements the bot owner can send: FanaticalGrabber, the Creator Studio and Game Night Arcade. Opt-out is one button on the message itself.
import { readFileSync } from "node:fs";
import { APP_EMOJI, LAUNCH_LINKS, ACTIVITY_LINK } from "./arcadebot.js";
export const PROMO_OFF_ID = "promo_off";

export function grabberPromo({ base = null, url = "https://jacob-lucado.github.io/FanaticalGrabber/", dashboardUrl = null }) {
    const root = base ? String(base).replace(/\/$/, "") : null;
    const img = n => (root ? { image: { url: `${root}/grabber-ad-${n}.png` } } : {});
    const page = url; // the same url on every embed makes Discord show them as one gallery
    const embeds = [
        { color: 0xff9800, url: page, author: { name: "A message from the Steam Value Checker developer" }, title: "Meet FanaticalGrabber", ...img("hero"),
            description: "Ever bought a Fanatical bundle and dreaded clicking Reveal on every single key? I made **FanaticalGrabber** for exactly that. It's a free Chrome extension that reveals all your keys at once, exports them, and can redeem them on Steam in bulk.",
            fields: [
                { name: "🔓 Reveal & export", value: "Reveal everything in one go, then export to **TXT, CSV, JSON, Markdown, HTML or XLSX**, or just copy it.", inline: false },
                { name: "🎟️ Batch redeem on Steam", value: "Redeem a whole list on your own account, one key at a time. It remembers keys you've already used and skips them. Your keys only ever go to Steam.", inline: false },
                { name: "🛒 Cart & bundle check", value: "Find out if a bundle is actually worth it, and get a heads-up at the Steam cart if you already own something or it's cheaper elsewhere.", inline: false }
            ] },
        { color: 0xff9800, url: page, ...img("cart"),
            fields: [
                { name: "💰 Fill in what you paid", value: "One click on your Steam purchase history and it fills in what you paid for each game in your Steam Value Checker library. Key activations and gifts get their retail price.", inline: false },
                { name: "🔗 One-click connect", value: "Hit **Connect the extension** on the dashboard's Library page. No codes to copy and paste.", inline: false },
                { name: "🏷️ Price overlay", value: "On a Steam game page you can see what you paid, the all-time low, and whether you already own it or have it wishlisted.", inline: false }
            ] },
        { color: 0xff9800, url: page, ...img("paid"), footer: { text: "Free, no account needed, and your keys never go to a server. Don't want these messages? Use the button below to turn them off." } }
    ];
    const buttons = [{ type: 2, style: 5, label: "Get FanaticalGrabber", url: page }];
    if (dashboardUrl) buttons.push({ type: 2, style: 5, label: "Open the dashboard", url: dashboardUrl });
    buttons.push({ type: 2, style: 2, label: "No more promos", custom_id: PROMO_OFF_ID });
    return { embeds, components: [{ type: 1, components: buttons }], allowed_mentions: { parse: [] } };
}

// The Creator Studio showcase video, read once. It goes out attached so it plays right inside Discord.
let videoCache;
export function studioVideo() {
    if (videoCache === undefined) {
        try { videoCache = readFileSync(new URL("../public/creator-studio-showcase.mp4", import.meta.url)); } catch { videoCache = null; }
    }
    if (!videoCache) return null;
    // both shapes: discord.js reads `attachment`, the dashboard's own Discord client reads `data`
    return { name: "creator-studio.mp4", attachment: videoCache, data: videoCache, contentType: "video/mp4", description: "Creator Studio showcase" };
}

// Game Night Arcade: the newest games, each with a button that opens it straight in a voice channel.
export function arcadePromo({ base = null } = {}) {
    const root = base ? String(base).replace(/\/$/, "") : null;
    const e = id => `<:arcade_${id}:${APP_EMOJI[id]}>`;
    const embed = { color: 0x3ddc97, author: { name: "A message from the Steam Value Checker developer" }, title: `${e("arcade")} Game night, right in your voice channel`,
        description: "**Game Night Arcade** is a Discord Activity built into the bot: 19 games you play together inside a voice call, free for every server. No crowd? Add bots and play on your own.",
        fields: [
            { name: `${e("pool8")} 8, 9 and 10-Ball Pool`, value: "A real 3D table with proper spin and physics. Pull back to shoot, and your table color unlocks as you level up.", inline: false },
            { name: `${e("poker")} Texas Hold'em  ·  ${e("blackjack")} Blackjack`, value: "No-limit poker with rising blinds, and Blackjack against the dealer for up to six.", inline: false },
            { name: `${e("connect4")} Connect Four  ·  ${e("liars")} Liar's Dice`, value: "Head to head with the winner staying on, or bluff your friends until one person has dice left.", inline: false },
            { name: `${e("sketch")} Party games`, value: "Sketch It, Price Check, Release Year, Screenshot Sprint, Timeline and more, all with real Steam games.", inline: false },
            { name: "🏆 Earn as you play", value: "Every game gives Arcade XP. Level up for new tables, and watch for game-key prize drops.", inline: false }
        ],
        ...(root ? { image: { url: `${root}/activity/art/link-arcade.jpg` } } : {}),
        footer: { text: "Tap a button while you're in a voice channel. Don't want these messages? Use No more promos." } };
    const link = (id, label) => ({ type: 2, style: 5, label, url: `${ACTIVITY_LINK}${LAUNCH_LINKS[id]}`, emoji: { id: APP_EMOJI[id], name: `arcade_${id}` } });
    return { embeds: [embed], components: [
        { type: 1, components: [link("pool8", "Play Pool"), link("poker", "Play Poker"), link("blackjack", "Play Blackjack"), link("arcade", "Open the Arcade")] },
        { type: 1, components: [{ type: 2, style: 2, label: "No more promos", custom_id: PROMO_OFF_ID }] }
    ], allowed_mentions: { parse: [] } };
}

export function studioPromo({ base = null, video = null } = {}) {
    const root = base ? String(base).replace(/\/$/, "") : null;
    const studio = root ? `${root}/creator-studio` : null;
    const embed = { color: 0x3ddc97, ...(studio ? { url: studio } : {}), author: { name: "A message from the Steam Value Checker developer" }, title: "Meet the Creator Studio 🎨",
        description: "Making art for your server used to mean Photoshop, digging up game art and typing prices in by hand. I built the **Creator Studio** so you don't have to. It's free on the dashboard for every server, and the video above shows the whole thing in about a minute.",
        fields: [
            { name: "🔎 Any Steam game, filled in for you", value: "Search a game and its real art, logo, price and discount drop into your design. 26+ templates for deal alerts, free games, game nights, stream screens, banners and more.", inline: false },
            { name: "✨ Animate it, or just describe it", value: "Animate every layer in one click and export a GIF, video, animated emoji or sticker. Or type what you want and AI assist builds it, running on your server's own AI.", inline: false },
            { name: "🎉 Real giveaways, straight from the design", value: "Make a giveaway graphic, then start the actual giveaway from it: entries, a timer, winners and prize claiming, with your design on the post.", inline: false },
            { name: "💬 Straight into your server", value: "Post it now or schedule it, or set it as your server icon, banner, emoji, sticker, event cover or welcome card. No downloading and re-uploading.", inline: false }
        ],
        ...(root ? { thumbnail: { url: `${root}/creator.png` } } : {}),
        footer: { text: "Free for every server. Don't want these messages? Use the button below to turn them off." } };
    const buttons = [];
    if (studio) buttons.push({ type: 2, style: 5, label: "Open the Creator Studio", url: studio });
    buttons.push({ type: 2, style: 2, label: "No more promos", custom_id: PROMO_OFF_ID });
    return { embeds: [embed], ...(video ? { files: [video] } : {}), components: [{ type: 1, components: buttons }], allowed_mentions: { parse: [] } };
}
