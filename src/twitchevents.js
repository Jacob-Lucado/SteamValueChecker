// Subs, resubs, gift subs, raids and cheers from Twitch chat. Twitch announces all of them in chat itself (USERNOTICE lines and
// the "bits" tag), so the bot can follow them without anyone logging in. Overlays that need them (Twitch alerts, the subathon timer,
// goal bars counting subs or bits) mark their channel as wanted each time OBS asks for data, and the chat connection listens
// only while someone has one of those overlays open.

const WANT_MS = 10 * 60_000, KEEP_MS = 30 * 60_000, MAX = 60;
const wanted = new Map(), feed = new Map(), listeners = new Set();
let seq = 0;

export const channelOk = c => /^[a-z0-9_]{3,25}$/.test(String(c ?? ""));
export function want(channel, at = Date.now()) { if (channelOk(channel)) wanted.set(channel, at); }
export function wantedChannels(at = Date.now()) {
    for (const [c, t] of wanted) if (at - t > WANT_MS) wanted.delete(c);
    return [...wanted.keys()].slice(0, 200);
}
export const currentSeq = () => seq;
export function record(channel, ev, at = Date.now()) {
    if (!channelOk(channel)) return null;
    const e = { ...ev, seq: ++seq, at };
    const list = (feed.get(channel) ?? []).filter(x => at - x.at < KEEP_MS);
    list.push(e); feed.set(channel, list.slice(-MAX));
    for (const fn of listeners) { try { fn(channel, e); } catch { /* one bad listener can't stop the rest */ } }
    return e;
}
export const since = (channel, after) => (feed.get(channel) ?? []).filter(e => e.seq > after);
export function onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Reads one parsed chat line ({ tags, command, channel, text }) and returns the event in it, if any. */
export function eventFrom(m) {
    if (!m?.channel) return null;
    const t = m.tags ?? {}, name = t["display-name"] || t.login || "Someone", num = k => Math.max(0, Number(t[k]) || 0);
    const tier = { "1000": 1, "2000": 2, "3000": 3, Prime: 1 }[t["msg-param-sub-plan"]] ?? 1, prime = t["msg-param-sub-plan"] === "Prime";
    if (m.command === "PRIVMSG" && num("bits") > 0) return { type: "bits", name, amount: num("bits"), message: String(m.text ?? "").replace(/\b(cheer|biblethump|kappa|pogchamp|muxy|swiftrage|kreygasm|4head|party|seemsgood|pride|vohiyo|showlove|corgo|uni|shamrock|bitboss|streamlabs|frankerz|heyguys|doodlecheer|notlikethis)\d+\b/gi, "").replace(/\s+/g, " ").trim().slice(0, 200) };
    if (m.command !== "USERNOTICE") return null;
    switch (t["msg-id"]) {
        case "sub": return { type: "sub", name, amount: 1, months: 1, tier, prime, message: String(m.text ?? "").slice(0, 200) };
        case "resub": return { type: "resub", name, amount: 1, months: num("msg-param-cumulative-months") || 1, tier, prime, message: String(m.text ?? "").slice(0, 200) };
        case "subgift": return t["msg-param-sender-count"] === undefined && t["msg-param-origin-id"] ? null : { type: "gift", name, amount: 1, recipient: t["msg-param-recipient-display-name"] || "", tier, single: true };
        case "submysterygift": return { type: "gift", name, amount: num("msg-param-mass-gift-count") || 1, tier };
        case "giftpaidupgrade": case "anongiftpaidupgrade": return { type: "sub", name, amount: 1, months: 1, tier: 1, prime: false, message: "" };
        case "raid": return { type: "raid", name: t["msg-param-displayName"] || name, amount: num("msg-param-viewerCount") };
        default: return null;
    }
}
