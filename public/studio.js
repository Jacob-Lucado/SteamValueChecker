// The Overlay studio page: everything for making, styling and linking OBS overlays. app.js hands over its helpers (ctx)
// and calls view(ctx) when the address is /overlays. The overlays themselves are drawn by ov.js, so the preview here is the real thing.
(function (root) {
  "use strict";
  async function view(ctx) {
    const { h, api, app, state, pageHead, toast, busy, select, field, serverPicker, currentParam, currentView, overlayAssets, giveawayOverlayPanel, streamCardPanel } = ctx;
      app.replaceChildren(pageHead("Overlay studio", "Build a goal bar, server stats, timer, alerts, sale countdown or a rotating scene, style it, and paste its link into OBS, Streamlabs, XSplit or any streaming app as a browser source."), h("div", { class: "muted", text: "Loading…" }));
      let d;
      try { d = await api("/api/overlays"); } catch (e) { return app.replaceChildren(pageHead("Overlay studio", ""), h("div", { class: "notice warn", text: e.message })); }
      const KIND = { goal: ["Goal bar", "A progress bar toward a number you pick"], stats: ["Server stats", "Live member and boost counts"], timer: ["Timer", "Count down to a time, or count up from one"],
        alerts: ["Alerts", "A pop-up for each new member or boost"], board: ["Leaderboard", "Your server's top XP members"], poll: ["Poll", "Ask your Discord a question and show the votes live"], playing: ["Who is playing", "Members playing a game right now"], price: ["Game price", "Price, lowest ever and a buy-or-wait call for one game"], deals: ["Best deals", "The biggest discounts on Steam right now"], free: ["Free games", "The free games you can claim right now"], sale: ["Sale countdown", "Counts down to the next big Steam sale"], scene: ["Scene", "One link that rotates through your other overlays"], requests: ["Song requests", "Your Streamify request queue, in order"], history: ["Recently played", "The last songs Streamify played"], topsongs: ["Top songs", "Most played songs, artists or requesters"], chat: ["Twitch chat", "Your chat on screen, with emotes"], socials: ["Socials", "Your handles, rotating or in a row"], counter: ["Counter", "Deaths, wins, anything, with Stream Deck links"], ticker: ["Ticker", "Scrolling messages along the bottom"], emotes: ["Emote wall", "Emotes from chat fly across your screen"], hype: ["Hype meter", "Fills up as your chat gets busy"], chatvote: ["Chat vote", "Viewers vote by typing 1, 2, 3 in chat"], screen: ["Stream screen", "Full-screen starting soon, be right back or ending"], wheel: ["Wheel", "Spin for a winner from chat or your own list"], welcome: ["Chat welcome", "A pop-up the first time each person chats"], topchat: ["Top chatters", "Who's chatting the most this stream"], songvote: ["Song rating", "Chat votes on the current song with !like and !dislike"], twalerts: ["Twitch alerts", "Subs, gift subs, raids and cheers, no login needed"], subathon: ["Subathon timer", "A countdown that subs and bits add time to"], effects: ["Chat effects", "Viewers trigger confetti, hearts and more from chat"], focus: ["Focus timer", "Pomodoro work and break blocks"], clock: ["Clock", "Your local time and date"], uptime: ["Uptime", "How long you've been live"], hometown: ["Hometown", "Your storm run, race time or level while you play"], boss: ["Boss fight", "Live health bar for your server's boss fight giveaway"] };
      const SIZE = { songvote: [440, 190], twalerts: [900, 170], subathon: [420, 190], effects: [960, 540], focus: [380, 200], clock: [380, 140], uptime: [380, 150], boss: [560, 170], hometown: [440, 190], screen: [960, 540], wheel: [460, 560], welcome: [900, 150], topchat: [420, 300], emotes: [900, 420], hype: [520, 150], chatvote: [460, 300], history: [460, 340], topsongs: [460, 300], chat: [440, 420], socials: [420, 120], counter: [360, 130], ticker: [900, 90], song: [520, 150], requests: [460, 300], poll: [460, 280], free: [460, 220], deals: [460, 220], price: [460, 220], board: [420, 330], playing: [460, 220], goal: [520, 120], stats: [380, 140], timer: [440, 150], alerts: [900, 150], sale: [480, 180], scene: [520, 180] };
      const sampleData = (k, cfg, value) => k === "song" ? { on: true, title: "Midnight City", artist: "M83", cover: null, requester: "Alex", next: { title: "Starboy", artist: "The Weeknd" } } : k === "requests" ? { rows: [{ title: "Midnight City", artist: "M83", requester: "Alex" }, { title: "Starboy", artist: "The Weeknd", requester: "Sam" }, { title: "Dreams", artist: "Fleetwood Mac", requester: "Riley" }, { title: "Blinding Lights", artist: "The Weeknd", requester: "Jo" }, { title: "Feel Good Inc.", artist: "Gorillaz", requester: "Kai" }].slice(0, cfg.limit || 5) } : k === "goal" ? { current: cfg.source === "manual" ? Number(value) || 0 : Math.round(cfg.target * 0.6), target: cfg.target, pct: cfg.source === "manual" ? Math.max(0, Math.min(100, Math.round((Number(value) || 0) / cfg.target * 100))) : 60 } : k === "stats" ? { members: 1280, boosts: 14 } : k === "board" ? { rows: [["Alex", 12, 4210], ["Sam", 9, 2890], ["Riley", 7, 1760], ["Jo", 5, 940], ["Kai", 3, 410]].slice(0, cfg.limit || 5).map(([name, level, xp]) => ({ name, level, xp })) } : k === "playing" ? { games: [{ game: "Deep Rock Galactic", count: 4, names: ["Alex", "Sam", "Riley"] }, { game: "Hades II", count: 1, names: ["Jo"] }] } : k === "price" ? { game: { title: cfg.gameName || "Hades II", price: 17.99, currency: "USD", shop: "Steam", msrp: 29.99, atl: 14.99, verdict: "lean_buy" } } : k === "deals" ? { deals: [{ title: "Hades II", cut: 40, price: 17.99, currency: "USD" }, { title: "Balatro", cut: 25, price: 10.49, currency: "USD" }, { title: "Elden Ring", cut: 35, price: 38.99, currency: "USD" }, { title: "Hollow Knight", cut: 50, price: 7.49, currency: "USD" }].slice(0, cfg.limit || 4) } : k === "free" ? { games: [{ title: "Hades", shop: "Epic", expiry: new Date(Date.now() + 2 * 86400000).toISOString() }, { title: "Balatro", shop: "GOG", expiry: null }, { title: "Dead Cells", shop: "Steam", expiry: new Date(Date.now() + 5 * 3600000).toISOString() }].slice(0, cfg.limit || 4) } : k === "sale" ? { name: "Steam Winter Sale", start: Date.now() + 6 * 86400_000 + 4 * 3600_000, end: Date.now() + 24 * 86400_000, live: false } : { at: cfg.at, mode: cfg.mode };
      let sel = d.overlays[0]?.token ?? null, draft = null, frameTimer = 0, connTimer = 0;
      const list = h("div", { class: "ovs-list" }), editor = h("div", { class: "ovs-edit" });
      const find = tok => d.overlays.find(o => o.token === tok);
      const pad = v => String(v).padStart(2, "0");
      const toLocal = ms => { const x = new Date(ms || Date.now() + 30 * 60_000); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`; };
      const reload = async keep => { d = await api("/api/overlays"); if (keep !== undefined) sel = keep; paintList(); paintEditor(); };

      function paintList() {
        list.replaceChildren(
          ...d.overlays.map(o => h("button", { type: "button", class: "ovs-item" + (o.token === sel ? " on" : ""), onclick: () => { sel = o.token; paintList(); paintEditor(); } },
            h("strong", { text: (o.seen != null && o.seen < 30_000 ? "● " : "") + o.name }), h("span", { class: "muted small", text: KIND[o.kind][0] + (o.seen != null && o.seen < 30_000 ? " · live on stream" : "") }))),
          d.overlays.length ? null : h("p", { class: "muted small", text: "Nothing yet. Add one below." }),
          kitBox(),
          h("div", { class: "ovs-add" }, h("div", { class: "muted small", text: "Add an overlay" }),
            ...ADD_GROUPS.map(([gname, kinds]) => h("div", { class: "ovs-group" }, h("div", { class: "ovs-gname", text: gname }), ...kinds.filter(k => d.kinds.includes(k) && KIND[k]).map(k => h("button", { type: "button", class: "btn gray small", title: KIND[k][1], text: "+ " + KIND[k][0], onclick: e => busy(e.currentTarget, async () => {
              const cfg = k === "timer" ? { at: Date.now() + 30 * 60_000 } : k === "goal" ? { target: 100 } : {};
              try { const r = await api("/api/overlays", { action: "create", kind: k, guild_id: ["stats", "alerts", "board", "playing", "poll", "boss"].includes(k) ? d.guilds[0]?.id : undefined, config: cfg }); await reload(r.token); }
              catch (err) { toast(err.message, "error"); }
            }) })))),
            d.overlays.length ? h("div", { class: "ovs-add" }, h("div", { class: "muted small", text: "Get them on stream" }),
              h("button", { type: "button", class: "btn blue small", text: "Download an OBS scene", title: "A scene collection with every overlay already placed as a Browser source", onclick: downloadObs }),
              h("button", { type: "button", class: "btn gray small", text: "Copy all links", onclick: async () => { try { await navigator.clipboard.writeText(d.overlays.map(o => { const [w, hh] = sizeOf(o); return `${o.name} (${w}×${hh}): ${o.url}`; }).join("\n")); toast("All links copied.", "ok"); } catch { toast("Your browser wouldn't let me copy.", "warn"); } } })) : null));
      }

      const ADD_GROUPS = [
        ["Twitch", ["twalerts", "subathon", "chat", "effects", "emotes", "hype", "chatvote", "wheel", "welcome", "topchat"]],
        ["Music (Streamify)", ["requests", "history", "topsongs", "songvote", "ticker"]],
        ["Stream", ["screen", "goal", "counter", "timer", "uptime", "clock", "focus", "socials", "scene", "boss", "hometown"]],
        ["Discord server", ["stats", "alerts", "board", "playing", "poll"]],
        ["Steam", ["sale", "free", "deals", "price"]]
      ];
      // Starter kits: a full matching set for one kind of stream, made in one click
      function kitBox() {
        const ch = h("input", { type: "text", maxlength: "26", placeholder: "Your Twitch channel (optional)" });
        const kit = (key, label, title) => h("button", { type: "button", class: "btn blue small", title, text: label, onclick: e => busy(e.currentTarget, async () => {
          try { const r = await api("/api/overlays", { action: "kit", kit: key, channel: ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, "") }); toast(`Added ${r.made} overlays.`, "ok"); await reload(r.token); } catch (err) { toast(err.message, "error"); }
        }) });
        return h("div", { class: "ovs-add ovs-kits" }, h("div", { class: "muted small", text: "Starter kits: a full set in one click" }), ch,
          h("div", { class: "row wrap" }, kit("music", "🎵 Music", "Song requests, recently played, top songs, song rating, a ticker and two stream screens"), kit("gaming", "🎮 Gaming", "Twitch alerts, uptime, a death counter, chat, socials and three stream screens"), kit("chatting", "💬 Just chatting", "Chat bubbles, chat effects, hype meter, welcomes, chat vote, a wheel, socials and a starting screen"), kit("subathon", "⏱️ Subathon", "Subathon timer, Twitch alerts, a sub goal, top chatters, chat effects and a be-right-back screen")),
          h("a", { class: "btn gray small", href: "/dock", target: "_blank", rel: "noopener", text: "🎛️ Open the control panel", title: "Big buttons for every overlay. Works on your phone or as an OBS dock." }));
      }

      // Every popular streaming app loads these the same way: a browser source with the link and a size. Only the menus differ.
      const APPS = [
        ["obs", "OBS Studio", "Sources, then +, then Browser. Paste the link, set Width {w} and Height {h}, and click OK. Or use \"Download an OBS scene\" to add every overlay at once."],
        ["streamlabs", "Streamlabs Desktop", "In your scene, click + to add a source, pick Browser Source, then Add Source. Paste the link as the URL, set Width {w} and Height {h}, and click Done."],
        ["xsplit", "XSplit Broadcaster", "Add Source, then Webpage. Paste the link and click OK. Then right-click the source, open Properties and set its resolution to {w} × {h}."],
        ["meld", "Meld Studio", "Add a layer, pick Browser, paste the link and set the size to {w} × {h}."],
        ["vmix", "vMix", "Add Input, then Web Browser. Paste the link and set the size to {w} × {h}. The background is see-through, so put it on an overlay channel or layer it over your camera."],
        ["prism", "PRISM Live Studio", "Click + to add a source, pick Web (Browser), paste the link and set the size to {w} × {h}."],
        ["tiktok", "TikTok LIVE Studio", "Add a source, pick Link (or Browser), paste the link and size it to {w} × {h}."],
        ["lightstream", "Lightstream Studio", "Add a layer, pick Web Page (Browser), paste the link and size it to {w} × {h}."],
        ["other", "Another app", "Add a browser or web page source, paste the link and set it to {w} × {h}. Leave the background transparent."]
      ];
      const FULLSCREEN = ["screen", "emotes", "welcome", "effects"];
      const sizeOf = o => { if (FULLSCREEN.includes(o.kind)) return [1920, 1080]; const [w0, h0] = SIZE[o.kind] || [500, 150], sc = o.config.scale || 1; return [Math.round(w0 * sc), Math.round(h0 * sc)]; };
      let appPick = "obs"; try { appPick = localStorage.getItem("svc_ov_app") || "obs"; } catch { /* default */ }
      function appGuide(o) {
        const [w, hh] = sizeOf(o), box = h("p", { class: "muted small" });
        const pick = select(APPS.map(([k, n]) => [k, n]), appPick);
        const paint = () => { const a = APPS.find(x => x[0] === pick.value) || APPS[0]; box.textContent = a[2].replace("{w}", w).replace("{h}", hh) + " Keep the link private."; };
        pick.addEventListener("change", () => { appPick = pick.value; try { localStorage.setItem("svc_ov_app", appPick); } catch { /* fine */ } paint(); });
        paint();
        return h("div", { class: "ovs-app" }, h("label", { class: "ovs-row" }, h("span", { text: "I stream with" }), pick), box,
          h("p", { class: "muted small" }, `Size: ${w} × ${hh}. Not sure your app can show it? Add `, h("a", { href: "/ov?check=1", target: "_blank", rel: "noopener", text: "this check page" }), " as a browser source the same way and it tells you."));
      }

      /** An OBS scene collection with each overlay already set up as a Browser source. In OBS: Scene Collection, Import, pick the file. */
      function downloadObs() {
        // Small overlays go into one "Steam Value Checker" scene, stacked down the left. Full-screen ones are canvas-sized,
        // and each stream screen (starting soon, be right back, ending) gets a scene of its own, ready to switch to.
        const FULL = ["screen", "emotes", "welcome", "effects"], base = { balance: 0.5, deinterlace_field_order: 0, deinterlace_mode: 0, enabled: true, flags: 0, hotkeys: {}, monitoring_type: 0, muted: false, prev_ver: 536936448, private_settings: {}, "push-to-mute": false, "push-to-mute-delay": 0, "push-to-talk": false, "push-to-talk-delay": 0, sync: 0, volume: 1.0 };
        const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(16).slice(2) + Date.now().toString(16));
        const sources = [], scenes = new Map();
        const item = (name, srcUuid, id, x, y, visible = true) => ({ align: 5, blend_method: "default", blend_type: "normal", bounds: { x: 0, y: 0 }, bounds_align: 0, bounds_crop: false, bounds_type: 0, crop_bottom: 0, crop_left: 0, crop_right: 0, crop_top: 0, group_item_backup: false, hide_transition: { duration: 0 }, id, locked: false, name, pos: { x, y }, private_settings: {}, rot: 0, scale: { x: 1, y: 1 }, scale_filter: "disable", scale_ref: { x: 1920, y: 1080 }, show_transition: { duration: 0 }, source_uuid: srcUuid, visible });
        const scene = name => { if (!scenes.has(name)) scenes.set(name, { uuid: uuid(), items: [] }); return scenes.get(name); };
        let y = 20;
        for (const o of d.overlays) {
          const full = FULL.includes(o.kind), [w0, h0] = full ? [1920, 1080] : SIZE[o.kind] || [500, 150], sc = full ? 1 : o.config.scale || 1, w = Math.round(w0 * sc), hh = Math.round(h0 * sc);
          const name = "SVC " + o.name, su = uuid();
          sources.push({ ...base, id: "browser_source", versioned_id: "browser_source", mixers: 255, name, uuid: su, settings: { url: o.url, width: w, height: hh, fps: 30, css: "", shutdown: false, restart_when_active: false, reroute_audio: false } });
          if (o.kind === "screen") { const sname = ({ starting: "Starting soon", brb: "Be right back", ending: "Ending" })[o.config.preset] || o.name; const S = scene(sname); S.items.push(item(name, su, S.items.length + 1, 0, 0)); continue; }
          const S = scene("Steam Value Checker");
          if (full) { S.items.push(item(name, su, S.items.length + 1, 0, 0)); continue; }
          S.items.push(item(name, su, S.items.length + 1, 20, y)); y += hh + 20; if (y > 1000) y = 20;
        }
        if (!scenes.size) scene("Steam Value Checker");
        for (const [name, S] of scenes) sources.unshift({ ...base, id: "scene", versioned_id: "scene", mixers: 0, name, uuid: S.uuid, settings: { custom_size: false, id_counter: S.items.length, items: S.items } });
        const first = [...scenes.keys()].includes("Steam Value Checker") ? "Steam Value Checker" : [...scenes.keys()][0];
        const json = { current_program_scene: first, current_scene: first, current_transition: "Fade", groups: [], modules: {}, name: "Steam Value Checker", preview_locked: false, quick_transitions: [], saved_projectors: [], scaling_enabled: false, scaling_level: 0, scaling_off_x: 0.0, scaling_off_y: 0.0, scene_order: [...scenes.keys()].map(name => ({ name })), sources, transition_duration: 300, transitions: [] };
        const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(json, null, 4)], { type: "application/json" })), download: "Steam-Value-Checker-overlays.json" });
        document.body.append(a); a.click(); a.remove();
        toast("Downloaded. In OBS: Scene Collection, Import, then pick the file. This file holds your private links, so keep it to yourself.", "ok");
      }

      // One-click looks. Each sets the colors, corners and font that suit it; the card's styling for the name lives in ov.css.
      const THEMES = [
        ["classic", "Classic", { accent: "#5865f2", text: "#ffffff", muted: "#94a3b8", bg: "#0b0e14", border: "#1e2638", bgOpacity: 85, radius: 16, font: "Inter", showBorder: true, shadow: true }],
        ["glass", "Glass", { accent: "#7dd3fc", text: "#ffffff", muted: "#dbeafe", bg: "#1e293b", border: "#ffffff", bgOpacity: 38, radius: 22, font: "Inter", showBorder: true, shadow: true }],
        ["neon", "Neon", { accent: "#22d3ee", text: "#e0f2fe", muted: "#7dd3fc", bg: "#050816", border: "#22d3ee", bgOpacity: 90, radius: 12, font: "Inter", showBorder: true, shadow: false }],
        ["gradient", "Gradient", { accent: "#c026d3", text: "#ffffff", muted: "#f5d0fe", bg: "#312e81", border: "#a78bfa", bgOpacity: 95, radius: 20, font: "Inter", showBorder: true, shadow: true }],
        ["retro", "Retro", { accent: "#facc15", text: "#fefce8", muted: "#d6d3d1", bg: "#111827", border: "#facc15", bgOpacity: 95, radius: 0, font: "Mono", showBorder: true, shadow: false }],
        ["minimal", "Minimal", { accent: "#ffffff", text: "#ffffff", muted: "#e2e8f0", bg: "#000000", border: "#ffffff", bgOpacity: 0, radius: 0, font: "Inter", showBorder: false, shadow: false }],
        ["steam", "Steam", { accent: "#66c0f4", text: "#c7d5e0", muted: "#8f98a0", bg: "#1b2838", border: "#2a475e", bgOpacity: 100, radius: 4, font: "System", showBorder: true, shadow: true }],
        ["cyber", "Cyber", { accent: "#fcee0a", text: "#fcee0a", muted: "#00f0ff", bg: "#0a0a12", border: "#fcee0a", bgOpacity: 95, radius: 0, font: "Mono", showBorder: false, shadow: false }],
        ["sunset", "Sunset", { accent: "#fb923c", text: "#fff7ed", muted: "#fed7aa", bg: "#7c2d12", border: "#fb923c", bgOpacity: 95, radius: 18, font: "Georgia", showBorder: true, shadow: true }]
      ];

      function paintEditor() {
        const o = find(sel);
        if (!o) { editor.replaceChildren(h("div", { class: "panel" }, h("p", { class: "muted", text: "Pick an overlay on the left, or add a new one." }))); return; }
        draft = { name: o.name, guild_id: o.guild_id, config: { ...o.config }, value: o.value };
        clearInterval(connTimer);
        const conn = h("p", { class: "small" });
        const paintConn = () => { const live = o.seen != null && o.seen < 30_000; conn.textContent = live ? `● Connected. Your streaming app loaded this overlay ${Math.max(1, Math.round(o.seen / 1000)) === 1 ? "a second" : Math.round(o.seen / 1000) + " seconds"} ago.` : o.seen != null ? "○ Not open right now. Your streaming app last loaded it a while ago." : "○ Not connected yet. Paste the link into your streaming app and this turns green by itself."; conn.style.color = live ? "var(--good, #3ddc97)" : "var(--muted, #94a3b8)"; };
        paintConn();
        connTimer = setInterval(async () => { if (!conn.isConnected) return clearInterval(connTimer); try { const r = await api("/api/overlays"); const m = r.overlays.find(x => x.token === o.token); if (m) { o.seen = m.seen; d.overlays.forEach(x => { const y = r.overlays.find(z => z.token === x.token); if (y) x.seen = y.seen; }); paintConn(); paintList(); } } catch { /* try again next time */ } }, 5000);
        const c = draft.config;
        const frame = h("iframe", { class: "ovs-frame", title: "Preview", loading: "lazy" });
        const sample = () => ({ current: (o.kind === "goal" && c.source === "manual") || o.kind === "counter" ? draft.value : Math.round(c.target * 0.6), members: 1280, boosts: 14, children: o.kind === "scene" ? (c.items || []).map(t => find(t)).filter(Boolean).map(k => ({ kind: k.kind, config: k.config, data: sampleData(k.kind, k.config, k.value) })) : undefined });
        const refresh = () => { clearTimeout(frameTimer); frameTimer = setTimeout(() => { frame.src = "/ov?demo=1&k=" + o.kind + "&c=" + encodeURIComponent(JSON.stringify(c)) + "&v=" + encodeURIComponent(JSON.stringify(sample())); }, 120); };
        const row = (label, input) => h("label", { class: "ovs-row" }, h("span", { text: label }), input);
        const text = (key, max, ph) => { const i = h("input", { type: "text", maxlength: String(max), value: c[key] ?? "", placeholder: ph || "" }); i.addEventListener("input", () => { c[key] = i.value; refresh(); }); return i; };
        const color = key => { const i = h("input", { type: "color", value: c[key] }); i.addEventListener("input", () => { c[key] = i.value; refresh(); }); return i; };
        const range = (key, lo, hi, step = 1, unit = "") => { const out = h("span", { class: "muted small", text: c[key] + unit }); const i = h("input", { type: "range", min: String(lo), max: String(hi), step: String(step), value: String(c[key]) }); i.addEventListener("input", () => { c[key] = Number(i.value); out.textContent = i.value + unit; refresh(); }); return h("span", { class: "ovs-range" }, i, out); };
        const check = (key, label) => { const i = h("input", { type: "checkbox", checked: Boolean(c[key]) }); i.addEventListener("change", () => { c[key] = i.checked; refresh(); }); return h("label", { class: "ovs-check" }, i, " " + label); };
        const name = h("input", { type: "text", maxlength: "40", value: o.name }); name.addEventListener("input", () => { draft.name = name.value; });
        const server = h("select"); server.append(h("option", { value: "", text: "No server" }), ...d.guilds.map(g => h("option", { value: g.id, text: g.name, selected: g.id === o.guild_id })));
        server.addEventListener("change", () => { draft.guild_id = server.value || null; });
        const needsServer = ["stats", "alerts", "board", "playing", "poll", "boss"].includes(o.kind) || (o.kind === "goal" && ["members", "boosts"].includes(c.source));

        const specific = [];
        if (o.kind === "goal") {
          const src = select([["manual", "A number I update myself"], ["members", "Server member count"], ["boosts", "Server boosts"], ["twsubs", "Twitch subs (counts up by itself)"], ["twbits", "Twitch bits (counts up by itself)"]], c.source); src.addEventListener("change", () => { c.source = src.value; paintEditor(); });
          const tgt = h("input", { type: "number", min: "1", value: String(c.target) }); tgt.addEventListener("input", () => { c.target = Math.max(1, Number(tgt.value) || 1); refresh(); });
          specific.push(row("Label", text("label", 40, "Goal")), row("Counts", src), row("Target", tgt), row("Unit", text("unit", 12, "subs, $, boosts…")), row("When it's reached", text("doneText", 40, "Goal reached!")), check("showPercent", "Show the percentage"), check("celebrate", "Confetti when it is reached"));
          if (c.source === "twsubs" || c.source === "twbits") {
            const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
            specific.push(row("Twitch channel", ch), h("div", { class: "row" }, h("span", { class: "muted small", text: `Counted so far: ${o.value}` }), h("button", { type: "button", class: "btn gray small", text: "Reset to 0", onclick: e => busy(e.currentTarget, async () => { try { await api("/api/overlays", { action: "save", token: o.token, value: 0 }); o.value = draft.value = 0; paintEditor(); } catch (err) { toast(err.message, "error"); } }) })),
              h("p", { class: "muted small", text: c.source === "twsubs" ? "Every sub, resub and gifted sub counts while the overlay is open in your streaming app." : "Every cheer adds its bits while the overlay is open in your streaming app." }));
          }
          if (c.source === "manual") {
            const cur = h("input", { type: "number", min: "0", value: String(o.value), class: "ovs-cur", "aria-label": o.name || o.label || "How far along" });
            const send = async (by, set) => { try { const r = set !== undefined ? (await api("/api/overlays", { action: "save", token: o.token, value: set }), { value: set }) : await api("/api/overlays", { action: "bump", token: o.token, by }); o.value = draft.value = r.value; cur.value = String(r.value); refresh(); } catch (e) { toast(e.message, "error"); } };
            specific.push(h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Right now (changes show on stream within seconds)" }),
              h("div", { class: "row" }, ...[-10, -1, 1, 10].map(n => h("button", { type: "button", class: "btn gray small", text: (n > 0 ? "+" : "") + n, onclick: () => send(n) })), cur,
                h("button", { type: "button", class: "btn blue small", text: "Set", onclick: () => send(0, Math.max(0, Number(cur.value) || 0)) }))));
          }
        } else if (o.kind === "stats") {
          specific.push(row("Heading", text("label", 40, "Optional")), check("showMembers", "Show members"), row("Members label", text("membersLabel", 20)), check("showBoosts", "Show boosts"), row("Boosts label", text("boostsLabel", 20)));
        } else if (o.kind === "alerts") {
          const soundSel = select([["off", "No sound"], ["chime", "Chime"], ["pop", "Pop"], ["coin", "Coin"], ["fanfare", "Fanfare"]], c.sound); soundSel.addEventListener("change", () => { c.sound = soundSel.value; refresh(); playSample(c.sound, c.volume); });
          const playSample = (name, vol) => {
            const N = { chime: [[880, 0, .18], [1318, .14, .35]], pop: [[420, 0, .09], [640, .05, .12]], coin: [[988, 0, .08], [1319, .08, .3]], fanfare: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [1047, .42, .5]] }[name]; if (!N || !(vol > 0)) return;
            try { const a = new (window.AudioContext || window.webkitAudioContext)(), t0 = a.currentTime; for (const [f, at, len] of N) { const o = a.createOscillator(), g = a.createGain(); o.type = name === "coin" ? "square" : "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(Math.min(1, vol / 100) * 0.25, t0 + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len); o.connect(g).connect(a.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.05); } } catch { /* no audio here */ }
          };
          const pos = select([["top", "Top of the screen"], ["bottom", "Bottom of the screen"]], c.position); pos.addEventListener("change", () => { c.position = pos.value; refresh(); });
          specific.push(check("showJoins", "Show new members"), check("showNames", "Show their name and picture"), row("New member text", text("joinText", 60, "Welcome {name}! We're at {count}")), check("showBoosts", "Show new boosts"), row("Boost text", text("boostText", 60, "{name} boosted the server! {count} boosts")), check("showLevels", "Show level-ups (needs XP turned on)"), row("Sound", soundSel), row("Volume", range("volume", 0, 100, 5, "%")), h("button", { type: "button", class: "btn gray small", text: "Play the sound", onclick: () => playSample(c.sound, c.volume) }), row("Level-up text", text("levelText", 60, "{name} reached level {count}!")), row("Seconds on screen", range("hold", 3, 20, 1, "s")), row("Where", pos),
            h("p", { class: "muted small", text: "{name} is the person, {count} is the new total. Alerts show as people join or boost while the overlay is open." }),
            h("div", { class: "row" }, h("button", { type: "button", class: "btn gray small", text: "Send a test alert", onclick: e => busy(e.currentTarget, async () => { try { await api("/api/overlays", { action: "test", token: o.token }); toast("Sent. It appears on your stream within a few seconds if your streaming app has the link open.", "ok"); } catch (err) { toast(err.message, "error"); } }) })));
        } else if (o.kind === "poll") {
          const q = h("input", { type: "text", maxlength: "120", placeholder: "What should we play next?" });
          const opts = h("textarea", { rows: "4", placeholder: "One option per line (2 to 5)", maxlength: "400" });
          const mins = select([["1", "1 minute"], ["2", "2 minutes"], ["5", "5 minutes"], ["10", "10 minutes"], ["30", "30 minutes"], ["60", "1 hour"]], "5");
          const chan = h("select"); chan.append(h("option", { value: "", text: o.guild_id ? "Loading channels…" : "Pick a server above, save, then choose a channel" }));
          if (o.guild_id) api("/api/overlays/channels?guild=" + encodeURIComponent(o.guild_id)).then(r => { chan.replaceChildren(h("option", { value: "", text: "Choose a channel" }), ...r.channels.map(ch => h("option", { value: ch.id, text: "#" + ch.name }))); }).catch(e => { chan.replaceChildren(h("option", { value: "", text: e.message })); });
          specific.push(check("showPercent", "Show percentages"), h("div", { class: "muted small", text: "Start a poll: the bot posts it in the channel you pick with a button for each option. Members vote there with the buttons, or by typing the option number in the channel, and the bars move on stream. Typing a vote needs the Message Content intent turned on for the bot." }),
            row("Question", q), row("Options", opts), row("Open for", mins), row("Post it in", chan),
            h("div", { class: "row" },
              h("button", { type: "button", class: "btn blue small", text: o.config.pollId ? "Start a new poll" : "Start the poll", onclick: e => busy(e.currentTarget, async () => { try { await api("/api/overlays", { action: "poll", token: o.token, question: q.value, options: opts.value.split("\n"), minutes: Number(mins.value), channel_id: chan.value }); toast("Poll posted. The bars show on stream within seconds.", "ok"); await reload(o.token); } catch (err) { toast(err.message, "error"); } }) }),
              o.config.pollId ? h("button", { type: "button", class: "btn gray small", text: "End it now", onclick: e => busy(e.currentTarget, async () => { try { await api("/api/overlays", { action: "endpoll", token: o.token }); toast("Voting closed.", "ok"); } catch (err) { toast(err.message, "error"); } }) }) : null));
        } else if (o.kind === "board") {
          const lim = h("input", { type: "number", min: "3", max: "10", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(10, Number(lim.value) || 5)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Top members")), row("How many", lim), check("showLevel", "Show levels"), h("p", { class: "muted small", text: "Ranks your server's members by the XP they earn from chatting (turn XP on under Servers, Community). Names are the ones people use in your server." }));
        } else if (o.kind === "song") {
          specific.push(row("Heading", text("label", 40, "Now playing")), check("showArt", "Show the cover"), check("showRequester", "Show who requested it"), check("showNext", "Show what's up next"), check("hideIdle", "Hide when no music is playing"),
            h("p", { class: "muted small" }, "Shows what your Streamify app is playing. Link the app on your ", h("a", { href: "/streamify", text: "Streamify page" }), ", turn on \"Upload song info\" in the app, and it updates by itself."));
        } else if (o.kind === "requests") {
          const lim = h("input", { type: "number", min: "3", max: "10", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(10, Number(lim.value) || 5)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Song requests")), row("How many songs", lim), check("showRequester", "Show who requested each song"),
            h("p", { class: "muted small" }, "Your Twitch song requests from Streamify, in order. Link the app on your ", h("a", { href: "/streamify", text: "Streamify page" }), " first."));
        } else if (o.kind === "twalerts" || o.kind === "subathon" || o.kind === "effects") {
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
          specific.push(row("Twitch channel", ch));
          if (o.kind === "twalerts") {
            const snd = select([["off", "No sound"], ["chime", "Chime"], ["pop", "Pop"], ["coin", "Coin"], ["fanfare", "Fanfare"]], c.sound); snd.addEventListener("change", () => { c.sound = snd.value; });
            const pos = select([["top", "Top"], ["center", "Middle"], ["bottom", "Bottom"]], c.position); pos.addEventListener("change", () => { c.position = pos.value; refresh(); });
            const mb = h("input", { type: "number", min: "1", max: "100000", value: String(c.minBits) }); mb.addEventListener("input", () => { c.minBits = Math.max(1, Number(mb.value) || 1); });
            const test = type => h("button", { type: "button", class: "btn gray small", text: { sub: "Sub", resub: "Resub", gift: "Gift subs", raid: "Raid", bits: "Bits" }[type], onclick: e => busy(e.currentTarget, async () => { try { await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); await api("/api/overlays", { action: "twtest", token: o.token, type }); toast("Sent. It shows on stream within a few seconds.", "ok"); } catch (err) { toast(err.message, "error"); } }) });
            specific.push(check("showSubs", "Subs and resubs"), check("showGifts", "Gift subs"), check("showRaids", "Raids"), check("showBits", "Cheers (bits)"), row("Smallest cheer to show", mb),
              row("Sub text", text("subText", 80)), row("Resub text", text("resubText", 80)), row("Gift text", text("giftText", 80)), row("Raid text", text("raidText", 80)), row("Cheer text", text("bitsText", 80)),
              h("p", { class: "muted small", text: "{name} is the viewer, {amount} the subs, viewers or bits, {months} the months for a resub." }),
              check("showMessage", "Show their message"), check("confetti", "Confetti"), row("Seconds on screen", range("hold", 3, 20, 1, "s")), row("Position", pos), row("Sound", snd), row("Volume", range("volume", 0, 100, 5, "%")),
              h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Send a test alert (save first, then OBS shows it within seconds)" }), h("div", { class: "row" }, ...["sub", "resub", "gift", "raid", "bits"].map(test))),
              h("p", { class: "muted small", text: "Twitch announces subs, gifts, raids and cheers in chat, so this needs no login. Follows aren't announced in chat, so they can't show here." }));
          } else if (o.kind === "subathon") {
            const num2 = (key, lo, hi, step) => { const i = h("input", { type: "number", min: String(lo), max: String(hi), step: String(step), value: String(c[key]) }); i.addEventListener("input", () => { c[key] = Math.max(lo, Math.min(hi, Number(i.value) || 0)); refresh(); }); return i; };
            const ctl = async q => { if (!c.ctl) { toast("Make control links first (below).", "warn"); return; } try { await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); const r = await fetch(`/api/ov/control?token=${o.token}&key=${c.ctl}&${q}`); if (!r.ok) throw new Error((await r.json()).error || "That didn't work."); toast("Done. It updates on stream within seconds.", "ok"); await reload(o.token); } catch (err) { toast(err.message, "error"); } };
            specific.push(row("Title", text("label", 40, "Subathon")), row("Minutes per sub", num2("perSub", 0, 120, 0.5)), row("Minutes per 100 bits", num2("per100Bits", 0, 120, 0.5)), row("Minutes per raid", num2("perRaid", 0, 120, 1)), row("Most time left (hours, 0 = no limit)", num2("capHours", 0, 720, 1)), row("When it ends", text("endText", 60)), check("showRules", "Show what adds time"),
              h("p", { class: "muted small", text: "Tier 2 subs count double and tier 3 count five times. Gift subs count as subs. Prime subs count as tier 1." }),
              h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Start, add time, pause" }),
                h("div", { class: "row" }, ...[1, 2, 4, 8, 12].map(hr => h("button", { type: "button", class: "btn blue small", text: "Start " + hr + "h", onclick: () => ctl("do=start&hours=" + hr) }))),
                h("div", { class: "row" }, ...[5, 15, 60, -5].map(m => h("button", { type: "button", class: "btn gray small", text: (m > 0 ? "+" : "") + m + " min", onclick: () => ctl("do=add&min=" + m) })), h("button", { type: "button", class: "btn gray small", text: c.paused ? "Resume" : "Pause", onclick: () => ctl(c.paused ? "do=resume" : "do=pause") }), h("button", { type: "button", class: "btn gray small", text: "Reset", onclick: () => { if (confirm("Reset the subathon timer?")) ctl("do=reset"); } }))));
          } else {
            c.commands = Array.isArray(c.commands) ? c.commands : [];
            const FXN = [["confetti", "Confetti"], ["hearts", "Hearts"], ["fireworks", "Fireworks"], ["emoji", "Emoji rain"], ["flash", "Screen flash"], ["text", "Big text"]];
            const box = h("div", { class: "ovs-socials" });
            const paint = () => box.replaceChildren(...c.commands.map((cm, i) => {
              const cmd = h("input", { type: "text", maxlength: "21", value: cm.cmd, placeholder: "!confetti" }); cmd.addEventListener("input", () => { cm.cmd = cmd.value.trim().toLowerCase(); });
              const fx = select(FXN, cm.fx); fx.addEventListener("change", () => { cm.fx = fx.value; paint(); });
              const extra = cm.fx === "emoji" ? h("input", { type: "text", maxlength: "8", value: cm.emoji || "🎉", placeholder: "🎉" }) : cm.fx === "text" ? h("input", { type: "text", maxlength: "60", value: cm.text || "{name} says hi!", placeholder: "{name} says hi!" }) : null;
              if (extra) extra.addEventListener("input", () => { if (cm.fx === "emoji") cm.emoji = extra.value; else cm.text = extra.value; });
              return h("div", { class: "row" }, cmd, fx, extra, h("button", { type: "button", class: "btn gray small", text: "Remove", onclick: () => { c.commands.splice(i, 1); paint(); } }));
            }), c.commands.length < 12 ? h("button", { type: "button", class: "btn gray small", text: "+ Add a command", onclick: () => { c.commands.push({ cmd: "!wow", fx: "emoji", emoji: "😮", text: "{name} says hi!" }); paint(); } }) : null);
            paint();
            const who = select([["everyone", "Everyone"], ["subs", "Subs, VIPs and mods"], ["vips", "VIPs and mods"], ["mods", "Mods only"]], c.who); who.addEventListener("change", () => { c.who = who.value; });
            specific.push(box, row("Who can use them", who), row("Cooldown per command", range("cooldown", 0, 300, 5, "s")), row("Effect size", range("size", 24, 120, 4, "px")), check("sound", "Play a sound"),
              h("p", { class: "muted small", text: "Make the browser source your whole canvas (1920×1080). Viewers type the command in chat and the effect plays on stream. {name} in big text is the viewer." }));
          }
        } else if (o.kind === "songvote") {
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
          specific.push(row("Twitch channel", ch), row("Heading", text("label", 40, "Rate this song")), row("Words that count as a like", text("likeWords", 80, "!like, +1, 🔥")), row("Words that count as a dislike", text("dislikeWords", 80, "!dislike, -1, 💩")), check("showArt", "Show the cover"), check("hideIdle", "Hide when no music is playing"),
            h("p", { class: "muted small", text: "One vote per viewer per song, and they can change it. The votes are saved with the song, so your public setlist shows them and crowns chat's favorite." }));
        } else if (o.kind === "focus") {
          const num2 = (key, lo, hi) => { const i = h("input", { type: "number", min: String(lo), max: String(hi), value: String(c[key]) }); i.addEventListener("input", () => { c[key] = Math.max(lo, Math.min(hi, Number(i.value) || lo)); refresh(); }); return i; };
          const ctl = async q => { if (!c.ctl) { toast("Make control links first (below).", "warn"); return; } try { await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); const r = await fetch(`/api/ov/control?token=${o.token}&key=${c.ctl}&${q}`); if (!r.ok) throw new Error((await r.json()).error || "That didn't work."); toast("Done.", "ok"); await reload(o.token); } catch (err) { toast(err.message, "error"); } };
          specific.push(row("Heading", text("label", 40, "Optional")), row("Focus minutes", num2("work", 1, 180)), row("Short break minutes", num2("short", 1, 60)), row("Long break minutes", num2("long", 1, 120)), row("Long break after this many sessions", num2("every", 2, 12)),
            row("Focus label", text("workText", 30, "Focus")), row("Break label", text("breakText", 30, "Break")), check("sound", "Chime when a block ends"),
            h("div", { class: "row" }, h("button", { type: "button", class: "btn blue small", text: c.startedAt ? "Restart" : "Start", onclick: () => ctl("do=start") }), h("button", { type: "button", class: "btn gray small", text: c.paused ? "Resume" : "Pause", onclick: () => ctl(c.paused ? "do=resume" : "do=pause") }), h("button", { type: "button", class: "btn gray small", text: "Skip to next", onclick: () => ctl("do=skip") }), h("button", { type: "button", class: "btn gray small", text: "Reset", onclick: () => ctl("do=reset") })));
        } else if (o.kind === "clock") {
          const tzs = [["", "My computer's time zone"], ["America/New_York", "Eastern (New York)"], ["America/Chicago", "Central (Chicago)"], ["America/Denver", "Mountain (Denver)"], ["America/Los_Angeles", "Pacific (Los Angeles)"], ["Europe/London", "London"], ["Europe/Berlin", "Central Europe (Berlin)"], ["Asia/Tokyo", "Tokyo"], ["Australia/Sydney", "Sydney"]];
          const tz = select(tzs, c.tz || ""); tz.addEventListener("change", () => { c.tz = tz.value; refresh(); });
          specific.push(row("Heading", text("label", 40, "Optional, like \"My time\"")), row("Time zone", tz), check("hour12", "12-hour time (AM/PM)"), check("seconds", "Show seconds"), check("showDate", "Show the date"));
        } else if (o.kind === "hometown") {
          specific.push(row("Heading", text("label", 40, "Optional, your server's name if empty")), check("showLevel", "Show your level"), check("hideIdle", "Hide when I'm not in Hometown"),
            h("p", { class: "muted small", text: "It follows you on its own. In a storm run it shows who's left, your knockouts and the storm. In a race it shows your time. The rest of the time it shows your level." }));
        } else if (o.kind === "boss") {
          specific.push(row("Label", text("label", 40, "Optional, the giveaway title if empty")), row("Hint under the bar", text("hint", 80, "Type !attack in chat or hit Attack in Discord")),
            check("showTimer", "Show the time left"), check("hideIdle", "Hide when no boss fight is running"),
            h("p", { class: "muted small" }, "Pick your server above. Start a fight with ", h("code", { text: "/server giveaway boss" }), ". Viewers who linked their Twitch can type !attack in your chat."));
        } else if (o.kind === "uptime") {
          const off = select([["text", "Show a message"], ["hide", "Hide the overlay"]], c.offline); off.addEventListener("change", () => { c.offline = off.value; refresh(); });
          specific.push(row("Label", text("label", 40, "Live for")), check("showGame", "Show the game"), check("showTitle", "Show the stream title"), row("When you're offline", off), row("Offline message", text("offlineText", 40, "Offline")),
            h("p", { class: "muted small" }, "Uses the stream the bot already watches for your go-live posts. Link your channel with ", h("code", { text: "/stream link" }), " in your server if you haven't."));
        } else if (o.kind === "screen") {
          const pr = select([["starting", "Starting soon"], ["brb", "Be right back"], ["ending", "Ending"]], c.preset); pr.addEventListener("change", () => { c.preset = pr.value; refresh(); });
          const bg = select([["aurora", "Aurora glow"], ["stars", "Drifting stars"], ["waves", "Waves"], ["grid", "Moving grid"]], c.bg); bg.addEventListener("change", () => { c.bg = bg.value; refresh(); });
          const save = async () => { try { await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); refresh(); } catch (e) { toast(e.message, "error"); } };
          specific.push(row("Screen", pr), row("Background", bg), row("Second color", color("accent2")), row("Small line on top", text("kicker", 40, "Stream")), row("Big title", text("title", 60, "Leave empty for the default")), row("Line under it", text("subtitle", 120, "Grab a drink, we start in a few")), row("Bottom line", text("footer", 120, "twitch.tv/you · @you everywhere")), check("showSong", "Show the song Streamify is playing"),
            h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Countdown (shows on stream within seconds)" }),
              h("div", { class: "row" }, ...[3, 5, 10, 15].map(m => h("button", { type: "button", class: "btn gray small", text: m + " min", onclick: () => { c.at = Date.now() + m * 60000; save(); } })), h("button", { type: "button", class: "btn gray small", text: "No countdown", onclick: () => { c.at = 0; save(); } }))),
            row("When it hits zero", text("endText", 40, "Any second now")), h("p", { class: "muted small", text: "Make the browser source the full size of your canvas (1920×1080) and put it in its own scene." }));
        } else if (o.kind === "wheel") {
          const md = select([["chat", "People who type a word in chat"], ["list", "My own list"]], c.mode); md.addEventListener("change", () => { c.mode = md.value; paintEditor(); });
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
          const op = h("textarea", { rows: "5", maxlength: "1700", placeholder: "One option per line (up to 40)" }); op.value = (c.options || []).join("\n"); op.addEventListener("input", () => { c.options = op.value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 40); refresh(); });
          const act = async (patch, msg) => { try { Object.assign(c, patch); await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); toast(msg, "ok"); refresh(); } catch (e) { toast(e.message, "error"); } };
          specific.push(row("Who's on the wheel", md), c.mode === "list" ? row("Options", op) : row("Twitch channel", ch), c.mode === "list" ? null : row("Word to enter", text("keyword", 21, "!join")), row("Title", text("title", 60, "Leave empty for an automatic one")), c.mode === "list" ? null : check("removeWinner", "Take the winner off the wheel after a spin"),
            h("div", { class: "row" }, h("button", { type: "button", class: "btn blue small", text: "🎡 Spin", onclick: () => act({ spinAt: Date.now(), seed: Math.floor(Math.random() * 2_000_000_000) }, "Spinning on stream!") }), c.mode === "list" ? null : h("button", { type: "button", class: "btn gray small", text: "Clear entries", onclick: () => act({ resetAt: Date.now(), spinAt: 0 }, "Entries cleared.") })),
            h("p", { class: "muted small", text: c.mode === "list" ? "Spin to pick one of your options, like what to play next." : "Viewers enter by typing the word in chat (once each). Keep the overlay open in your streaming app while people enter, since entries live in the overlay itself." }));
        } else if (o.kind === "welcome" || o.kind === "topchat") {
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
          specific.push(row("Twitch channel", ch));
          if (o.kind === "welcome") {
            const snd = select([["off", "No sound"], ["chime", "Chime"], ["pop", "Pop"], ["coin", "Coin"], ["fanfare", "Fanfare"]], c.sound); snd.addEventListener("change", () => { c.sound = snd.value; });
            const pos = select([["top", "Top of the screen"], ["bottom", "Bottom of the screen"]], c.position); pos.addEventListener("change", () => { c.position = pos.value; refresh(); });
            specific.push(row("Message", text("text", 80, "Welcome {name}!")), row("Seconds on screen", range("hold", 2, 15, 1, "s")), row("Position", pos), row("Sound", snd), row("Volume", range("volume", 0, 100, 5, "%")), row("Ignore these bots", text("hideBots", 200)),
              h("p", { class: "muted small", text: "{name} is the chatter. Each person gets one welcome a day, even if your streaming app restarts." }));
          } else {
            const lim = h("input", { type: "number", min: "3", max: "10", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(10, Number(lim.value) || 5)); refresh(); });
            specific.push(row("Heading", text("label", 40, "Top chatters")), row("How many", lim), check("hideCommands", "Don't count !commands"), row("Ignore these bots", text("hideBots", 200)),
              h("p", { class: "muted small", text: "Counts messages since your streaming app opened the overlay, so it starts fresh each stream." }));
          }
        } else if (o.kind === "emotes" || o.kind === "hype" || o.kind === "chatvote") {
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); });
          specific.push(row("Twitch channel", ch));
          if (o.kind === "emotes") {
            const st = select([["rain", "Rain down from the top"], ["rise", "Float up from the bottom"], ["bounce", "Bounce across"]], c.style); st.addEventListener("change", () => { c.style = st.value; refresh(); });
            specific.push(row("Style", st), row("Emote size", range("size", 24, 112, 4, "px")), row("Most on screen", range("max", 10, 80, 5)), row("Seconds on screen", range("duration", 2, 12, 1, "s")), check("emoji", "Include emoji too"),
              h("p", { class: "muted small", text: "Make the browser source the size of your whole canvas. Up to five emotes fly per message, so spam doesn't flood the screen." }));
          } else if (o.kind === "hype") {
            const g = h("input", { type: "number", min: "5", max: "2000", value: String(c.goal) }); g.addEventListener("input", () => { c.goal = Math.max(5, Math.min(2000, Number(g.value) || 60)); });
            const w = select([["30", "Last 30 seconds"], ["60", "Last minute"], ["120", "Last 2 minutes"], ["300", "Last 5 minutes"]], String(c.window)); w.addEventListener("change", () => { c.window = Number(w.value); });
            specific.push(row("Label", text("label", 40, "Hype meter")), row("Full at (messages a minute)", g), row("Counts", w), check("showRate", "Show messages a minute"), check("celebrate", "Confetti and a sound at max hype"),
              h("p", { class: "muted small", text: "Every message adds to the meter and emotes add a bit extra. It drains on its own when chat goes quiet." }));
          } else {
            const qn = text("question", 120, "Which game next?");
            const op = h("textarea", { rows: "4", maxlength: "400", placeholder: "One option per line (2 to 6)" }); op.value = (c.options || []).join("\n");
            op.addEventListener("input", () => { c.options = op.value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 6); refresh(); });
            const go = async (open) => { try { c.open = open; if (open) c.started = Date.now(); await api("/api/overlays", { action: "save", token: o.token, name: draft.name, config: c }); toast(open ? "Voting is open. Votes reset." : "Voting closed. The winner is showing.", "ok"); refresh(); } catch (e) { toast(e.message, "error"); } };
            specific.push(row("Question", qn), row("Options", op), check("showPercent", "Show percentages"),
              h("div", { class: "row" }, h("button", { type: "button", class: "btn blue small", text: "Start a new vote", onclick: () => go(true) }), h("button", { type: "button", class: "btn gray small", text: "Close voting", onclick: () => go(false) })),
              h("p", { class: "muted small", text: "Viewers type 1, 2, 3 (or the option itself) in chat. One vote each, and changing their mind moves their vote. Starting a new vote clears the count on stream within a few seconds." }));
          }
        } else if (o.kind === "history") {
          const lim = h("input", { type: "number", min: "3", max: "10", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(10, Number(lim.value) || 5)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Recently played")), row("How many songs", lim), check("showArt", "Show the covers"), check("showRequester", "Show who requested each song"), check("showTime", "Show how long ago"),
            h("p", { class: "muted small" }, "The last songs your Streamify app played. Link the app on your ", h("a", { href: "/streamify", text: "Streamify page" }), " first."));
        } else if (o.kind === "topsongs") {
          const what = select([["songs", "Songs"], ["artists", "Artists"], ["requesters", "Top requesters"]], c.what); what.addEventListener("change", () => { c.what = what.value; refresh(); });
          const rng = select([["stream", "This stream (last 12 hours)"], ["week", "This week"], ["month", "This month"]], c.range); rng.addEventListener("change", () => { c.range = rng.value; refresh(); });
          const lim = h("input", { type: "number", min: "3", max: "10", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(10, Number(lim.value) || 5)); refresh(); });
          specific.push(row("Show", what), row("From", rng), row("How many", lim), row("Heading", text("label", 40, "Leave empty for an automatic one")), check("showCount", "Show play counts"),
            h("p", { class: "muted small", text: "Counted from the songs Streamify played, so it fills up as you stream." }));
        } else if (o.kind === "chat") {
          const ch = h("input", { type: "text", maxlength: "26", value: c.channel || "", placeholder: "yourchannel" }); ch.addEventListener("input", () => { c.channel = ch.value.trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, ""); refresh(); });
          const lim = h("input", { type: "number", min: "3", max: "30", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(3, Math.min(30, Number(lim.value) || 12)); refresh(); });
          const fade = select([["0", "Never"], ["15", "After 15 seconds"], ["30", "After 30 seconds"], ["60", "After a minute"], ["120", "After 2 minutes"]], String(c.fade)); fade.addEventListener("change", () => { c.fade = Number(fade.value); refresh(); });
          specific.push(row("Twitch channel", ch), row("Lines on screen", lim), row("Messages disappear", fade), check("showEmotes", "Show emotes"), check("showBadges", "Show badges (broadcaster, mod, VIP, sub)"), check("nameColors", "Use each chatter's name color"), check("bubbles", "Put each message in a bubble"), check("hideCommands", "Hide !commands"), row("Hide these bots", text("hideBots", 200, "nightbot, streamelements")),
            h("p", { class: "muted small", text: "Reads your chat straight from Twitch, no login needed. Messages that mods delete or time out disappear from the overlay too." }));
        } else if (o.kind === "socials") {
          const NAMES = [["twitch", "Twitch"], ["youtube", "YouTube"], ["x", "X"], ["tiktok", "TikTok"], ["instagram", "Instagram"], ["discord", "Discord"], ["kick", "Kick"], ["bluesky", "Bluesky"], ["website", "Website"]];
          c.items = Array.isArray(c.items) ? c.items : [];
          const box = h("div", { class: "ovs-socials" });
          const paintItems = () => box.replaceChildren(...c.items.map((it, i) => {
            const p = select(NAMES, it.p); p.addEventListener("change", () => { it.p = p.value; refresh(); });
            const hd = h("input", { type: "text", maxlength: "40", value: it.h || "", placeholder: "@handle or link" }); hd.addEventListener("input", () => { it.h = hd.value; refresh(); });
            return h("div", { class: "row" }, p, hd, h("button", { type: "button", class: "btn gray small", text: "Remove", onclick: () => { c.items.splice(i, 1); paintItems(); refresh(); } }));
          }), c.items.length < 8 ? h("button", { type: "button", class: "btn gray small", text: "+ Add one", onclick: () => { c.items.push({ p: NAMES[c.items.length % NAMES.length][0], h: "" }); paintItems(); } }) : null);
          paintItems();
          const lay = select([["rotate", "One at a time"], ["row", "All in a row"], ["column", "All in a column"]], c.layout); lay.addEventListener("change", () => { c.layout = lay.value; refresh(); });
          specific.push(box, row("Layout", lay), row("Seconds each", range("seconds", 3, 30, 1, "s")));
        } else if (o.kind === "counter") {
          const cur = h("input", { type: "number", min: "0", value: String(o.value), class: "ovs-cur", "aria-label": o.name || o.label || "How far along" });
          const send = async (by, set) => { try { const r = set !== undefined ? (await api("/api/overlays", { action: "save", token: o.token, value: set }), { value: set }) : await api("/api/overlays", { action: "bump", token: o.token, by }); o.value = draft.value = r.value; cur.value = String(r.value); refresh(); } catch (e) { toast(e.message, "error"); } };
          const base = location.origin + "/api/ov/bump?token=" + o.token + "&key=" + c.ctl;
          const linkRow = (label, url) => h("div", { class: "row" }, h("span", { class: "muted small", text: label }), h("input", { type: "text", readonly: true, value: url, class: "ovs-url" }), h("button", { type: "button", class: "btn gray small", text: "Copy", onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Copied"); } catch { toast("Copy it from the box", "error"); } } }));
          specific.push(row("Label", text("label", 30, "Deaths")), row("Icon", text("icon", 8, "💀")),
            h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Right now (shows on stream within seconds)" }),
              h("div", { class: "row" }, ...[-1, 1, 5].map(n => h("button", { type: "button", class: "btn gray small", text: (n > 0 ? "+" : "") + n, onclick: () => send(n) })), cur,
                h("button", { type: "button", class: "btn blue small", text: "Set", onclick: () => send(0, Math.max(0, Number(cur.value) || 0)) }), h("button", { type: "button", class: "btn gray small", text: "Reset", onclick: () => send(0, 0) }))),
            c.ctl ? h("div", { class: "ovs-bump" }, h("strong", { class: "small", text: "Stream Deck and hotkeys" }), h("span", { class: "muted small", text: "Point a Stream Deck \"Website\" button (set to open in the background) or any hotkey tool at these links. Keep them private: anyone with one can change the count." }),
              linkRow("+1", base + "&by=1"), linkRow("−1", base + "&by=-1"), linkRow("Reset", base + "&set=0")) : null);
        } else if (o.kind === "ticker") {
          const msgs = h("textarea", { rows: "5", maxlength: "1700", placeholder: "One message per line, up to 10" }); msgs.value = (c.messages || []).join("\n");
          msgs.addEventListener("input", () => { c.messages = msgs.value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 10); refresh(); });
          specific.push(row("Tag", text("label", 16, "NEWS, INFO… (optional)")), row("Messages", msgs), row("Speed", range("speed", 20, 200, 5, " px/s")), check("withSong", "Add the song Streamify is playing"),
            h("p", { class: "muted small", text: "Scrolls along the bottom of your screen. Make the browser source as wide as your canvas." }));
        } else if (o.kind === "playing") {
          const lim = h("input", { type: "number", min: "2", max: "8", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(2, Math.min(8, Number(lim.value) || 4)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Playing now")), row("How many games", lim), h("p", { class: "muted small", text: "Shows the games your members are playing right now. Only people who turned on Now playing and share their library appear, so nobody shows up without choosing to." }));
        } else if (o.kind === "price") {
          const gin = h("input", { type: "text", placeholder: "Steam store link or app number", value: c.appid ? "app/" + c.appid : "" });
          specific.push(row("Game", gin), h("button", { type: "button", class: "btn blue small", text: c.appid ? "Change game" : "Use this game", onclick: e => busy(e.currentTarget, async () => { try { const r = await api("/api/overlays", { action: "game", token: o.token, game: gin.value }); toast(r.title + " is set.", "ok"); await reload(o.token); } catch (err) { toast(err.message, "error"); } }) }),
            check("showVerdict", "Show the buy-or-wait verdict"), h("p", { class: "muted small", text: c.gameName ? "Showing " + c.gameName + ". Change it any time, for example when you start a new game." : "Paste the game's Steam store link (store.steampowered.com/app/…). Needs no server." }));
        } else if (o.kind === "deals") {
          const lim = h("input", { type: "number", min: "2", max: "8", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(2, Math.min(8, Number(lim.value) || 4)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Best deals right now")), row("How many games", lim), h("p", { class: "muted small", text: "The biggest Steam discounts right now (US prices), refreshed by itself. Needs no server." }));
        } else if (o.kind === "free") {
          const lim = h("input", { type: "number", min: "2", max: "8", value: String(c.limit) }); lim.addEventListener("input", () => { c.limit = Math.max(2, Math.min(8, Number(lim.value) || 4)); refresh(); });
          specific.push(row("Heading", text("label", 40, "Free right now")), row("How many games", lim), check("showDlc", "Include free DLC"), h("p", { class: "muted small", text: "Lists the games that are free to claim right now on Steam, Epic, GOG and others, with how long is left. It updates by itself, and needs no server." }));
        } else if (o.kind === "sale") {
          specific.push(row("Heading", text("label", 40, "Leave empty to use the sale's name")), check("showDate", "Show the start date"), check("includeFests", "Include festivals like Next Fest"), row("When it starts", text("endText", 40, "The sale is on!")),
            h("p", { class: "muted small", text: "It counts down to the next Steam sale on Valve's published schedule, then to the end while it runs, and moves on to the next one by itself." }));
        } else if (o.kind === "scene") {
          const pickable = d.overlays.filter(x => ["goal", "stats", "timer", "sale", "board", "playing", "free", "deals", "song", "requests"].includes(x.kind));
          const sec = h("input", { type: "number", min: "4", max: "120", value: String(c.seconds) }); sec.addEventListener("input", () => { c.seconds = Math.max(4, Math.min(120, Number(sec.value) || 10)); refresh(); });
          const tr = select([["fade", "Fade"], ["slide", "Slide"]], c.transition); tr.addEventListener("change", () => { c.transition = tr.value; refresh(); });
          specific.push(row("Seconds each", sec), row("Change with", tr), h("div", { class: "muted small", text: "Pick the overlays to rotate through (up to 8). They show in this order, each in its own style." }),
            ...(pickable.length ? pickable.map(x => { const i = h("input", { type: "checkbox", checked: (c.items || []).includes(x.token) }); i.addEventListener("change", () => { c.items = (c.items || []).filter(t => t !== x.token); if (i.checked) c.items.push(x.token); refresh(); }); return h("label", { class: "ovs-check" }, i, ` ${x.name} (${KIND[x.kind][0]})`); }) : [h("p", { class: "muted small", text: "Add a goal bar, server stats, timer or sale countdown first, then come back." })]));
        } else {
          const mode = select([["countdown", "Count down to a time"], ["countup", "Count up from a time"]], c.mode); mode.addEventListener("change", () => { c.mode = mode.value; refresh(); });
          const at = h("input", { type: "datetime-local", value: toLocal(c.at) }); at.addEventListener("input", () => { const ms = new Date(at.value).getTime(); if (Number.isFinite(ms)) { c.at = ms; refresh(); } });
          const soon = h("div", { class: "ovs-bump" }, h("span", { class: "muted small", text: "Start from now" }), h("div", { class: "row" }, ...[[5, "5 min"], [15, "15 min"], [30, "30 min"], [60, "1 hour"]].map(([m, l]) => h("button", { type: "button", class: "btn gray small", text: "In " + l, onclick: () => { c.at = Date.now() + m * 60_000; c.mode = "countdown"; mode.value = "countdown"; at.value = toLocal(c.at); refresh(); } }))));
          specific.push(row("Label", text("label", 40, "Starting soon")), row("Mode", mode), row("Time", at), soon, row("When it hits zero", text("endText", 40, "We're live!")));
        }
        const font = select(d.fonts.map(f => [f, f]), c.font); font.addEventListener("change", () => { c.font = font.value; refresh(); });
        const url = h("input", { type: "text", readonly: "readonly", value: o.url, onfocus: e => e.target.select() });
        const save = h("button", { type: "button", class: "btn blue", text: "Save", onclick: e => busy(e.currentTarget, async () => {
          try { await api("/api/overlays", { action: "save", token: o.token, name: draft.name, guild_id: needsServer ? (draft.guild_id || undefined) : (draft.guild_id ?? null), config: c }); toast("Saved. The overlay updates within seconds.", "ok"); await reload(o.token); }
          catch (err) { toast(err.message, "error"); }
        }) });
        if (["wheel", "chatvote", "screen", "subathon", "focus"].includes(o.kind)) {
          const ACTS = { wheel: [["Spin", "do=spin"], ["Clear entries", "do=clear"]], chatvote: [["Open a new vote", "do=open"], ["Close voting", "do=close"]], screen: [["5 min countdown", "do=countdown&min=5"], ["10 min countdown", "do=countdown&min=10"], ["Stop the countdown", "do=stop"]], subathon: [["Start 4 hours", "do=start&hours=4"], ["Add 5 minutes", "do=add&min=5"], ["Pause", "do=pause"], ["Resume", "do=resume"]], focus: [["Start", "do=start"], ["Pause", "do=pause"], ["Resume", "do=resume"], ["Skip to next", "do=skip"]] }[o.kind];
          const box = h("div", { class: "ovs-bump" }, h("strong", { class: "small", text: "Stream Deck and hotkeys" }));
          if (c.ctl) {
            const base = location.origin + "/api/ov/control?token=" + o.token + "&key=" + c.ctl + "&";
            box.append(h("span", { class: "muted small", text: "Point a Stream Deck, Touch Portal or Loupedeck button (or any hotkey tool that opens a web address in the background) at these. Keep them private." }),
              ...ACTS.map(([label, q]) => { const u = base + q; return h("div", { class: "row" }, h("span", { class: "muted small", text: label }), h("input", { type: "text", readonly: true, value: u, class: "ovs-url" }), h("button", { type: "button", class: "btn gray small", text: "Copy", onclick: async () => { try { await navigator.clipboard.writeText(u); toast("Copied"); } catch { toast("Copy it from the box", "error"); } } })); }));
          } else box.append(h("button", { type: "button", class: "btn gray small", text: "Make control links", onclick: e => busy(e.currentTarget, async () => { try { const r = await api("/api/overlays", { action: "ctl", token: o.token }); o.config.ctl = c.ctl = r.ctl; paintEditor(); } catch (err) { toast(err.message, "error"); } }) }));
          specific.push(box);
        }
        editor.replaceChildren(
          h("div", { class: "panel" }, h("h3", { text: KIND[o.kind][0] }), row("Name", name), needsServer ? row("Server", server) : null, ...specific),
          o.kind === "scene" ? null : h("div", { class: "panel" }, h("h3", { text: "Look" }),
            h("div", { class: "ovs-themes", role: "group", "aria-label": "Theme" }, ...THEMES.map(([key, label, p]) => { const btn = h("button", { type: "button", class: "ovs-theme" + ((c.theme || "classic") === key ? " on" : ""), title: label, "aria-pressed": String((c.theme || "classic") === key), onclick: () => { Object.assign(o.config, c, p, { theme: key }); o.name = draft.name; paintEditor(); } }, h("span", { class: "ovs-tswatch t-" + key }, h("i", {}), h("i", {})), h("span", { text: label })); btn.style.setProperty("--a", p.accent); btn.style.setProperty("--b", p.bg); btn.style.setProperty("--t", p.text); return btn; })),
            h("div", { class: "ovs-grid" }, row("Accent", color("accent")), row("Text", color("text")), row("Muted text", color("muted")), row("Background", color("bg")), row("Border", color("border")), row("Font", font)),
            row("Background opacity", range("bgOpacity", 0, 100, 1, "%")), row("Corner radius", range("radius", 0, 40, 1, "px")), row("Padding", range("padding", 4, 48, 1, "px")), row("Size", range("scale", 0.5, 3, 0.1, "×")),
            row("Refresh every", range("refresh", 5, 120, 5, "s")), h("div", { class: "row" }, check("showBorder", "Border"), check("shadow", "Drop shadow")),
            d.overlays.length > 1 ? h("div", { class: "row" }, h("button", { type: "button", class: "btn gray small", text: "Use this look on all my overlays", title: "Colors, font, corners, border and theme. Each overlay keeps its own size and text.", onclick: e => busy(e.currentTarget, async () => {
              const look = {}; for (const k of ["accent", "text", "muted", "bg", "border", "bgOpacity", "font", "radius", "theme", "showBorder", "shadow"]) look[k] = c[k];
              try { const r = await api("/api/overlays", { action: "applylook", look }); toast(`Done. ${r.count} overlays now match.`, "ok"); await reload(o.token); } catch (err) { toast(err.message, "error"); }
            }) })) : null),
          h("div", { class: "panel" }, h("h3", { text: "Live preview" }), h("div", { class: "ovs-stage" }, frame),
            o.kind !== "timer" && (o.kind === "stats" || c.source !== "manual") ? h("p", { class: "muted small", text: "The preview uses sample numbers. On stream it shows your real ones." }) : null),
          h("div", { class: "panel" }, h("h3", { text: "Stream link" }), conn, appGuide(o),
            h("div", { class: "row" }, url, h("button", { type: "button", class: "btn gray", text: "Copy", onclick: async () => { try { await navigator.clipboard.writeText(o.url); toast("Link copied.", "ok"); } catch { url.select(); toast("Select the link and copy it by hand.", "warn"); } } })),
            h("div", { class: "row" }, save,
              h("button", { type: "button", class: "btn gray", text: "New link", title: "The old link stops working", onclick: e => busy(e.currentTarget, async () => { if (!confirm("Make a new link? The old one stops working, so you'll need to paste the new one into your streaming app.")) return; try { const r = await api("/api/overlays", { action: "reset", token: o.token }); await reload(r.token); toast("New link made.", "ok"); } catch (err) { toast(err.message, "error"); } }) }),
              h("button", { type: "button", class: "btn gray", text: "Delete", onclick: e => busy(e.currentTarget, async () => { if (!confirm("Delete this overlay? Its link stops working.")) return; try { await api("/api/overlays", { action: "delete", token: o.token }); await reload(d.overlays.find(x => x.token !== o.token)?.token ?? null); } catch (err) { toast(err.message, "error"); } }) }))));
        refresh();
      }
      const mine = h("div", { class: "ovs" }, h("div", { class: "panel ovs-side" }, h("h3", { text: "Your overlays" }), list), editor);
      // inside the Streamify app only the music overlays belong here
      const inApp = document.documentElement.classList.contains("in-app");
      const TABS = inApp ? [["np", "Now playing", nowPlayingOverlayPanel]] : [["mine", "Goal bars, stats and timers", () => mine], ["np", "Now playing", nowPlayingOverlayPanel], ["gw", "Giveaway", giveawayOverlayPanel], ["cards", "Deals and cards", streamCardPanel]];
      let tab = inApp ? "np" : "mine"; try { if (!inApp) tab = localStorage.getItem("svc_ovs_tab") || "mine"; } catch { /* fine */ }
      if (["crowd", "videoscreen", "scan", "gamecard", "towncard", "chatgames", "breaks", "chatbox"].includes(new URLSearchParams(location.search).get("show"))) tab = "np"; // a link to one of the music panels
      if (!TABS.some(t => t[0] === tab)) tab = "mine";
      const tabs = h("div", { class: "chips ovs-tabs", role: "tablist" }), stage = h("div");
      const show = key => {
        tab = key; try { localStorage.setItem("svc_ovs_tab", key); } catch { /* fine */ }
        tabs.replaceChildren(...TABS.map(([k, label]) => h("button", { type: "button", role: "tab", class: "chip-btn" + (k === key ? " on" : ""), "aria-selected": String(k === key), text: label, onclick: () => show(k) })));
        stage.replaceChildren(TABS.find(t => t[0] === key)[2]());
      };
      app.replaceChildren(inApp ? pageHead("Music overlays", "Your now-playing card, the full-screen visualizer and the music pet. Style them here, then paste the links into OBS as browser sources.") : pageHead("Overlay studio", "Every overlay for your stream in one place, for OBS, Streamlabs, XSplit, Meld, vMix and more. Pick one, style it, and paste its link in as a browser source."), ...(inApp ? [] : [tabs]), stage);
      paintList(); paintEditor(); show(tab);

    /** The now-playing card for OBS, with a server picker. Same panel the music page used to carry. */
    /** The Now playing tab: music from the Discord bot, or from the Streamify app. Same looks either way. */
    function nowPlayingOverlayPanel() {
      // Inside the Streamify app it's always Streamify. On the site, Streamify is the default unless someone picked the Discord bot before.
      const inApp = document.documentElement.classList.contains("in-app");
      let src = "streamify"; try { if (!inApp && localStorage.getItem("svc_np_src") === "bot") src = "bot"; } catch { /* fine */ }
      const pick = h("div", { class: "chips", role: "radiogroup", "aria-label": "Where the music comes from" }), body = h("div");
      if (inApp) return h("div", null, streamifyNpPanel());
      const show = key => {
        src = key; try { localStorage.setItem("svc_np_src", key); } catch { /* fine */ }
        pick.replaceChildren(h("span", { class: "muted small", text: "Music from " }), ...[["bot", "Discord music bot"], ["streamify", "Streamify app"]].map(([k, label]) => h("button", { type: "button", role: "radio", class: "chip-btn" + (k === key ? " on" : ""), "aria-checked": String(k === key), text: label, onclick: () => show(k) })));
        body.replaceChildren(key === "streamify" ? streamifyNpPanel() : botNpPanel());
      };
      show(src);
      return h("div", null, h("div", { class: "panel" }, pick), body);
    }
    function streamifyNpPanel() {
      const wrap = h("div");
      (async () => {
        try { await overlayAssets(); } catch { wrap.replaceChildren(h("div", { class: "notice warn", text: "The overlay couldn't load. Refresh and try again." })); return; }
        await window.SvcLooks.open(api, e => toast(e.message || "Your look couldn't be saved.", "error"));
        const ov = window.SvcOverlayPanel({ api, toast, storeKey: "svc_sfy_ov", streamify: true });
        wrap.append(h("div", { class: "panel" }, h("h3", { text: "Now playing overlay for Streamify" }), ov.el));
        wrap.append(window.SvcStagePanels({ api, toast }));
        ov.update();
      })();
      return wrap;
    }
    function botNpPanel() {
      const servers = state.me.servers.filter(g => g.bot !== false);
      if (!servers.length) return h("div", { class: "notice warn", text: "The bot is not in any of your servers yet. Add it from the Servers page." });
      const guild = serverPicker(servers, currentParam());
      const box = h("div"), wrap = h("div");
      let ov = null, data = null, viz = null, vizGuild = "", ovBox = null;
      guild.addEventListener("change", () => { data = null; if (ov) ov.reload(); window.dispatchEvent(new Event("svc-bot-link")); });
      const alive = () => wrap.isConnected && currentView() === "overlays";
      async function poll() {
        if (!alive()) { viz?.close(); viz = null; return; }
        try { data = await api("/api/music?guild=" + encodeURIComponent(guild.value)); } catch { data = null; }
        if (ov && data?.access?.canStream) {
          ovBox.hidden = false; ov.update();
          if (!viz || vizGuild !== guild.value) { viz?.close(); vizGuild = guild.value; viz = window.EventSource ? new EventSource("/api/music/viz?guild=" + encodeURIComponent(guild.value)) : null; if (viz) viz.onmessage = ev => { try { const m = JSON.parse(ev.data); if (m.p) ov.viz(m); } catch { /* ignore */ } }; }
          box.replaceChildren();
        } else if (ovBox) { ovBox.hidden = true; box.replaceChildren(h("div", { class: "notice", text: "You need permission to stream in this server to use this overlay. Ask a server manager, or pick another server." })); }
        setTimeout(poll, 3000);
      }
      (async () => {
        try { await overlayAssets(); } catch { box.replaceChildren(h("div", { class: "notice warn", text: "The overlay couldn't load. Refresh and try again." })); return; }
        await window.SvcBotLooks.open(api, e => toast(e.message || "Your look couldn't be saved.", "error"));
        ov = window.SvcOverlayPanel({ api, toast, getData: () => data, getGuild: () => guild.value, storeKey: "svc_music_ov" });
        ovBox = h("div", { class: "panel" }, h("h3", { text: "Now playing overlay" }), ov.el);
        wrap.append(ovBox, window.SvcStagePanels({ api, toast, bot: { getGuild: () => guild.value } })); poll();
      })();
      wrap.prepend(servers.length > 1 ? h("div", { class: "panel" }, field("Server", guild)) : null, box);
      return wrap;
    }
  }
  root.OverlayStudio = { view };
})(window);
