// "Can I run it?": reads a game's Steam system requirements and compares them with someone's PC.
// Graphics cards and processors get a rough performance score (higher is faster) so "GTX 1060 or RX 580" can be compared
// with whatever the person has. The scores are estimates for a quick yes/no, not benchmarks, and the page says so.

// Rough relative 3D performance (about PassMark G3D scale). Most specific patterns first.
const GPU = [
    // NVIDIA RTX 50/40/30/20
    [/(?:rtx ?)?5090/, 40000], [/(?:rtx ?)?5080/, 36000], [/(?:rtx ?)?5070 ?ti/, 32500], [/(?:rtx ?)?5070/, 29000], [/(?:rtx ?)?5060 ?ti/, 24000], [/(?:rtx ?)?5060/, 21000],
    [/(?:rtx ?)?4090/, 38800], [/(?:rtx ?)?4080 ?super/, 35000], [/(?:rtx ?)?4080/, 34600], [/(?:rtx ?)?4070 ?ti ?super/, 32500], [/(?:rtx ?)?4070 ?ti/, 31600], [/(?:rtx ?)?4070 ?super/, 30000], [/(?:rtx ?)?4070/, 26700], [/(?:rtx ?)?4060 ?ti/, 22500], [/(?:rtx ?)?4060/, 19700],
    [/(?:rtx ?)?3090 ?ti/, 29000], [/(?:rtx ?)?3090/, 26500], [/(?:rtx ?)?3080 ?ti/, 27000], [/(?:rtx ?)?3080/, 25000], [/(?:rtx ?)?3070 ?ti/, 23500], [/(?:rtx ?)?3070/, 22500], [/(?:rtx ?)?3060 ?ti/, 20500], [/(?:rtx ?)?3060/, 17000], [/(?:rtx ?)?3050/, 12800],
    [/(?:rtx ?)?2080 ?ti/, 21800], [/(?:rtx ?)?2080 ?super/, 19500], [/(?:rtx ?)?2080/, 18800], [/(?:rtx ?)?2070 ?super/, 18000], [/(?:rtx ?)?2070/, 16000], [/(?:rtx ?)?2060 ?super/, 16500], [/(?:rtx ?)?2060/, 14000],
    // GTX 16/10/900/700/600/500/400 and older
    [/(?:gtx ?)?1660 ?(?:super|ti)/, 12300], [/(?:gtx ?)?1660/, 11500], [/(?:gtx ?)?1650 ?super/, 10000], [/(?:gtx ?)?1650/, 7800], [/(?:gtx ?)?1630/, 4800],
    [/(?:gtx ?)?1080 ?ti/, 18500], [/(?:gtx ?)?1080/, 15500], [/(?:gtx ?)?1070 ?ti/, 14800], [/(?:gtx ?)?1070/, 13500], [/(?:gtx ?)?1060/, 10000], [/(?:gtx ?)?1050 ?ti/, 6300], [/(?:gtx ?)?1050/, 5000], [/\bgt ?1030/, 2700],
    [/gtx ?titan ?x/, 13000], [/gtx ?980 ?ti/, 13500], [/gtx ?980/, 11000], [/gtx ?970/, 9600], [/gtx ?960/, 6000], [/gtx ?950/, 5300], [/gtx ?780 ?ti/, 8800], [/gtx ?780/, 7700], [/gtx ?770/, 6000], [/gtx ?760/, 4800], [/gtx ?750 ?ti/, 3900], [/gtx ?750/, 3300],
    [/gtx ?690/, 6500], [/gtx ?680/, 5800], [/gtx ?670/, 5500], [/gtx ?660 ?ti/, 4600], [/gtx ?660/, 4100], [/gtx ?650 ?ti/, 2800], [/gtx ?650/, 1900], [/gtx ?580/, 3400], [/gtx ?570/, 3200], [/gtx ?560/, 2900], [/gtx ?480/, 2600], [/gtx ?470/, 2400], [/gtx ?460/, 2100],
    [/\b(?:gts ?)?450\b/, 1500], [/\b9800 ?gtx?\b/, 750], [/\b8800 ?gt/, 700],
    // AMD RX 9000/7000/6000/5000/500/400, Vega, R9/R7, HD
    [/rx ?9070 ?xt/, 33000], [/rx ?9070/, 30000], [/rx ?9060 ?xt/, 21000],
    [/rx ?7900 ?xtx/, 31000], [/rx ?7900 ?xt/, 29500], [/rx ?7900 ?gre/, 27000], [/rx ?7800 ?xt/, 25000], [/rx ?7700 ?xt/, 22500], [/rx ?7600 ?xt/, 17500], [/rx ?7600/, 16500],
    [/rx ?6950 ?xt/, 27500], [/rx ?6900 ?xt/, 26500], [/rx ?6800 ?xt/, 25000], [/rx ?6800/, 23000], [/rx ?6750 ?xt/, 20500], [/rx ?6700 ?xt/, 19700], [/rx ?6700/, 18000], [/rx ?6650 ?xt/, 17800], [/rx ?6600 ?xt/, 17200], [/rx ?6600/, 15600], [/rx ?6500 ?xt/, 8000], [/rx ?6400/, 6500],
    [/rx ?5700 ?xt/, 16000], [/rx ?5700/, 14300], [/rx ?5600 ?xt/, 13300], [/rx ?5600/, 12000], [/rx ?5500 ?xt/, 8700], [/rx ?5500/, 8000],
    [/radeon ?vii/, 17000], [/vega ?64/, 15000], [/vega ?56/, 14000],
    [/rx ?590/, 9000], [/rx ?580/, 8600], [/rx ?570/, 7300], [/rx ?560/, 4500], [/rx ?550/, 2900], [/rx ?480/, 8200], [/rx ?470/, 7200], [/rx ?460/, 4300],
    [/r9 ?fury ?x/, 10000], [/r9 ?fury/, 9500], [/r9 ?390x/, 9000], [/r9 ?390/, 8700], [/r9 ?290x/, 8800], [/r9 ?290/, 8500], [/r9 ?380x/, 6800], [/r9 ?380/, 6500], [/r9 ?280x/, 6000], [/r9 ?280/, 5400], [/r9 ?270x?/, 4500],
    [/r7 ?370/, 3800], [/r7 ?360/, 3500], [/r7 ?265/, 3600], [/r7 ?260x?/, 3100], [/r7 ?250/, 1800],
    [/hd ?7970/, 5500], [/hd ?7950/, 4900], [/hd ?7870/, 4400], [/hd ?7850/, 3700], [/hd ?7790/, 2900], [/hd ?7770/, 2300], [/hd ?6970/, 3200], [/hd ?6950/, 3000], [/hd ?6870/, 2600], [/hd ?6850/, 2300], [/hd ?5870/, 2500], [/hd ?5850/, 2200], [/hd ?4870/, 1200], [/hd ?4850/, 1000],
    // Intel Arc and integrated graphics
    [/arc ?b580/, 16500], [/arc ?b570/, 14500], [/arc ?a770/, 16000], [/arc ?a750/, 15000], [/arc ?a580/, 13000], [/arc ?a380/, 6000], [/arc ?a310/, 4200],
    [/radeon ?890m/, 8000], [/radeon ?880m/, 7300], [/radeon ?780m/, 6000], [/radeon ?760m/, 5000], [/radeon ?680m/, 5500], [/radeon ?660m/, 4000], [/vega ?(?:11|10)\b/, 2600], [/vega ?8\b/, 2000],
    [/iris ?xe/, 2600], [/iris ?plus/, 1700], [/uhd ?(?:graphics ?)?770/, 1900], [/uhd ?(?:graphics ?)?7[0-9]0/, 1700], [/uhd ?(?:graphics ?)?6[23]0/, 1250], [/uhd ?(?:graphics ?)?620/, 1000],
    [/hd ?(?:graphics ?)?6[23]0/, 1300], [/hd ?(?:graphics ?)?5[23]0/, 1050], [/hd ?(?:graphics ?)?4600/, 750], [/hd ?(?:graphics ?)?4400/, 650], [/hd ?(?:graphics ?)?4000/, 550], [/hd ?(?:graphics ?)?3000/, 300],
    [/steam ?deck|van ?gogh/, 4600]
];
const INTEGRATED = 3000; // below this a card is integrated graphics; requirements list those as a laptop option

