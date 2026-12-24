// Builds the Discord embeds and the CSV download from report data.
// Embeds are plain API objects (no discord.js needed), which keeps this module testable.

import { saleUrl } from "./salescal.js";
import { pagedPayload } from "./pager.js";
import { protonLabel } from "./proton.js";
import { reviewLine } from "./reviews.js";
import { factLines } from "./gamefacts.js";
import { tr } from "./i18n.js";
import { dealUrl } from "./deallinks.js";
export const ROWS_PER_PAGE = 15;
const COLOR = 0xff9800;

export function money(n, currency = "USD") {
    if (n === null || n === undefined || Number.isNaN(n)) return "-";
    try {
        return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);
    } catch {
        return `${n.toFixed(2)} ${currency}`;
    }
}

const fit = (s, n) => { const t = String(s); return (t.length > n ? t.slice(0, n - 1) + "…" : t).padEnd(n); };
const left = (s, n) => String(s).padStart(n);
const fence = lines => "```\n" + lines.join("\n") + "\n```";

export function pageCount(rows) {
    return Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE));
}

/** The table for one page. `~` marks an approximate title match. */
export function tableEmbed(rows, page, currency) {
    const showPaid = rows.some(r => r.paid !== null);
    const header = `${fit("Game", 24)} ${left("MSRP", 9)} ${left("Steam", 9)} ${left("Cheapest", 9)} ${fit("Store", 11)}` +
        (showPaid ? ` ${left("Paid", 9)}` : "");

    const slice = rows.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);
    const body = slice.map(r => {
        if (!r.found) return `${fit(r.title, 24)} not found`;
        const name = (r.approx ? "~" : "") + r.title;
        const store = r.best ? r.best.shop : "-";
        return `${fit(name, 24)} ${left(money(r.msrp, currency), 9)} ${left(money(r.steam, currency), 9)} ` +
            `${left(money(r.best?.price ?? null, currency), 9)} ${fit(store, 11)}` +
            (showPaid ? ` ${left(money(r.paid, currency) + (r.gifted ? "*" : ""), 9)}` : "");
    });

    const pages = pageCount(rows);
    return {
        color: COLOR,
        description: fence([header, ...body]),
        footer: { text: `Page ${page + 1}/${pages}  •  ~ = approximate title match${rows.some(r => r.gifted) ? "  •  * = gift" : ""}  •  Prices by IsThereAnyDeal` }
    };
}

function signed(diff, pct, currency) {
    return diff >= 0
        ? `saved ${money(diff, currency)} (${Math.round(pct)}%)`
        : `extra ${money(-diff, currency)} (${Math.round(-pct)}% more)`;
}

/** Totals, plus the paid-vs-value block when the user gave an amount. */
export function summaryEmbed(t, savings, { region, majorOnly }) {
    const c = t.currency;
    const value = [
        `${"MSRP".padEnd(14)} ${left(money(t.msrp, c), 11)}`,
        `${"Steam now".padEnd(14)} ${left(money(t.steam, c), 11)}${t.steamCount < t.found ? `  (${t.steamCount} on Steam)` : ""}`,
        `${"Cheapest now".padEnd(14)} ${left(money(t.best, c), 11)}${majorOnly ? "  (major stores)" : ""}`
    ];
    if (t.atlCount > 0) value.push(`${"All-time low".padEnd(14)} ${left(money(t.atl, c), 11)}`);

    const fields = [{
        name: `Library value  (${t.found}/${t.count} games found, ${region})`,
        value: fence(value)
    }];

    if (savings) {
        const paidLine = `${"You paid".padEnd(16)} ${left(money(savings.paid, c), 10)}`;
        const lines = [paidLine];
        if (savings.perGame !== null) lines.push(`${"Per game".padEnd(16)} ${left(money(savings.perGame, c), 10)}`);
        for (const l of savings.lines) {
            lines.push(`vs ${l.label.padEnd(13)} ${signed(l.diff, l.pct, c)}`);
        }
        fields.push({ name: "Paid vs value", value: fence(lines) });
        if (savings.verdict) fields.push({ name: "Verdict", value: savings.verdict });

        if (savings.biggest.length) {
            fields.push({
                name: "Best deals",
                value: savings.biggest
                    .map(r => `**${r.title}**: paid ${money(r.paid, c)} (MSRP ${money(r.msrp, c)})`)
                    .join("\n").slice(0, 1000)
            });
        }
        if (savings.overpaid.length) {
            fields.push({
                name: "Cheaper elsewhere now",
                value: savings.overpaid.slice(0, 5)
                    .map(r => `**${r.title}**: paid ${money(r.paid, c)}, now ${money(r.best.price, c)} at ${r.best.shop}`)
                    .join("\n").slice(0, 1000)
            });
        }
    }

    return { color: COLOR, title: "Steam Value Checker", fields };
}

const csvCell = v => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formula injection from odd titles
    return `"${s.replace(/"/g, '""')}"`;
};

export function toCsv(rows, currency) {
    const head = ["Game", "Matched title", "Found", "Currency", "MSRP", "Steam price", "Steam discount %", "Cheapest price", "Cheapest store", "All-time low", "Paid"];
    const lines = rows.map(r => [
        r.title, r.approx ? r.matched : "", r.found ? "yes" : "no", currency,
        r.msrp, r.steam, r.cut || "", r.best?.price, r.best?.shop, r.atl, r.paid
    ].map(csvCell).join(","));
    return "﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n") + "\r\n";
}

