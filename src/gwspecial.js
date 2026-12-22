// Boss fights and supply crates: what each kind of giveaway starts out as. /server giveaway boss and crate use this, and so does the dashboard.
import { UserError } from "./errors.js";
import { cleanText, parseDuration } from "./gwparse.js";

const HOUR = 3_600_000;
export const CRATE_TRIGGERS = { raid: "someone raids the stream", sub: "a sub or gift sub comes in", bits: "someone cheers 500 bits or more" };

/** A boss fight: everyone attacks together, and every hit is an entry. */
export function bossDraft({ guildId, channelId, hostId, hp, name, title, length }) {
    const max = hp === undefined || hp === null || hp === "" ? 50 : Math.round(Number(hp));
    if (!Number.isFinite(max) || max < 5 || max > 5000) throw new UserError("Boss health has to be between 5 and 5000 hits.");
    return {
        boss: { max, name: cleanText(name, 60) }, guild_id: guildId, channel_id: channelId, host_id: hostId,
        title: cleanText(title, 80) ?? "👹 Boss fight", button_label: "Attack",
        description: "A boss is guarding the loot. **Hit Attack to fight it.** Every hit is an entry, and crits count triple. Take it down together before the timer runs out, or it escapes with everything.",
        duration_ms: parseDuration(length || "1h"), claim_hours: 48
    };
}

/** A supply crate: the first people to grab it win. It can drop now, at a surprise moment, or when something happens on the host's Twitch stream. */
export function crateDraft({ db, guildId, channelId, hostId, title, within, trigger: trig, where, publicUrl = "https://steamvaluechecker.com", rand = Math.random }) {
    const windowMs = within ? parseDuration(within, { min: 0 }) : 0;
    if (windowMs > 7 * 24 * HOUR) throw new UserError("Keep the drop window to a week or less.");
    const inTown = where === "town";
    let trigger = null;
    if (trig) {
        if (!Object.hasOwn(CRATE_TRIGGERS, trig)) throw new UserError("Pick what sets the crate off from the list.");
        const links = (db.allStreamLinks?.() ?? []).filter(l => l.platform === "twitch" && l.user_id === hostId);
        const tw = links.find(l => l.guild_id === guildId) ?? links[0];
        if (!tw) throw new UserError("Link your Twitch channel first (`/server stream`), so I know whose stream to watch.");
        trigger = { type: trig, channel: String(tw.handle).toLowerCase(), min: trig === "bits" ? 500 : 0 };
    }
    return {
        crate: inTown ? "town" : true, guild_id: guildId, channel_id: channelId, host_id: hostId,
        title: cleanText(title, 80) ?? (inTown ? "🗺️ Hidden crate" : "🎁 Supply crate"), button_label: inTown ? "Find it in Hometown" : "Grab it!",
        description: inTown
            ? `A supply crate dropped somewhere in this server's **Hometown**. Follow the beam of light and walk right into it. **First to reach it wins.**\n[Open Hometown](${publicUrl}/town/${guildId})`
            : "A supply crate just dropped. **First to grab it wins.** No raffle, no waiting, just be quick.",
        duration_ms: 24 * HOUR, claim_hours: 48, color: 0xffb02e,
        // A surprise: somewhere inside the window, nobody knows when. Not even the host.
        start_in_ms: trigger ? 30 * 24 * HOUR : windowMs ? Math.floor(rand() * windowMs) : 0,
        ...(trigger ? { trigger } : {})
    };
}