const tidy = s => String(s ?? "").toLowerCase().replace(/[®™©]/g, "").replace(/nvidia|geforce|amd|radeon(?= ?(?:rx|r9|r7|hd))|intel(?: ?\(r\))?|\(r\)|\(tm\)|graphics card|video card/g, " ").replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
/** One graphics card's rough score, or null if it isn't one we know. */
export function gpuScore(text) {
    const t = " " + tidy(text) + " ";
    for (const [re, score] of GPU) if (re.test(t)) return score;
    return null;
}

const INTEL_GEN = { 1: 0.8, 2: 1, 3: 1.1, 4: 1.25, 5: 1.3, 6: 1.4, 7: 1.5, 8: 2, 9: 2.2, 10: 2.5, 11: 2.8, 12: 3.6, 13: 4, 14: 4.2 };
const RYZEN_GEN = { 1: 1.45, 2: 1.65, 3: 2.1, 4: 2, 5: 2.8, 6: 2.9, 7: 3.6, 8: 3.4, 9: 4.1 };
const TIER = { 3: 0.65, 5: 1, 7: 1.15, 9: 1.3 }; // games lean on a few fast cores, so more cores count for less
/** One processor's rough score (about 1 for a Core i5-2500), or null if we can't tell. */
export function cpuScore(text) {
    const t = tidy(text).replace(/core/g, " core ").replace(/\s+/g, " ");
    let m;
    if ((m = /ultra ?([579]) ?(\d)(\d{2})([a-z]*)/.exec(t))) { const base = m[2] === "2" ? 4.2 : 3.2; return round(base * TIER[m[1]] * suffix(m[4])); }
    if ((m = /\bi([3579])[ -]?(\d{1,2})(\d{3})([a-z]{0,2})\b/.exec(t)) && Number(m[2]) <= 14) return round((INTEL_GEN[Number(m[2])] ?? 1) * TIER[m[1]] * suffix(m[4]));
    if ((m = /\bi([3579])[ -]?(\d{3})([a-z]{0,2})\b/.exec(t))) return round(0.8 * TIER[m[1]]); // first generation, like an i5 750
    if ((m = /ryzen ?([3579]) ?(\d)(\d)\d\d ?(x3d|xt|x|g|ge|u|h|hs|hx)?\b/.exec(t)) || (m = /\br([3579]) ?(\d)(\d)\d\d ?(x3d|xt|x|g|u|h|hs)?\b/.exec(t))) {
        return round((RYZEN_GEN[Number(m[2])] ?? 2) * TIER[m[1]] * (m[4] === "x3d" ? 1.12 : m[4] === "x" || m[4] === "xt" ? 1.05 : suffix(m[4] ?? "")));
    }
    if (/threadripper/.test(t)) return 4.5;
    if ((m = /fx ?(\d)\d{3}/.exec(t))) return { 9: 1, 8: 0.85, 6: 0.7, 4: 0.5 }[m[1]] ?? 0.6;
    if (/phenom ?ii/.test(t)) return 0.55;
    if (/phenom/.test(t)) return 0.4;
    if (/core ?2 ?quad|\bq[69]\d{3}\b/.test(t)) return 0.38;
    if (/core ?2 ?duo|\be[678]\d{3}\b/.test(t)) return 0.22;
    if (/pentium ?(?:gold|g\d{4})|\bg[67]\d{3}\b/.test(t)) return 0.6;
    if (/pentium|celeron|athlon/.test(t)) return 0.35;
    if (/snapdragon ?x/.test(t)) return 2.4;
    // "Dual Core 2.4 GHz", "Quad Core 3 GHz", "4 hardware CPU threads"
    const cores = /\bdual\b/.test(t) ? 2 : /\bquad\b/.test(t) ? 4 : /\bhexa|six ?core\b/.test(t) ? 6 : /\bocta|eight ?core\b/.test(t) ? 8 : Number(/(\d+) ?(?:cores?|cpu threads|threads|cpus)\b/.exec(t)?.[1]) || 0;
    const ghz = Number(/(\d(?:\.\d+)?) ?ghz/.exec(t)?.[1]) || (cores ? 2.5 : 0);
    if (cores) return round(0.08 * Math.min(cores, 16) * ghz);
    return null;
}
const suffix = s => (/^(?:u|y|m)$/.test(s) ? 0.65 : /^(?:h|hs|hq|hk)$/.test(s) ? 0.9 : /k|ks|kf/.test(s) ? 1.08 : 1);
const round = n => Math.round(n * 100) / 100;