import { steamArt } from "./art.js";
const GREEN = 0x57f287;
export const safeUrl = u => (typeof u === "string" && /^https:\/\//i.test(u) ? u : undefined);

export const STOP_ID = "alert_stop";
export const SNOOZE_ID = "alert_snooze", BELOW_ID = "alert_below", BELOW_MODAL_ID = "alert_m_below", STORY_ID = "alert_story";
export { steamArt };
export const itadArt = id => `https://assets.isthereanydeal.com/${encodeURIComponent(id)}/banner400.jpg`;
/** Game art for an alert: Steam's header when the Steam id is known, otherwise IsThereAnyDeal's banner. */
export const artUrl = item => (Number.isInteger(item?.appid) ? steamArt(item.appid) : item?.itad_id ? itadArt(item.itad_id) : undefined);

const LEVEL = {
    great: { color: 0xfee75c, icon: "🏆" },
    good: { color: GREEN, icon: "👍" },
    wait: { color: 0xf0883e, icon: "⏳" },
    info: { color: GREEN, icon: "💸" }
};

/**
 * One sale alert. `now` comes from alerts.current(). `art` is "image" (large, for a single alert),
 * "thumbnail" (small, when several alerts share a message) or null.
 */
export function alertEmbed(item, now, { trigger, lower = false, verdict = null, art = null, insight = null, proton = null, reviews = null, match = null, hours = null, facts = null } = {}) {
    const c = now.currency ?? "USD";
    const pct = Math.round((now.discount ?? 0) * 100);
    const lvl = LEVEL[verdict?.level] ?? LEVEL.info;
    const saves = now.regular != null && now.price != null && now.regular > now.price ? ` (you save ${money(now.regular - now.price, c)})` : "";
    const lines = [`**${money(now.price, c)}**${now.shop ? ` at **${now.shop}**` : ""}${saves}`];
    if (verdict) lines.unshift(`${lvl.icon} **${verdict.text}**`);
    const fields = [
        { name: "Regular", value: money(now.regular, c), inline: true },
        { name: "Discount", value: pct > 0 ? `${pct}% off` : "-", inline: true }
    ];
    if (match) fields.push({ name: "🎯 Match for you", value: `**${match.pct}%**${match.matched.length ? ` · fits your ${match.matched.join(" and ")} games` : ""}`, inline: false });
    if (hours) fields.push({ name: "⏱️ Your hours", value: hours, inline: false });
    if (now.atl !== null) fields.push({ name: "All-time low", value: money(now.atl, c), inline: true });
    const ends = saleEnds(now.expiry);
    if (ends) lines.push(ends);
    if (reviewLine(reviews)) lines.push(reviewLine(reviews));
    lines.push(...factLines(facts, { price: now.price, money: n => money(n, c) }));
    if (proton && protonLabel(proton)) lines.push(protonLabel(proton));
    if (insight) fields.push({ name: "Last 12 months", value: `\`${insight.spark}\`\n${insight.text}`.slice(0, 1000), inline: false });
    const art_ = art ? artUrl(item) : undefined;
    return {
        color: lvl.color,
        title: `${item.priority ? "⭐ " : ""}${lower ? `${item.title}: price dropped again` : pct > 0 ? `${item.title} is ${pct}% off` : `${item.title} is on sale`}`,
        url: safeUrl(now.url),
        description: lines.join("\n"),
        fields,
        image: art === "image" && art_ ? { url: art_ } : undefined,
        thumbnail: art === "thumbnail" && art_ ? { url: art_ } : undefined,
        footer: { text: `Your alert: ${trigger}  •  /alerts pause to stop  •  Prices by IsThereAnyDeal` }
    };
}

let gameOrigin = null;
/** Where the public game pages live, so alerts can point at them. */
export const setGamePageOrigin = url => { gameOrigin = url ? String(url).replace(/\/+$/, "") : null; };
const linkButton = (label, url) => ({ type: 2, style: 5, label: String(label).slice(0, 80), url });
const short = (t, n) => (t.length > n ? t.slice(0, n - 1) + "…" : t);

/** The button row under one alert: view the deal, Steam page, price history, stop watching. */
export function alertButtons(item, now, { single = true, lang = "en" } = {}) {
    const row = [];
    const L = k => tr(lang, k);
    const deal = safeUrl(now.url);
    if (deal) row.push(linkButton(single ? `${L("View deal")}${now.shop ? " at " + short(now.shop, 30) : ""}` : `Deal: ${short(item.title, 30)}`, deal));
    if (single && Number.isInteger(item.appid)) row.push(linkButton(L("Steam page"), `https://store.steampowered.com/app/${item.appid}/`));
    if (single && gameOrigin && Number.isInteger(item.appid)) row.push(linkButton(L("Price history"), `${gameOrigin}/game/${item.appid}`));
    else if (single && now.slug) row.push(linkButton(L("Price history"), `https://isthereanydeal.com/game/${encodeURIComponent(now.slug)}/info/`));
    if (item.id != null) row.push({ type: 2, style: 2, label: single ? L("Stop watching") : `Stop: ${short(item.title, 30)}`, custom_id: `${STOP_ID}:${item.id}` });
    return row.length ? { type: 1, components: row } : null;
}

/** A whole alert message for one member: up to 5 games, each with its art and its own buttons. */
export function alertPayload(hits, { trigger, verdict, lang = "en", pager = null, color = null }) {
    const single = hits.length === 1;
    const embedFor = (h, one) => ({ ...alertEmbed(h.item, h.now, { trigger: trigger(h.item), lower: h.reason === "lower", verdict: verdict(h.now), art: one ? "image" : "thumbnail", insight: h.insight ?? null, match: h.match ?? null, hours: h.hours ?? null, proton: h.proton ?? null, reviews: h.reviews ?? null, facts: h.facts ?? null }), ...(color != null ? { color } : {}) });
    const rowsFor = (h, one) => [alertButtons(h.item, h.now, { single: one, lang }),
        ...(one && h.item.id != null ? [{ type: 1, components: [
            { type: 2, style: 2, label: tr(lang, "Snooze 7 days"), custom_id: `${SNOOZE_ID}:${h.item.id}` },
            { type: 2, style: 2, label: tr(lang, "Only below a price…"), custom_id: `${BELOW_ID}:${h.item.id}` },
            { type: 2, style: 2, label: tr(lang, "Share this deal"), custom_id: `${STORY_ID}:${h.item.id}` }] }] : [])].filter(Boolean);
    const content = single ? undefined : `${hits.length} games on your wishlist hit your alert.`;
    // With a store to keep them in, several games become one card you page through, each with its own full set of buttons.
    if (pager && !single) return pagedPayload(pager, { content, pages: hits.map(h => ({ embed: embedFor(h, true), rows: rowsFor(h, true), label: h.item.title })) });
    return { content, embeds: hits.map(h => embedFor(h, single)), components: single ? rowsFor(hits[0], true) : hits.map(h => alertButtons(h.item, h.now, { single, lang })).filter(Boolean) };
}

/** What a member's supporter pass is and does. Same card whether or not they have one, so it doubles as the pitch. */
export function supporterEmbed({ active, until, founder, wall, boost }, publicUrl = null) {
    const perks = ["A Supporter role and badge", "Three extra profile themes and a glow", "Extra themes on the site and in the apps", "24 overlays instead of 12", `${Math.round((boost - 1) * 100)}% more XP`, "Your own color on your price-alert cards", "Gift a pass to a friend"];
    const when = until ? `<t:${Math.floor(until / 1000)}:D>` : null;
    const state = active ? `Your pass is active until ${when}.` : founder ? "Your pass has ended, but you stay a founding supporter." : "You don't have a pass yet.";
    const fields = [{ name: "What you get", value: perks.map(p => `• ${p}`).join("\n"), inline: false }];
    if (founder) fields.push({ name: "Founding supporter 🌟", value: "You were one of the first 50. That mark and your alert color are yours for good.", inline: false });
    if (wall) fields.push({ name: "On the supporter wall as", value: wall.slice(0, 24), inline: true });
    const url = publicUrl ? `${String(publicUrl).replace(/\/+$/, "")}/#/tip` : null;
    return { color: active || founder ? 0xf5b942 : COLOR, title: "Supporter pass", description: `${state}${url ? `\n\n[${active ? "Manage or extend it" : "Get a pass"}](${url})` : ""}`, fields, footer: { text: "Nothing in the bot is locked behind it. It just helps keep it running." } };
}

/**
 * The DM someone gets right after a pass is paid for or handed out: what they have, until when, and where to make it theirs.
 * `role` is how the Supporter role went ("ok", "not-a-member", ...), so someone outside the server is told how to get it.
 */
export function supporterThanks({ until, founding = false, giftFrom = null, role = "ok", boost = 1.25, tipUrl = null, profileUrl = null, inviteUrl = null }) {
    const when = `<t:${Math.floor(until / 1000)}:D>`, left = `<t:${Math.floor(until / 1000)}:R>`;
    const intro = giftFrom ? `<@${giftFrom}> gifted you a supporter pass, and it's now active. Enjoy it!` : "Your supporter pass is active, and it means a lot. Thanks for helping keep the bot running.";
    const perks = [
        role === "ok" ? "🎖️ **Supporter role** in our server" : role === "not-a-member" ? "🎖️ **Supporter role**, waiting for you in our server" : "🎖️ **Supporter role** in our server",
        "✨ **Badge and glow** on your profile page",
        "🎨 **Three extra profile themes**, and the supporter themes on the site and in every app",
        "🧩 **24 overlay slots** instead of 12",
        "💿 **Supporter stream looks**: holo foil, liquid chrome, aurora and gold record, plus extra lyric styles, camera frames and theme packs",
        "🎵 **Three times the Streamify allowance**",
        `⚡ **${Math.round((boost - 1) * 100)}% more XP**`,
        "🖌️ **Your own color** on your price-alert cards"
    ];
    const fields = [
        { name: "Active until", value: `${when}\n${left}`, inline: true },
        { name: "Status", value: founding ? "🌟 Founding supporter" : "💖 Supporter", inline: true },
        { name: "What you get", value: perks.join("\n"), inline: false }
    ];
    if (founding) fields.push({ name: "Founding supporter 🌟", value: "You're one of the first 50 supporters, so that mark stays on your profile for good, even after your pass ends.", inline: false });
    const todo = [];
    if (tipUrl) todo.push(`🖌️ [Pick your alert color and a name for the supporter wall](${tipUrl})`);
    if (profileUrl) todo.push(`🎨 [Try your new themes on your profile page](${profileUrl})`);
    else todo.push("🎨 Switch your profile page on to show off the badge and themes");
    todo.push("🎁 Know someone who'd like one? You can gift a pass from the same page.");
    if (role === "not-a-member" && inviteUrl) todo.unshift(`🎖️ [Join the server](${inviteUrl}) and your role is given as soon as you're in`);
    fields.push({ name: "Make it yours", value: todo.join("\n"), inline: false });
    const row = [];
    if (tipUrl) row.push({ type: 2, style: 5, label: "Customize", emoji: { name: "🖌️" }, url: tipUrl });
    if (profileUrl) row.push({ type: 2, style: 5, label: "My profile", emoji: { name: "✨" }, url: profileUrl });
    if (inviteUrl) row.push({ type: 2, style: 5, label: role === "not-a-member" ? "Join the server" : "Our server", emoji: { name: "💬" }, url: inviteUrl });
    return {
        embeds: [{ color: founding ? 0xf5b942 : 0xeb459e, title: founding ? "Thank you, founding supporter! 🌟" : "Thank you! 💖", description: intro, fields, footer: { text: "Everything else in the bot stays free for everyone." } }],
        components: row.length ? [{ type: 1, components: row }] : []
    };
}

/** The one nudge before a pass ends. `lastDay` is the final-day version. */
export function supporterReminder({ until, lastDay = false, founder = false, tipUrl = null }) {
    const ts = Math.floor(until / 1000);
    const losing = ["🎖️ Supporter role", "✨ Badge and glow on your profile", "🎨 Three extra profile themes", "🧩 24 overlay slots", "💿 Supporter stream looks", "⚡ Bonus XP", "🖌️ Your alert color"];
    const fields = [
        { name: lastDay ? "Ends" : "Ends on", value: `<t:${ts}:F>\n<t:${ts}:R>`, inline: true },
        { name: "Stacks on top", value: "Anything you add is tacked on after the time you have left, so nothing is wasted.", inline: true },
        { name: "What goes when it ends", value: losing.join("\n"), inline: false }
    ];
    if (founder) fields.push({ name: "Founding supporter 🌟", value: "Your founding mark stays on your profile for good, pass or no pass.", inline: false });
    return {
        embeds: [{ color: lastDay ? 0xed4245 : 0xf5b942, title: lastDay ? "⏳ Last day of your supporter pass" : "⏳ Your supporter pass ends soon", description: "Thanks for backing the bot, it really does keep it going. If you'd like to keep everything above, you can add more time whenever you like.", fields, footer: { text: "No subscription, nothing renews by itself." } }],
        components: tipUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Add more time", emoji: { name: "💖" }, url: tipUrl }] }] : []
    };
}

/** Sent to whoever bought a gift pass, once it has landed. */
export function giftSentEmbed({ to, until, tipUrl = null }) {
    return {
        embeds: [{ color: 0xeb459e, title: "Your gift has landed 🎁", description: `<@${to}> now has a supporter pass. Thank you for backing the bot, and for being kind to a friend.`, fields: [{ name: "Their pass runs until", value: `<t:${Math.floor(until / 1000)}:D>`, inline: true }, { name: "What they got", value: "🎖️ Role · ✨ Badge · 🎨 Themes · ⚡ XP", inline: true }], footer: { text: "They've been sent a DM about it too." } }],
        components: tipUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Gift another", emoji: { name: "🎁" }, url: tipUrl }] }] : []
    };
}

/** The DM after a Top.gg vote. */
export function voteThanksEmbed({ got, expiresAt = null, total = 0, voteUrl = null }) {
    const fields = [{ name: "Your reward", value: got, inline: false }];
    if (expiresAt) fields.push({ name: "Vote again", value: `<t:${Math.floor(expiresAt / 1000)}:R>`, inline: true });
    if (total) fields.push({ name: "Votes so far", value: String(total), inline: true });
    return {
        embeds: [{ color: 0xff9800, title: "Thanks for the vote! 🗳️", description: "Every vote helps more people find the bot.", fields }],
        components: voteUrl && !expiresAt ? [{ type: 1, components: [{ type: 2, style: 5, label: "Vote on Top.gg", url: voteUrl }] }] : []
    };
}

/** The DM when the owner changes the status of someone's feature request. */
export function ideaStatusEmbed({ title, status, label, note = "", url = null }) {
    const icon = { shipped: "🚀", rejected: "❌", planned: "🗓️", in_development: "🛠️", duplicate: "🔁", on_hold: "⏸️" }[status] ?? "🔎";
    const fields = [{ name: "Status", value: `${icon} **${label}**`, inline: true }];
    if (note) fields.push({ name: "A note from the owner", value: String(note).slice(0, 1000), inline: false });
    return {
        embeds: [{ color: status === "rejected" ? 0xed4245 : status === "shipped" ? 0x57f287 : 0x5865f2, title: `💡 ${String(title).slice(0, 240)}`, description: status === "shipped" ? "Your idea is live. Thanks for suggesting it!" : "There's an update on your idea.", fields, footer: { text: "Steam Value Checker feature requests" } }],
        components: url ? [{ type: 1, components: [{ type: 2, style: 5, label: "See your idea", emoji: { name: "💡" }, url }] }] : []
    };
}

/** The DM someone gets when a moderator acts on them. */
export function modNoticeEmbed({ verb, server, reason = "", extra = "" }) {
    const icon = { warned: "⚠️", "timed out": "⏳", kicked: "👢", banned: "🔨" }[verb] ?? "🛡️";
    const fields = [{ name: "Server", value: String(server).slice(0, 100), inline: true }, { name: "Action", value: `${icon} ${verb[0].toUpperCase()}${verb.slice(1)}${extra}`, inline: true }];
    if (reason) fields.push({ name: "Reason", value: String(reason).slice(0, 1000), inline: false });
    return { embeds: [{ color: verb === "warned" ? 0xf5b942 : 0xed4245, title: `You were ${verb} in ${String(server).slice(0, 100)}`, fields, footer: { text: "Questions about this go to the server's moderators, not the bot." } }], allowed_mentions: { parse: [] } };
}

export const WISHLIST_PER_PAGE = 15;

/** Wishlist overview table: one line per game with current price and discount. */
/** A short tag for the wishlist table: a tick once the rule is met, or how far off it is. */
const gapTag = (g, currency) => !g ? "" : g.met ? " ✓" : g.price !== undefined ? ` (-${money(g.price, currency)})` : g.percent !== undefined ? ` (+${g.percent}%)` : "";

export function wishlistEmbed(rows, page, currency) {
    const pages = Math.max(1, Math.ceil(rows.length / WISHLIST_PER_PAGE));
    const head = `${fit("Game", 26)} ${left("Now", 9)} ${left("Off", 5)} ${fit("Store", 11)} Alert`;
    const body = rows.slice(page * WISHLIST_PER_PAGE, (page + 1) * WISHLIST_PER_PAGE).map(r => {
        const price = r.best?.price ?? null;
        const off = r.discount > 0 ? `${Math.round(r.discount * 100)}%` : "-";
        return `${fit(r.title, 26)} ${left(money(price, currency), 9)} ${left(off, 5)} ${fit(r.best?.shop ?? "-", 11)} ${r.alert}${gapTag(r.gap, currency)}`;
    });
    return {
        color: COLOR,
        description: fence([head, ...body]),
        footer: { text: `Page ${page + 1}/${pages}  •  ${rows.length} games  •  Prices by IsThereAnyDeal` }
    };
}

const PURPLE = 0x8b7bff;
const stamp = ms => `<t:${Math.floor(ms / 1000)}:R>`;
/** "Sale ends in 9 hours", only when the store gave an end date that is still ahead (and not years away, which means no real end). */
export function saleEnds(expiry, now = Date.now()) {
    if (!Number.isFinite(expiry) || expiry <= now || expiry - now > 90 * 86400_000) return null;
    return `${expiry - now <= 86400_000 ? "⏰" : "⏳"} Sale ends ${stamp(expiry)} (<t:${Math.floor(expiry / 1000)}:f>)`;
}

/** A watched game appeared in a bundle. `hit` is { item, bundle }. */
export function bundleEmbed({ item, bundle }) {
    const fields = [{ name: "Bundle", value: bundle.title.slice(0, 200), inline: true }];
    if (bundle.shop) fields.push({ name: "Store", value: bundle.shop, inline: true });
    if (bundle.price !== undefined) fields.push({ name: "From", value: money(bundle.price, bundle.currency ?? "USD"), inline: true });
    if (bundle.expiry) fields.push({ name: "Ends", value: stamp(bundle.expiry), inline: true });
    return { color: PURPLE, title: `${item.title} is in a bundle`, url: safeUrl(dealUrl({ key: `bundle:${bundle.id ?? bundle.url}`, kind: "bundle", title: bundle.title, shop: bundle.shop, url: bundle.url, image: artUrl(item), price: bundle.price !== undefined ? money(bundle.price, bundle.currency ?? "USD") : null, games: [item.title], expiry: bundle.expiry })), thumbnail: artUrl(item) ? { url: artUrl(item) } : undefined, fields, footer: { text: "Bundle alerts can be turned off with /alerts bundles  •  Data by IsThereAnyDeal" } };
}

/** A watched game is being given away. */
export function giveawayEmbed({ item, giveaway }) {
    const fields = [{ name: "Giveaway", value: giveaway.title.slice(0, 200), inline: true }];
    if (giveaway.shop) fields.push({ name: "Where", value: giveaway.shop, inline: true });
    if (giveaway.expiry) fields.push({ name: "Ends", value: stamp(giveaway.expiry), inline: true });
    return { color: GREEN, title: `🎁 ${item.title} is free right now`, url: safeUrl(dealUrl({ key: `free:${giveaway.id ?? giveaway.url}`, kind: "free", title: item.title, shop: giveaway.shop, url: giveaway.url, image: artUrl(item), expiry: giveaway.expiry })), thumbnail: artUrl(item) ? { url: artUrl(item) } : undefined, fields, footer: { text: "Giveaway alerts can be turned off with /alerts bundles  •  Data by IsThereAnyDeal" } };
}

/** A watched game joined a subscription (Game Pass, Prime Gaming...), or is about to leave one. */
export function subEmbed({ item, sub, kind }) {
    const leaving = kind === "subleave";
    const fields = [{ name: "Service", value: `${subIcon(sub.name)} ${sub.name}`, inline: true }];
    if (sub.leaving) fields.push({ name: leaving ? "Leaves" : "Until", value: `${stamp(sub.leaving)}\n<t:${Math.floor(sub.leaving / 1000)}:D>`, inline: true });
    return {
        color: leaving ? 0xfaa61a : GREEN, title: leaving ? `⏳ ${item.title} is leaving ${sub.name}` : `📦 ${item.title} is on ${sub.name}`,
        description: leaving ? `If you want to play it with ${sub.name}, don't wait.` : `It's in the ${sub.name} catalog now, so you may not need to buy it.`,
        thumbnail: artUrl(item) ? { url: artUrl(item) } : undefined, fields,
        footer: { text: "Subscription alerts can be turned off with /alerts bundles  •  Data by IsThereAnyDeal" }
    };
}
// Where to look the game up on each service. Falls back to a web search for the game plus the service name.
const SUB_LINKS = [
    ["game pass", t => `https://www.xbox.com/en-US/search?q=${t}`], ["prime", t => `https://gaming.amazon.com/home?q=${t}`], ["luna", () => "https://luna.amazon.com/"],
    ["humble", () => "https://www.humblebundle.com/games"], ["ubisoft", () => "https://www.ubisoft.com/en-us/ubisoftplus"], ["ea play", t => `https://www.ea.com/ea-play?q=${t}`],
    ["ps plus", t => `https://store.playstation.com/search/${t}`], ["playstation", t => `https://store.playstation.com/search/${t}`]
];
export function subLink(sub, title) {
    const t = encodeURIComponent(String(title ?? "")), name = String(sub?.name ?? "").toLowerCase();
    const hit = SUB_LINKS.find(([k]) => name.includes(k));
    return hit ? hit[1](t) : `https://www.google.com/search?q=${encodeURIComponent(`${title} ${sub?.name ?? ""}`)}`;
}
const SUB_ICON = { "game pass": "🎮", "prime": "📦", "luna": "🌙", "humble": "💚", "ubisoft": "🔷", "ea play": "🅴", "playstation": "🎮", "ps plus": "🎮" };
const subIcon = name => SUB_ICON[Object.keys(SUB_ICON).find(k => String(name).toLowerCase().includes(k))] ?? "📦";

/** Weekly digest: best sales on the wishlist. Returns null when nothing is on sale. */
/** The games behind a digest, as plain data the dashboard can expand: picture, price, discount and a link to the deal. */
export function digestItems(rows, currency, { limit = 25 } = {}) {
    return rows.filter(r => r.discount > 0 && r.best).sort((a, b) => b.discount - a.discount).slice(0, limit).map(r => ({
        gid: r.itad_id ?? null, title: r.title, image: artUrl(r) ?? null, price: money(r.best.price, currency), discount: Math.round(r.discount * 100), shop: r.best.shop,
        low: Boolean(r.verdict && r.verdict.level === "great"), url: safeUrl(r.best.url) ?? null, ends: r.best.expiry && r.best.expiry > Date.now() && r.best.expiry - Date.now() < 90 * 86400_000 ? r.best.expiry : null
    }));
}

export function digestEmbed(rows, currency, { limit = 10 } = {}) {
    const onSale = rows.filter(r => r.discount > 0 && r.best).sort((a, b) => b.discount - a.discount);
    if (!onSale.length) return null;
    const lines = onSale.slice(0, limit).map(r => {
        const tag = r.verdict && r.verdict.level === "great" ? " (all-time low)" : "";
        const link = safeUrl(r.best.url);
        return `${link ? `[**${r.title}**](${link})` : `**${r.title}**`}: ${money(r.best.price, currency)} (-${Math.round(r.discount * 100)}%) at ${r.best.shop}${tag}${r.best.expiry && r.best.expiry > Date.now() && r.best.expiry - Date.now() < 30 * 86400_000 ? ` · ends ${stamp(r.best.expiry)}` : ""}`;
    });
    if (onSale.length > limit) lines.push(`…and ${onSale.length - limit} more. Open /me wishlist view for the full list.`);
    return { color: COLOR, title: "Your weekly wishlist digest", description: `${onSale.length} of ${rows.length} games are on sale.\n\n${lines.join("\n")}`.slice(0, 4000), footer: { text: "Turn off with /alerts digest  •  Prices by IsThereAnyDeal" } };
}

/** Library overview for Discord. */
export function libraryEmbed(view, currency) {
    const t = view.totals;
    const lines = [
        `${"Games".padEnd(16)} ${left(String(t.games), 11)}`,
        `${"You paid".padEnd(16)} ${left(money(t.paid, currency), 11)}${t.paidGames < t.games ? `  (${t.paidGames} with a price)` : ""}`,
        `${"MSRP (all)".padEnd(16)} ${left(money(t.msrp, currency), 11)}`,
        `${"Cheapest now".padEnd(16)} ${left(money(t.cheapest, currency), 11)}`,
        `${"Saved vs MSRP".padEnd(16)} ${left(money(t.saved, currency), 11)}${t.msrpPaid > 0 ? `  (${Math.round(t.savedPct)}%)` : ""}`
    ];
    const top = [...view.rows].filter(r => r.saved !== null).sort((a, b) => b.saved - a.saved).slice(0, 5)
        .map(r => `**${r.title}**: paid ${money(r.paid, currency)}, MSRP ${money(r.msrp, currency)}`).join("\n");
    const fields = [{ name: "Your library", value: fence(lines) }];
    if (top) fields.push({ name: "Best deals", value: top.slice(0, 1000) });
    return { color: COLOR, title: "Library value", fields, footer: { text: "Prices by IsThereAnyDeal" } };
}

/** The /bot status card, the same data as the Status page. */
export function statusEmbed(snap, about, publicUrl = null) {
    const ICON = { operational: "🟢", degraded: "🟡", down: "🔴", unknown: "⚪" };
    const HEAD = { operational: "All systems operational", degraded: "Some systems are degraded", down: "Major outage" };
    const fields = snap.components.map(c => ({ name: `${ICON[c.state] ?? "⚪"} ${c.name}`, value: c.detail ? `${c.state}: ${c.detail}` : c.state, inline: true }));
    const up = snap.uptime;
    const bits = [up.pct90 !== null ? `**${up.pct90}%** uptime over 90 days` : null, about?.uptime ? `Running for **${about.uptime}**` : null, about?.pingMs != null ? `Latency **${about.pingMs} ms**` : null].filter(Boolean);
    return {
        color: snap.overall === "operational" ? GREEN : snap.overall === "degraded" ? 0xf2b84b : 0xed4245,
        title: `${ICON[snap.overall] ?? "⚪"} ${HEAD[snap.overall] ?? "Checking"}`, description: bits.join("  •  ") || undefined, fields,
        footer: { text: publicUrl ? `Full history: ${publicUrl}/#/status` : "Checked every minute" }
    };
}

/** The /server serverstats card. Opted-in members only, and only counts: nobody is named for what they want. */
export function serverStatsEmbed(s) {
    if (!s.members) return { color: COLOR, title: "Server stats", description: "Nobody here has opted in yet. Members turn it on with `/alerts share`, then the numbers appear." };
    const fields = [
        { name: "Members counted", value: String(s.members), inline: true },
        { name: "Games in libraries", value: String(s.games), inline: true },
        { name: "Saved vs MSRP", value: s.saved > 0 ? money(s.saved, "USD") : "-", inline: true }
    ];
    if (s.mostWanted.length) fields.push({ name: "Most wanted", value: s.mostWanted.map((g, n) => `${n + 1}. **${g.title}** (${g.watchers})`).join("\n").slice(0, 1000) });
    if (s.sharedList.length) fields.push({ name: "Top of the server list", value: s.sharedList.map(g => `**${g.title}** (${g.votes} votes)`).join("\n").slice(0, 1000) });
    fields.push({ name: "Sale alerts, last 30 days", value: String(s.alerts30d), inline: true });
    return { color: COLOR, title: "Server stats", description: "Members who opted in with `/alerts share`.", fields, footer: { text: "Counts only. Nobody is named for what they want." } };
}

/** The backlog card: how much sits unplayed and what to play next. */
/** The wallet planner's answer: what to buy with the budget and why. */
export function walletEmbed(plan, budget, currency) {
    if (!plan.picks.length) return { color: COLOR, title: "Wallet planner", description: `Nothing on your wishlist that you don't own is priced at or under **${money(budget, currency)}** right now. Try a bigger budget, or check back after the next sale.`, footer: { text: "Prices by IsThereAnyDeal" } };
    const lines = plan.picks.map(p => `**${p.title}** ${money(p.price, currency)}${p.discount > 0 ? ` (-${Math.round(p.discount * 100)}%)` : ""}\n${p.why}`);
    const out = []; let len = 0;
    for (const l of lines) { if (len + l.length > 3400) break; out.push(l); len += l.length + 2; }
    const more = lines.length - out.length;
    return {
        color: GREEN, title: `Best use of ${money(budget, currency)}`,
        description: out.join("\n\n") + (more > 0 ? `\n\n…and ${more} more` : ""),
        fields: [
            { name: "Spend", value: money(plan.spent, currency), inline: true },
            { name: "Left over", value: money(plan.left, currency), inline: true },
            { name: "Saved vs full price", value: money(plan.saved, currency), inline: true }
        ],
        footer: { text: `Picked from ${plan.considered} game${plan.considered === 1 ? "" : "s"} you can afford  •  Prices by IsThereAnyDeal` }
    };
}

export function backlogEmbed(view, next, forecast = null) {
    const t = view.totals, c = view.currency;
    const fields = [
        { name: "Not started", value: `**${t.backlogGames}** game${t.backlogGames === 1 ? "" : "s"}${t.backlogPaid > 0 ? `\n${money(t.backlogPaid, c)} spent` : ""}`, inline: true },
        { name: "Playing", value: String(t.playing), inline: true },
        { name: "Finished", value: String(t.finished), inline: true }
    ];
    if (next) {
        fields.push({ name: "🎯 Play next", value: `**${next.pick.title}**\n${next.why}`.slice(0, 1000) });
        if (next.others.length) fields.push({ name: "Also in the running", value: next.others.map(o => o.title).join("\n").slice(0, 500) });
    }
    if (forecast && forecast.games) fields.push({ name: "🗓️ Finish date, if you keep your pace", value: `${forecast.label}\nAbout ${forecast.hoursNeeded.toLocaleString("en-US")} hours at ${forecast.perGame} hours a game${forecast.perGameBasis === "finished" ? " (what your finished games took)" : ""}. It's a guess from your own habits.`.slice(0, 1000) });
    return { color: COLOR, title: "Your backlog", description: "Mark games with `/me library status`. Games are in your backlog until you change them.", fields, footer: { text: "Prices by IsThereAnyDeal" } };
}

/** Several members of a server are watching the same game and it just hit their alert. */
export function groupEmbed(title, count, now) {
    const c = now.currency ?? "USD";
    const off = now.discount > 0 ? ` (-${Math.round(now.discount * 100)}%)` : "";
    return {
        color: GREEN,
        title: `${count} members are watching ${title}`,
        url: safeUrl(now.url),
        description: `It just dropped to **${money(now.price, c)}**${off}${now.shop ? ` at ${now.shop}` : ""}.`,
        footer: { text: "Only members who opted in are counted  •  /alerts share to join or leave" }
    };
}

/** One game's price and lows, for /me wishlist check. */
export function checkEmbed(title, now, verdict, advice = null, subs = [], reviews = null, facts = null) {
    const c = now.currency ?? "USD";
    const fields = [
        { name: "Price now", value: money(now.price, c), inline: true },
        { name: "Regular", value: money(now.regular, c), inline: true },
        { name: "Store", value: now.shop ?? "-", inline: true },
        { name: "3-month low", value: money(now.low3m, c), inline: true },
        { name: "1-year low", value: money(now.low1y, c), inline: true },
        { name: "All-time low", value: money(now.atl, c), inline: true }
    ];
    const ends = saleEnds(now.expiry);
    if (ends) fields.push({ name: "Sale ends", value: ends.replace(/^\S+ Sale ends /, "") });
    if (reviewLine(reviews)) fields.push({ name: "Steam reviews", value: reviewLine(reviews) });
    const extra = factLines(facts, { price: now.price, money: n => money(n, c) });
    if (extra.length) fields.push({ name: "About the game", value: extra.join("\n") });
    if (advice) fields.push({ name: `${{ buy: "🟢", lean_buy: "🟢", lean_wait: "🟡", wait: "🟠" }[advice.verdict]} Buy now or wait? ${advice.label}`, value: advice.reasons.join(" ") });
    if (subs?.length) fields.push({ name: "📦 Included with", value: subs.slice(0, 5).map(s => `**${s.name}**${s.leaving ? ` (leaves ${stamp(s.leaving)})` : ""}`).join("  •  ") + "\nIf you have it, you may not need to buy this." });
    return {
        color: verdict && verdict.level === "great" ? GREEN : COLOR,
        title, url: safeUrl(now.url), fields,
        description: verdict ? `**${verdict.text}**` : undefined,
        footer: { text: "Prices by IsThereAnyDeal" }
    };
}

/** A member's shared wishlist as a short card: the best deals first. `page` is publicWishlist()'s result. */
export function contextWishlistEmbed(name, page, link = null, both = []) {
    const games = page.games ?? [];
    if (!games.length) return { color: COLOR, title: `${name}'s wishlist`, description: "Nothing on it yet.", url: safeUrl(link) ?? undefined };
    const line = g => `• **${g.title}**: ${g.price != null ? `${money(g.price, g.currency)}${g.shop ? ` at ${g.shop}` : ""}${g.discount > 0 ? ` (${g.discount}% off)` : ""}` : "no price yet"}${g.claim ? " 🎁 someone's on it" : ""}`;
    const onSale = games.filter(g => g.discount > 0).length;
    const shared = both.length ? [{ name: `🤝 You both want ${both.length === 1 ? "this" : both.length}`, value: both.slice(0, 6).map(g => `• **${g.title}**${g.price != null ? `: ${money(g.price, g.currency)}${g.discount > 0 ? ` (${g.discount}% off)` : ""}` : ""}`).join("\n").slice(0, 1000) + (both.length > 6 ? `\n…and ${both.length - 6} more` : ""), inline: false }] : [];
    return {
        color: COLOR, title: `${name}'s wishlist`, url: safeUrl(link) ?? undefined, fields: shared,
        description: `${games.length} game${games.length === 1 ? "" : "s"}${onSale ? `, ${onSale} on sale right now` : ""}. Best deals first:\n${games.slice(0, 8).map(line).join("\n")}${games.length > 8 ? `\n…and ${games.length - 8} more` : ""}`.slice(0, 4000),
        footer: { text: "Shared by them with /me publicpage  •  Prices by IsThereAnyDeal" }
    };
}

/** Right-click a game title: which sharing members of the server own it. */
export function ownersEmbed(name, owners) {
    if (!owners.length) return { color: COLOR, title: `Who owns ${name}?`, description: "Nobody in this server who shares their library owns it. Members opt in with `/alerts share`." };
    const hrs = m => (m >= 60 ? `${Math.round(m / 60)}h played` : "not played yet");
    const lines = owners.slice(0, 15).map(o => `• <@${o.discord_id}> - ${hrs(o.minutes ?? 0)}`);
    return { color: COLOR, title: `Who owns ${name}?`, description: `${owners.length} member${owners.length === 1 ? "" : "s"} in this server:\n${lines.join("\n")}${owners.length > 15 ? `\n…and ${owners.length - 15} more.` : ""}`, footer: { text: "Only members who share their library are counted" } };
}

/** /coop: the owners of a game, split into people who already play it and people who never opened it. */
export function coopEmbed(name, owners, { ping = false } = {}) {
    if (!owners.length) return { color: COLOR, title: `Co-op: ${name}`, description: "Nobody here who shares their library owns it yet. Members opt in with `/alerts share`." };
    const playing = owners.filter(o => (o.minutes ?? 0) >= 60), fresh = owners.filter(o => (o.minutes ?? 0) < 60);
    const list = (rows, f) => rows.slice(0, 12).map(f).join("\n") + (rows.length > 12 ? `\n...and ${rows.length - 12} more` : "");
    const fields = [];
    if (playing.length) fields.push({ name: `Already playing (${playing.length})`, value: list(playing, o => `<@${o.discord_id}> · ${Math.round(o.minutes / 60)}h`) });
    if (fresh.length) fields.push({ name: `Own it, haven't started (${fresh.length})`, value: list(fresh, o => `<@${o.discord_id}>`) });
    return { color: COLOR, title: `Co-op: ${name}`, description: `${owners.length} ${owners.length === 1 ? "member owns" : "members own"} it. ${owners.length >= 2 ? "Enough for a group." : "Need one more to make a group."}`, fields, footer: { text: ping ? "Pinged because the host asked." : "Only you can see this. Run it again with ping on to invite them." } };
}

/** Right-click "Play together": shared games that work for two. */
export function playTogetherEmbed(name, r) {
    if (!r.shared) return { color: COLOR, title: `Play together with ${name}`, description: "You don't own any of the same games yet." };
    if (!r.picks.length) return { color: COLOR, title: `Play together with ${name}`, description: `You share ${r.shared} game${r.shared === 1 ? "" : "s"}, but none are tagged co-op or multiplayer${r.untagged ? ` (${r.untagged} haven't been tagged yet, so check back later)` : ""}.` };
    const hrs = m => (m >= 60 ? `${Math.round(m / 60)}h played between you` : "not played yet");
    const lines = r.picks.slice(0, 10).map(g => `• **${g.title}** ${g.coop ? "(co-op) " : ""}- ${hrs(g.minutes)}`);
    return { color: COLOR, title: `Play together with ${name}`, description: `${r.picks.length} shared game${r.picks.length === 1 ? "" : "s"} you can play together. Ones you've barely touched come first:\n${lines.join("\n")}${r.picks.length > 10 ? `\n…and ${r.picks.length - 10} more.` : ""}`, footer: { text: `Tags come from Steam${r.untagged ? `  •  ${r.untagged} shared games not tagged yet` : ""}` } };
}

/** Right-click "Gift ideas": the games on their shared wishlist that are on sale and that nobody has claimed yet. */
export function giftIdeasEmbed(name, page, link = null) {
    const picks = (page.games ?? []).filter(g => g.discount > 0 && !g.claim).slice(0, 8);
    const url = safeUrl(link) ?? undefined;
    if (!picks.length) return { color: COLOR, title: `Gift ideas for ${name}`, url, description: "Nothing on their wishlist is on sale and unclaimed right now. Their full list is under **See their wishlist**.", footer: { text: "Prices by IsThereAnyDeal" } };
    const line = g => `• **${g.title}**: ${money(g.price, g.currency)}${g.shop ? ` at ${g.shop}` : ""} (${g.discount}% off)`;
    return { color: COLOR, title: `Gift ideas for ${name}`, url, description: `On sale right now, and not claimed by anyone yet:\n${picks.map(line).join("\n")}`, footer: { text: "Shared by them with /me publicpage  •  Prices by IsThereAnyDeal" } };
}

/** The server's shared list with votes and prices. */
export function serverListEmbed(rows, currency, limit = 15) {
    if (!rows.length) return { color: COLOR, title: "Server wishlist", description: "Nothing here yet. Add a game with `/server serverlist add`." };
    const lines = rows.slice(0, limit).map(r => {
        const price = r.best ? `${money(r.best.price, currency)}${r.discount > 0 ? ` (-${Math.round(r.discount * 100)}%)` : ""}` : "no price";
        return `**${r.votes}** ${r.votes === 1 ? "vote" : "votes"}  •  **${r.title}**: ${price}${r.verdict && r.verdict.level === "great" ? " (all-time low)" : ""}`;
    });
    if (rows.length > limit) lines.push(`…and ${rows.length - limit} more.`);
    return { color: COLOR, title: "Server wishlist", description: lines.join("\n").slice(0, 4000), footer: { text: "Vote with /server serverlist vote  •  Prices by IsThereAnyDeal" } };
}

/** Opt-in leaderboard. Members are mentioned, which shows their name without pinging anyone. */
export function leaderboardEmbed(entries) {
    if (!entries.length) {
        return { color: COLOR, title: "Savings leaderboard", description: "Nobody has joined yet. Members can opt in with `/alerts share`, then add games with prices using `/me library`." };
    }
    const medal = ["1.", "2.", "3."];
    const lines = entries.map((e, i) => `${medal[i] ?? `${i + 1}.`} <@${e.discord_id}>: **${e.savedPct.toFixed(0)}%** saved across ${e.games} games`);
    return { color: COLOR, title: "Savings leaderboard", description: lines.join("\n"), footer: { text: "Only members who opted in. Ranked by percent saved vs MSRP." } };
}

export function leagueEmbed(entries) {
    if (!entries.length) return { color: COLOR, title: "Backlog league", description: "Nobody has finished a game this month yet. Members opt in with `/alerts share`, then mark games finished with `/me library`." };
    const lines = entries.map((e, i) => `${i + 1}. <@${e.discord_id}>: **${e.done}** finished`);
    return { color: COLOR, title: "Backlog league: finished this month", description: lines.join("\n"), footer: { text: "Only members who opted in. Resets on the 1st (UTC)." } };
}

export function bundlesEmbed(v) {
    if (!v.bundles.length) return { color: COLOR, title: "Your bundles", description: "No bundles yet. Add one with `/me library bundle` (name, what you paid and the games)." };
    const lines = v.bundles.slice(0, 10).map(b => `**#${b.id} ${b.name}**: paid ${money(b.paid, v.currency)} for ${b.games} games worth ${money(b.msrp, v.currency)} (${money(b.perGame, v.currency)} each). ${b.verdict ? b.verdict.text + "." : ""} Played ${b.played} of ${b.games}, ${b.hours} hours.`);
    return { color: COLOR, title: "Your bundles", description: lines.join("\n"), footer: { text: `Total paid ${money(v.totals.paid, v.currency)} for games worth ${money(v.totals.msrp, v.currency)} at full price.` } };
}

export function boardEmbed(title, entries, footer) {
    if (!entries.length) return { color: COLOR, title, description: "Nobody has joined yet. Members can opt in with `/alerts share`.", footer: { text: footer } };
    return { color: COLOR, title, description: entries.map((e, i) => `${i + 1}. <@${e.discord_id}>: **${e.label}**`).join("\n"), footer: { text: footer } };
}

export function badgesEmbed(tc) {
    const lines = tc.badges.map(b => `${b.icon} **${b.name}** ${b.tier ? `· ${b.tier}` : "· not yet"} (${b.value} ${b.unit}${b.next ? `, next at ${b.next}` : ""})`);
    return { color: COLOR, title: `Trophy case: ${tc.earned} of ${tc.total}`, description: lines.join("\n"), footer: { text: "Worked out from your library and monthly challenge." } };
}

/** The member's recent alerts. */
export function alertHistoryEmbed(entries) {
    if (!entries.length) return { color: COLOR, title: "Recent alerts", description: "No alerts yet." };
    const label = { sale: "sale", bundle: "bundle", giveaway: "free", digest: "digest", group: "group", release: "release", friend: "friend" };
    const lines = entries.slice(0, 15).map(e => {
        const when = `<t:${Math.floor(e.at / 1000)}:d>`;
        const price = Number.isFinite(e.price) ? ` at ${e.price.toFixed(2)}` : "";
        return `${when}  ${label[e.kind] ?? e.kind}  **${e.title}**${price}${e.shop ? ` (${e.shop})` : ""}`;
    });
    return { color: COLOR, title: "Recent alerts", description: lines.join("\n").slice(0, 4000) };
}

export const FREE_CLAIM_ALL_ID = "free_claim_all";
const MAX_FREE_PER_MESSAGE = 10;

/**
 * Free games on one platform, as one message. Each game has a link embed. One game gets a "Claim game" link button;
 * several get "Claim all" (which replies with every link) plus link buttons for the first few.
 */
/** Art for a free game: Steam's header when the link is a Steam store page, otherwise IsThereAnyDeal's banner. */
export function freeArt(g) {
    if (typeof g?.art === "string" && g.art.startsWith("https://")) return g.art;
    const app = /store\.steampowered\.com\/app\/(\d+)/i.exec(g?.url ?? "");
    if (app) return steamArt(app[1]);
    return g?.gameIds?.[0] ? itadArt(g.gameIds[0]) : undefined;
}

const SHOP_ICON = { steam: "🎮", epic: "🛒", gog: "🟣", itch: "🎲", humble: "💚", ubisoft: "🔷", amazon: "📦", prime: "📦" };
export const shopIcon = shop => SHOP_ICON[Object.keys(SHOP_ICON).find(k => String(shop).toLowerCase().includes(k))] ?? "🎁";

/** Steam news for games a member owns or wants: one card per post, paged when there are several. `posts` carry `gameTitle`. */
export function newsEmbed(p) {
    return {
        color: p.patch ? 0x57f287 : 0x66c0f4, title: `${p.patch ? "🛠️" : "📰"} ${p.gameTitle}: ${p.title}`.slice(0, 256), url: safeUrl(p.url),
        description: p.summary || "Open the post to read it.", timestamp: new Date(p.date).toISOString(),
        image: safeUrl(p.image) ? { url: p.image } : undefined, thumbnail: safeUrl(p.image) ? undefined : { url: steamArt(p.appid) },
        footer: { text: `${p.patch ? "Patch notes" : "Announcement"}  •  Steam news  •  /alerts news to change this` }
    };
}
export function newsPayload(posts, { pager = null } = {}) {
    const list = posts.filter(p => safeUrl(p.url)).slice(0, 8);
    if (!list.length) return null;
    const row = p => ({ type: 1, components: [linkButton("Read the post", safeUrl(p.url)), ...(safeUrl(p.video) ? [linkButton("▶ Watch the video", safeUrl(p.video))] : [])] });
    const base = list.length === 1 ? `News for ${list[0].gameTitle}` : `${list.length} news posts for your games`;
    // A video link in the message text is what makes Discord show a player under the card.
    const withVideo = (text, p) => safeUrl(p.video) ? `${text}\n${safeUrl(p.video)}` : text;
    if (pager && list.length > 1) return pagedPayload(pager, { content: base, pages: list.map(p => ({ embed: newsEmbed(p), rows: [row(p)], label: p.gameTitle, ...(safeUrl(p.video) ? { content: withVideo(p.gameTitle, p) } : {}) })) });
    return { content: list.length === 1 ? withVideo(base, list[0]) : base, embeds: list.slice(0, 4).map(newsEmbed), components: list.length === 1 ? [row(list[0])] : [] };
}

/** "Next on Epic": free games that haven't started yet, as one message with a card each. */
export function epicSoonPayload(games) {
    const list = games.filter(g => safeUrl(g.url)).slice(0, 4);
    if (!list.length) return null;
    const big = list.length <= 2;
    const embeds = list.map((g, n) => ({
        color: 0x0078f2, title: `🔜 ${g.title}`.slice(0, 256), url: safeUrl(g.url),
        description: `## FREE ${stamp(g.start)}  •  🛒 Epic Games Store\nIt becomes free to keep on <t:${Math.floor(g.start / 1000)}:f>${g.end ? ` and stays free until <t:${Math.floor(g.end / 1000)}:f>` : ""}.`,
        fields: [
            { name: "Starts", value: stamp(g.start), inline: true },
            ...(g.end ? [{ name: "Ends", value: stamp(g.end), inline: true }] : []),
            ...(g.regular ? [{ name: "Normally", value: `~~${money(g.regular.amount, g.regular.currency)}~~ **free**`, inline: true }] : [])
        ],
        image: big && safeUrl(g.art) ? { url: g.art } : undefined, thumbnail: !big && safeUrl(g.art) ? { url: g.art } : undefined,
        footer: n === list.length - 1 ? { text: "Nothing to claim yet. We'll ping you again when it's live  •  Data from the Epic Games Store" } : undefined
    }));
    const content = list.length === 1 ? "Coming soon: a free game on Epic" : `Coming soon: ${list.length} free games on Epic`;
    const link = (label, url) => ({ type: 2, style: 5, label: label.slice(0, 80), url });
    return { content, embeds, components: [{ type: 1, components: [link("Epic free games page", "https://store.epicgames.com/en-US/free-games"), ...(list.length === 1 ? [link("Game page", list[0].url)] : [])] }] };
}

/** The same cards as a free-game alert, headed as a reminder that the offer is about to end. */
export function lastChancePayload(shop, games) {
    const p = freeGamesPayload(shop, games);
    if (!p) return null;
    p.content = `⏰ Last chance: ${games.length === 1 ? "a free game" : `${games.length} free games`} on ${shop} ending soon`;
    return p;
}

export function freeGamesPayload(shop, games, { pager = null } = {}) {
    const list = games.filter(g => safeUrl(g.url)).slice(0, MAX_FREE_PER_MESSAGE);
    if (!list.length) return null;
    const big = list.length <= 3 || Boolean(pager); // full-width pictures for a few games, small ones when there are many
    // each game's link goes through its page on the site, which counts the visit and sends the person on to the store
    const claim = list.map(g => safeUrl(dealUrl({ key: `free:${g.id ?? g.url}`, kind: "free", title: g.title, shop, url: g.url, image: freeArt(g), expiry: g.expiry, blurb: g.blurb })) ?? g.url);
    const embeds = list.map((g, n) => {
        const art = freeArt(g);
        const dlc = g.type === "dlc" || /\b(dlc|soundtrack|add-?on|season pass)\b/i.test(g.title ?? "");
        const own = !dlc || !g.base ? "" : g.baseOwned === true ? `\n🟢 You own the base game (${g.base.name})` : g.baseOwned === false ? `\n🔴 You don't own the base game (${g.base.name})` : `\n🧩 DLC for ${g.base.name}`;
        return {
            color: dlc && g.baseOwned === false ? 0xed4245 : g.weekend ? 0x66c0f4 : GREEN, title: `${g.weekend ? "🎮" : dlc ? "🧩" : "🎁"} ${g.title}`.slice(0, 256), url: safeUrl(claim[n]),
            description: g.weekend ? `## FREE TO PLAY  •  ${shopIcon(shop)} ${shop}\nFree to play until <t:${Math.floor(g.expiry / 1000)}:d>. After that it goes back to its normal price.` : `## FREE${dlc ? " DLC" : ""}  •  ${shopIcon(shop)} ${shop}\n${g.expiry ? `Claim it ${stamp(g.expiry)} or it's gone.` : "Free to keep while the offer lasts."}${g.store ? `\n🎟️ Delivered through ${g.store}` : ""}${g.blurb ? `\n*${g.blurb}*` : ""}${own}`,
            fields: [
                { name: "Store", value: `${shopIcon(shop)} ${shop}`, inline: true },
                { name: g.expiry ? (g.weekend ? "Free until" : "Ends") : "Status", value: g.expiry ? `${stamp(g.expiry)}\n<t:${Math.floor(g.expiry / 1000)}:f>` : "Limited time", inline: true },
                { name: "Price", value: g.weekend ? "**Free to play** for now" : "~~Paid~~ **$0.00**", inline: true }
            ],
            image: big && art ? { url: art } : undefined,
            thumbnail: !big && art ? { url: art } : undefined,
            footer: g.weekend ? { text: "Steam free weekend  •  Playing it needs a free Steam account" } : n === list.length - 1 || pager ? { text: /luna/i.test(shop) ? "Claim it with your Amazon account (free with Prime)  •  Data from Amazon Luna" : `Claiming needs you to be signed in to the store  •  Data by ${String(g.id).startsWith("gp:") ? "GamerPower" : "IsThereAnyDeal"}` } : undefined
        };
    });
    const link = (label, url) => ({ type: 2, style: 5, label: label.slice(0, 80), url: safeUrl(url) });
    const row = list.length === 1
        ? [link(list[0].weekend ? "Play free" : "Claim game", claim[0])]
        : [{ type: 2, style: 1, label: `Claim all (${list.length})`, custom_id: FREE_CLAIM_ALL_ID }, ...list.slice(0, 4).map((g, n) => link(`Claim ${g.title}`, claim[n]))];
    const allWeekend = list.every(g => g.weekend);
    const content = allWeekend ? (list.length === 1 ? `Free to play until <t:${Math.floor(list[0].expiry / 1000)}:d> on ${shop}` : `${list.length} games free to play for a limited time on ${shop}`) : list.length === 1 ? `Free game on ${shop}` : `${list.length} free games on ${shop}`;
    if (pager && list.length > 1) {
        // one game per page: "Claim all" stays on every page, plus this game's own claim link
        return pagedPayload(pager, { content, pages: list.map((g, n) => ({ embed: embeds[n], label: g.title, rows: [{ type: 1, components: [row[0], link(`Claim ${g.title}`, claim[n])] }] })) });
    }
    return { content, embeds, components: [{ type: 1, components: row }] };
}

/** A message of bundle, giveaway and subscription alerts for one member: one card at a time when there are several. */
export function extrasPayload(hits, { pager = null } = {}) {
    const cards = hits.map(h => (h.kind === "bundle" ? bundleEmbed(h) : h.kind === "sub" || h.kind === "subleave" ? subEmbed(h) : giveawayEmbed(h)));
    const rows = extrasButtons(hits);
    if (pager && hits.length > 1) return pagedPayload(pager, { content: `${hits.length} deals from your wishlist.`, pages: hits.map((h, n) => ({ embed: cards[n], rows: rows[n] ? [rows[n]] : [], label: h.item.title })) });
    return { embeds: cards, components: rows.filter(Boolean).slice(0, 5) };
}

/** Link buttons under bundle and giveaway alerts, one per card. */
export function extrasButtons(hits) {
    return hits.map(h => {
        const isSub = h.kind === "sub" || h.kind === "subleave";
        const url = isSub ? safeUrl(subLink(h.sub, h.item?.title)) : safeUrl((h.bundle ?? h.giveaway)?.url);
        if (!url) return null;
        const label = isSub ? `Find it on ${short(h.sub?.name ?? "the service", 24)}` : h.kind === "bundle" ? "View bundle" : "Claim it";
        return { type: 1, components: [linkButton(hits.length > 1 ? `${label}: ${short(h.item.title, 28)}` : label, url)] };
    });
}

const num = n => (n === null || n === undefined ? "-" : Number(n).toLocaleString("en-US"));

/** The /bot about card: creator credit with logo, live numbers, banner and link buttons. */
export function aboutPayload(info, { about, fanaticalUrl = null, tipUrl = null } = {}) {
    const c = info.creator;
    const stat = (icon, name, value) => ({ name: `${icon} ${name}`, value: `**${value}**`, inline: true });
    const fields = [
        stat("🟢", "Uptime", info.uptime),
        stat("🌐", "Servers", num(info.servers)),
        stat("👥", "Members reached", num(info.members)),
        stat("📡", "Latency", info.pingMs === null ? "-" : `${info.pingMs} ms`),
        stat("🎮", "Games watched", num(info.gamesWatched)),
        stat("🔔", "Alerts, last 24h", num(info.alerts24h)),
        stat("🎁", "Giveaways run", num(info.giveaways)),
        stat("✅", "Keys redeemed", num(info.redeemed)),
        stat("⚙️", "Version", `v${info.version}`)
    ];
    const embed = {
        color: 0xff9800,
        author: { name: `Created by ${c.name}`, url: safeUrl(c.url), icon_url: safeUrl(c.logo) },
        title: "Steam Value Checker",
        description: `${about ?? ""}\n\nOnline since ${stamp(info.startedAt)}`.trim().slice(0, 2000),
        thumbnail: safeUrl(info.logo) ? { url: info.logo } : undefined,
        fields,
        image: safeUrl(info.banner) ? { url: info.banner } : undefined,
        footer: { text: `Prices by IsThereAnyDeal  •  Node ${info.node}`, icon_url: safeUrl(c.logo) }
    };
    const row = [];
    if (safeUrl(c.url)) row.push(linkButton(`Created by ${c.name}`, c.url));
    if (safeUrl(info.dashboardUrl)) row.push(linkButton("Dashboard", info.dashboardUrl));
    if (safeUrl(info.userInstallUrl)) row.push(linkButton("Add to your account", info.userInstallUrl));
    if (safeUrl(fanaticalUrl)) row.push(linkButton("FanaticalGrabber", fanaticalUrl));
    if (safeUrl(tipUrl)) row.push(linkButton("Chip in", tipUrl));
    return { embeds: [embed], components: row.length ? [{ type: 1, components: row }] : [] };
}


/** "Now out" card for a wishlisted game that has just launched. */
export function releaseEmbed({ title, releaseAt, best, currency, url }) {
    const lines = [`Released <t:${Math.floor(releaseAt / 1000)}:D>.`];
    lines.push(best ? `Cheapest right now: **${money(best.price, currency)}** at ${best.shop}.` : "No prices are listed yet. Your sale alerts will tell you when one appears.");
    return { color: COLOR, title: `🎉 Now out: ${title}`, description: lines.join("\n"), url: url || undefined };
}

/** A wishlist game got a release date, or its date moved. `was` is the old date in ms, or null when there was none. */
export function releaseDateEmbed({ title, releaseAt, was = null, url = null, appid = null }) {
    const day = ms => `<t:${Math.floor(ms / 1000)}:D>`;
    const moved = was ? (releaseAt > was ? "later" : "earlier") : null;
    const lines = was
        ? [`The release date moved ${moved}: it was ${day(was)} and is now **${day(releaseAt)}** (${stamp(releaseAt)}).`]
        : [`It's now set to come out **${day(releaseAt)}** (${stamp(releaseAt)}).`];
    lines.push("Your sale alerts for it start working the day it's out.");
    return {
        color: moved === "later" ? 0xfaa61a : GREEN, title: was ? `${moved === "later" ? "⏳ Delayed" : "📅 Moved up"}: ${title}` : `📅 Release date set: ${title}`,
        description: lines.join("\n"), url: safeUrl(url) ?? undefined, thumbnail: Number.isInteger(appid) ? { url: steamArt(appid) } : undefined,
        footer: { text: "Release alerts can be turned off with /alerts mute  •  Data by IsThereAnyDeal" }
    };
}


const sign = (n, f) => (n === null || n === undefined ? null : `${n > 0 ? "+" : n < 0 ? "-" : ""}${f(Math.abs(n))}`);
/** "Library trend" card from trendSummary(). */
export function trendEmbed(tr, currency, backlogNow) {
    const part = d => [
        sign(d.cheapest, v => money(v, currency)) && `Cheapest-price value **${sign(d.cheapest, v => money(v, currency))}**`,
        sign(d.msrp, v => money(v, currency)) && `Full-price value **${sign(d.msrp, v => money(v, currency))}**`,
        sign(d.games, v => String(v)) && `Games **${sign(d.games, v => String(v))}**`,
        sign(d.backlog, v => String(v)) && `Backlog **${sign(d.backlog, v => String(v))}**`,
        sign(d.finished, v => String(v)) && `Finished **${sign(d.finished, v => String(v))}**`
    ].filter(Boolean).join("\n") || "Nothing changed.";
    const fields = [];
    if (tr.month) fields.push({ name: `Last ${tr.month.days} days`, value: part(tr.month), inline: true });
    fields.push({ name: `Since ${tr.first.days} days ago`, value: part(tr.first), inline: true });
    return { color: COLOR, title: "Your library trend", description: `Now: **${money(tr.last.cheapest, currency)}** at cheapest prices, **${money(tr.last.msrp, currency)}** at full price, **${tr.last.games}** games${backlogNow !== undefined ? `, **${backlogNow}** in the backlog` : ""}.`, fields, footer: { text: "From daily snapshots. The dashboard's Library page shows the charts." } };
}


const hrs = m => (m >= 60 ? `${Math.round(m / 60).toLocaleString("en-US")}h` : "0h");
const top = (list, n, f) => (list.length ? list.slice(0, n).map(f).join("\n") + (list.length > n ? `\n…and ${list.length - n} more` : "") : "Nothing.");
/** "You vs a friend" card from compareLibraries(). */
export function compareEmbed(r, meName, themName) {
    return {
        color: COLOR, title: `${meName} vs ${themName}`,
        description: `**${r.shared.length}** games in common (${r.overlapPct}% overlap). ${meName} owns **${r.a.games}**, ${themName} owns **${r.b.games}**.${r.a.minutes || r.b.minutes ? ` Hours on record: **${hrs(r.a.minutes)}** vs **${hrs(r.b.minutes)}**.` : ""}`,
        fields: [
            ...(r.duel?.rounds?.length ? [{ name: `⚔️ Duel: ${r.duel.verdict === "tie" ? "all square" : `${r.duel.verdict === "a" ? meName : themName} wins ${Math.max(r.duel.aWins, r.duel.bWins)} to ${Math.min(r.duel.aWins, r.duel.bWins)}`}`, value: r.duel.rounds.map(x => `${x.winner === "a" ? "🏆" : "▫️"} ${x.label}: **${x.a}** vs **${x.b}** ${x.winner === "b" ? "🏆" : "▫️"}`).join("\n") }] : []),
            { name: "You both own", value: top(r.shared, 10, x => `• ${x.title}${x.aMinutes || x.bMinutes ? ` (${hrs(x.aMinutes)} / ${hrs(x.bMinutes)})` : ""}`).slice(0, 1020) },
            { name: `Only ${meName}`, value: top(r.onlyA, 8, x => `• ${x.title}`).slice(0, 1020), inline: true },
            { name: `Only ${themName}`, value: top(r.onlyB, 8, x => `• ${x.title}`).slice(0, 1020), inline: true }
        ],
        footer: { text: "Only members who opted in with /alerts share can be compared." }
    };
}


/** Region price ranking from regionPrices(). */
export function regionsEmbed(game, rows) {
    const ranked = rows.some(r => r.usd !== null);
    const lines = rows.map((r, i) => `${ranked ? `${i + 1}. ` : "• "}**${r.name}** ${money(r.price, r.currency)}${r.usd !== null && r.currency !== "USD" ? ` (about ${money(r.usd, "USD")})` : ""} at ${r.shop}${r.home ? " ← your region" : ""}`);
    return {
        color: COLOR, title: `${game}: price by region`,
        description: (lines.join("\n") || "No prices found.").slice(0, 3900),
        footer: { text: ranked ? "Converted at recent exchange rates. Keys and accounts are usually locked to the region they were sold in, so use this for information." : "Shown in each region's own currency. Keys and accounts are usually region-locked." }
    };
}

export function challengeEmbed(c) {
    const bar = (done, goal) => { const n = Math.min(10, Math.round(done / goal * 10)); return "▰".repeat(n) + "▱".repeat(10 - n); };
    if (!c.goal) {
        return { color: 0xa4d007, title: "Backlog challenge", description: `No goal for ${c.month} yet. Set one with \`/me library challenge goal:3\` and finish that many games this month.` +
            (c.streak ? `\n🔥 Streak: **${c.streak}** month${c.streak === 1 ? "" : "s"}` : "") };
    }
    const met = c.done >= c.goal;
    const hist = c.history.filter(h => h.month !== c.month).map(h => `${h.done >= h.goal ? "✅" : "▫️"} ${h.month}: ${h.done}/${h.goal}`);
    return {
        color: 0xa4d007, title: `Backlog challenge, ${c.month}`,
        description: `${bar(c.done, c.goal)} **${c.done}** of **${c.goal}** finished` + (met ? " Goal met 🎉" : ` · ${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} left`),
        fields: [
            { name: "Streak", value: `🔥 **${c.streak}** month${c.streak === 1 ? "" : "s"} (best ${c.best})`, inline: true },
            ...(c.titles.length ? [{ name: "Finished this month", value: c.titles.map(t => `• ${t}`).join("\n").slice(0, 1000) }] : []),
            ...(hist.length ? [{ name: "Earlier months", value: hist.join("\n") }] : [])
        ],
        footer: { text: "A game counts when you mark it finished (or reach 100% achievements). Months are counted in UTC." }
    };
}

export function spendEmbed(sp) {
    if (!sp.games) return { color: 0xf0883e, title: "What you have spent", description: "No amounts recorded yet. Add what you paid with `/me library add`, import a FanaticalGrabber export that has prices, or press **Send what I paid** on your Steam purchase history with the extension, and I will add it up." };
    const c = sp.currency, peak = Math.max(...sp.months.map(m => m.total), 1), bars = " ▁▂▃▄▅▆▇█";
    const spark = sp.months.map(m => bars[Math.round(m.total / peak * 8)]).join("");
    const line = g => `• **${g.title}** ${money(g.paid, c)} for ${g.hours} h (${money(g.perHour, c)}/h)`;
    return {
        color: 0xf0883e, title: "What you have spent",
        description: `**${money(sp.total, c)}** on **${sp.games}** game${sp.games === 1 ? "" : "s"} (about ${money(sp.avg, c)} each). **${money(sp.year.total, c)}** in ${sp.year.year}.\n\`${spark}\` last 12 months`,
        fields: [
            ...(sp.bestValue.length ? [{ name: "Best value per hour", value: sp.bestValue.map(line).join("\n") }] : []),
            ...(sp.worstValue.length ? [{ name: "Most expensive per hour", value: sp.worstValue.map(line).join("\n") }] : []),
            ...(sp.unplayed.count ? [{ name: "Bought and not played", value: `**${sp.unplayed.count}** game${sp.unplayed.count === 1 ? "" : "s"}, **${money(sp.unplayed.total, c)}**` }] : [])
        ],
        footer: { text: "Months follow when a game was added to your library. Games without an amount are not counted." }
    };
}


const hotMoney = (n, cur) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(n); } catch { return `${Number(n).toFixed(2)} ${cur}`; } };
/** Big Steam discounts for a server's feed: one embed per game, full-width art for the first few. */
export function hotDealsPayload(deals) {
    const list = deals.filter(d => safeUrl(d.url)).slice(0, 6);
    if (!list.length) return null;
    const embeds = list.map((d, n) => ({
        color: 0xe74c3c, title: `🔥 ${d.title} is ${Math.round(d.cut)}% off`.slice(0, 256), url: safeUrl(d.url),
        description: `**${hotMoney(d.price, d.currency)}** ~~${hotMoney(d.regular, d.currency)}~~ on Steam${d.storeLow !== null && d.price <= d.storeLow + 0.001 ? "  •  lowest price on Steam" : ""}${d.expiry ? `\nEnds ${stamp(d.expiry)}` : ""}`,
        image: n < 3 ? { url: d.appid ? steamArt(d.appid) : itadArt(d.id) } : undefined,
        thumbnail: n >= 3 ? { url: d.appid ? steamArt(d.appid) : itadArt(d.id) } : undefined,
        footer: { text: "Big Steam discounts  •  prices in USD" }
    }));
    return { content: list.length === 1 ? "🔥 **Hot deal on Steam**" : `🔥 **${list.length} hot deals on Steam**`, embeds };
}

/** "A Steam sale just started", from the sale calendar. */
/** A week-ahead heads-up for a sale: when it starts and what to do before it does. */
export function saleSoonPayload(ev, prepUrl = null) {
    const t = (ms, f) => `<t:${Math.floor(ms / 1000)}:${f}>`;
    const row = [linkButton("Sale calendar", saleUrl(ev))];
    if (prepUrl) row.unshift(linkButton("Plan your budget", prepUrl));
    return { embeds: [{
        color: 0x1b9aaa, title: `🏷️ ${ev.name} starts ${t(ev.start, "R")}`,
        url: saleUrl(ev),
        description: `It begins ${t(ev.start, "f")}.${ev.note ? "\n" + ev.note : ""}\nWishlist what you want now and set a price you would pay, so a fake discount does not pull you in.`,
        footer: { text: "Dates from Valve's published schedule" }
    }], components: [{ type: 1, components: row }] };
}

export function saleStartPayload(ev) {
    const t = (ms, f) => `<t:${Math.floor(ms / 1000)}:${f}>`;
    const fest = ev.kind === "fest";
    return { embeds: [{
        color: 0x1b9aaa, title: `${fest ? "🎪" : "🏷️"} ${ev.name} has started`,
        url: saleUrl(ev),
        description: `${fest ? "Steam's festival is on." : "Steam's sale is on."} It runs until ${t(ev.end, "f")} (${t(ev.end, "R")}).${ev.note ? "\n" + ev.note : ""}\nPrices are dropping now. Check your wishlist alerts with \`/me wishlist\`.`,
        footer: { text: "Dates from Valve's published schedule" }
    }], components: [{ type: 1, components: [linkButton(fest ? "See the festival" : "See the sale", saleUrl(ev))] }] };
}
