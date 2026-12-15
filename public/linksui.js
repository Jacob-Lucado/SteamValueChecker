// The short links page: turn any long link into a short one. Open to everyone (2 a day free, unlimited with a supporter pass),
// and signed-in members see every link they made with its clicks. app.js hands over its helpers and calls LinksUI.view(ctx).
(function (root) {
  "use strict";
  const HISTORY = "svc_short_history"; // links made while signed out, kept in this browser only

  async function view(ctx) {
    const { api, app, busy, h, pageHead, toast } = ctx;
    const when = ms => new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
    const readHistory = () => { try { return JSON.parse(localStorage.getItem(HISTORY) || "[]").slice(0, 20); } catch { return []; } };
    const saveHistory = list => { try { localStorage.setItem(HISTORY, JSON.stringify(list.slice(0, 20))); } catch { /* storage blocked */ } };
    let d = null;

    const copy = async (text, btn) => {
      try { await navigator.clipboard.writeText(text); if (btn) { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.textContent = t; }, 1400); } else toast("Copied.", "ok"); }
      catch { toast("Couldn't copy. Select the link and press Ctrl+C.", "warn"); }
    };

    const formBox = h("div", { class: "panel sl-make" });
    const resultBox = h("div", { class: "sl-result", hidden: true });
    const listBox = h("div", { class: "panel" });
    const aboutBox = h("div", { class: "panel sl-about" });

    function quotaLine() {
      const q = d.quota;
      if (d.premium) return h("div", { class: "sl-quota ok" }, h("span", { class: "chip ok", text: "Supporter" }), h("span", { text: " Unlimited short links and custom endings." }));
      if (q.left > 0) return h("div", { class: "sl-quota" }, h("b", { text: `${q.left} of ${q.free}` }), h("span", { text: ` free short link${q.free === 1 ? "" : "s"} left today.` }),
        h("a", { href: d.upgradeUrl, class: "sl-up", text: "Want unlimited?" }));
      return h("div", { class: "notice warn sl-out" },
        h("div", {}, h("b", { text: "You've used today's free links." }), h("span", { text: q.nextAt ? ` Your next one opens up ${when(q.nextAt)}.` : " More open up tomorrow." })),
        h("div", { class: "muted small", text: "A supporter pass gives you unlimited short links, custom endings and every other supporter perk, and keeps the site running." }),
        h("a", { class: "btn blue", href: d.upgradeUrl, text: "Get a supporter pass" }));
    }

    function drawForm() {
      const url = h("input", { type: "url", placeholder: "Paste a long link, like https://store.steampowered.com/app/...", autocomplete: "off", spellcheck: "false", "aria-label": "Link to shorten" });
      const code = h("input", { type: "text", placeholder: d.premium ? "custom-ending (optional)" : "Custom endings: supporters", disabled: !d.premium, maxlength: "32", "aria-label": "Custom ending" });
      const note = d.signedIn ? h("input", { type: "text", placeholder: "Note for yourself (optional)", maxlength: "80", "aria-label": "Note" }) : null;
      const go = h("button", { class: "btn blue", type: "submit", text: "Shorten", disabled: !d.premium && d.quota.left <= 0 });
      const prefix = h("span", { class: "sl-prefix", text: d.base.replace(/^https?:\/\//, "") + "/" });
      const form = h("form", { class: "sl-form" },
        h("div", { class: "sl-row" }, url, go),
        h("div", { class: "sl-row sl-opts" }, h("label", { class: "sl-code" + (d.premium ? "" : " locked") }, prefix, code), note));
      form.addEventListener("submit", e => {
        e.preventDefault();
        if (!url.value.trim()) { url.focus(); return; }
        busy(go, async () => {
          try {
            const r = await api("/api/shortlinks", { url: url.value.trim(), code: code.value.trim() || undefined, note: note?.value.trim() || undefined });
            d.quota = r.quota;
            if (d.signedIn) d.links = [r.link, ...d.links];
            else saveHistory([{ short: r.link.short, url: r.link.url, created: r.link.created }, ...readHistory()]);
            url.value = ""; code.value = ""; if (note) note.value = "";
            showResult(r.link);
            drawForm(); drawList();
          } catch (err) {
            toast(err.message, "warn");
            if (/supporter pass/i.test(err.message)) { d.quota = { ...d.quota, left: 0 }; drawForm(); }
          }
        });
      });
      formBox.replaceChildren(h("h2", { text: "Shorten a link" }), form, quotaLine(), resultBox);
      if (!d.signedIn) formBox.append(h("p", { class: "muted small sl-signin" }, "Sign in to keep track of your links and see how many clicks they get. ", h("a", { href: "/auth/login", text: "Sign in with Discord" })));
      url.focus({ preventScroll: true });
    }

    function showResult(link) {
      const out = h("input", { type: "text", value: link.short, readonly: true, class: "sl-out-url", "aria-label": "Your short link" });
      out.addEventListener("focus", () => out.select());
      const c = h("button", { class: "btn blue", type: "button", text: "Copy" }); c.addEventListener("click", () => copy(link.short, c));
      resultBox.hidden = false;
      resultBox.replaceChildren(h("div", { class: "sl-done", text: "Your short link is ready" }), h("div", { class: "sl-row" }, out, c, h("a", { class: "btn gray", href: link.short, target: "_blank", rel: "noopener", text: "Open" })),
        h("div", { class: "muted small", text: `Goes to ${host(link.url)}.` + (d.signedIn ? "" : " People who open it see where it goes before they continue, since it was made without an account.") }));
      copy(link.short, c);
    }

    function row(link, own) {
      const c = h("button", { class: "btn gray small", type: "button", text: "Copy" }); c.addEventListener("click", () => copy(link.short, c));
      const kids = [h("div", { class: "sl-main" }, h("a", { class: "sl-short", href: link.short, target: "_blank", rel: "noopener", text: link.short.replace(/^https?:\/\//, "") }),
        h("div", { class: "sl-dest", title: link.url, text: (link.note ? link.note + " · " : "") + link.url })),
        own ? h("div", { class: "sl-clicks" }, h("b", { text: String(link.clicks) }), h("span", { text: link.clicks === 1 ? "click" : "clicks" })) : null,
        h("div", { class: "sl-when muted small", text: when(link.created) }), c];
      if (own) {
        const del = h("button", { class: "btn red small", type: "button", text: "Delete", "aria-label": `Delete ${link.short}` });
        del.addEventListener("click", () => busy(del, async () => {
          if (!confirm(`Delete ${link.short}? Anyone who opens it after this gets a "link not found" page.`)) return;
          await api("/api/shortlinks/delete", { code: link.code });
          d.links = d.links.filter(x => x.code !== link.code); drawList(); toast("Deleted.", "ok");
        }));
        kids.push(del);
      }
      return h("div", { class: "sl-item" + (own ? "" : " anon") }, ...kids.filter(Boolean));
    }

    function drawList() {
      if (d.signedIn) {
        listBox.hidden = false;
        listBox.replaceChildren(h("h2", { text: `Your short links${d.links.length ? ` (${d.links.length})` : ""}` }),
          d.links.length ? h("div", { class: "sl-list" }, ...d.links.map(l => row(l, true))) : h("p", { class: "muted", text: "Links you make show up here with their clicks." }));
        return;
      }
      const mine = readHistory();
      listBox.hidden = !mine.length;
      if (mine.length) listBox.replaceChildren(h("h2", { text: "Made in this browser" }), h("p", { class: "muted small", text: "Kept on this device only. Sign in to see clicks and keep your links everywhere." }),
        h("div", { class: "sl-list" }, ...mine.map(l => row({ ...l, clicks: 0 }, false))));
    }

    aboutBox.replaceChildren(h("h2", { text: "Good to know" }), h("ul", { class: "sl-facts" },
      h("li", { text: "Short links never expire unless you delete them. The ones the site makes for giveaway pages end with the page." }),
      h("li", { text: "Everyone gets 2 free short links a day. Supporters get unlimited links and pick their own endings." }),
      h("li", { text: "Links made without an account show a quick \"this goes to...\" page first, so nobody can hide a bad site behind one." }),
      h("li", { text: "Only web links (http and https) can be shortened." })));

    app.replaceChildren(pageHead("Short links", "Turn any long link into a short one you can paste anywhere."), h("div", { class: "muted", text: "Loading…" }));
    try { d = await api("/api/shortlinks"); }
    catch (e) { app.replaceChildren(pageHead("Short links", ""), h("div", { class: "notice warn", text: e.message })); return; }
    app.replaceChildren(pageHead("Short links", "Turn any long link into a short one you can paste anywhere."), formBox, listBox, aboutBox);
    drawForm(); drawList();
  }

  root.LinksUI = { view };
})(window);
