// Fortnite shop and stats.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { HttpError } from "./http.js";

export function createFortniteRoutes(ctx) {
    const { clientIp, fnSvc, fortniteCall, fortniteLimit, session, isOwner } = ctx;
    const owner = req => { if (!isOwner?.(session(req))) throw new HttpError(403, "Only the bot owner can do this."); };
    return {
        // One Steam game's public details, or a name search. No sign-in (the tools use it), so it is limited by address.
        "GET /api/fortnite/shop": async req => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.shop()); },
        "GET /api/fortnite/news": async req => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.news()); },
        "GET /api/fortnite/map": async req => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.map()); },
        "GET /api/fortnite/new": async req => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.fresh()); },
        "GET /api/fortnite/status": async () => ({ ...(await fnSvc.status()), stats: Boolean(fnSvc.hasStats), creatorCode: fnSvc.creatorCode || "", videos: fnSvc.videoStatus?.() ?? null }),
        // fortnite.com turns the server away, so the owner's own browser can look the videos up and hand the ids in
        "GET /api/admin/fortnite/videos": async req => { owner(req); return { pages: fnSvc.videoQueue?.() ?? [], status: fnSvc.videoStatus?.() ?? null }; },
        "POST /api/admin/fortnite/videos": async (req, body) => { owner(req); const list = Array.isArray(body?.items) ? body.items : []; return { saved: await fnSvc.videoPut?.(list) ?? 0, status: fnSvc.videoStatus?.() ?? null }; },
        // Epic's render video for one item page we haven't looked up yet (someone opened it). Same limit as the rest.
        "GET /api/fortnite/video": async (req, _b, url) => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return { preview: fnSvc.video ? await fnSvc.video(url.searchParams.get("page")) : null }; },
        "GET /api/fortnite/creator": async (req, _b, url) => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.creator(url.searchParams.get("code"))); },
        "GET /api/fortnite/search": async (req, _b, url) => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return { items: await fortniteCall(() => fnSvc.search(url.searchParams.get("q"))) }; },
        "GET /api/fortnite/stats": async (req, _b, url) => { if (!fortniteLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little and try again in a minute."); return fortniteCall(() => fnSvc.stats(url.searchParams.get("name"), url.searchParams.get("platform") || "epic")); },
    };
}