/** "Core i7-6700 or Ryzen 5 1600" -> the easiest option that we can score (the requirement is met if you match any of them). */
function need(line, scorer, { skipIntegrated = false } = {}) {
    const parts = String(line ?? "").split(/\s+or\s+|\/|,|\|/i).map(s => s.trim()).filter(Boolean);
    let scored = parts.map(p => ({ text: p, score: scorer(p) })).filter(p => p.score !== null);
    if (skipIntegrated && scored.some(p => p.score >= INTEGRATED)) scored = scored.filter(p => p.score >= INTEGRATED);
    if (!scored.length) return null;
    return scored.reduce((a, b) => (b.score < a.score ? b : a));
}

const strip = html => String(html ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:li|p)>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&quot;/g, "\"").replace(/&#39;/g, "'");
/** One tier (minimum or recommended) of Steam's requirement HTML. */
export function parseTier(html) {
    const lines = strip(html).split("\n").map(s => s.trim()).filter(Boolean);
    const field = name => lines.find(l => new RegExp(`^${name}\\s*:`, "i").test(l))?.replace(/^[^:]+:\s*/, "") ?? null;
    const ram = /(\d+(?:\.\d+)?)\s*(gb|mb)/i.exec(field("Memory") ?? "");
    const store = /(\d+(?:\.\d+)?)\s*(gb|mb|tb)/i.exec(field("Storage") ?? field("Hard Drive") ?? field("Hard Disk Space") ?? "");
    const out = { os: field("OS"), cpu: field("Processor"), gpu: field("Graphics"), memory: field("Memory"), storage: field("Storage") ?? field("Hard Drive"), directx: field("DirectX"),
        ramGB: ram ? (ram[2].toLowerCase() === "mb" ? Number(ram[1]) / 1024 : Number(ram[1])) : null,
        storageGB: store ? Number(store[1]) * (store[2].toLowerCase() === "tb" ? 1024 : store[2].toLowerCase() === "mb" ? 1 / 1024 : 1) : null };
    out.cpuNeed = need(out.cpu, cpuScore);
    out.gpuNeed = need(out.gpu, gpuScore, { skipIntegrated: true });
    return out;
}
export function parseRequirements(pc) {
    const min = pc?.minimum ? parseTier(pc.minimum) : null, rec = pc?.recommended ? parseTier(pc.recommended) : null;
    return min || rec ? { min, rec } : null;
}

/** A person's PC, cleaned up. */
export function cleanSpecs(s = {}) {
    const ram = Math.round(Number(s.ramGB));
    return { cpu: String(s.cpu ?? "").trim().slice(0, 80), gpu: String(s.gpu ?? "").trim().slice(0, 80), ramGB: Number.isFinite(ram) && ram > 0 && ram <= 1024 ? ram : null };
}

/** Each part: "rec" (meets recommended), "min" (meets minimum), "below", or "unknown", and an overall verdict. */
export function compare(reqs, specs) {
    const sp = cleanSpecs(specs), mine = { cpu: sp.cpu ? cpuScore(sp.cpu) : null, gpu: sp.gpu ? gpuScore(sp.gpu) : null, ram: sp.ramGB };
    const part = (have, minNeed, recNeed, slack = 0.92) => {
        if (have === null || have === undefined) return { status: "unknown" };
        // the scores are estimates, so a part within a few percent of the listed one counts (a Ryzen 5 3600 for a 3600X)
        if (recNeed !== null && recNeed !== undefined && have >= recNeed * slack) return { status: "rec" };
        // no recommended tier listed: well past the minimum counts as running great
        if (minNeed !== null && minNeed !== undefined) return { status: have < minNeed * slack ? "below" : (recNeed === null || recNeed === undefined) && have >= minNeed * 1.6 ? "rec" : "min" };
        if (recNeed !== null && recNeed !== undefined) return { status: "min" }; // only a recommended tier, and we're under it
        return { status: "unknown" };
    };
    const parts = {
        cpu: { ...part(mine.cpu, reqs.min?.cpuNeed?.score, reqs.rec?.cpuNeed?.score), yours: sp.cpu || null, known: mine.cpu !== null },
        gpu: { ...part(mine.gpu, reqs.min?.gpuNeed?.score, reqs.rec?.gpuNeed?.score), yours: sp.gpu || null, known: mine.gpu !== null },
        ram: { ...part(mine.ram, reqs.min?.ramGB, reqs.rec?.ramGB, 1), yours: sp.ramGB ? `${sp.ramGB} GB` : null, known: mine.ram !== null }
    };
    const st = Object.values(parts).map(p => p.status);
    const verdict = st.includes("below") ? "no" : st.every(s => s === "rec") ? "great" : st.includes("unknown") && !st.some(s => s === "rec" || s === "min") ? "unknown" : st.includes("unknown") ? "likely" : st.includes("min") ? "ok" : "great";
    return { parts, verdict };
}

export const VERDICT = {
    great: ["✅", "Runs great", "Your PC meets the recommended specs."],
    ok: ["👍", "Runs", "You meet the minimum. Expect lower settings in places."],
    likely: ["🤞", "Probably runs", "What we could check looks fine, but some of your parts weren't clear."],
    no: ["❌", "Probably not", "At least one part is below the minimum."],
    unknown: ["❔", "Can't tell", "Add your graphics card and processor to compare."]
};

/** Steam's requirement HTML for one game, cached by the caller. */
export async function fetchRequirements(appid, fetchImpl = globalThis.fetch) {
    const res = await fetchImpl(`https://store.steampowered.com/api/appdetails?appids=${appid}&l=english`, { headers: { "Accept-Language": "en" }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`Steam answered ${res.status}`);
    const d = (await res.json())?.[appid]?.data;
    if (!d) return null;
    const pc = Array.isArray(d.pc_requirements) ? null : d.pc_requirements;
    return { name: d.name, appid: Number(appid), reqs: parseRequirements(pc), header: d.header_image ?? null };
}
