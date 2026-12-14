// Discord side of Workshop follows: /games workshop follow, unfollow and list.
import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { followItem, followView, workshopGamesFor, workshopId, WorkshopError } from "./workshop.js";

const eph = { flags: MessageFlags.Ephemeral };

export function createWorkshopHandlers({ db, fetchImpl = globalThis.fetch, publicUrl = null }) {
    const canManage = i => i.inGuild() && i.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
    const line = f => { const v = followView(f); return `${v.collection ? "📦" : "🔧"} [${v.title}](${v.url})${v.updated ? ` · updated <t:${Math.floor(v.updated / 1000)}:R>` : ""}${v.channelId ? ` · <#${v.channelId}>` : ""} · \`${v.id}\``; };

    async function handle(i) {
        const sub = i.options.getSubcommand();
        try {
            if (sub === "follow") {
                const channel = i.options.getChannel("channel");
                if (channel && !canManage(i)) return await i.reply({ content: "Posting updates in a channel is for server managers (Manage Server). Leave the channel out to get them by DM instead.", ...eph });
                await i.deferReply(eph);
                const r = await followItem({ db, input: i.options.getString("link", true), fetchImpl, discordId: channel ? null : i.user.id, guildId: channel ? i.guildId : null, channelId: channel?.id ?? null, addedBy: i.user.id });
                const where = channel ? `in <#${channel.id}>` : "by DM";
                const what = r.isCollection ? `the collection **${r.title}** (${r.mods} mods)` : `**${r.title}**`;
                return await i.editReply({ content: r.added ? `✅ Following ${what}. I'll tell you ${where} whenever ${r.isCollection ? "any of its mods" : "it"} updates.` : `You already follow ${what}${channel ? `. Updates now go to <#${channel.id}>` : ""}.` });
            }
            if (sub === "unfollow") {
                const id = workshopId(i.options.getString("link", true)), server = i.options.getBoolean("server") ?? false;
                if (server && !canManage(i)) return await i.reply({ content: "Removing a server's follow needs Manage Server.", ...eph });
                const ok = db.unfollowWorkshop({ itemId: id, discordId: server ? null : i.user.id, guildId: server ? i.guildId : null });
                return await i.reply({ content: ok ? "Unfollowed. No more updates for that one." : `You weren't following that one${server ? " in this server" : ""}.`, ...eph });
            }
            if (sub === "games") {
                await i.deferReply(eph);
                const d = await workshopGamesFor({ db, userId: i.user.id, fetchImpl });
                if (!d.synced) return await i.editReply({ content: "Link your Steam account with `/me steam link` and sync your library first. Then every game you own with a Workshop shows up here." });
                const top = d.games.slice(0, 15).map(g => `**[${g.title}](${g.workshop})** · ${g.hours ? `${g.hours.toLocaleString("en-US")} h` : "not played yet"}${g.follows ? ` · following ${g.follows}` : ""} · [trending](${g.trending})${g.subscribed ? ` · [my subs](${g.subscribed})` : ""}`);
                return await i.editReply({ embeds: [{ color: 0x66c0f4, title: "🔧 Your games with a Workshop",
                    description: (top.length ? top.join("\n") : "None of the games in your library have a Workshop.")
                        + (d.games.length > 15 ? `\n\n…and ${d.games.length - 15} more.` : "")
                        + (d.pending ? `\nStill checking ${d.pending} of your games. Run this again in a bit for the rest.` : "")
                        + (publicUrl ? `\n\nSee them all on the [dashboard](${publicUrl}/#/workshop). Follow a mod with \`/games workshop follow\`.` : "\n\nFollow a mod with `/games workshop follow`."),
                    footer: { text: `${d.games.length} games · most played first · Steam Value Checker` } }] });
            }
            if (sub === "list") {
                const mine = db.userWorkshopFollows(i.user.id), theirs = i.inGuild() ? db.guildWorkshopFollows(i.guildId) : [];
                const parts = [];
                parts.push(mine.length ? `**Yours (by DM)**\n${mine.slice(0, 15).map(line).join("\n")}${mine.length > 15 ? `\n…and ${mine.length - 15} more` : ""}` : "You don't follow any Workshop items yet. Try `/games workshop follow link:`.");
                if (theirs.length) parts.push(`**This server's**\n${theirs.slice(0, 15).map(line).join("\n")}${theirs.length > 15 ? `\n…and ${theirs.length - 15} more` : ""}`);
                if (publicUrl) parts.push(`Manage them all on the [dashboard](${publicUrl}/#/workshop).`);
                return await i.reply({ embeds: [{ color: 0x1b9aaa, title: "🔧 Workshop follows", description: parts.join("\n\n").slice(0, 4000) }], ...eph });
            }
        } catch (e) {
            const msg = e instanceof WorkshopError ? e.message : "Something went wrong talking to Steam. Try again in a bit.";
            if (i.deferred) return i.editReply({ content: msg }).catch(() => {});
            return i.reply({ content: msg, ...eph }).catch(() => {});
        }
    }
    return { handle };
}
