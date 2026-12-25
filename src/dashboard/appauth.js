// Signing in to the phone app. The app opens this in the phone's own browser, the usual Steam or Discord sign-in happens there, and the app
// gets a one-time code it swaps for its own sign-in. It never sees a password, and the code is useless without the secret only that app holds.
import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "./http.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const APP_SESSION_MS = 60 * 24 * 3600_000;
export const APP_NEXT = /^app-([A-Za-z0-9_-]{43})(\.gj|\.ad)?$/;
const DESK_SESSION_MS = 30 * 24 * 3600_000; // the owner's app reaches further, so it signs in again every month
const CODE_MS = 5 * 60_000;
// the two apps sign in the same way, and each only opens for its own address
const APPS = { svc: { name: "Steam Value Checker", scheme: "svcapp", icon: "/icon-192.png" }, gj: { name: "Game Junkies", scheme: "gjapp", icon: "/junkies/_/mark.svg" }, ad: { name: "Admin", scheme: "svcadmin", icon: "/icon-192.png", owner: true } };
const pick = k => (Object.hasOwn(APPS, k ?? "") ? k : "svc");

export function createAppAuth({ json, live, now, origin, readJson, send, setNext, startSession, isOwner = () => false }) {
    const codes = new Map(); // sha256 of the code -> { challenge, s, exp }
    const hash = (x, enc) => createHash("sha256").update(String(x)).digest(enc);
    const page = (res, title, text, button = "", icon = APPS.svc.icon) => send(res, 200, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><link rel="icon" type="image/png" href="/favicon.png"><link rel="stylesheet" href="/style.css"><script src="/theme.js"></script></head><body><main class="phone-signin"><div class="panel"><img src="${icon}" alt="" width="72" height="72"><h1>${title}</h1><p>${text}</p>${button}</div></main></body></html>`,
        { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });

    /** The page that hands the sign-in to the app. A press is needed, so a page elsewhere can't do it behind someone's back. */
    function start(req, res, url) {
        const challenge = String(url.searchParams.get("c") ?? ""), which = pick(url.searchParams.get("app")), app = APPS[which];
        if (!APP_NEXT.test("app-" + challenge)) return page(res, "That link is broken", "Go back to the app and press sign in again.");
        const s = live(req);
        if (!s) { // not signed in here yet: the normal way in, and then back to this page
            setNext(res, "app-" + challenge + (which === "svc" ? "" : "." + which));
            return send(res, 302, "", { Location: url.searchParams.get("m") === "discord" ? "/auth/login" : "/auth/steam" });
        }
        if (app.owner && !isOwner(s)) return page(res, "This app isn't for this account", "Sign out on the site, then sign in with the owner's Discord account and try again.");
        for (const [k, v] of codes) if (v.exp < now()) codes.delete(k);
        if (codes.size > 5000) codes.clear();
        const code = randomBytes(24).toString("base64url");
        codes.set(hash(code, "hex"), { challenge, s: { userId: s.userId, username: s.username, avatar: s.avatar ?? null, guilds: s.guilds ?? [], steamOnly: Boolean(s.steamOnly), ...(app.owner ? { desk: true } : {}) }, exp: now() + CODE_MS });
        page(res, "Open the app", `Signed in as <b>${esc(s.username || "you")}</b>. Press the button to use this account in the ${app.name} app.`, `<p><a class="btn blue" href="${app.scheme}://signed-in?code=${code}">Open the app</a></p><p class="muted small">You didn't start this from the app? Close this page. You can sign the app out any time on <a href="${origin}/mydata">My data</a>.</p>`, app.icon);
    }

    /** The app swaps its code, and proves it's the one that asked. A code works once, right or wrong. */
    async function finish(req, res) {
        const b = await readJson(req, 2000), k = hash(b?.code ?? "", "hex"), c = codes.get(k);
        codes.delete(k);
        if (!c || c.exp < now() || hash(b?.verifier ?? "", "base64url") !== c.challenge) throw new HttpError(400, "That sign-in ran out. Press sign in again.");
        startSession(res, { ...c.s, app: true }, c.s.desk ? DESK_SESSION_MS : APP_SESSION_MS);
        json(res, 200, { ok: true, user: { id: c.s.userId, username: c.s.username, avatar: c.s.avatar } });
    }
    return { start, finish };
}
