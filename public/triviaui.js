// The Trivia & Game Night Arcade page of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls TriviaUI.view(ctx). The look lives in /arcadehub.css.
(function (root) {
  "use strict";
  const ARCADE_LINK = "https://discord.com/activities/1564149488426164324?link_id=0-1579592436198547598";
  const GROUPS = { table: "Table games", number: "Guess the number", quick: "Quick-fire", party: "Big party" };
  const STEAM_KEY = /^[A-Z0-9]{5}(-[A-Z0-9]{5}){2,4}$/i;
  const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // Talking to the FanaticalGrabber extension, which redeems keys on Steam from right here. Keys go page -> extension -> Steam.
  const framed = window.parent !== window;
  const toExt = msg => { const m = { svc: "page", ...msg }; if (framed) window.parent.postMessage({ svcRelay: "page", msg: m }, location.origin); else window.postMessage(m, location.origin); };
  const fromExt = (test, ms) => new Promise(res => {
    const on = e => { if (e.origin !== location.origin || e.data?.svc !== "ext" || !test(e.data)) return; done(e.data); };
    const done = v => { window.removeEventListener("message", on); clearTimeout(t); res(v); };
    const t = setTimeout(() => done(null), ms); window.addEventListener("message", on);
  });
  let extInfo = null;
  const findExt = () => (extInfo ??= (async () => { const p = fromExt(d => d.type === "pong", 700); toExt({ type: "ping" }); return await p; })());
  let cssReady = null;
  const loadCss = () => (cssReady ??= new Promise(res => {
    if (document.querySelector('link[href="/arcadehub.css"]')) return res();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/arcadehub.css"; l.onload = l.onerror = () => res(); document.head.append(l);
  }));

  async function view(ctx) {
    const { api, app, busy, h, select, serverPicker, state, toast } = ctx;
    await loadCss();
    const servers = state.me.servers.filter(g => g.bot !== false);
    const guild = serverPicker(servers);
    const page = h("div", { class: "ah" });
    app.replaceChildren(page);
    const timers = new Set();
    const every = (ms, fn) => { const t = setInterval(() => { if (!document.body.contains(page)) { clearInterval(t); timers.delete(t); return; } fn(); }, ms); timers.add(t); return t; };
    const sec = (icon, title, ...kids) => h("section", { class: "ah-sec" }, h("h3", { class: "ah-h" }, h("i", { text: icon }), title), ...kids);
    const btn = (text, cls, onclick, attrs = {}) => h("button", { class: "ah-btn " + (cls || ""), type: "button", text, onclick, ...attrs });
    const labeled = (text, el) => h("label", { class: "f" }, text, el);

    async function load() {
      for (const t of timers) clearInterval(t); timers.clear();
      if (!servers.length) { page.replaceChildren(hero(null, null)); page.append(sec("◇", "Get started", h("p", { class: "ah-note", text: "Invite the bot to a server first, then come back here." }))); return; }
      const [a, d] = await Promise.all([
        api("/api/arcade?guild=" + encodeURIComponent(guild.value)).catch(() => null),
        api("/api/trivia?guild=" + encodeURIComponent(guild.value)).catch(e => ({ error: e.message }))
      ]);
      const parts = [hero(a, d)];
      if (a?.mine?.length) parts.push(vault(a));
      if (a) parts.push(grabs(a));
      if (a) parts.push(gamesSec(a));
      if (a?.games?.realm) parts.push(blocklandsSec());
      parts.push(h("div", { class: "ah-two" }, d && !d.error ? triviaSec(d) : sec("◆", "Channel trivia", h("div", { class: "ah-msg bad", text: d?.error || "Trivia isn't available right now." })), d && !d.error ? hiloSec(d) : null));
      if (a) parts.push(arcadeBoard(a));
      if (a?.canManage) parts.push(manageSec(a));
      page.replaceChildren(...parts.filter(Boolean));
    }

    // ---- the hero: what this is, your level and a launch button ----
    function hero(a, d) {
      const lv = a?.level;
      const n = a?.games ? Object.keys(a.games).length : 0; // the Activity's games; channel trivia makes one more
      const pct = lv ? Math.round((lv.into / Math.max(1, lv.need)) * 100) : 0;
      const ring = h("div", { class: "ah-ring", title: lv ? `${lv.into.toLocaleString("en-US")} of ${lv.need.toLocaleString("en-US")} XP to the next level` : "" },
        h("div", {}, h("small", { text: "Level" }), h("b", { text: String(lv?.level ?? 1) }), h("small", { text: lv ? `${pct}% to ${lv.level + 1}` : "Play to level up" })));
      ring.style.setProperty("--p", "0");
      requestAnimationFrame(() => requestAnimationFrame(() => ring.style.setProperty("--p", String(pct)))); // grows in
      const stats = lv ? h("div", { class: "ah-stats" },
        h("span", { class: "ah-stat" }, h("b", { text: lv.xp.toLocaleString("en-US") }), "XP"),
        h("span", { class: "ah-stat" }, h("b", { text: String(lv.games) }), lv.games === 1 ? "game" : "games"),
        h("span", { class: "ah-stat" }, h("b", { text: String(lv.wins) }), lv.wins === 1 ? "win" : "wins"),
        d?.mine ? h("span", { class: "ah-stat" }, h("b", { text: String(d.mine.points) }), "trivia pts") : null) : null;
      return h("section", { class: "ah-hero" }, h("div", { class: "ah-stars" }), h("div", { class: "ah-grid" }),
        h("div", { class: "ah-hero-row" },
          h("div", { class: "ah-hero-text" },
            h("div", { class: "ah-kicker", text: "Steam Value Checker · Arcade" }),
            h("h1", { class: "ah-title", text: "Game Night Arcade" }),
            h("p", { class: "ah-sub", text: `${n ? `${n + 1} games: ${n} you play together inside a Discord voice call` : "Games you play together inside a Discord voice call"} (Stat Stick, Desk Derby GP, Desk Derby, 3D pool, poker, Voxel Strike, Crypt Crawl, Wildbound and the Blocklands survival world), plus trivia right in a text channel. Every game earns XP, and your server can put real game keys up for grabs.` }),
            h("div", { class: "ah-actions" },
              h("a", { class: "ah-btn", href: ARCADE_LINK, target: "_blank", rel: "noopener noreferrer", text: "🚀 Launch in Discord" }),
              servers.length > 1 ? guild : null),
            stats),
          ring));
    }

    // ---- prizes you won: sealed until you decrypt them ----
    function vault(a) {
      const cards = a.mine.map(p => keyCard(p));
      return h("section", { class: "ah-sec ah-vault" }, h("h3", { class: "ah-h" }, h("i", { text: "⬢" }), "Your prize vault"),
        h("div", { class: "ah-keys" }, cards),
        h("p", { class: "ah-note", text: "Only you can see these. Decrypt a key, then redeem it on Steam in one click." }));
    }
    function keyCard(p) {
      const card = h("div", { class: "ah-key" + (p.claimed ? " open" : "") });
      const body = h("div", { class: "ah-seal", text: p.hasKey ? "🔒 Sealed key · ready to decrypt" : "🎁 Prize · reveal for details" });
      const acts = h("div", { class: "ah-keyacts" });
      const go = btn(p.claimed ? "Show my key" : "⚡ Decrypt", p.claimed ? "ghost small" : "", () => reveal());
      acts.append(go);
      card.append(p.claimed ? h("span", { class: "ah-claimed", text: "✓ Revealed" }) : null, h("div", { class: "t", text: p.title }),
        h("div", { class: "s", text: `Won in ${p.server || "a server"}${p.wonAt ? " · " + new Date(p.wonAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}` }), body, acts);
      async function reveal() {
        go.disabled = true;
        card.classList.add("decrypting"); body.textContent = "Decrypting…";
        const scan = h("div", { class: "ah-scan" }); card.append(scan);
        let r;
        try { [r] = await Promise.all([api("/api/arcade/reveal", { id: p.id }), new Promise(res => setTimeout(res, calm() ? 0 : 900))]); }
        catch (e) { card.classList.remove("decrypting"); scan.remove(); body.textContent = "🔒 Sealed key · ready to decrypt"; go.disabled = false; toast(e.message, "bad"); return; }
        scan.remove(); card.classList.remove("decrypting"); card.classList.add("open");
        if (!r.key) { body.replaceWith(h("div", { class: "ah-msg ok", text: r.note || "This prize has no key. The server will be in touch." })); acts.replaceChildren(); return; }
        const code = h("div", { class: "ah-code" }); body.replaceWith(code);
        await decode(code, r.key);
        burst(card);
        const copy = btn("Copy", "ghost small", async () => { try { await navigator.clipboard.writeText(r.key); copy.textContent = "Copied ✓"; setTimeout(() => { copy.textContent = "Copy"; }, 1600); } catch { toast("Couldn't copy. Select the key and copy it.", "bad"); } });
        acts.replaceChildren(redeemBtn(r.key, card), copy);
        if (!card.querySelector(".ah-claimed")) card.prepend(h("span", { class: "ah-claimed", text: "✓ Revealed" }));
      }
      return card;
    }
    // One click: with FanaticalGrabber installed the key goes straight to Steam and the result shows here;
    // without it, Steam's activation page opens with the key already filled in.
    function redeemBtn(key, card) {
      const status = h("div", { class: "ah-msg", hidden: true });
      const show = (text, ok) => { status.hidden = false; status.className = "ah-msg " + (ok ? "ok" : "bad"); status.textContent = text; };
      const b = btn("⚡ Auto-redeem on Steam", "green", async () => {
        const k = key.trim().toUpperCase();
        if (!STEAM_KEY.test(k)) return show("This doesn't look like a Steam key (Steam keys look like AAAAA-BBBBB-CCCCC), so Steam can't redeem it. Copy it and use it where the prize says.", false);
        const ext = await findExt();
        if (!ext || !/^[A-Z0-9]{5}(-[A-Z0-9]{5}){2}$/.test(k)) { // the extension takes the usual three-part keys; anything else goes to Steam's page
          if (ext) { window.open("https://store.steampowered.com/account/registerkey?key=" + encodeURIComponent(k), "_blank", "noopener,noreferrer"); return show("Steam's activation page is open with your key filled in.", true); }
          window.open("https://store.steampowered.com/account/registerkey?key=" + encodeURIComponent(k), "_blank", "noopener,noreferrer");
          return show("Steam's activation page is open with your key filled in. Tip: with the FanaticalGrabber extension, this button redeems it for you without leaving this page.", true);
        }
        b.disabled = true; b.textContent = "Redeeming on Steam…"; card.classList.add("decrypting");
        const id = "arcade-" + Date.now().toString(36);
        const result = fromExt(d => (d.type === "result" || d.type === "done" || d.type === "busy") && d.id === id, 30_000);
        toExt({ type: "redeem", id, items: [k] });
        const r = await result; card.classList.remove("decrypting"); b.disabled = false; b.textContent = "⚡ Auto-redeem on Steam";
        const msg = {
          redeemed: () => [`✓ Redeemed! ${r.game ? r.game + " is" : "It's"} in your Steam library now.`, true],
          owned: () => [`You already own ${r.game || "this game"} on Steam, so the key wasn't used. You could gift it instead.`, false],
          used: () => ["Steam says this key was already used.", false],
          invalid: () => ["Steam says this key isn't valid. Message the server's managers.", false],
          not_logged_in: () => ["Log into Steam in this browser first (store.steampowered.com), then press the button again.", false],
          rate_limited: () => ["Steam is limiting redeems right now. Try again in about an hour.", false]
        }[r?.status];
        if (msg) { const [text, ok] = msg(); show(text, ok); if (ok) { burst(card); b.remove(); } return; }
        if (r?.type === "busy") return show("The extension is busy redeeming other keys. Try again in a moment.", false);
        if (r?.type === "done" && r.aborted) return show(r.aborted, false);
        show(r?.message || "Steam didn't answer. Try again, or open Steam's activation page and paste the key.", false);
      });
      findExt().then(ext => { if (!ext) b.textContent = "🎮 Redeem on Steam"; });
      card.append(status);
      return b;
    }
    // the key "decodes" left to right out of random characters
    function decode(el, key) {
      if (calm()) { el.textContent = key; return Promise.resolve(); }
      const pool = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
      return new Promise(res => {
        let shown = 0; const start = performance.now(), dur = 1100;
        const tick = () => {
          shown = Math.min(key.length, Math.floor(((performance.now() - start) / dur) * key.length));
          el.replaceChildren(document.createTextNode(key.slice(0, shown)), h("span", { class: "pend", text: [...key.slice(shown)].map(c => (c === "-" ? "-" : pool[Math.floor(Math.random() * pool.length)])).join("") }));
          if (shown < key.length) requestAnimationFrame(tick); else { el.textContent = key; res(); }
        };
        tick();
      });
    }
    function burst(card) {
      if (calm()) return;
      card.append(h("div", { class: "ah-flash" }));
      const colors = ["#4dd8ff", "#8b6cff", "#ff5fd2", "#fbbf24", "#3ddc97"];
      for (let i = 0; i < 28; i++) {
        const b = h("span", { class: "ah-bit" }), ang = Math.random() * Math.PI * 2, dist = 70 + Math.random() * 140;
        b.style.setProperty("--dx", `${Math.cos(ang) * dist}px`); b.style.setProperty("--dy", `${Math.sin(ang) * dist}px`);
        b.style.setProperty("--r", `${Math.random() * 540 - 270}deg`); b.style.setProperty("--c", colors[i % colors.length]);
        card.append(b);
      }
      setTimeout(() => card.querySelectorAll(".ah-bit, .ah-flash").forEach(n => n.remove()), 1000);
    }

    // ---- what's up for grabs, with a live countdown on weekly prizes ----
    function grabs(a) {
      const rule = p => ({ weekly: "Top Arcade scorer this week", runner: "Farthest Relic Rush run this week", derby: "Farthest Desk Derby run this week", gp: "Most Desk Derby GP races won this week", stick: "Most monsters beaten in Stat Stick this week", strike: "Most Voxel Strike eliminations this week", crypt: "Deepest Crypt Crawl run this week", realm: "Most monsters slain in Blocklands this week" }[p.rule] ?? `First to ${p.target} Arcade win${p.target === 1 ? "" : "s"}`);
      const shelf = a.prizes.filter(p => !p.status || p.status === "open");
      const left = t => { const s = Math.max(0, Math.floor((t - Date.now()) / 1000)), dd = Math.floor(s / 86400), hh = Math.floor((s % 86400) / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60; return `${dd}d ${String(hh).padStart(2, "0")}h ${String(mm).padStart(2, "0")}m ${String(ss).padStart(2, "0")}s`; };
      const counters = [];
      const cards = shelf.map(p => {
        const cd = p.endsAt ? h("div", { class: "ah-count", text: "Ends in " + left(p.endsAt) }) : null;
        if (cd) counters.push([cd, p.endsAt]);
        return h("div", { class: "ah-prize" }, h("span", { class: p.rule === "wins" ? "ah-tag v" : "ah-tag", text: rule(p) }), h("b", { text: p.title }), cd,
          p.leader ? h("div", { class: "ah-note", text: `👑 Leading: ${p.leader.name} · ${p.leader.text}` }) : null,
          p.hasKey ? h("div", { class: "ah-note", text: "🔐 Key stored, encrypted" }) : null,
          a.canManage ? h("div", { class: "ah-keyacts" }, btn("Take down", "red small", e => busy(e.currentTarget, async () => { a.prizes = (await api("/api/arcade/prizes", { guild_id: guild.value, remove: p.id })).prizes; load(); }))) : null);
      });
      if (counters.length) every(1000, () => { for (const [el, t] of counters) el.textContent = "Ends in " + left(t); });
      const won = a.canManage ? a.prizes.filter(p => p.status === "won" || p.status === "claimed") : [];
      return sec("◈", "Up for grabs",
        cards.length ? h("div", { class: "ah-prizes" }, cards) : h("p", { class: "ah-note", text: a.canManage ? "Nothing yet. Add a game key below and your players will compete for it." : "No prizes right now. Check back soon." }),
        won.length ? h("p", { class: "ah-note", text: "Already won: " + won.map(p => `${p.title} → ${p.winner}${p.status === "claimed" ? " (revealed)" : ""}`).join(" · ") }) : null);
    }

    // ---- Blocklands: the keys, the chat commands, and what's out there ----
    function blocklandsSec() {
      const list = rows => h("ul", { class: "ah-bl-list" }, rows.map(([k, v]) => h("li", {}, h("code", { text: k }), h("span", { text: v }))));
      const col = (title, body) => h("div", { class: "ah-bl-col" }, h("h4", { text: title }), body);
      return sec("⛏", "Blocklands guide",
        h("div", { class: "ah-bl" },
          col("Controls", list([["WASD", "Move (Shift to sprint)"], ["Space", "Jump, swim up"], ["Left click", "Dig and fight"], ["Right click", "Place, eat, open, trade, fish, light TNT"],
            ["E", "Pack and crafting"], ["1–9", "Pick what's in your hand"], ["V", "Third person (behind, then out front)"], ["Enter or /", "Chat and commands"], ["Esc", "Settings, keys and the camera"]])),
          col("Chat commands", list([["/help", "The list, in the game"], ["/who", "Who's in the world"], ["/msg name text", "Whisper (/r to answer)"], ["/me text", "Say what you're doing"],
            ["/coords", "Share where you are"], ["/home, /spawn", "Head back (every 2 minutes, not mid-fight)"], ["/stuck", "Pops you up to the surface"], ["/day", "How long until night"], ["/roll", "Roll a die"], ["/afk", "Step away"]])),
          col("Out in the world", list([["Biomes", "Plains, forests, deserts, snow, swamps, badlands, jungles, mushroom fields, cherry groves"],
            ["Places", "Villages, pyramids, towers, igloos, swamp huts, dungeons, shipwrecks and ruined portals, each with loot"],
            ["Villagers", "Trade them your spare stuff for rubies, and rubies for gear"], ["Wolves", "Feed one meat and it fights for you"],
            ["Nights", "Zombies, skeletons, spiders, Boomers, mummies, the Drowned and Frost Archers"], ["Blood Moon", "The Bone Colossus rises. Bring friends"],
            ["Weather", "Rain, snow and thunderstorms (the dead don't burn in a storm)"], ["Old TVs", "Dotted around the world. Right-click one"]]))),
        h("p", { class: "ah-note", text: "The world belongs to your server and saves as you go, so whatever you build is there next time." }));
    }

    // ---- the games, grouped, with their own icons ----
    function gamesSec(a) {
      const kids = [];
      for (const [gid, label] of Object.entries(GROUPS)) {
        const list = Object.entries(a.games).filter(([, g]) => g.group === gid);
        if (!list.length) continue;
        kids.push(h("div", { class: "ah-group", text: label }), h("div", { class: "ah-games" }, list.map(([id, g]) => {
          const tile = h("div", { class: "ah-game" }, h("img", { src: `/activity/art/emoji-${id}.png`, alt: "", width: "44", height: "44", loading: "lazy" }), h("div", {}, h("b", { text: g.name }), h("span", { text: g.blurb })));
          tile.addEventListener("pointermove", e => { const r = tile.getBoundingClientRect(); tile.style.setProperty("--mx", `${e.clientX - r.left}px`); tile.style.setProperty("--my", `${e.clientY - r.top}px`); });
          return tile;
        })));
      }
      return sec("▣", "The games", ...kids, h("p", { class: "ah-note", text: "Join a voice call, press the 🚀 Activities button and pick Steam Value Checker, or use /together arcade. No crowd? Add bots and play solo." }));
    }

    // ---- leaderboards ----
    const medal = i => ["🥇", "🥈", "🥉"][i];
    function podium(rows, line) {
      if (!rows.length) return null;
      const order = [1, 0, 2].filter(i => rows[i]);
      return h("div", { class: "ah-podium" }, order.map(i => h("div", { class: `ah-step p${i + 1}` }, h("span", { class: "m", text: medal(i) }), h("b", { text: rows[i].name }), h("small", { text: line(rows[i]) }))));
    }
    const rest = (rows, line) => rows.length > 3 ? h("div", { class: "ah-rows" }, rows.slice(3).map((r, i) => h("div", { class: "ah-rowi" }, h("span", {}, h("em", { text: `${i + 4}` }), r.name), h("span", { text: line(r) })))) : null;
    function arcadeBoard(a) {
      const line = r => `${r.wins} win${r.wins === 1 ? "" : "s"} · ${Number(r.points).toLocaleString("en-US")} pts`;
      return sec("▲", "Arcade leaders", a.top.length ? podium(a.top, line) : h("p", { class: "ah-note", text: "No Arcade games in this server yet. Be the first." }), rest(a.top.slice(0, 10), line));
    }
    function triviaSec(d) {
      const line = r => `${r.points} pts · ${r.correct} right`;
      const kids = [];
      if (d.active) kids.push(h("div", { class: "ah-live", text: `Live now: round ${d.active.round} of ${d.active.rounds}` }));
      kids.push(d.top.length ? podium(d.top, line) : h("p", { class: "ah-note", text: "No trivia played yet." }), rest(d.top, line));
      if (d.mine) kids.push(h("p", { class: "ah-note", text: `You: ${d.mine.points} pts from ${d.mine.played} game${d.mine.played === 1 ? "" : "s"}.` }));
      const post = body => api("/api/trivia", { guild_id: guild.value, ...body });
      if (d.canManage && d.enabled) {
        if (d.active) kids.push(h("div", { class: "ah-keyacts" }, btn("Stop the game", "red small", e => busy(e.currentTarget, async () => { await post({ action: "stop" }); toast("Stopped. Scores so far are saved.", "ok"); load(); }))));
        else {
          const chSel = select(d.channels.map(c => [c.id, "#" + c.name]), d.channels[0] ? d.channels[0].id : "");
          const rounds = select([["3", "3 questions"], ["5", "5 questions"], ["8", "8 questions"], ["10", "10 questions"]], "5");
          kids.push(h("div", { class: "ah-form" }, labeled("Play in", chSel), labeled("Length", rounds),
            btn("Start trivia", "green", e => busy(e.currentTarget, async () => { await post({ action: "start", channel_id: chSel.value, rounds: Number(rounds.value) }); toast("Trivia started.", "ok"); load(); }))));
        }
      } else if (!d.canManage) kids.push(h("p", { class: "ah-note", text: "A server manager starts it in a channel from this page or with /together trivia." }));
      return sec("◆", "Channel trivia", h("p", { class: "ah-note", text: "An Arcade game played right in a text channel: guess the game from clues that get easier. The sooner you get it, the more points, and it earns Arcade XP like everything else." }), ...kids);
    }

    // ---- higher or lower: a solo streak ----
    function hiloSec(d) {
      const box = sec("⇅", "Higher or lower · play here");
      if (!d.hilo || !d.hilo.available) { box.append(h("p", { class: "ah-note", text: "Not available right now." })); return box; }
      const stage = h("div");
      const step = body => api("/api/hilo", { guild_id: guild.value, ...body });
      const start = btn(d.hilo.mine ? "Play again" : "Start a streak", "", () => busy(start, async () => { const res = await step({}); stage.replaceChildren(round(res.round, 0, res.token, null)); }));
      const round = (r, streak, token, note) => {
        const guess = dir => busy(dir === "h" ? hi : lo, async () => {
          const res = await step({ token, dir });
          if (!res.correct) { stage.replaceChildren(h("div", { class: "ah-msg bad", text: `✕ ${res.reveal.name} has ${res.reveal.value}. Final streak: ${res.streak}. Your best here: ${res.best}.` }), h("div", { class: "ah-keyacts" }, start)); start.textContent = "Play again"; return; }
          stage.replaceChildren(round(res.round, res.streak, res.token, `✓ ${res.reveal.name} has ${res.reveal.value}.`));
        });
        const hi = btn("Higher ▲", "green", () => guess("h")), lo = btn("Lower ▼", "red", () => guess("l"));
        return h("div", {}, note ? h("div", { class: "ah-msg ok", text: note }) : null,
          h("div", { class: "ah-streak", text: streak ? `Streak ${streak}` : "First guess" }),
          h("div", { class: "ah-hl" },
            h("div", { class: "c" }, h("b", { text: r.a.name }), h("span", { class: "ah-note", text: r.label }), h("div", {}, h("strong", { text: String(r.a.value) }))),
            h("div", { class: "vs", text: "VS" }),
            h("div", { class: "c" }, h("b", { text: r.b.name }), h("span", { class: "ah-note", text: `Higher or lower ${r.label}?` }), h("div", { class: "ah-keyacts" }, hi, lo))));
      };
      box.append(h("p", { class: "ah-note", text: "Is the next game's launch price, Steam review count or Metacritic score higher or lower? Every right guess keeps the streak alive. In Discord: /together trivia hilo." }), stage, h("div", { class: "ah-keyacts" }, start));
      if (d.hilo.top.length) box.append(h("div", { class: "ah-rows" }, d.hilo.top.map((r, i) => h("div", { class: "ah-rowi" }, h("span", {}, h("em", { text: medal(i) || String(i + 1) }), r.name), h("span", { text: `${r.best} in a row` })))));
      if (d.hilo.mine) box.append(h("p", { class: "ah-note", text: `Your best here: ${d.hilo.mine.best}.` }));
      return box;
    }

    // ---- managers: put a prize up for grabs ----
    function manageSec(a) {
      const title = h("input", { type: "text", maxlength: "80", placeholder: "Hades II (Steam key)" });
      const key = h("input", { type: "text", maxlength: "500", placeholder: "Optional. Kept encrypted.", autocomplete: "off", spellcheck: "false" });
      const how = h("select", {}, h("option", { value: "weekly", text: "This week's top Arcade scorer" }), h("option", { value: "runner", text: "Farthest Relic Rush run this week" }),
        h("option", { value: "derby", text: "Farthest Desk Derby run this week" }), h("option", { value: "gp", text: "Most Desk Derby GP races won this week" }), h("option", { value: "stick", text: "Most monsters beaten in Stat Stick this week" }), h("option", { value: "strike", text: "Most Voxel Strike eliminations this week" }), h("option", { value: "crypt", text: "Deepest Crypt Crawl run this week" }), h("option", { value: "realm", text: "Most monsters slain in Blocklands this week" }), h("option", { value: "wins", text: "First to a number of wins" }));
      const target = h("input", { type: "number", min: "1", max: "100", value: "3", "aria-label": "Wins needed" });
      const tRow = labeled("Wins needed", target); tRow.hidden = true;
      how.addEventListener("change", () => { tRow.hidden = how.value !== "wins"; });
      const add = btn("Put it up for grabs", "gold", () => busy(add, async () => {
        a.prizes = (await api("/api/arcade/prizes", { guild_id: guild.value, title: title.value, key: key.value, rule: how.value, target: Number(target.value) })).prizes;
        toast("Prize added. Players will see it on the Arcade.", "ok"); load();
      }));
      return sec("✦", "Add a prize (managers)",
        h("div", { class: "ah-form" }, labeled("Prize", title), labeled("Game key", key), labeled("How it's won", how), tRow, add),
        h("p", { class: "ah-note", text: "Weekly prizes are decided every Monday at midnight UTC. Channel trivia counts too. The winner gets a DM, it's announced in your giveaway channel, and only they can decrypt the key here." }));
    }

    guild.addEventListener("change", load);
    await load();
  }
  root.TriviaUI = { view };
})(window);
