import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createDashboard } from "../src/dashboard/server.js";
import { openDb } from "../src/db.js";

test("the phone app signs in with a one-time code only it can use, and never gets the admin panel", async () => {
    const db = openDb(":memory:");
    const rest = { authorizeUrl: s => `https://discord.example/a?state=${s}`, login: async () => ({ user: { id: "u1", username: "jacob", avatar: null }, guilds: [{ id: "g1", name: "Mine", owner: true, permissions: "32" }] }) };
    const dash = createDashboard({ db, itad: { searchGames: async () => [{ id: "x", title: "Hades" }] }, rest, config: { publicUrl: "http://localhost:3000", port: 0, host: "127.0.0.1", clientId: "1", ownerId: "u1", authPerMinute: 100 } });
    const { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    try {
        const jar = new Map(), go = async (p, o = {}) => { const r = await fetch(base + p, { redirect: "manual", ...o, headers: { ...(o.headers ?? {}), Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } }); for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(";")[0].split("="); if (v.join("=")) jar.set(k, v.join("=")); else jar.delete(k); } return r; };
        const verifier = "v".repeat(50), c = createHash("sha256").update(verifier).digest("base64url");
        assert.match(await (await go("/auth/app?c=nope")).text(), /broken/);
        assert.equal((await go(`/auth/app?c=${c}&m=discord`)).headers.get("location"), "/auth/login");
        const state = new URL((await go("/auth/login")).headers.get("location")).searchParams.get("state");
        assert.equal((await go(`/auth/callback?code=good&state=${state}`)).headers.get("location"), `/auth/app?c=${c}`);
        const code = async () => /svcapp:\/\/signed-in\?code=([\w-]+)/.exec(await (await go(`/auth/app?c=${c}`)).text())[1];
        const swap = (body) => fetch(base + "/auth/app/token", { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": "SteamValueChecker-Android/1.0 (Pixel 9; Android 16)" }, body: JSON.stringify(body) });
        const stolen = await code();
        assert.equal((await swap({ code: stolen, verifier: "wrong" })).status, 400);
        assert.equal((await swap({ code: stolen, verifier })).status, 400, "a code dies on its first use, right or wrong");
        const ok = await swap({ code: await code(), verifier }); assert.equal(ok.status, 200);
        const cookie = ok.headers.getSetCookie()[0].split(";")[0], app = p => fetch(base + p, { headers: { Cookie: cookie } });
        assert.equal((await (await app("/api/me")).json()).user.id, "u1");
        assert.equal((await (await app("/api/gamefind?q=hades")).json()).games[0].title, "Hades");
        assert.equal((await app("/api/admin/staffapps")).status, 403);
        assert.ok((await (await app("/api/mydata")).json()).signins.some(x => x.device === "The app on Pixel 9"));
    } finally { await dash.close?.(); }
});
