// The bot's own AI key. The owner pastes it in the admin panel, where it's kept encrypted and can never be read back. Without one there, the key
// from the server's settings is used. Everything that uses the bot's AI asks here each time, so a new key works right away.
import { checkKeyShape, listModels, PROVIDERS } from "./aiproviders.js";
import { UserError } from "./errors.js";

// good at following instructions and quick, best first; the first one the key can use is picked when the owner leaves the model empty
const GOOD = [/llama-3\.3-70b/, /llama-4/, /gpt-oss-120b/, /haiku/, /mini$/, /flash/, /70b|120b/, /./];

export function createBotKey({ db, vault = null, envKey = null, rt, check, fetchFn = fetch }) {
    let cached; // undefined until it's read once
    const saved = () => { if (cached === undefined) { const v = db.getMeta("botai:key"); let k = null; try { k = v && vault ? vault.decrypt(v) : null; } catch { /* saved with another secret */ } cached = k || null; } return cached; };
    const key = () => saved() || envKey || null;
    const info = () => ({ saved: Boolean(saved()), last4: saved() ? db.getMeta("botai:last4") || "" : null, canSave: Boolean(vault), fromServer: Boolean(envKey), provider: rt.get("ai_provider"), model: rt.get("ai_model") });
    async function models(provider, k) {
        const bad = checkKeyShape(provider, k, "x"); if (bad) throw new UserError(bad);
        const r = await listModels({ provider, apiKey: k, fetchFn }).catch(() => ({ ok: false, status: 0 }));
        if (!r.ok) throw new UserError(r.status === 401 || r.status === 403 ? `${PROVIDERS[provider].label} didn't accept that key. Check that you copied all of it.` : `${PROVIDERS[provider].label} ${r.status ? `answered ${r.status}` : "couldn't be reached"}. Try again in a moment.`);
        return r.models;
    }
    async function save({ provider, value, model }) {
        if (!vault) throw new UserError("Keys can't be stored here yet: KEY_ENCRYPTION_SECRET isn't set.");
        const k = String(value ?? "").trim(); let m = String(model ?? "").trim(); const bad = checkKeyShape(provider, k, m || "x"); if (bad) throw new UserError(bad);
        if (!m) { const all = await models(provider, k); m = GOOD.map(g => all.find(x => g.test(x))).find(Boolean); if (!m) throw new UserError("That key can't use any chat model."); }
        const r = await check(k, { provider, model: m }); if (!r.ok) throw new UserError(r.error);
        db.setMeta("botai:key", vault.encrypt(k)); db.setMeta("botai:last4", k.slice(-4)); cached = k; rt.set({ ai_provider: provider, ai_model: m }); db.setMeta("ai:lasterr", "");
        return { ...info(), note: r.note ?? null };
    }
    const clear = () => { db.setMeta("botai:key", ""); db.setMeta("botai:last4", ""); cached = null; if (envKey) rt.set({ ai_provider: "anthropic", ai_model: PROVIDERS.anthropic.defaultModel }); return info(); };
    return { key, info, models, save, clear };
}
