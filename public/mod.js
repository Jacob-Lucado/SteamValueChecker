// The moderation page.
// app.js hands over its helpers (ctx) and calls ModUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, currentParam, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.bot !== false);
    const holder = h("div");
    app.replaceChildren(pageHead("Moderation", "Warn, time out, kick, ban, lock channels, set slowmode and clean up, with every action logged as a numbered case. The auto-moderator and raid guard work on their own. In Discord: /mod."), holder);
    if (!servers.length) { holder.replaceChildren(h("div", { class: "notice warn", text: "The bot is not in any of your servers yet. Add it from the Servers page." })); return; }
    const guild = serverPicker(servers, currentParam());
    const ACTIONS = [["warn", "Warn", "moderate"], ["timeout", "Time out", "moderate"], ["untimeout", "Lift a timeout", "moderate"], ["kick", "Kick", "kick"], ["ban", "Ban", "ban"], ["unban", "Unban", "ban"], ["purge", "Clear messages", "manageMessages"], ["note", "Add a staff note", "moderate"], ["slowmode", "Slowmode", "manageChannels"], ["lock", "Lock a channel", "manageChannels"], ["unlock", "Unlock a channel", "manageChannels"]];
    const ICON = { note: "📝", slowmode: "🐌", lock: "🔒", unlock: "🔓", automod: "🤖", raid: "🚨", warn: "⚠️", timeout: "🔇", untimeout: "🔈", kick: "👢", ban: "🔨", unban: "🕊️", purge: "🧹" };
    const LABEL = { note: "Staff note", slowmode: "Slowmode", lock: "Channel locked", unlock: "Channel unlocked", automod: "Auto-mod", raid: "Raid guard", warn: "Warning", timeout: "Timeout", untimeout: "Timeout lifted", kick: "Kick", ban: "Ban", unban: "Unban", purge: "Messages cleared" };
    const len = sec => { if (!sec) return ""; const d = Math.floor(sec / 86400), hr = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60); return [d && d + "d", hr && hr + "h", m && m + "m"].filter(Boolean).join(" ") || sec + "s"; };
    let filterUser = "", page = 1, d = null;
    const post = (path, body) => api(path, { guild_id: guild.value, ...body });
    const caseRow = c => h("li", { class: "case-row" },
      h("div", {}, h("b", { text: `#${c.case_no} ${ICON[c.action] ?? ""} ${LABEL[c.action] ?? c.action}${c.cleared ? " (cleared)" : ""}` }), " ",
        h("span", { class: "muted", text: `${c.user_name || c.user_id || ""}${c.duration_s ? " · " + len(c.duration_s) : ""} · ${new Date(c.created_at).toLocaleString()}${c.mod_name ? " · by " + c.mod_name : ""}` })),
      c.reason ? h("div", { class: "muted small", text: c.reason }) : null);
    /** Raid Shield: lockdown on a join flood, the nuke guard and daily snapshots, with a restore list. */
    function shieldPanel() {
      const box = h("div", { class: "panel shield" }, h("h3", { text: "🛡️ Raid Shield" }), h("p", { class: "muted", text: "Loading…" }));
      const draw = async () => {
        let st;
        try { st = await api("/api/mod/shield?guild=" + encodeURIComponent(guild.value)); } catch (e) { box.replaceChildren(h("h3", { text: "🛡️ Raid Shield" }), h("div", { class: "notice warn", text: e.message })); return; }
        const s = st.settings, ro = !st.canEdit;
        const num = (v, min, max) => h("input", { type: "number", min: String(min), max: String(max), value: String(v), class: "narrow", disabled: ro });
        const chk = v => h("input", { type: "checkbox", checked: v, disabled: ro });
        const lOn = chk(s.lockdown.on), lJ = num(s.lockdown.joins, 4, 100), lS = num(s.lockdown.seconds, 5, 300), lH = num(s.lockdown.hours, 1, 24);
        const nOn = chk(s.nuke.on), nL = num(s.nuke.limit, 2, 20), nS = num(s.nuke.seconds, 10, 600), nA = select([["strip", "Remove their roles"], ["alert", "Only alert"]], s.nuke.action);
        const trusted = h("input", { type: "text", value: s.nuke.trusted.join(", "), placeholder: "User IDs the guard never touches (optional)", disabled: ro });
        const sOn = chk(s.snapshots.on);
        nA.disabled = ro;
        const save = h("button", { class: "btn blue", type: "button", text: "Save Raid Shield", hidden: ro });
        save.addEventListener("click", () => busy(save, async () => {
          await post("/api/mod/shield", { settings: { lockdown: { on: lOn.checked, joins: lJ.value, seconds: lS.value, hours: lH.value }, nuke: { on: nOn.checked, limit: nL.value, seconds: nS.value, action: nA.value, trusted: trusted.value }, snapshots: { on: sOn.checked } } });
          toast("Raid Shield saved.", "ok"); draw();
        }));
        const act = (label, action, cls, msg) => { const b = h("button", { class: "btn small " + cls, type: "button", text: label, hidden: ro }); b.addEventListener("click", () => busy(b, async () => { const r = await post("/api/mod/shield/action", { action }); toast(typeof msg === "function" ? msg(r) : msg, "ok"); draw(); })); return b; };
        const lockBtns = st.lockedUntil ? [h("span", { class: "chip warn", text: "Locked until " + new Date(st.lockedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) }), act("Lift lockdown", "lift", "green", "Lockdown lifted.")] : [act("Lock down now", "lockdown", "red", "Locked down. Invites and DMs are paused.")];
        const restoreBox = h("div", { class: "shield-restore" });
        const showMissing = async () => {
          restoreBox.replaceChildren(h("p", { class: "muted small", text: "Comparing with the latest snapshot…" }));
          try {
            const m = await api("/api/mod/shield/missing?guild=" + encodeURIComponent(guild.value));
            if (!m.snapshot) { restoreBox.replaceChildren(h("p", { class: "muted small", text: "No snapshot yet." })); return; }
            const items = [...m.roles.map(r => ({ ...r, kind: "Role" })), ...m.channels.map(c => ({ ...c, kind: c.type === 4 ? "Category" : c.type === 2 ? "Voice channel" : "Channel" }))];
            if (!items.length) { restoreBox.replaceChildren(h("p", { class: "muted small", text: `✅ Nothing is missing since the snapshot of ${new Date(m.snapshot.taken_at).toLocaleString()}.` })); return; }
            const boxes = items.map(x => ({ x, c: h("input", { type: "checkbox", checked: true }) }));
            const go = h("button", { class: "btn blue small", type: "button", text: "Restore the ticked ones", hidden: ro });
            go.addEventListener("click", () => busy(go, async () => { const r = await post("/api/mod/shield/restore", { snapshot: m.snapshot.id, ids: boxes.filter(b => b.c.checked).map(b => b.x.id) }); toast(`Restored ${r.roles} roles and ${r.channels} channels.`, "ok"); showMissing(); draw(); }));
            restoreBox.replaceChildren(h("p", { class: "small", text: `Missing since ${new Date(m.snapshot.taken_at).toLocaleString()}:` }),
              ...boxes.map(({ x, c }) => h("label", { class: "check" }, c, ` ${x.kind}: ${x.kind === "Role" ? "@" : x.kind === "Category" ? "" : "#"}${x.name}${x.parent ? " (in " + x.parent + ")" : ""}`)), go);
          } catch (e) { restoreBox.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
        };
        const check = h("button", { class: "btn gray small", type: "button", text: "What's missing?" });
        check.addEventListener("click", showMissing);
        const ICON = { lockdown: "🔒", lift: "🔓", nuke: "🚨", restore: "♻️", error: "⚠️" };
        box.replaceChildren(h("h3", { text: "🛡️ Raid Shield" }),
          h("p", { class: "muted small", text: "Steps in when a server is under attack: pauses invites during a join flood, takes the roles off anyone mass-deleting or mass-banning, and keeps daily copies of your roles and channels so deleted ones can come back with their permissions." }),
          st.logChannel ? null : h("div", { class: "notice warn", text: "Pick a mod log channel below so Raid Shield has somewhere to post alerts. The server owner also gets a DM." }),
          h("div", { class: "shield-grid" },
            h("div", { class: "shield-card" }, h("label", { class: "check" }, lOn, h("b", { text: " Lockdown on a join flood" })), h("div", { class: "row" }, h("span", { text: "When" }), lJ, h("span", { text: "people join within" }), lS, h("span", { text: "seconds, pause invites and DMs for" }), lH, h("span", { text: "hours." })), h("div", { class: "row" }, ...lockBtns)),
            h("div", { class: "shield-card" }, h("label", { class: "check" }, nOn, h("b", { text: " Nuke guard" })), h("div", { class: "row" }, h("span", { text: "If someone deletes channels or roles, bans or kicks" }), nL, h("span", { text: "times within" }), nS, h("span", { text: "seconds:" }), nA), trusted, h("p", { class: "muted small", text: "The owner and the bot are always trusted. My role has to sit above theirs to take their roles away." })),
            h("div", { class: "shield-card" }, h("label", { class: "check" }, sOn, h("b", { text: " Daily snapshots" })), h("p", { class: "muted small", text: st.snapshots.length ? `${st.snapshots.length} kept · latest ${new Date(st.snapshots[0].taken_at).toLocaleString()}` : "No snapshots yet." }),
              h("div", { class: "row" }, act("Take one now", "snapshot", "gray", r => `Saved ${r.roles} roles and ${r.channels} channels.`), check), restoreBox)),
          save,
          st.incidents.length ? h("div", {}, h("h4", { text: "Recent activity" }), h("ul", { class: "plain small" }, st.incidents.map(x => h("li", {}, `${ICON[x.kind] ?? "•"} ${new Date(x.at).toLocaleString()} · ${x.detail.replace(/<@(\d+)>/g, "user $1")}`)))) : null);
      };
      draw();
      return box;
    }
    async function load() {
      holder.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      try {
        d = await api("/api/mod?guild=" + encodeURIComponent(guild.value));
      } catch (e) { holder.replaceChildren(servers.length > 1 ? h("div", { class: "panel" }, field("Server", guild)) : null, h("div", { class: "notice warn", text: e.message }), shieldPanel()); return; }
      const allowed = ACTIONS.filter(a => d.perms.includes(a[2]));
      const act = select(allowed.map(a => [a[0], a[1]]), allowed[0]?.[0]);
      const user = h("input", { type: "text", placeholder: "User ID or @mention", maxlength: "40" });
      const reason = h("input", { type: "text", maxlength: "400", placeholder: "Why (shown in the log and sent to them)" });
      const dur = h("input", { type: "text", maxlength: "10", placeholder: "10m, 2h, 3d" });
      const days = select([["0", "Keep their messages"], ["1", "Delete the last day"], ["3", "Delete 3 days"], ["7", "Delete 7 days"]], "0");
      const chan = select(d.channels.map(c => [c.id, "#" + c.name]), d.channels[0]?.id);
      const amount = h("input", { type: "number", min: "1", max: "100", value: "10" });
      const rows = { user: field("Person", user), reason: field("Reason", reason), duration: field("Length", dur), days: field("Their recent messages", days), channel: field("Channel", chan), amount: field("How many (1 to 100)", amount) };
      const showFor = () => {
        const a = act.value;
        const chanActs = ["purge", "slowmode", "lock", "unlock"];
        const on = { user: !["slowmode", "lock", "unlock"].includes(a), reason: a !== "purge", duration: ["timeout", "slowmode", "ban"].includes(a), days: a === "ban", channel: chanActs.includes(a), amount: a === "purge" };
        for (const k of Object.keys(rows)) rows[k].hidden = !on[k];
        user.placeholder = a === "purge" ? "Only this person's messages (optional)" : a === "unban" ? "The banned person's user ID" : "User ID or @mention";
        reason.placeholder = a === "note" ? "The note (only staff see it)" : "Why (shown in the log and sent to them)";
        dur.placeholder = a === "ban" ? "Empty = permanent, or 12h, 7d, 30d (lifts itself)" : a === "slowmode" ? "5s, 30s, 2m, 1h or off" : "10m, 2h, 3d";
      };
      act.addEventListener("change", showFor); showFor();
      const go = h("button", { class: "btn red", text: "Do it" });
      go.addEventListener("click", () => busy(go, async () => {
        const a = act.value;
        if (["kick", "ban"].includes(a) && !confirm(`${a === "ban" ? "Ban" : "Kick"} this person?`)) return;
        const r = await post("/api/mod/action", { action: a, user: user.value, reason: reason.value, duration: dur.value, delete_days: Number(days.value), channel_id: chan.value, amount: Number(amount.value) });
        toast(r.summary || `Done: case #${r.case.case_no}.`, "ok"); reason.value = ""; await load();
      }));
      const actionPanel = allowed.length ? h("div", { class: "panel" }, h("h3", { text: "Take an action" }), field("Action", act), rows.user, rows.reason, rows.duration, rows.days, rows.channel, rows.amount,
        h("p", { class: "muted small", text: "Find a person's ID in Discord: turn on Developer Mode in Settings, Advanced, then right-click them and choose Copy User ID. You cannot act on yourself, the owner, the bot or anyone above you." }), h("div", { class: "row" }, go))
        : h("div", { class: "notice warn", text: "You can read the log here, but none of the moderation permissions (Moderate Members, Kick, Ban, Manage Messages) is yours in this server." });
      const logSel = select([["", "No mod log"], ...d.channels.map(c => [c.id, "#" + c.name])], d.logChannel ?? "");
      const logSave = h("button", { class: "btn blue", text: "Save" });
      logSave.addEventListener("click", () => busy(logSave, async () => { await post("/api/mod/log", { channel_id: logSel.value }); toast("Mod log saved.", "ok"); }));
      const logPanel = d.perms.includes("manageGuild") ? h("div", { class: "panel" }, h("h3", { text: "Moderator log" }), field("Where every action is posted", logSel), h("div", { class: "row" }, logSave),
        h("p", { class: "muted small", text: "A new server gets a private #mod-log for this. Joins and leaves go to #member-log." })) : null;
      const counts = Object.entries(d.counts);
      const stats = h("div", { class: "grid four" }, ...["warn", "timeout", "kick", "ban"].map(k => h("div", { class: "tile" }, h("div", { class: "k", text: LABEL[k] + "s" }), h("div", { class: "v", text: String(d.counts[k] ?? 0) }))));

      // ---- auto-moderator and raid guard ----
      const autoPanel = h("div", { class: "panel" }, h("h3", { text: "Auto-moderator" }), h("p", { class: "muted", text: "Loading…" }));
      (async () => {
        let a;
        try { a = await api("/api/mod/automod?guild=" + encodeURIComponent(guild.value)); } catch (e) { autoPanel.replaceChildren(h("h3", { text: "Auto-moderator" }), h("div", { class: "notice warn", text: e.message })); return; }
        const S = JSON.parse(JSON.stringify(a.settings)), edit = a.canEdit;
        const chk = (label, get, set, hint) => { const i = h("input", { type: "checkbox" }); i.checked = Boolean(get()); i.disabled = !edit; i.addEventListener("change", () => set(i.checked)); return h("label", { class: "check" }, i, " ", label, hint ? h("span", { class: "muted small", text: "  " + hint }) : null); };
        const num = (get, set, min, max, w) => { const i = h("input", { type: "number", min: String(min), max: String(max), value: String(get()) }); if (w) { i.style.setProperty("width", w); i.style.setProperty("flex", "none"); } i.disabled = !edit; i.addEventListener("input", () => set(Number(i.value))); return i; };
        const txt = (get, set, ph, rowsN) => { const i = rowsN ? h("textarea", { rows: String(rowsN), placeholder: ph }) : h("input", { type: "text", placeholder: ph }); i.value = get(); i.disabled = !edit; i.addEventListener("input", () => set(i.value)); return i; };
        const multi = (items, chosen, label) => { const wrap = h("div", { class: "picks" }); for (const it of items) { const b = h("button", { type: "button", class: "pick" + (chosen.includes(it.id) ? " on" : ""), text: label(it), disabled: !edit }); b.addEventListener("click", () => { const i = chosen.indexOf(it.id); if (i < 0) chosen.push(it.id); else chosen.splice(i, 1); b.classList.toggle("on", i < 0); }); wrap.append(b); } return wrap; };
        const R = S.rules, list = v => (v || []).join("\n");
        const rule = (key, title, hint, body) => h("div", { class: "rule" }, chk(title, () => R[key].on, v => { R[key].on = v; }, hint), body ? h("div", { class: "rule-body" }, body) : null);
        const exch = multi(a.channels.map(c => ({ id: c.id, name: "#" + c.name })), S.exemptChannels, c => c.name), exro = multi(a.roles, S.exemptRoles, r => r.name);
        const save = h("button", { class: "btn blue", text: "Save auto-moderator" });
        save.addEventListener("click", () => busy(save, async () => {
          const r = await post("/api/mod/automod", { settings: S }); toast("Auto-moderator saved.", "ok");
        }));
        autoPanel.replaceChildren(
          h("h3", { text: "Auto-moderator" }),
          h("p", { class: "muted small", text: "Watches messages and deletes the ones that break a rule, then logs a case. Staff, exempt roles and exempt channels are never touched. Needs the bot to have Manage Messages, and Moderate Members for timeouts." }),
          edit ? null : h("div", { class: "notice warn", text: "You can see these settings, but only someone with Manage Server can change them." }),
          h("h4", { text: "Scam guard" }),
          h("p", { class: "muted small", text: "Catches the posts scam accounts paste into every channel, like stolen cards for sale, cash-out schemes and \"DM me to buy\". It's on by default and works even when the rest of the auto-moderator is off. Needs Ban Members (or Kick Members) for the account to be removed." }),
          h("p", { class: "muted small", text: a.caught && a.caught.n ? `Stopped ${a.caught.n} scam post${a.caught.n === 1 ? "" : "s"} here so far, most recently on ${new Date(a.caught.at).toLocaleDateString()}.` : "Hasn't had to stop anything here yet." }),
          a.caught && a.caught.recent && a.caught.recent.length ? h("details", { class: "muted small" }, h("summary", { text: `Last ${a.caught.recent.length} caught` }),
            h("ul", { class: "plain" }, a.caught.recent.map(c => h("li", {}, h("b", { text: new Date(c.at).toLocaleString() }), ` · user ${c.user} · ${c.action === "ban" ? "banned" : c.action === "kick" ? "kicked" : "message removed"} · ${c.what}`, h("div", { class: "code-excerpt", text: c.text }), a.canEdit && c.action !== "delete" ? (() => { const b = h("button", { class: "btn gray small", type: "button", text: c.action === "ban" ? "Wrong call: unban" : "Wrong call: forgive" }); b.addEventListener("click", () => busy(b, async () => { await post("/api/mod/scam/forgive", { guild_id: guild.value, user_id: c.user }); b.closest("li").remove(); toast("Done. They won't be removed again on rejoin here."); })); return b; })() : "")))) : "",
          chk("Scam guard on", () => S.scam.on, v => { S.scam.on = v; }),
          chk("Fake link guard on", () => S.phish.on, v => { S.phish.on = v; }, "look-alike Steam and Discord addresses and \"free Nitro\" pages; same action as below"),
          h("div", { class: "row" }, "When it catches one, ", (() => { const sel = select([["ban", "delete the message and ban the account (and its last day of messages)"], ["kick", "delete the message and kick the account"], ["delete", "only delete the message"]], S.scam.action); sel.disabled = !edit; sel.addEventListener("change", () => { S.scam.action = sel.value; }); return sel; })()),
          (() => {
            const box = h("textarea", { rows: "3", placeholder: "Paste a message here to see what the guards would do with it. Nothing is deleted or banned." }), out = h("div", { class: "muted small" });
            const go = h("button", { class: "btn gray small", type: "button", text: "Try it" });
            go.addEventListener("click", () => busy(go, async () => {
              if (!box.value.trim()) { out.textContent = "Paste a message first."; return; }
              const r = await post("/api/mod/automod/test", { guild_id: guild.value, text: box.value });
              out.textContent = r.verdict ? `Would be caught by: ${r.label}.` + (r.hits.length ? ` Matched: ${r.hits.join(", ")}.` : "") + (r.links.length ? ` Fake link: ${r.links[0]}` : "") : `Would be left alone (scam score ${r.score}).` + (!r.scamOn ? " The scam guard is off." : "");
            }));
            return h("div", {}, h("p", { class: "muted small", text: "Try a message" }), box, h("div", { class: "row" }, go), out);
          })(),
          h("h4", { text: "Rules" }),
          chk("Auto-moderator on", () => S.on, v => { S.on = v; }),
          rule("spam", "Message spam", "too many messages too fast", h("div", { class: "row" }, "More than ", num(() => R.spam.count, v => { R.spam.count = v; }, 3, 20, "5em"), " messages in ", num(() => R.spam.seconds, v => { R.spam.seconds = v; }, 2, 60, "5em"), " seconds")),
          rule("mentions", "Mass mentions", "pinging lots of people at once", h("div", { class: "row" }, "More than ", num(() => R.mentions.max, v => { R.mentions.max = v; }, 2, 30, "5em"), " mentions in one message")),
          rule("invites", "Discord invite links", "advertising other servers"),
          rule("links", "Links", "any link not on your allow-list", h("div", {}, h("p", { class: "muted small", text: "Allowed sites, one per line (youtube.com also allows its subdomains)" }), txt(() => list(R.links.allow), v => { R.links.allow = v.split(/[\n,]+/); }, "youtube.com\nsteampowered.com", 3))),
          rule("words", "Blocked words", "whole words only", h("div", {}, h("p", { class: "muted small", text: "One per line" }), txt(() => list(R.words.list), v => { R.words.list = v.split(/[\n,]+/); }, "a word\nanother", 4))),
          rule("caps", "SHOUTING", "mostly capital letters", h("div", { class: "row" }, "At least ", num(() => R.caps.percent, v => { R.caps.percent = v; }, 40, 100, "5em"), "% capitals in messages over ", num(() => R.caps.minLength, v => { R.caps.minLength = v; }, 8, 200, "5em"), " letters")),
          rule("crosspost", "Same message in several channels", "the classic scam and ad pattern", h("div", { class: "row" }, "The same text in ", num(() => R.crosspost.channels, v => { R.crosspost.channels = v; }, 2, 10, "5em"), " different channels within ", num(() => R.crosspost.seconds, v => { R.crosspost.seconds = v; }, 10, 600, "5em"), " seconds")),
          rule("everyone", "@everyone and @here", "from anyone who isn't staff"),
          rule("emoji", "Too many emoji", "", h("div", { class: "row" }, "More than ", num(() => R.emoji.max, v => { R.emoji.max = v; }, 3, 100, "5em"), " emoji in one message")),
          rule("lines", "Wall of lines", "", h("div", { class: "row" }, "More than ", num(() => R.lines.max, v => { R.lines.max = v; }, 4, 100, "5em"), " lines in one message")),
          rule("files", "Risky file types", "programs and scripts people could run by mistake", h("div", {}, h("p", { class: "muted small", text: "File endings to block, one per line" }), txt(() => list(R.files.list), v => { R.files.list = v.split(/[\n,]+/); }, "exe\nscr\nbat", 4))),
          rule("newlinks", "Links from brand-new members", "stops drive-by link drops", h("div", { class: "row" }, "Links from people who joined less than ", num(() => R.newlinks.minutes, v => { R.newlinks.minutes = v; }, 1, 1440, "5em"), " minutes ago")),
          h("h4", { text: "When a rule is broken" }),
          h("p", { class: "muted small", text: "The message is always deleted. You can also:" }),
          chk("Warn them (a case is logged and they get a private message)", () => S.action.warn, v => { S.action.warn = v; }),
          h("div", { class: "row" }, "Or time them out for ", num(() => S.action.timeoutMinutes, v => { S.action.timeoutMinutes = v; }, 0, 40320, "6em"), " minutes (0 = no timeout)"),
          h("h4", { text: "Escalation" }),
          h("div", { class: "row" }, "After ", num(() => S.escalate.warns, v => { S.escalate.warns = v; }, 0, 20, "5em"), " active warnings (0 = never), ", (() => { const sel = select([["timeout", "time them out"], ["kick", "kick them"], ["ban", "ban them"]], S.escalate.action); sel.disabled = !edit; sel.addEventListener("change", () => { S.escalate.action = sel.value; }); return sel; })(), " for ", num(() => S.escalate.minutes, v => { S.escalate.minutes = v; }, 1, 40320, "6em"), " minutes (timeouts only)"),
          h("h4", { text: "Never touch" }),
          h("p", { class: "muted small", text: "Channels" }), exch.children.length ? exch : h("p", { class: "muted small", text: "No channels to list." }),
          h("p", { class: "muted small", text: "Roles" }), exro.children.length ? exro : h("p", { class: "muted small", text: "No roles to list." }),
          h("h4", { text: "Raid guard" }),
          chk("Raid guard on", () => S.raid.on, v => { S.raid.on = v; }, "reacts to a flood of new accounts"),
          h("div", { class: "row" }, "If ", num(() => S.raid.joins, v => { S.raid.joins = v; }, 3, 50, "5em"), " people join within ", num(() => S.raid.seconds, v => { S.raid.seconds = v; }, 5, 300, "5em"), " seconds, ", (() => { const sel = select([["timeout", "time out"], ["kick", "kick"]], S.raid.action); sel.disabled = !edit; sel.addEventListener("change", () => { S.raid.action = sel.value; }); return sel; })(), " every newcomer for the next 10 minutes (timeouts last ", num(() => S.raid.minutes, v => { S.raid.minutes = v; }, 1, 40320, "6em"), " minutes)"),
          h("div", { class: "row" }, "Also act on accounts younger than ", num(() => S.raid.minAccountDays, v => { S.raid.minAccountDays = v; }, 0, 365, "5em"), " days (0 = off)"),
          edit ? h("div", { class: "row" }, save) : null
        );
      })();
      // ---- appeals, warning expiry and moderator activity ----
      const teamPanel = h("div", { class: "panel" }, h("h3", { text: "Appeals and team" }), h("p", { class: "muted", text: "Loading…" }));
      (async () => {
        const canBan = d.perms.includes("ban"), canSet = d.perms.includes("manageGuild");
        const [st, ap] = await Promise.all([api("/api/mod/stats?guild=" + encodeURIComponent(guild.value)).catch(() => null), canBan ? api("/api/mod/appeals?guild=" + encodeURIComponent(guild.value)).catch(() => null) : null]);
        const parts = [h("h3", { text: "Appeals and team" })];
        if (ap) {
          const wd = h("input", { type: "number", min: "0", max: "365", value: String(ap.warnDays), class: "narrow" }), on = h("input", { type: "checkbox", checked: ap.appealsOn });
          const save = h("button", { class: "btn blue small", text: "Save" });
          save.addEventListener("click", () => busy(save, async () => { await post("/api/mod/settings", { warn_days: Number(wd.value), appeals_on: on.checked }); toast("Saved.", "ok"); }));
          if (canSet) parts.push(h("label", { class: "check" }, on, " Let banned people appeal on the website (permanent bans tell them where)"), h("div", { class: "row" }, "Warnings stop counting after ", wd, " days (0 = never) ", save));
          parts.push(h("h4", { text: `Open appeals (${ap.appeals.length})` }));
          parts.push(ap.appeals.length ? h("ul", { class: "plain" }, ap.appeals.map(a => {
            const note = h("input", { type: "text", maxlength: "300", placeholder: "Message back (optional)" }), yes = h("button", { class: "btn blue small", text: "Accept and unban" }), no = h("button", { class: "btn gray small", text: "Deny" });
            const decide = accept => busy(accept ? yes : no, async () => { await post("/api/mod/appeals/decide", { id: a.id, accept, note: note.value }); toast(accept ? "Appeal accepted, they are unbanned." : "Appeal denied.", "ok"); load(); });
            yes.addEventListener("click", () => decide(true)); no.addEventListener("click", () => decide(false));
            return h("li", {}, h("b", { text: `#${a.id} ${a.name || a.user_id}` }), h("span", { class: "muted small", text: ` · ${new Date(a.created_at).toLocaleString()}${a.verified === 0 ? " · sent from the public page, not signed in" : ""}` }), h("div", { text: a.text }), a.contact ? h("div", { class: "muted small", text: "Contact: " + a.contact }) : "", h("div", { class: "row" }, note, yes, no));
          })) : h("p", { class: "muted small", text: "Nothing waiting." }));
          if (ap.tempBans.length) parts.push(h("h4", { text: "Temporary bans" }), h("ul", { class: "plain" }, ap.tempBans.map(t => h("li", {}, `${t.user_id} · lifts ${new Date(t.lift_at).toLocaleString()}`))));
        }
        if (st) { parts.push(h("h4", { text: "Moderator activity, last 30 days" }), st.stats.length ? h("ul", { class: "plain" }, st.stats.map(r => h("li", {}, h("b", { text: r.name || r.mod_id }), " · " + r.total + " (" + Object.entries(r.actions).map(([k, n]) => n + " " + (LABEL[k] || k).toLowerCase()).join(", ") + ")"))) : h("p", { class: "muted small", text: "No actions yet." })); }
        teamPanel.replaceChildren(...parts);
      })();
      const list = h("div"), pager = h("div", { class: "row" });
      const fUser = h("input", { type: "text", placeholder: "Filter by user ID or @mention", maxlength: "40" }); fUser.value = filterUser;
      const fBtn = h("button", { class: "btn gray", text: "Filter" });
      const clearBtn = h("button", { class: "btn gray", text: "Clear this person's warnings", hidden: true });
      async function loadCases() {
        try {
          const r = await api("/api/mod/cases?guild=" + encodeURIComponent(guild.value) + "&page=" + page + (filterUser ? "&user=" + encodeURIComponent(filterUser) : ""));
          list.replaceChildren(r.cases.length ? h("ul", { class: "plain" }, r.cases.map(caseRow)) : h("p", { class: "muted", text: "No cases yet." }));
          const prev = h("button", { class: "btn gray", text: "Previous", disabled: r.page <= 1 }), next = h("button", { class: "btn gray", text: "Next", disabled: r.page >= r.pages });
          prev.addEventListener("click", () => { page = r.page - 1; loadCases(); }); next.addEventListener("click", () => { page = r.page + 1; loadCases(); });
          pager.replaceChildren(prev, h("span", { class: "muted", text: `Page ${r.page} of ${r.pages} · ${r.total} case${r.total === 1 ? "" : "s"}${filterUser ? ` · ${r.warnings} active warning${r.warnings === 1 ? "" : "s"}` : ""}` }), next);
          clearBtn.hidden = !filterUser || !r.warnings;
        } catch (e) { list.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
      }
      fBtn.addEventListener("click", () => { filterUser = fUser.value.trim(); page = 1; loadCases(); });
      clearBtn.addEventListener("click", () => busy(clearBtn, async () => { const r = await post("/api/mod/clearwarns", { user: filterUser }); toast(`Cleared ${r.cleared} warning${r.cleared === 1 ? "" : "s"}.`, "ok"); loadCases(); }));
      const casesPanel = h("div", { class: "panel" }, h("h3", { text: "Cases" }), h("div", { class: "row" }, fUser, fBtn, clearBtn), list, pager);
      holder.replaceChildren(...[servers.length > 1 ? h("div", { class: "panel" }, field("Server", guild)) : null, stats, actionPanel, shieldPanel(), teamPanel, autoPanel, logPanel, casesPanel].filter(Boolean));
      loadCases();
    }
    guild.addEventListener("change", () => { page = 1; filterUser = ""; load(); });
    load();
  }
  root.ModUI = { view };
})(window);
