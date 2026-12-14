// A page of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls AlertsUI.view(ctx).
(function (root) {
  "use strict";
  function view(ctx) {
    const { PLAYTEST_SOURCES, api, app, busy, field, h, muteToggles, pageHead, samplePanel, select, state, toast } = ctx;
    const s = state.me.settings;
    const dm = h("input", { type: "radio", name: "delivery", value: "dm", checked: s.delivery === "dm" });
    const ch = h("input", { type: "radio", name: "delivery", value: "channel", checked: s.delivery === "channel" });
    const paused = h("input", { type: "checkbox", checked: s.paused });
    const region = select(state.cfg.regions.map(r => [r.value, r.name]), s.region);
    const stores = select([["major", "Major stores only (recommended)"], ["all", "All tracked stores, including key sites"]], s.stores);
    const withChannel = state.me.servers.filter(g => g.alertChannel);
    const server = select([["", "None"], ...state.me.servers.map(g => [g.id, g.name + (g.alertChannel ? "" : " (no alert channel)")])],
      s.guild_id || (withChannel.length === 1 ? withChannel[0].id : ""));
    const myTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } })();
    const qs = h("input", { type: "time", value: s.quiet_start || "" });
    const qe = h("input", { type: "time", value: s.quiet_end || "" });
    const tz = h("input", { type: "text", value: s.tz && s.tz !== "UTC" ? s.tz : myTz, maxlength: "60" });
    const minDisc = h("input", { type: "number", min: "0", max: "90", step: "5", value: String(s.min_discount || 0), class: "short-num", "aria-label": "Minimum discount percent" });
    const maxPrice = h("input", { type: "number", min: "0", max: "1000", step: "1", value: String(s.max_price || 0), class: "short-num", "aria-label": "Highest price worth an alert" });
    const lowsOnly = h("input", { type: "checkbox", checked: Boolean(s.lows_only) });
    // Shows what the filters above would do to the wishlist right now, as they are changed (nothing is saved until Save).
    const previewLine = h("p", { class: "muted small", "aria-live": "polite", text: "" });
    let previewTimer = null, previewSeq = 0;
    const refreshPreview = () => {
      clearTimeout(previewTimer);
      previewTimer = setTimeout(async () => {
        const seq = ++previewSeq;
        try {
          const q = new URLSearchParams({ min_discount: String(Number(minDisc.value || 0)), max_price: String(Number(maxPrice.value || 0)), lows_only: lowsOnly.checked ? "1" : "0" });
          const d = await api("/api/alerts/preview?" + q);
          if (seq !== previewSeq) return;
          if (!d.total) { previewLine.textContent = ""; return; }
          const diff = d.preview - d.now;
          previewLine.textContent = `With these filters, ${d.preview} of your ${d.total} wishlist games would alert right now` + (diff ? ` (${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than with your saved filters${d.lets.length ? ": " + d.lets.slice(0, 3).join(", ") : d.holds.length ? ": " + d.holds.slice(0, 3).join(", ") : ""}).` : ".");
        } catch { previewLine.textContent = ""; }
      }, 450);
    };
    for (const el of [minDisc, maxPrice]) el.addEventListener("input", refreshPreview);
    lowsOnly.addEventListener("change", refreshPreview);
    const digest = h("input", { type: "checkbox", checked: s.digest });
    const digestDay = select(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => [String(i), d]), String(s.digest_day));
    const bundles = h("input", { type: "checkbox", checked: s.bundles });
    const share = h("input", { type: "checkbox", checked: s.share });
    const free = h("input", { type: "checkbox", checked: s.free });
    const freeDlc = h("input", { type: "checkbox", checked: s.free_dlc !== false });
    const dlcOn = h("input", { type: "checkbox", checked: Boolean(s.dlc) });
    const refundOn = h("input", { type: "checkbox", checked: Boolean(s.refund) });
    const playSel = select([["0", "Off"], ["1", "Only games on my wishlist"], ["2", "Every playtest and demo found"]], String(s.playtest ?? 0));
    const skipOn = new Set(s.playtest_skip || []);
    const skipBoxes = PLAYTEST_SOURCES.map(([id, label]) => { const cb = h("input", { type: "checkbox", checked: skipOn.has(id) }); cb.dataset.src = id; return h("label", { class: "check" }, cb, " " + label); });
    const skipField = h("div", { class: "field" }, h("label", { text: "Don't include listings from" }), h("div", { class: "stack" }, ...skipBoxes), h("p", { class: "muted small", text: "Tick a site and its playtests and demos are left out of your alerts. Steam announcements aren't affected." }));
    const skipList = () => skipBoxes.map(l => l.firstChild).filter(cb => cb.checked).map(cb => cb.dataset.src);
    const achvOn = h("input", { type: "checkbox", checked: Boolean(s.achv) });
    const nudgeOn = h("input", { type: "checkbox", checked: Boolean(s.nudge) });
    const smartOn = h("input", { type: "checkbox", checked: Boolean(s.smart) });
    const nowOn = h("input", { type: "checkbox", checked: Boolean(s.nowplaying) });
    const yearOn = h("input", { type: "checkbox", checked: Boolean(s.yearly) });
    const milesOn = h("input", { type: "checkbox", checked: Boolean(s.milestones) });
    const newsMode = select([["0", "Off"], ["1", "Patch notes only"], ["2", "Every announcement"]], String(s.news ?? 0));
    /** Game code and giveaway news alerts: the rows go into "What to tell me about" and are saved with everything else. */
    function codeAlertRows() {
      const box = h("div", {}, h("p", { class: "muted small", text: "Loading game code options…" }));
      let collect = async () => {};
      api("/api/alerts/codes").then(d => {
        const codes = h("input", { type: "checkbox", checked: d.codes }), promos = h("input", { type: "checkbox", checked: d.promos }), owned = h("input", { type: "checkbox", checked: Boolean(d.ownedOnly) });
        const picked = new Set(d.families.filter(f => !d.games.length || f.games.some(k => d.games.includes(k))).map(f => f.key));
        const boxes = d.families.map(x => { const c = h("input", { type: "checkbox", checked: picked.has(x.key) }); c.addEventListener("change", () => { c.checked ? picked.add(x.key) : picked.delete(x.key); }); return h("label", { class: "check" }, c, " ", x.title); });
        collect = async () => {
          if (codes.checked && !picked.size) throw new Error("Keep at least one game ticked, or turn game code alerts off.");
          await api("/api/alerts/codes", { codes: codes.checked, promos: promos.checked, ownedOnly: owned.checked, games: picked.size ? [...picked] : d.families.map(x => x.key) });
        };
        box.replaceChildren(
          h("label", { class: "check" }, codes, "Tell me when a new game code drops, for these games (only new ones from now on):"), h("div", { class: "checks" }, boxes),
          h("label", { class: "check" }, owned, "Only for games I own on Steam (uses your synced library; games that aren't on Steam, like Genshin, go by the list above)"),
          h("label", { class: "check" }, promos, "Tell me about giveaway and code news from NVIDIA, ASUS, Lenovo, Logitech, Xbox, PlayStation, SteelSeries and game studios (can be a false alarm now and then)"));
      }).catch(e => box.replaceChildren(h("div", { class: "notice warn", text: e.message })));
      return { box, save: () => collect() };
    }
    const codeRows = codeAlertRows();
    const FACTS = [["reviews", "Steam review score, and a warning when recent reviews have dropped"], ["critic", "Critic score"], ["time", "Time to finish and what it costs per hour"], ["players", "Players on Steam right now"], ["early", "Early Access warning"], ["modes", "Co-op and multiplayer (who you can play it with)"], ["lang", "Warn me when a game has no text in my language (set with /language)"], ["deck", "Steam Deck rating from Valve"], ["controller", "Controller support"], ["vr", "VR support"], ["alertvr", "Send me sale alerts for VR-only games"], ["alertearly", "Send me sale alerts for Early Access games"]];
    const hiddenNow = new Set(state.me.settings.hide_facts || []);
    const factBoxes = FACTS.map(([key]) => { const cb = h("input", { type: "checkbox", checked: !hiddenNow.has(key) }); cb.dataset.key = key; return cb; });
    const factsPanel = () => h("div", { class: "panel" }, h("h3", { text: "Extra lines on price cards" }),
      h("p", { class: "muted small", text: "Untick anything you don't want on your sale alerts and check cards. The last two decide whether those games get a sale alert at all." }),
      ...FACTS.map(([, label], n) => h("label", { class: "check" }, factBoxes[n], label)));
    const save = h("button", { class: "btn green", text: "Save settings", onclick: () => busy(save, async () => {
      const r = await api("/api/settings", {
        delivery: ch.checked ? "channel" : "dm", paused: paused.checked, region: region.value, stores: stores.value, guild_id: server.value || null,
        hide_facts: factBoxes.filter(b => !b.checked).map(b => b.dataset.key), quiet_start: qs.value || null, quiet_end: qe.value || null, tz: tz.value, digest: digest.checked, digest_day: Number(digestDay.value),
        max_price: Number(maxPrice.value || 0), lows_only: lowsOnly.checked, bundles: bundles.checked, share: share.checked, free: free.checked, free_dlc: freeDlc.checked, dlc: dlcOn.checked, refund: refundOn.checked, milestones: milesOn.checked, yearly: yearOn.checked, nudge: nudgeOn.checked, smart: smartOn.checked, nowplaying: nowOn.checked, achv: achvOn.checked, playtest: Number(playSel.value), playtest_skip: skipList(), news: Number(newsMode.value), min_discount: Number(minDisc.value || 0)
      });
      state.me.settings = r.settings;
      await codeRows.save();
      toast("Settings saved.", "ok");
    }) });
    // Closed DMs mean nothing arrives; say so here, with the fix and a way to check right now.
    let reachBox = h("div", { hidden: true });
    if (s.reach) {
      const testBtn = h("button", { class: "btn blue", type: "button", text: "Send me a test message" });
      const retry = s.reach.retryAt ? h("p", { text: `Alerts that couldn't be delivered are on hold until ${new Date(s.reach.retryAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}. Send yourself a test message below and they go out on the next check instead.` }) : null;
      reachBox = h("div", { class: "panel notice warn", role: "alert" }, h("h3", { text: "⚠️ " + s.reach.title }), h("p", { text: s.reach.what }), h("p", { text: s.reach.meanwhile }), retry, h("p", { class: "muted", text: s.reach.fix }), testBtn);
      testBtn.addEventListener("click", () => busy(testBtn, async () => {
        try { const r = await api("/api/settings/dm-test", { method: "POST", body: {} }); state.me.settings = r.settings; reachBox.replaceChildren(h("h3", { text: "✅ I can reach you" }), h("p", { text: "Check your Discord DMs for the test message. Alerts will arrive there again." })); reachBox.className = "panel notice ok"; }
        catch (e) { toast(e.message, "warn"); }
      }));
    }
    const wins = h("div", { class: "panel", hidden: true });
    const drawWins = w => {
      const money = n => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: w.currency || "USD" }).format(n); } catch { return n.toFixed(2); } };
      const g = w.goal, goalInput = h("input", { type: "number", min: "1", step: "1", placeholder: "Yearly savings goal", value: g.goal ? String(g.goal) : "", "aria-label": "Yearly savings goal" });
      const saveGoal = h("button", { class: "btn blue small", type: "button", text: g.goal ? "Change goal" : "Set goal" });
      saveGoal.addEventListener("click", () => busy(saveGoal, async () => { const r = await api("/api/alerts/wins/goal", { amount: goalInput.value === "" ? null : Number(goalInput.value) }); w.goal = r.goal; toast(r.goal.goal ? "Goal saved." : "Goal removed."); drawWins(w); }));
      wins.hidden = false;
      wins.replaceChildren(h("h3", { text: "🏆 Alert wins" }),
        w.all.count
          ? h("p", { text: `Your alerts have saved you ${money(w.all.saved)} on ${w.all.count} game${w.all.count === 1 ? "" : "s"}` + (w.month.count ? `, ${money(w.month.saved)} of it in the last 30 days.` : ".") })
          : h("p", { class: "muted", text: "No wins yet. When a game you were alerted about lands in your Steam library, it shows up here with what the alert saved you." }),
        g.goal ? h("div", { class: "goal" },
          h("p", { text: g.hit ? `🎯 Goal reached: ${money(g.saved)} saved this year, past your ${money(g.goal)} goal.` : `This year: ${money(g.saved)} of ${money(g.goal)} (${g.pct}%), ${money(g.left)} to go.` }),
          h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(g.pct), "aria-label": "Progress to your yearly savings goal" }, (() => { const f = h("div", { class: "fill" }); f.style.width = g.pct + "%"; return f; })())) : null,
        h("div", { class: "row" }, goalInput, saveGoal),
        w.all.count ? h("ul", { class: "muted small" }, ...w.all.list.slice(0, 5).map(x => h("li", { text: `${x.title}: ${money(x.paid)} instead of ${money(x.regular)}${x.shop ? " at " + x.shop : ""}` }))) : null,
        w.all.count ? (() => { const b = h("button", { class: "btn gray small", type: "button", text: "Download a share card" }); b.addEventListener("click", () => busy(b, async () => { const r = await api("/api/alerts/wins/card"); const a = h("a", { href: r.image, download: "my-alert-wins.png" }); document.body.appendChild(a); a.click(); a.remove(); })); return b; })() : null,
        h("p", { class: "muted small", text: "Counted when a game you were alerted about shows up in your Steam library within two weeks, against the regular price. Wins are kept for good, and the goal counts this calendar year." }));
    };
    api("/api/alerts/wins").then(drawWins).catch(() => {});
    // The last alerts the bot sent you, with the price at the time (the bot's /alerts history).
    const KIND = { sale: "💸 Sale", low: "📉 Record low", free: "🎁 Free", bundle: "📦 Bundle", sub: "🎮 Subscription", dlc: "🧩 DLC sale", nudge: "🎲 Backlog pick", refund: "↩️ Refund", code: "🔑 Code", playtest: "🧪 Playtest" };
    const history = h("div", { class: "panel", hidden: true });
    api("/api/alerts/history").then(d => {
      if (!d.alerts.length) return;
      const money = (n, cur) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(n); } catch { return String(n); } };
      const rows = d.alerts.slice(0, 15).map(a => h("div", { class: "game-line" },
        h("span", {}, h("span", { class: "chip", text: KIND[a.kind] || a.kind }), " ", h("b", { text: a.title || "A game" }),
          a.price != null ? h("span", { class: "muted", text: ` · ${money(a.price, d.currency)}${a.regular && a.regular > a.price ? ` (was ${money(a.regular, d.currency)})` : ""}${a.shop ? " at " + a.shop : ""}` }) : null),
        h("span", { class: "muted small", text: new Date(a.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) })));
      history.hidden = false;
      history.replaceChildren(h("h3", { text: "Recent alerts" }), h("div", {}, rows),
        d.alerts.length > 15 ? h("p", { class: "muted small", text: `Showing the last 15 of ${d.alerts.length}.` }) : null);
    }).catch(() => {});
    app.replaceChildren(
      pageHead("Alert settings", "How and where you hear about sales, free games, codes and giveaways."), reachBox, wins, history,
      h("div", { class: "panel" },
        h("h3", { text: "Delivery" }),
        h("label", { class: "check" }, dm, "Direct message. If it cannot be delivered, the server alert channel is used as a fallback."),
        h("label", { class: "check" }, ch, "Server alert channel only. You are mentioned there, and everyone who can see the channel sees the game name."),
        field("Server for the alert channel", server), h("p", { class: "muted small", text: "Alerts that cannot be sent by DM go to this server's alert channel." }),
        field("Only alert for sales of at least this percent off (0 = any; starred games always come through)", minDisc),
        previewLine,
        field("Only alert when the price is at or under this amount, in your store's currency (0 = no limit; starred games always come through)", maxPrice),
        h("label", { class: "check" }, lowsOnly, "Only alert for record lows (the lowest price ever seen; starred games always come through)"),
        h("label", { class: "check" }, paused, "Pause all alerts (your wishlist is kept)")),
      h("div", { class: "panel" },
        h("h3", { text: "Prices" }),
        h("div", { class: "row" }, field("Region", region), field("Stores that count", stores))),
      h("div", { class: "panel" },
        h("h3", { text: "What to tell me about" }),
        h("label", { class: "check" }, bundles, "A wishlist game is in a bundle, is given away, or joins or leaves a subscription (Game Pass and so on)"),
        h("label", { class: "check" }, free, "Any game is free to claim (Steam, Epic, GOG and others). Games from one store arrive together with a Claim all button."),
        h("label", { class: "check" }, freeDlc, "Include free DLC and add-ons (also controls what /games freegames and the Free games page show)"),
        h("label", { class: "check" }, refundOn, "A heads-up before the refund window closes on a new Steam game I barely played, or when it drops below what I paid (that part needs the extension's purchase sync)"),
        field("Playtests, demos and betas (Steam, Alpha Beta Gamer, Playtester, GamerPower and itch.io)", playSel), skipField,
        h("label", { class: "check" }, achvOn, "A heads-up when I am almost at 100% achievements in a game"),
        h("label", { class: "check" }, nudgeOn, "A monthly pick from my backlog to try next"),
        h("label", { class: "check" }, smartOn, "Smart alerts: a wishlist game's reviews drop, a game I left gets a patch, and a time capsule from a year ago"),
        h("label", { class: "check" }, nowOn, "Show the game I am in on my server's Now playing board (needs Steam linked, library sharing and public game details)"),
        h("label", { class: "check" }, yearOn, "My year in games card, sent at the end of December"),
        h("label", { class: "check" }, milesOn, "A card when a game passes 100, 250, 500, 1000 or 2000 hours"),
        h("label", { class: "check" }, dlcOn, "A big sale on DLC and add-ons for games I play (Steam library, two hours or more)"),
        h("div", { class: "row" }, field("Patch notes and news for the Steam games I own or wishlist", newsMode)),
        codeRows.box),
      h("div", { class: "panel" },
        h("h3", { text: "Quiet hours and weekly digest" }),
        h("p", { class: "muted small", text: "Alerts that arrive during quiet hours are held and sent afterwards. Leave both empty to turn quiet hours off." }),
        h("div", { class: "row" }, field("Quiet from", qs), field("Until", qe), field("Your time zone", tz)),
        h("label", { class: "check" }, digest, "Weekly digest of your wishlist sales, sent from 9:00 in your time zone on"), field("Day", digestDay)),
      muteToggles(),
      factsPanel(),
      samplePanel(),
      h("div", { class: "panel" },
        h("h3", { text: "Share with your server" }),
        h("label", { class: "check" }, share, "Count me in group alerts (“3 members are watching…”) and on the savings leaderboard. Shows only my name, my game count and my percent saved.")),
      h("p", { class: "muted", text: `Watching ${state.me.games} game${state.me.games === 1 ? "" : "s"}. Prices are checked about once an hour.` }),
      h("p", { class: "muted small" }, "Everything the bot has sent you is kept on the ", h("a", { href: "/notifications", text: "Notifications" }), " page, including what you muted."),
      save);
  }
  root.AlertsUI = { view };
})(window);
