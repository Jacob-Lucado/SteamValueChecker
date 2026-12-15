// Boss fight giveaways: the prize is guarded by a boss, and the server has to beat it together. Every press of Attack is a
// hit and an entry (crits count triple), so the people who fought hardest have the best odds. Beat it before the timer
// runs out and the draw happens on the spot. Run out of time and the boss escapes with the loot (the keys go back to the host).

export const BOSS_NAMES = [
    "The Price Gouger", "Lord of Lootboxes", "The Day-One Patch", "Scalper King", "The Infinite Backlog", "DLC Hydra",
    "Server Lag Golem", "The Unskippable Cutscene", "Captain Microtransaction", "The Always-Online Wraith", "Shader Compilation Beast", "The 200GB Update"
];
export const BOSS_COOLDOWN_MS = 20_000, BOSS_MAX_ENTRIES = 10, CRIT_CHANCE = 12; // percent

export const bossKey = id => `gwboss:${id}`;
export function readBoss(db, id) {
    try { const b = JSON.parse(db.getMeta?.(bossKey(id)) || "null"); return b && Number.isFinite(b.max) ? b : null; } catch { return null; }
}
export const writeBoss = (db, id, b) => db.setMeta?.(bossKey(id), JSON.stringify(b));
export const newBoss = (max, name, rand) => ({ max, hp: max, name: name || BOSS_NAMES[rand(BOSS_NAMES.length)], hits: 0 });

/** A 12-cell health bar. */
export function hpBar(b) {
    const cells = 12, full = Math.max(0, Math.min(cells, Math.ceil((b.hp / b.max) * cells)));
    const color = b.hp / b.max > 0.5 ? "🟥" : b.hp / b.max > 0.2 ? "🟧" : "🟨";
    return color.repeat(full) + "⬛".repeat(cells - full);
}

/** Adds the boss to a giveaway post: a health bar field, an Attack button, and a meaner color. */
export function withBoss(payload, b, state) {
    const e = payload.embeds?.[0];
    if (!e) return payload;
    const dead = b.hp <= 0;
    const value = state === "active"
        ? `${hpBar(b)}\n**${Math.max(0, b.hp).toLocaleString()} / ${b.max.toLocaleString()} HP** · ${b.hits.toLocaleString()} hits so far\nEvery hit is an entry (crits count triple, up to ${BOSS_MAX_ENTRIES}). Beat it before time runs out, or it escapes with the loot.`
        : dead ? `💀 **Defeated** in ${b.hits.toLocaleString()} hits. The loot was split among the fighters.` : "💨 **It escaped** with the loot. Better luck next time.";
    e.fields = [{ name: `👹 ${b.name}`, value: value.slice(0, 1020) }, ...(e.fields ?? [])].slice(0, 25);
    if (state === "active") {
        e.color = 0xe5484d;
        for (const row of payload.components ?? []) for (const c of row.components ?? []) if (c.type === 2 && String(c.custom_id ?? "").startsWith("gw_enter")) { c.label = "Attack"; c.emoji = { name: "⚔️" }; c.style = 4; }
    }
    return payload;
}
