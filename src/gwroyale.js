// Battle royale reveal: instead of the winners just appearing, everyone who entered drops onto an island and gets knocked
// out a few at a time in one message that updates itself, until only the winners are left. It is only a show. The winners
// are drawn fairly first (the normal way) and the show is built around them, so nothing about the odds changes.

const LINES = [
    "{a} got sniped by {b} from across the map",
    "{a} opened a loot crate. It was a mimic",
    "{a} stopped to pet the dog. Worth it",
    "{a} alt-tabbed at the worst possible moment",
    "{a} forgot to reload",
    "{a} took fall damage jumping off the bus",
    "{a} lost a 1v1 to {b}",
    "{a} tripped over {b}'s backpack",
    "{a} went AFK to check a 90% off sale",
    "{a} lagged straight into a wall",
    "{a} tried to wishlist their way out",
    "{a} picked a fight with {b} and regretted it",
    "{a} got caught looting in the open",
    "{a} hid in a bush. {b} found the bush",
    "{a} was still in the lobby picking a skin",
    "{a} ran out of the zone chasing a gold chest",
    "{a} got third-partied while fighting {b}",
    "{a} threw a grenade at their own feet",
    "{a} shouted \"one shot!\" and was wrong",
    "{a} pressed the wrong key and emoted to death",
    "{a} got out-healed by {b}",
    "{a} was eliminated by a falling vending machine"
];
const STORM = ["🌀 The storm starts closing in…", "🌀 The circle shrinks again…", "🌀 The storm moves fast now…", "🌀 Final circle. It's tight in here…"];
const COLORS = [0x4da3ff, 0x7c6cff, 0xb15cff, 0xff7a45, 0xffb02e];
export const MAX_NAMED = 36;

/** Fisher-Yates with the service's own random source. */
function shuffle(list, rand) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}

/**
 * Builds the frames of the show. entrants and winners are Discord ids. Returns [{ log, left, stage }] where log is the
 * lines added in that frame. The last frame is the finish: only winners are left.
 */
export function buildRoyale(entrants, winners, rand) {
    const win = new Set(winners);
    const losers = shuffle([...new Set(entrants)].filter(id => !win.has(id)), rand);
    let alive = losers.length + win.size;
    const frames = [];
    const silent = Math.max(0, losers.length - MAX_NAMED);
    const named = losers.slice(silent);
    frames.push({ stage: 0, left: alive, log: [`🪂 **${alive.toLocaleString()} players** jump off the bus.`] });
    if (silent) { alive -= silent; frames.push({ stage: 0, left: alive, log: [`💥 **${silent.toLocaleString()}** players don't survive the landing.`] }); }
    const rounds = Math.min(STORM.length, Math.max(1, Math.ceil(named.length / 6)));
    const per = Math.ceil(named.length / rounds) || 0;
    let used = rand(LINES.length);
    for (let r = 0; r < rounds && named.length; r++) {
        const batch = named.slice(r * per, (r + 1) * per);
        if (!batch.length) break;
        const log = [STORM[r]];
        for (const id of batch) {
            alive--;
            // The one who gets the credit is someone still standing (winners included, for the drama).
            const standing = [...win, ...named.slice((r * per) + batch.indexOf(id) + 1)];
            const b = standing[rand(standing.length)] ?? null;
            let line = LINES[used++ % LINES.length];
            if (!b && line.includes("{b}")) line = "{a} got caught by the storm";
            log.push(`☠️ ${line.replace("{a}", `<@${id}>`).replace("{b}", b ? `<@${b}>` : "someone")}`);
        }
        frames.push({ stage: r + 1, left: alive, log });
    }
    frames.push({ stage: 4, left: win.size, finish: true, log: [win.size > 1 ? `🏆 **${win.size} players** are left standing. They all win.` : "🏆 **One player left standing.**"] });
    return frames;
}

/** The message for one moment of the show. history is every line so far; only the newest ones fit. */
export function royaleFrame(g, frame, history, winners) {
    const tail = history.slice(-14);
    const lines = (history.length > tail.length ? ["…", ...tail] : tail).join("\n");
    return {
        embeds: [{
            color: frame.finish ? 0xffd700 : COLORS[Math.min(frame.stage, COLORS.length - 1)],
            title: `🪂 Battle royale: ${g.title}`.slice(0, 250),
            description: lines.slice(0, 3900) + (frame.finish ? `\n\n👑 ${winners.map(id => `<@${id}>`).join(" ").slice(0, 1500)}` : ""),
            footer: { text: frame.finish ? "GG. Winners, check the message below to claim." : `${frame.left.toLocaleString()} still standing · the winners were drawn fairly before the match` }
        }],
        allowedMentions: { parse: [] }
    };
}
