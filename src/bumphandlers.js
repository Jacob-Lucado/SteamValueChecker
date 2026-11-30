// /server bump and the "Bump now" button on the ready reminder.
import { MessageFlags } from "discord.js";
import { UserError } from "./errors.js";
import { BUMP_GO } from "./bump.js";

export function createBumpHandlers({ bumps }) {
    async function run(i) {
        if (!i.guildId) return i.reply({ content: "Bump from inside your server.", flags: MessageFlags.Ephemeral });
        try {
            const r = bumps.bump(i.guildId, i.user.id, i.channelId);
            return void await i.reply(bumps.bumpedCard({ server: i.guild?.name ?? "This server", userId: i.user.id, ...r }));
        } catch (err) {
            if (!(err instanceof UserError)) console.error(`[bump] ${err.name}: ${err.message}`);
            const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
            await i.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    }
    return { handleCommand: run, handleComponent: run, isMine: id => id === BUMP_GO };
}
