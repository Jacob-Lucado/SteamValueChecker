// /tools links shorten | list, and the "Shorten link" message app. Same links, same daily limit and same supporter perks as
// steamvaluechecker.com/links: anyone gets 2 a day, supporters get unlimited links and their own endings.
import { MessageFlags } from "discord.js";
import { UserError } from "./errors.js";
import { validShortCode } from "./shortlinkstore.js";
import { cleanShortTarget, firstUrl, shortQuota, shortUnlimited } from "./shortlinkcore.js";

const BLUE = 0x4da3ff, GREEN = 0x3ddc97, AMBER = 0xf2b84b;
const ts = (ms, f = "f") => `<t:${Math.floor(ms / 1000)}:${f}>`;
const plain = url => url.replace(/^https?:\/\//, "");
const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

export function createShortLinkUi({ db, publicUrl = null, shortUrl = null, ownerId = null, now = () => Date.now() }) {
    const origin = publicUrl ? publicUrl.replace(/\/+$/, "") : null;
    const base = (shortUrl || (origin ? `${origin}/s` : "")).replace(/\/+$/, "");
    const shortHost = shortUrl ? new URL(shortUrl).host.toLowerCase() : null;
    const pageUrl = origin ? `${origin}/links` : null, upgradeUrl = origin ? `${origin}/tip` : null;
    const eph = (i, body) => i.reply({ ...(typeof body === "string" ? { content: body } : body), flags: MessageFlags.Ephemeral });
    const linkButton = (label, url) => ({ type: 2, style: 5, label, url });

    async function failed(i, err) {
        if (!(err instanceof UserError)) console.error(`[short links] ${err.name}: ${err.message}`);
        const content = err instanceof UserError ? err.message : "Something went wrong. Try again in a moment.";
        if (i.deferred || i.replied) await i.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => {}); else await eph(i, content).catch(() => {});
    }

    const quotaOf = userId => shortQuota(db, `u:${userId}`, shortUnlimited(db, userId, ownerId, now()), now());
    const quotaText = q => q.premium ? "Supporter · unlimited short links" : `${q.left} of ${q.free} free short links left today`;

    /** The "you're out for today" card, with the way to get more. */
    function outPayload(q) {
        return {
            embeds: [{ color: AMBER, title: "You've used today's free short links",
                description: `Everyone gets **${q.free} short links a day**.${q.nextAt ? ` Your next one opens up ${ts(q.nextAt, "R")}.` : ""}\n\nA **supporter pass** gives you unlimited short links and your own custom endings, plus every other supporter perk.` }],
            components: upgradeUrl ? [{ type: 1, components: [linkButton("Get a supporter pass", upgradeUrl), ...(pageUrl ? [linkButton("Your short links", pageUrl)] : [])] }] : []
        };
    }

    /** Makes the link and returns the reply. Throws UserError with a message that can be shown as is. */
    function make(userId, rawUrl, ending = null) {
        if (!base) throw new UserError("Short links aren't switched on yet.");
        const q = quotaOf(userId);
        if (!q.left) return { out: outPayload(q) };
        let target;
        try { target = cleanShortTarget(rawUrl, { origin, shortHost }); } catch (e) { throw new UserError(e.message); }
        const code = String(ending ?? "").trim() || null;
        if (code && !q.premium) throw new UserError("Custom endings come with a supporter pass. Leave the ending empty to get a random one.");
        if (code && !validShortCode(code)) throw new UserError("Custom endings are 3 to 32 letters, numbers, dashes or underscores, and can't be a word the site uses.");
        if (db.userShortLinkCount(userId) >= 500) throw new UserError("You have 500 short links, the most you can keep. Delete some on the dashboard to make room.");
        let row;
        try { row = db.createShortLink({ url: target, userId, code, maker: `u:${userId}` }); }
        catch (e) { if (e.message === "taken") throw new UserError("Someone already has that ending. Try another."); throw e; }
        const short = `${base}/${row.code}`, after = quotaOf(userId);
        return {
            embeds: [{ color: GREEN, title: "🔗 Your short link is ready", description: `## ${plain(short)}\n\`\`\`\n${short}\n\`\`\``,
                fields: [{ name: "Goes to", value: `[${hostOf(target)}](${target})`, inline: true }, { name: "Today", value: quotaText(after), inline: true }],
                footer: { text: "Long-press or select the link above to copy it" } }],
            components: [{ type: 1, components: [linkButton("Open", short), ...(pageUrl ? [linkButton("Your short links", pageUrl)] : [])] }]
        };
    }

    function listPayload(userId) {
        const rows = db.userShortLinks(userId, 12), q = quotaOf(userId);
        const head = { color: BLUE, title: "🔗 Your short links" + (rows.length ? ` · ${db.userShortLinkCount(userId)}` : "") };
        if (!rows.length) return { embeds: [{ ...head, description: "None yet. Make one with `/tools links shorten`, or right-click a message with a link and pick **Apps → Shorten link**.", footer: { text: quotaText(q) } }],
            components: pageUrl ? [{ type: 1, components: [linkButton("Open the short links page", pageUrl)] }] : [] };
        return {
            embeds: [{ ...head, description: rows.map(r => `**[${plain(`${base}/${r.code}`)}](${base}/${r.code})** · ${r.clicks} click${r.clicks === 1 ? "" : "s"}\n→ ${hostOf(r.url)}${r.note ? ` · ${r.note}` : ""} · ${ts(r.created, "R")}`).join("\n\n").slice(0, 4000),
                footer: { text: `${quotaText(q)} · Delete links on the dashboard` } }],
            components: pageUrl ? [{ type: 1, components: [linkButton("Manage on the dashboard", pageUrl)] }] : []
        };
    }

    async function handleCommand(i, sub) {
        try {
            if (sub === "list") return void await eph(i, listPayload(i.user.id));
            if (sub === "shorten") {
                db.ensureUser(i.user.id, i.guildId ?? null);
                const r = make(i.user.id, i.options.getString("url", true), i.options.getString("ending"));
                return void await eph(i, r.out ?? r);
            }
        } catch (err) { await failed(i, err); }
    }

    /** Right-click a message, Apps, Shorten link: shortens the first web link in it. */
    async function handleContext(i) {
        try {
            const url = firstUrl(i.targetMessage?.content);
            if (!url) return void await eph(i, "That message has no link to shorten.");
            db.ensureUser(i.user.id, i.guildId ?? null);
            const r = make(i.user.id, url);
            await eph(i, r.out ?? r);
        } catch (err) { await failed(i, err); }
    }

    return { handleCommand, handleContext };
}
