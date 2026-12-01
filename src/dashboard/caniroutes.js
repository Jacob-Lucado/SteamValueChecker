// "Can I run it?": a game's Steam system requirements next to your PC. Anyone can check; signed-in players can save their PC.
import { HttpError } from "./http.js";
import { cleanSpecs, compare, fetchRequirements, VERDICT } from "../canirun.js";

export function createCanIRunRoutes(ctx) {
    const { clientIp, db, fetchImpl = globalThis.fetch, fortniteLimit, itad, now, session, softSession } = ctx;
    const cache = new Map(); // appid -> { at, data }
    async function reqsFor(appid) {
        const hit = cache.get(appid);
        if (hit && now() - hit.at < 12 * 3600_000) return hit.data;
        const data = await fetchRequirements(appid, fetchImpl).catch(() => null);
        cache.set(appid, { at: now(), data }); if (cache.size > 2000) cache.delete(cache.keys().next().value);
        return data;
    }
    const savedSpecs = s => { if (!s) return null; try { const v = JSON.parse(db.getUser(s.userId)?.pc_specs || "null"); return v ? cleanSpecs(v) : null; } catch { return null; } };
    const tier = t => (t ? { os: t.os, cpu: t.cpu, gpu: t.gpu, memory: t.memory, storage: t.storage, directx: t.directx } : null);
    return {
        "GET /api/canirun": async (req, _b, url) => {
            if (fortniteLimit && !fortniteLimit.hit("cir:" + clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute.");
            const s = softSession(req);
            let appid = Number(url.searchParams.get("appid")) || null, title = null;
            if (!appid) {
                const q = String(url.searchParams.get("game") ?? "").trim().slice(0, 120);
                if (!q) throw new HttpError(400, "Type a game, or paste its Steam store link.");
                const [hit] = await itad.lookupTitles([q]).catch(() => []);
                const info = hit?.id ? await itad.getTitle(hit.id).catch(() => null) : null;
                appid = info?.appid ?? null; title = info?.title ?? hit?.matched ?? q;
                if (!hit?.id) throw new HttpError(404, `I couldn't find a game called ${q}.`);
                if (!appid) throw new HttpError(404, `${title} isn't on Steam, so I don't have its system requirements.`);
            }
            const d = await reqsFor(appid);
            if (!d) throw new HttpError(502, "Steam didn't answer just now. Try again in a minute.");
            const typed = ["cpu", "gpu", "ram"].some(k => url.searchParams.get(k)) ? cleanSpecs({ cpu: url.searchParams.get("cpu"), gpu: url.searchParams.get("gpu"), ramGB: url.searchParams.get("ram") }) : null;
            const specs = typed ?? savedSpecs(s);
            const result = d.reqs && specs ? compare(d.reqs, specs) : null;
            return { game: { name: d.name || title, appid, header: d.header }, min: tier(d.reqs?.min), rec: tier(d.reqs?.rec), noReqs: !d.reqs,
                specs, saved: Boolean(savedSpecs(s)), signedIn: Boolean(s), result: result ? { ...result, label: VERDICT[result.verdict] } : null };
        },
        "POST /api/pcspecs": async (req, b) => {
            const s = session(req), sp = cleanSpecs(b);
            if (!sp.cpu && !sp.gpu && !sp.ramGB) { db.updateUser(s.userId, { pc_specs: null }); return { specs: null }; }
            db.updateUser(s.userId, { pc_specs: JSON.stringify(sp) });
            return { specs: sp };
        }
    };
}
