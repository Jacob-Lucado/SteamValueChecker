// /games canirun: a game's Steam requirements next to your saved PC. Passing gpu/cpu/ram checks with those and saves them.
import { MessageFlags } from "discord.js";
import { cleanSpecs, compare, fetchRequirements, VERDICT } from "./canirun.js";

const ICON = { rec: "✅", min: "👍", below: "❌", unknown: "❔" };
const COLOR = { great: 0x3ddc97, ok: 0x4da3ff, likely: 0x4da3ff, no: 0xff6b6b, unknown: 0x8a94a6 };

export function createCanIRunHandler({ db, itad, publicUrl, fetchImpl = globalThis.fetch }) {
    const cache = new Map(), site = publicUrl ? publicUrl.replace(/\/$/, "") : null;
    return async function handle(i) {
        const typed = i.options.getString("game", true).trim().slice(0, 120);
        const given = { cpu: i.options.getString("cpu"), gpu: i.options.getString("gpu"), ramGB: i.options.getInteger("ram") };
        await i.deferReply();
        let saved = null;
        try { saved = JSON.parse(db.getUser(i.user.id)?.pc_specs || "null"); } catch { /* none */ }
        let specs = saved ? cleanSpecs(saved) : null, savedNow = false;
        if (given.cpu || given.gpu || given.ramGB) {
            specs = cleanSpecs({ cpu: given.cpu ?? specs?.cpu, gpu: given.gpu ?? specs?.gpu, ramGB: given.ramGB ?? specs?.ramGB });
            db.ensureUser(i.user.id, i.guildId ?? null); db.updateUser(i.user.id, { pc_specs: JSON.stringify(specs) }); savedNow = true;
        }
        const [hit] = await itad.lookupTitles([typed]).catch(() => []);
        const info = hit?.id ? await itad.getTitle(hit.id).catch(() => null) : null;
        if (!info?.appid) return void await i.editReply({ content: hit?.id ? `**${(info?.title ?? typed).replace(/[*_`~|]/g, "")}** isn't on Steam, so I don't have its system requirements.` : `I couldn't find a game called **${typed.replace(/[*_`~|]/g, "")}**.` });
        let d = cache.get(info.appid);
        if (!d || Date.now() - d.at > 12 * 3600_000) { d = { at: Date.now(), data: await fetchRequirements(info.appid, fetchImpl).catch(() => null) }; cache.set(info.appid, d); }
        if (!d.data) return void await i.editReply({ content: "Steam didn't answer just now. Try again in a minute." });
        const { reqs, name } = d.data, link = site ? `${site}/can-i-run?game=${encodeURIComponent(name)}` : null;
        if (!reqs) return void await i.editReply({ content: `Steam doesn't list PC requirements for **${name}**.` });
        const tierText = t => (t ? [t.gpu && `🎮 ${t.gpu}`, t.cpu && `🧠 ${t.cpu}`, t.memory && `💾 ${t.memory}`, t.storage && `📦 ${t.storage}`].filter(Boolean).join("\n").slice(0, 1024) : "Not listed");
        const r = specs && (specs.cpu || specs.gpu || specs.ramGB) ? compare(reqs, specs) : null, v = r ? VERDICT[r.verdict] : null;
        const fields = [{ name: "Minimum", value: tierText(reqs.min), inline: true }, { name: "Recommended", value: tierText(reqs.rec), inline: true }];
        if (r) fields.push({ name: "Your PC", value: [["gpu", "🎮"], ["cpu", "🧠"], ["ram", "💾"]].map(([k, e]) => `${e} ${r.parts[k].yours ?? "not set"} ${ICON[r.parts[k].status]}`).join("\n") });
        await i.editReply({ embeds: [{ color: COLOR[r?.verdict ?? "unknown"], title: r ? `${v[0]} ${name}: ${v[1].toLowerCase()}` : `🖥️ Can I run ${name}?`,
            description: r ? v[2] : "Tell me your PC to compare: add `gpu:`, `cpu:` and `ram:` once and I'll remember them.",
            fields, thumbnail: { url: `https://cdn.akamai.steamstatic.com/steam/apps/${info.appid}/capsule_231x87.jpg` },
            footer: { text: (savedNow ? "Saved your PC for next time. " : "") + "A rough estimate, not a guarantee." } }],
            components: link ? [{ type: 1, components: [{ type: 2, style: 5, label: "Full comparison", url: link }] }] : [] });
    };
}
