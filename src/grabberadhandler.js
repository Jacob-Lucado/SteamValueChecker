// /bot grabberad: the owner sends the FanaticalGrabber advertisement from Discord, the same one the Admin page sends.
// The broadcaster only exists while the dashboard runs, so it is looked up each time instead of being captured here.
import { MessageFlags } from "discord.js";

export function createGrabberAdHandler({ ownerId, db, broadcaster, now = () => Date.now() }) {
    let last = 0;
    return async function handleGrabberAd(i) {
        const eph = content => i.reply({ content, flags: MessageFlags.Ephemeral });
        if (!ownerId || i.user.id !== ownerId) return await eph("Only the bot owner can use this.");
        const audience = i.options.getString("audience", true);
        if (audience !== "me" && i.options.getString("confirm") !== "SEND") return await eph("To send it to other people, type SEND in the confirm option. Use audience \"Only me\" to preview it.");
        if (audience !== "me" && now() - last < 120_000) return await eph("You just sent one. Wait a couple of minutes.");
        const b = broadcaster();
        if (!b) return await eph("Ads can only be sent while the dashboard is running.");
        try {
            const r = b.start({ audience, promo: true });
            if (audience !== "me") last = now();
            db.bumpUsage("cmd:grabberad/" + audience);
            return await eph(audience === "me" ? "Sent the preview to your DMs." : `Sending the FanaticalGrabber advertisement to ${r.total} places (about one a second). Follow progress on the dashboard's Admin page.`);
        } catch (e) { return await eph(e.userFacing || e.name === "UserError" ? e.message : "I could not start that."); }
    };
}
