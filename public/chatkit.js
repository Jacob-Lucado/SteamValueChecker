// Shared bits for the chat-driven music overlays: read-only Twitch chat (signed out, never posts) and the music feed.
(function (root) {
  "use strict";
  const tagsOf = raw => Object.fromEntries((raw || "").split(";").map(kv => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1).replace(/\\s/g, " ")]; }));
  function chat(channel, on) {
    if (!channel || !root.WebSocket) return;
    let retry = 2000;
    const open = () => {
      const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      ws.onopen = () => { retry = 2000; ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands"); ws.send("PASS SCHMOOPIIE"); ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); ws.send("JOIN #" + channel); };
      ws.onmessage = ev => {
        for (const line of String(ev.data).split("\r\n")) {
          if (line.startsWith("PING")) { ws.send("PONG :tmi.twitch.tv"); continue; }
          const un = /^@(\S+) :tmi\.twitch\.tv USERNOTICE #\w+/.exec(line);
          if (un) { on.notice && on.notice(tagsOf(un[1])); continue; }
          const cl = /^(?:@(\S+) )?:tmi\.twitch\.tv (CLEARCHAT|CLEARMSG) #\w+(?: :(.*))?$/.exec(line);
          if (cl) { if (on.clear) { if (cl[2] === "CLEARMSG") on.clear("", tagsOf(cl[1])["target-msg-id"]); else on.clear((cl[3] || "").toLowerCase(), ""); } continue; }
          const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/.exec(line);
          if (m) { const t = tagsOf(m[1]); on.message && on.message(m[2].toLowerCase(), t["display-name"] || m[2], m[3], t); }
        }
      };
      ws.onclose = () => { setTimeout(open, retry); retry = Math.min(60000, retry * 2); };
    };
    open();
  }
  // the now-playing feed from Streamify (sid) or the Discord music bot (token)
  function feed(q, onNp) {
    const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token = (q.get("token") || "").slice(0, 200);
    if (!(sid || token) || !root.EventSource) return false;
    const es = VizKit.live(sid ? `/streamify/live?sid=${encodeURIComponent(sid)}&viz=1` : `/api/overlay/stream?token=${encodeURIComponent(token)}&viz=1`);
    let on = false; es.addEventListener("np", ev => { try { const n = JSON.parse(ev.data); on = Boolean(n.on && n.playing) && !n.paused; onNp(n); } catch { /* skip */ } });
    VizKit.listen(document.body, es, { local: Boolean(sid), port: q.get("lp"), delay: sid ? 260 : 200, playing: () => on }); // so they can move on the beat
    return true;
  }
  // a message as text and emote pictures; Twitch counts whole characters, so split it that way too
  function words(text, emotes) {
    const ch = [...String(text)], at = new Map(), out = []; let plain = "";
    for (const part of String(emotes || "").split("/")) { const [id, spots] = part.split(":"); if (!/^[\w-]{1,80}$/.test(id || "") || !spots) continue; for (const sp of spots.split(",")) { const [a, b] = sp.split("-").map(Number); if (Number.isInteger(a) && b >= a && b < ch.length) at.set(a, [id, b]); } }
    for (let i = 0; i < ch.length; i++) { const e = at.get(i); if (!e) { plain += ch[i]; continue; } if (plain) out.push(document.createTextNode(plain)); plain = ""; const img = new Image(); img.src = `https://static-cdn.jtvnw.net/emoticons/v2/${e[0]}/default/dark/2.0`; img.alt = ch.slice(i, e[1] + 1).join(""); out.push(img); i = e[1]; }
    if (plain) out.push(document.createTextNode(plain)); return out;
  }
  const channelOf = q => (/^[a-z0-9_]{2,25}$/i.test(q.get("channel") || "") ? q.get("channel").toLowerCase() : "");
  root.ChatKit = { chat, feed, words, channelOf };
})(window);
