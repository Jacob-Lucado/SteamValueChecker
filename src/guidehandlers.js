// /games guides: the most helpful player-written guides for a game, with links to read them.
import { MessageFlags } from "discord.js";
import { rankOf } from "./gameguides.js";

export function createGuideHandlers({ db, itad, publicUrl }) {
    const site = publicUrl ? publicUrl.replace(/\/$/, "") : null;
    return async function handle(i) {
        const typed = i.options.getString("game", true).trim().slice(0, 120);
        await i.deferReply();
        const [hit] = await itad.lookupTitles([typed]).catch(() => []);
        if (!hit?.id) return void await i.editReply({ content: `I couldn't find a game called **${typed.replace(/[*_`~|]/g, "")}**. Try its full name.` });
        const list = db.findGuides({ gameId: hit.id, limit: 6 }), info = await itad.getTitle(hit.id).catch(() => null), title = info?.title || hit.matched || typed;
        const write = site ? { type: 2, style: 5, label: list.length ? "Write a guide" : "Write the first guide", emoji: { name: "✍️" }, url: `${site}/guides?write=1&game=${encodeURIComponent(hit.id)}` } : null;
        if (!list.length) {
            return void await i.editReply({ embeds: [{ color: 0x1f7a5a, title: `📖 ${title} guides`, description: "No guides for this game yet. Know some tips, a good build or a 100% route? Write the first one and it'll show up here." }],
                components: write ? [{ type: 1, components: [write] }] : [] });
        }
        const lines = list.slice(0, 5).map((g, n) => {
            const rep = db.authorRep(g.author_id).rep, a = db.getProfileData(g.author_id).data.name || "a player";
            const name = site ? `[${g.title.replace(/[[\]]/g, "")}](${site}/guides/${g.id})` : `**${g.title}**`;
            return `**${n + 1}.** ${name}\n▲ ${g.votes} · by ${a} ${rankOf(rep).icon}`;
        });
        await i.editReply({ embeds: [{ color: 0x1f7a5a, title: `📖 ${title} guides`, description: lines.join("\n\n").slice(0, 4000),
            ...(info?.appid ? { thumbnail: { url: `https://cdn.akamai.steamstatic.com/steam/apps/${info.appid}/capsule_231x87.jpg` } } : {}),
            footer: { text: "Written by players. Upvote the ones that help on the site." } }],
            components: site ? [{ type: 1, components: [{ type: 2, style: 5, label: "All guides for this game", url: `${site}/guides?game=${encodeURIComponent(hit.id)}` }, write] }] : [] })
            .catch(() => i.editReply({ content: "Something went wrong showing guides." }).catch(() => {}));
    };
}
