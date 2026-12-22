// The giveaways page: running and reviewing giveaways.
// app.js hands over its helpers (ctx) and calls GiveawaysUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, field, giveawayPreview, h, pageHead, pendingPanel, prizeButtons, roleMulti, select, serverPicker, state, stepsEditor, toast } = ctx;
    const servers = state.me.servers.filter(g => g.manageable);
    const holder = h("div");
    // a giveaway set up in the Creator Studio: its picture, prizes and timing, ready to finish here
    let prefill = null;
    try { prefill = JSON.parse(sessionStorage.getItem("svc_giveaway_prefill") || "null"); sessionStorage.removeItem("svc_giveaway_prefill"); } catch { prefill = null; }
    const guild = serverPicker(servers, prefill && servers.some(g => g.id === prefill.guild) ? prefill.guild : undefined);
    const statusLabel = { active: "Running", scheduled: "Scheduled", ended: "Ended", cancelled: "Canceled" };

    // Entry counts tick up live while a giveaway runs, without touching the form.
    const liveTimer = setInterval(async () => {
      const cells = [...holder.querySelectorAll(".live-entries")];
      if (!cells.length) { if (!document.body.contains(holder)) clearInterval(liveTimer); return; }
      try {
        const list = await api("/api/giveaways?guild=" + encodeURIComponent(guild.value));
        for (const c of cells) { const g = list.giveaways.find(x => String(x.id) === c.dataset.gid); if (g) c.textContent = String(g.entries); }
      } catch { /* try again next time */ }
    }, 15000);
    async function load() {
      holder.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      try {
        const [list, ch, ro] = await Promise.all([
          api("/api/giveaways?guild=" + encodeURIComponent(guild.value)),
          api("/api/servers/channels?guild=" + encodeURIComponent(guild.value)).catch(() => ({ channels: [] })),
          api("/api/servers/roles?guild=" + encodeURIComponent(guild.value)).catch(() => ({ roles: [] }))
        ]);
        holder.replaceChildren(statsStrip(list.stats), pendingPanel(list.pending, id => api("/api/giveaways/remind", { guild_id: guild.value, key_id: id }), load), giveawayForm(ch.channels, ro.roles, list.settings, list.stepKinds || []), specialForm(ch.channels), giveawayTable(list.giveaways, ro.roles), setupPanel(ch.channels, ro.roles, list.settings, list.blocked));
      } catch (e) { holder.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }

    function statsStrip(s) {
      if (!s || !s.giveaways) return h("div");
      const cell = (v, label) => h("div", { class: "stat" }, h("div", { class: "stat-n", text: String(v) }), h("div", { class: "muted small", text: label }));
      return h("div", { class: "panel" }, h("h3", { text: "Your giveaways so far" }), h("div", { class: "row" },
        cell(s.giveaways, "giveaways"), cell(s.entries, "entries"), cell(s.people, "different people"), cell(s.won, "prizes won"),
        cell(s.claimRate === null ? "n/a" : s.claimRate + "%", "claimed"), cell(s.confirmed, "confirmed")));
    }

    function giveawayForm(channels, roles, settings, stepKinds) {
      const text = (ph, max, type = "text") => h("input", { type, placeholder: ph, maxlength: String(max) });
      const chSel = select(channels.map(c => [c.id, "#" + c.name]), channels[0] && channels[0].id);
      const roleSel = () => select([["", "None"], ...roles.map(r => [r.id, r.name])], "");
      const vouchSel = select([["", "A channel named #vouches (or the server default)"], ...channels.map(c => [c.id, "#" + c.name])], "");
      const title = text("Title (optional, made from the prizes if blank)", 100), length = text("2h, 3d, 1w, 1d12h", 20), game = text("Game name (optional, taken from the first prize)", 100);
      length.value = "24h";
      const presets = h("div", { class: "chips" }, ["1h", "6h", "24h", "3d", "1w"].map(p => h("button", { type: "button", class: "tab small", text: p, onclick: () => { length.value = p; } })));
      const preview = h("div", { class: "gw-preview muted small", text: "Artwork appears here once you add a prize." });
      let previewTimer = 0, previewKey = "";
      const refreshPreview = () => {
        clearTimeout(previewTimer);
        previewTimer = setTimeout(async () => {
          if (image.value.trim()) { preview.replaceChildren(h("span", { text: "Using your own image." })); return; }
          const first = (keys.value.split("\n").find(l => l.trim()) || "").split("|")[0].trim();
          const q = game.value.trim() || (keys.value.includes("|") ? first : "");
          if (!q || !auto.checked) { preview.replaceChildren(h("span", { text: "Artwork appears here once you add a prize." })); return; }
          if (q === previewKey) return; previewKey = q;
          preview.replaceChildren(h("span", { text: "Looking for artwork…" }));
          try { const r = await api("/api/giveaways/art?game=" + encodeURIComponent(q)); preview.replaceChildren(r.image ? h("img", { src: r.image, alt: q }) : h("span", { text: "No artwork found. Paste an image link under Look and rules." })); gp.paint(); }
          catch { preview.replaceChildren(h("span", { text: "Could not look up artwork." })); }
        }, 500);
      };
      const desc = h("textarea", { placeholder: "Extra text on the giveaway (optional)", maxlength: "1500" });
      const regions = text("Regions allowed, e.g. US, CA, EU (blank = anywhere)", 200), video = window.GwExtras.videoInput(), regionLink = window.GwExtras.regionLinkInput();
      const image = text("Your own image, GIF or video link, https (optional)", 500), thumb = text("Your own small picture or GIF link, https (optional)", 500);
      const auto = h("input", { type: "checkbox", checked: true });
      const color = text("#5865F2", 8), label = text("Enter giveaway", 40);
      const claim = text("48", 3, "number"), acct = text("0", 4, "number"), memb = text("0", 4, "number"), bonusN = text("2", 2, "number");
      const reqRole = roleMulti(roles), bonusRole = roleMulti(roles), overRole = roleMulti(roles), pingRole = roleSel();
      const reqAll = select([["any", "Any one of them"], ["all", "All of them"]], "any");
      const steps = stepsEditor(stepKinds);
      const boosters = h("input", { type: "checkbox" }), steamV = h("input", { type: "checkbox" });
      const wishG = h("input", { type: "text", maxlength: "100", placeholder: "Optional: a game people must wishlist to enter" });
      const startIn = text("Start later, e.g. 2h or 1d (blank = now)", 20), rounds = text("1", 2, "number"), repeatEvery = text("e.g. 7d", 20);
      const keys = h("textarea", { placeholder: "Hades | AAAAA-BBBBB-CCCCC\nCeleste | DDDDD-EEEEE-FFFFF\n(a key on its own uses the game name)", maxlength: "20000", autocomplete: "off", spellcheck: "false" });
      for (const el of [keys, game, image]) el.addEventListener("input", refreshPreview);
      const gp = giveawayPreview(() => ({ title: title.value.trim(), desc: desc.value.trim(), keys: keys.value, image: image.value, thumb: thumb.value, color: color.value, label: label.value.trim(), regions: regions.value, region_link: regionLink.value, hasVideo: Boolean(video.files && video.files.length), length: length.value.trim(), host: "@you", artUrl: preview.querySelector("img")?.src || "" }));
      for (const el of [title, desc, keys, image, thumb, color, label, length, regions, regionLink]) el.addEventListener("input", gp.paint);
      video.addEventListener("change", gp.paint);
      auto.addEventListener("change", () => { previewKey = ""; refreshPreview(); });
      // Templates keep everything except the prize keys.
      const FIELDS = { title, length, game, desc, image, thumb, auto, color, label, claim, acct, memb, bonusN, reqRole, reqAll, overRole, bonusRole, pingRole, vouchSel, regions, regionLink, boosters, startIn, rounds, repeatEvery, chSel };
      const grab = () => Object.fromEntries(Object.entries(FIELDS).map(([k, el]) => [k, el.type === "checkbox" ? el.checked : el.value]));
      const apply = data => { for (const [k, el] of Object.entries(FIELDS)) if (data[k] !== undefined) { if (el.type === "checkbox") el.checked = Boolean(data[k]); else el.value = data[k]; } previewKey = ""; refreshPreview(); gp.paint(); };
      let tpls = [];
      const tplSel = select([["", "Load a template…"]], "");
      const tplName = text("Template name", 40);
      const paintTpls = () => { tplSel.replaceChildren(h("option", { value: "", text: "Load a template…" }), ...tpls.map(t => h("option", { value: String(t.id), text: t.name }))); };
      api("/api/giveaways/templates?guild=" + encodeURIComponent(guild.value)).then(r => { tpls = r.templates; paintTpls(); }).catch(() => {});
      tplSel.addEventListener("change", () => { const t = tpls.find(x => String(x.id) === tplSel.value); if (t) { apply(t.data); toast(`Loaded "${t.name}".`, "ok"); } });
      const saveTpl = h("button", { type: "button", class: "btn gray small", text: "Save as template", onclick: () => busy(saveTpl, async () => { const r = await api("/api/giveaways/templates", { guild_id: guild.value, name: tplName.value, data: grab() }); tpls = r.templates; paintTpls(); toast("Template saved. Prize keys are never saved in it.", "ok"); }) });
      const delTpl = h("button", { type: "button", class: "btn red small", text: "Delete", onclick: () => busy(delTpl, async () => { if (!tplSel.value) return; const r = await api("/api/giveaways/templates", { guild_id: guild.value, remove: Number(tplSel.value) }); tpls = r.templates; paintTpls(); }) });
      const create = h("button", { class: "btn green", text: "Start giveaway", onclick: () => busy(create, async () => {
        const num = el => (el.value === "" ? undefined : Number(el.value));
        const vid = await window.GwExtras.videoBody(video);
        const r = await api("/api/giveaways/create", {
          ...vid, guild_id: guild.value, channel_id: chSel.value, title: title.value, length: length.value, game: game.value, description: desc.value,
          image: image.value, thumbnail: thumb.value, auto_image: auto.checked, color: color.value, button_label: label.value,
          claim_hours: num(claim), min_account_days: num(acct), min_member_days: num(memb), bonus_entries: num(bonusN),
          require_role_ids: reqRole.value, require_all: reqAll.value === "all", override_role_ids: overRole.value, bonus_role_ids: bonusRole.value, ping_role_id: pingRole.value, vouch_channel_id: vouchSel.value, regions: regions.value, region_link: regionLink.value, keys: keys.value,
          boosters: boosters.checked, steam_verified: steamV.checked, wishlist: wishG.value, start_in: startIn.value, rounds: num(rounds), repeat_every: repeatEvery.value, steps: steps.get()
        });
        keys.value = "";
        toast(r.rounds > 1 ? `Series created: ${r.rounds} rounds scheduled.` : r.scheduled ? `Giveaway #${r.id} is scheduled.` : `Giveaway #${r.id} is live with ${r.prizes} prize${r.prizes === 1 ? "" : "s"}.`, "ok");
        if (r.videoDropped) toast("It went out without your video. Give the bot Attach Files in that channel and keep the video under the server's upload limit.", "warn");
        load();
      }) });
      const panel = h("div", { class: "panel" }, h("h3", { text: "Start a giveaway" }),
        h("div", { class: "row" }, field("Template", tplSel), field("Save these settings as", tplName), h("div", { class: "shrink" }, saveTpl, " ", delTpl)),
        field("Prizes (one per line)", keys), prizeButtons(keys, gp.paint),
        h("p", { class: "muted small", text: "Game keys, Discord Nitro links and gift card codes are kept encrypted and handed to the winner by the Claim button. Money and other prizes have no code: the bot tells you who won and you send it yourself." }),
        preview,
        h("div", { class: "row" }, field("Channel", chSel), field("Length", length)), presets,
        field("Title", title),
        h("p", { class: "muted small", text: "Codes are encrypted as soon as they are saved. Each is deleted once the winner confirms, and unused codes are sent back to you by DM. One winner per prize." }),
        h("h4", { text: "Look" }),
        h("div", { class: "grid two" }, h("div", {},
          field("Description", desc),
          h("div", { class: "row" }, field("Big picture, GIF or video link (https)", image), field("Small picture or GIF link (https)", thumb)),
          field("Or upload a video (MP4, WebM or MOV, up to 10 MB). It is posted with the giveaway.", video),
          h("div", { class: "row" }, field("Game (for automatic artwork)", game), field("Enter button text", label), field("Color (#ff9800)", color)),
          h("label", { class: "check" }, auto, "Find artwork automatically when I don't give an image"),
          h("p", { class: "muted small", text: "Use a direct link to a picture (it ends in .png, .jpg, .gif or .webp). Links copied from a Discord message can expire, so host it somewhere permanent like Imgur." })),
          h("div", {}, h("b", { text: "Preview" }), gp.el)),
        h("h4", { text: "Required steps (optional)" }),
        h("p", { class: "muted small", text: "Ask people to do something first, like following you on X or Twitch, joining a Discord or wishlisting a game. Each step shows on the post as a numbered line and a link button. Discord can't check these, so it works on trust and winners may be checked." }),
        steps.el,
        h("details", { class: "more" }, h("summary", { text: "Rules, schedule and more (all optional)" }),
          h("div", { class: "row" }, field("Roles needed to enter (pick as many as you like)", reqRole), field("Entrants need", reqAll)),
          h("div", { class: "row" }, field("Skip every rule with this role (like Booster)", overRole)),
          h("div", { class: "row" }, field("Roles that get extra entries", bonusRole), field("Bonus entries (2-10)", bonusN)),
          h("div", { class: "row" }, field("Ping role", pingRole), field("Hours to claim", claim), field("Vouches channel", vouchSel)),
          h("div", { class: "row" }, field("Min. Discord account age (days)", acct), field("Min. days in this server", memb)),
          h("label", { class: "check" }, boosters, "Only server boosters can enter"),
          field("Regions allowed", regions),
          h("p", { class: "muted small", text: window.GwExtras.regionHelp }),
          field("Region link", regionLink),
          h("p", { class: "muted small", text: window.GwExtras.regionLinkHelp }),
          h("label", { class: "check" }, steamV, "Only Steam Verified members can enter"),
          field("Wishlist raffle", wishG), h("p", { class: "muted small", text: "Great for indie devs: entrants need this game on their wishlist (added here or synced from Steam)." }),
          h("h4", { text: "Schedule" }),
          h("div", { class: "row" }, field("Start in", startIn), field("Rounds (prizes are split across them)", rounds), field("Repeat every", repeatEvery))),
        h("p"), create);
      if (prefill) {
        const p = prefill; prefill = null;
        apply({ title: p.title || "", length: p.length || "24h", game: p.game || "", image: p.image || "", auto: false, ...(channels.some(c => c.id === p.channel) ? { chSel: p.channel } : {}) });
        if (p.keys) { keys.value = p.keys; gp.paint(); }
        setTimeout(() => { panel.scrollIntoView({ behavior: "smooth", block: "start" }); toast("Your Creator Studio picture is set as the giveaway's image. Add any rules you want, then start it.", "ok"); }, 300);
      }
      return panel;
    }

    // Boss fights and supply crates: the quick, loud kinds of giveaway. Same prizes box as above, far fewer settings.
    function specialForm(channels) {
      const inp = (ph, max, type = "text", value = "") => h("input", { type, placeholder: ph, maxlength: String(max), value });
      let kind = "boss";
      const ch = select(channels.map(c => [c.id, "#" + c.name]), channels[0] && channels[0].id);
      const keys = h("textarea", { placeholder: "Stardew Valley | AAAAA-BBBBB-CCCCC\nother: Signed poster", maxlength: "20000", autocomplete: "off", spellcheck: "false" });
      const title = inp("Optional", 80), hp = inp("50", 4, "number", "50"), name = inp("A random one if blank", 60), length = inp("1h, 6h, 1d", 20, "text", "1h");
      hp.min = "5"; hp.max = "5000";
      const when = select([["", "Right now"], ["1h", "A surprise within 1 hour"], ["6h", "A surprise within 6 hours"], ["1d", "A surprise within a day"], ["3d", "A surprise within 3 days"], ["raid", "When someone raids my stream"], ["sub", "On the next sub or gift sub"], ["bits", "When someone cheers 500+ bits"]], "");
      const where = select([["chat", "In the channel, with a Grab button"], ["town", "Hidden in the server's 3D Hometown"]], "chat");
      const bossBox = h("div", {}, h("p", { class: "muted", text: "Everyone attacks the boss together. Every hit is an entry and crits count triple. Beat it before time runs out and the prizes are drawn; if it escapes, your keys come back to you." }),
        h("div", { class: "row" }, field("Boss health (hits to beat it)", hp), field("Time to beat it", length), field("Boss name", name)));
      const crateBox = h("div", { hidden: true }, h("p", { class: "muted", text: "A crate drops and the first people to grab it win. No raffle and no waiting. One prize per person." }),
        h("div", { class: "row" }, field("When it drops", when), field("Where", where)));
      const tabs = [["boss", "👹 Boss fight"], ["crate", "🎁 Supply crate"]].map(([k, label]) => h("button", { type: "button", class: "tab small" + (k === kind ? " active" : ""), "aria-pressed": String(k === kind), text: label, onclick: e => {
        kind = k; bossBox.hidden = k !== "boss"; crateBox.hidden = k !== "crate"; go.textContent = k === "boss" ? "Start the fight" : "Drop the crate";
        for (const t of tabs) { const on = t === e.currentTarget; t.classList.toggle("active", on); t.setAttribute("aria-pressed", String(on)); }
      } }));
      const go = h("button", { class: "btn green", type: "button", text: "Start the fight", onclick: () => busy(go, async () => {
        const trig = ["raid", "sub", "bits"].includes(when.value);
        const r = await api("/api/giveaways/special", { kind, guild_id: guild.value, channel_id: ch.value, keys: keys.value, title: title.value, hp: hp.value, name: name.value, length: length.value, within: trig ? "" : when.value, trigger: trig ? when.value : "", where: where.value });
        keys.value = "";
        toast(kind === "boss" ? `The boss has spawned (#${r.id}).` : r.armed ? `Crate #${r.id} is armed. It drops when that happens on your stream.` : r.scheduled ? `Crate #${r.id} is loaded. It drops at a surprise moment.` : `Crate #${r.id} just dropped.`, "ok");
        load();
      }) });
      return h("details", { class: "panel" }, h("summary", {}, h("b", { text: "Boss fights and supply crates" }), h("span", { class: "muted small", text: "  Quick giveaways with a bit of chaos" })),
        h("div", { class: "chips" }, tabs), bossBox, crateBox, field("Prizes (one per line)", keys), h("div", { class: "row" }, field("Channel", ch), field("Title", title)), h("p"), go);
    }

    // Change who can enter a giveaway that is already running. Blank pickers keep what is set; "Remove all rules" wipes them.
    function rulesEditor(g, roles, into) {
      const req = roleMulti(roles), over = roleMulti(roles), bonus = roleMulti(roles);
      const mode = select([["any", "Any one of them"], ["all", "All of them"]], "any");
      const extra = h("input", { type: "number", min: "2", max: "10", placeholder: "Extra entries (2-10)" });
      const steam = h("input", { type: "checkbox" });
      const wish = h("input", { type: "text", maxlength: "100", placeholder: "Game to wishlist (type none to stop)", value: g.require_wishlist || "" });
      const rg = h("input", { type: "text", maxlength: "200", placeholder: "Regions allowed, e.g. US, EU (type worldwide to clear)", value: g.regions || "" });
      const rl = window.GwExtras.regionLinkInput(g.region_link || "");
      const save = h("button", { class: "btn blue small", type: "button", text: "Save rules" }), wipe = h("button", { class: "btn red small", type: "button", text: "Remove all rules" });
      const send = (b, extraBody, msg) => busy(b, async () => { await api("/api/giveaways/rules", { guild_id: guild.value, id: g.id, ...extraBody }); toast(msg, "ok"); into.replaceChildren(); });
      save.addEventListener("click", () => send(save, { wishlist: wish.value.trim() ? (/^(none|off)$/i.test(wish.value.trim()) ? "" : wish.value) : undefined, require_role_ids: req.value, require_all: mode.value === "all", override_role_ids: over.value, bonus_role_ids: bonus.value, bonus_entries: extra.value || undefined, regions: rg.value.trim() ? rg.value : undefined, region_link: rl.value.trim() !== (g.region_link || "") ? rl.value.trim() : undefined, steam_verified: steam.checked ? true : undefined }, "Rules updated. The giveaway message now shows them."));
      wipe.addEventListener("click", () => send(wipe, { clear: true }, "All rules removed."));
      into.replaceChildren(h("div", { class: "panel" }, h("h4", { text: `Rules for #${g.id} (only what you fill in is added)` }),
        field("Roles needed to enter", req), field("Entrants need", mode), field("Skip every rule with this role", over), field("Roles that get extra entries", bonus), field("Bonus entries", extra), field("Regions allowed", rg), h("p", { class: "muted small", text: window.GwExtras.regionHelp }), field("Region link (clear it to remove the button)", rl), h("p", { class: "muted small", text: window.GwExtras.regionLinkHelp }), field("Wishlist raffle", wish),
        h("label", { class: "check" }, steam, "Only Steam Verified members can enter"), h("div", { class: "row" }, save, wipe)));
    }

    // Run a finished giveaway again: same look and rules, new keys if you have them.
    function repostEditor(g, into) {
      const keys = h("textarea", { rows: "5", maxlength: "20000", autocomplete: "off", spellcheck: "false", placeholder: "New keys, one per line (Game Name: XXXXX-XXXXX). Leave empty to reuse any keys nobody got last time." });
      const len = h("input", { type: "text", maxlength: "20", placeholder: "Same length as last time (or 24h, 3d...)" });
      const go = h("button", { class: "btn blue small", type: "button", text: "Repost it" });
      go.addEventListener("click", () => busy(go, async () => {
        const r = await api("/api/giveaways/repost", { guild_id: guild.value, id: g.id, keys: keys.value, length: len.value.trim() });
        keys.value = "";
        toast(`Reposted as #${r.id}${r.carried ? `, reusing ${r.carried} old key${r.carried === 1 ? "" : "s"}` : ""}.${r.duplicates ? ` ${r.duplicates} duplicate key${r.duplicates === 1 ? " was" : "s were"} skipped.` : ""}`, "ok");
        into.replaceChildren(); load();
      }));
      into.replaceChildren(h("div", { class: "panel" }, h("h4", { text: `Repost #${g.id} ${g.title}` }),
        h("p", { class: "muted small", text: "It goes back up in the same channel with the same picture, rules and claim window. Keys are encrypted the moment you send them." }),
        field("Prize keys", keys), field("How long it runs", len), h("div", { class: "row" }, go)));
    }

    function giveawayTable(rows, roles = []) {
      const detail = h("div");
      const act = (text, cls, path, bodyExtra, done) => {
        const b = h("button", { class: "btn small " + cls, text });
        b.addEventListener("click", () => busy(b, async () => { const r = await api(path, { guild_id: guild.value, ...bodyExtra }); toast(done(r), "ok"); load(); }));
        return b;
      };
      const body = rows.map(g => {
        const details = h("button", { class: "btn gray small", text: "Details" });
        details.addEventListener("click", () => busy(details, () => showDetails(g, detail)));
        return h("tr", {}, h("td", { text: "#" + g.id }), h("td", {}, g.title, g.regions ? h("span", { class: "muted small", text: "  🌍 " + g.regions.split(",").join(", ") }) : null), h("td", { text: statusLabel[g.status] || g.status }), h("td", { class: "muted small", text: g.outcome || "" }),
          h("td", { class: "num live-entries", "data-gid": String(g.id), text: String(g.entries) }), h("td", { class: "num", text: `${g.redeemed}/${g.prizes}` }),
          h("td", { text: g.status === "active" ? new Date(g.ends_at).toLocaleString() : g.status === "scheduled" ? "Starts " + new Date(g.starts_at).toLocaleString() : "" }),
          h("td", { class: "actions" }, details,
            g.status === "active" && !g.is_global ? (() => { const r = h("button", { class: "btn gray small", type: "button", text: "Rules" }); r.addEventListener("click", () => rulesEditor(g, roles, detail)); return r; })() : null,
            g.status === "active" ? act("End now", "blue", "/api/giveaways/end", { id: g.id }, r => `Ended. ${r.winners} winner${r.winners === 1 ? "" : "s"} drawn.`) : null,
            g.status === "active" || g.status === "scheduled" ? act("Cancel", "red", "/api/giveaways/cancel", { id: g.id }, () => "Canceled. Unused keys were sent to you by DM.") : null,
            g.status === "ended" ? act("Draw for open prizes", "gray", "/api/giveaways/reroll", { id: g.id }, r => `Drew ${r.winners} new winner${r.winners === 1 ? "" : "s"}.`) : null,
            g.status === "ended" || g.status === "cancelled" ? (() => { const b = h("button", { class: "btn green small", type: "button", text: "🔁 Repost" }); b.addEventListener("click", () => repostEditor(g, detail)); return b; })() : null));
      });
      return h("div", { class: "panel" }, h("h3", { text: "Giveaways" }),
        rows.length ? h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["", "Title", "Status", "Prizes", "Entries", "Redeemed", "Ends", ""].map((c, i) => h("th", { class: i === 4 || i === 5 ? "num" : "", text: c })))), h("tbody", {}, body)))
          : h("div", { class: "empty", text: "No giveaways yet." }), detail);
    }

    async function showDetails(g, into) {
      const d = await api(`/api/giveaways/info?guild=${encodeURIComponent(guild.value)}&id=${g.id}`);
      const names = { assigned: "Waiting to claim", delivered: "Key sent", confirmed: "Redeemed", problem: "Reported a problem", available: "No winner", expired: "Expired", returned: "No winner (sent back to you)" };
      const rows = d.keys.map(k => {
        const key = h("input", { type: "text", placeholder: "New key", maxlength: "200", autocomplete: "off", spellcheck: "false" });
        const rep = h("button", { class: "btn gray small", text: "Replace key" });
        rep.addEventListener("click", () => busy(rep, async () => { await api("/api/giveaways/replace", { guild_id: guild.value, id: g.id, user_id: k.winner_id, key: key.value }); toast("Replaced. The winner was told to claim again.", "ok"); key.value = ""; showDetails(g, into); }));
        const reroll = h("button", { class: "btn red small", text: "Take away and redraw" });
        reroll.addEventListener("click", () => busy(reroll, async () => { await api("/api/giveaways/reroll", { guild_id: guild.value, id: g.id, user_id: k.winner_id }); toast("Drew a new winner.", "ok"); showDetails(g, into); }));
        const canEdit = k.winner_id && g.status !== "active" && !["confirmed", "expired"].includes(k.status);
        return h("tr", {}, h("td", { text: String(k.position) }), h("td", { text: k.label }), h("td", { text: k.winner_id ? "Winner ID " + k.winner_id : "–" }), h("td", { text: names[k.status] || k.status }),
          h("td", { class: "actions" }, canEdit ? [key, rep, reroll] : null));
      });
      into.replaceChildren(h("div", { class: "subpanel" }, h("h4", { text: `#${d.id} ${d.title}: ${d.entries} entries` }),
        h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["#", "Prize", "Winner", "Status", ""].map(c => h("th", { text: c })))), h("tbody", {}, rows))),
        h("p", { class: "muted small", text: "Prize keys are never shown here." })));
    }

    function setupPanel(channels, roles, settings, blocked = []) {
      const vouch = select([["", "A channel named #vouches"], ...channels.map(c => [c.id, "#" + c.name])], settings.vouch_channel_id || "");
      const mgr = select([["", "Only people with Manage Server"], ...roles.map(r => [r.id, r.name])], settings.manager_role_id || "");
      const gwCh = select([["", "The alert channel"], ...channels.map(c => [c.id, "#" + c.name])], settings.giveaway_channel_id || "");
      const save = h("button", { class: "btn gray", text: "Save", onclick: () => busy(save, async () => { await api("/api/giveaways/setup", { guild_id: guild.value, vouch_channel_id: vouch.value, giveaway_channel_id: gwCh.value, manager_role_id: mgr.value, win_cooldown_days: pauseIn.value, reveal: reveal.value }); toast("Saved.", "ok"); }) });
      const reveal = select([["instant", "Instant"], ["royale", "🪂 Battle royale: entrants get knocked out live until only the winners are left"]], settings.reveal || "instant");
      const pauseIn = h("input", { type: "number", min: "0", max: "365", value: String(settings.win_cooldown_days || 0), "aria-label": "Days a winner sits out" });
      const blockBox = h("div", { class: "muted small" });
      const idIn = h("input", { type: "text", placeholder: "Member's Discord ID", maxlength: "40", "aria-label": "Discord ID to block" });
      const drawBlocked = list => {
        blockBox.replaceChildren(...(list.length ? list.map(b => h("div", { class: "row" }, h("code", { text: b.discord_id }), h("button", { class: "chip-btn", type: "button", text: "Let back in", onclick: async () => { try { const r = await api("/api/giveaways/block", { guild_id: guild.value, user_id: b.discord_id, on: false }); drawBlocked(r.blocked); toast("They can enter again.", "ok"); } catch (e) { toast(e.message, "err"); } } }))) : [h("span", { text: "Nobody is blocked." })]));
      };
      drawBlocked(blocked);
      const blockBtn = h("button", { class: "btn gray", text: "Block", onclick: () => busy(blockBtn, async () => { const r = await api("/api/giveaways/block", { guild_id: guild.value, user_id: idIn.value, on: true }); drawBlocked(r.blocked); idIn.value = ""; toast(r.result === "already" ? "Already blocked." : "Blocked. Their open entries were removed.", "ok"); }) });
      return h("div", { class: "panel" }, h("h3", { text: "Server settings" }),
        h("div", { class: "row" }, field("Vouches channel (winners' confirmations are posted here)", vouch), field("Role that can run giveaways in Discord", mgr)),
        h("div", { class: "row" }, field("Giveaway channel (network-wide giveaways from the bot owner appear here)", gwCh), field("Days a winner sits out before entering again (0 = off)", pauseIn)), h("div", { class: "row" }, field("How winners are revealed", reveal)), h("p"), save,
        h("h4", { text: "Blocked members" }), h("p", { class: "muted small", text: "They can't enter any giveaway in this server, even with a bypass role." }),
        h("div", { class: "row" }, field("Add by Discord ID", idIn), blockBtn), blockBox);
    }

    guild.addEventListener("change", load);
    app.replaceChildren(pageHead("Run giveaways", "Give away game keys to your server. Winners claim with a button, and confirm when it worked."),
      ...(servers.length > 1 ? [h("div", { class: "panel" }, field("Server", guild))] : []), holder);
    load();
  }
  root.GiveawaysUI = { view };
})(window);
