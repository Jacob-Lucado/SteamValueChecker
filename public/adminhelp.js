// The admin panel's Help desk: every bug report, question and idea from Discord, the site and the apps, answered from one place.
(function (root) {
  const KINDS = { bug: ["Bug", "🐞"], idea: ["Idea", "💡"], help: ["Question", "💬"] };
  const APPS = { hometown: "Hometown", site: "The website", streamify: "Streamify", booster: "Lucado Booster", grabber: "FanaticalGrabber" };
  const kindOf = t => t.tags.includes("bug") ? "bug" : t.tags.includes("idea") ? "idea" : "help";
  const appOf = t => { const a = t.tags.find(x => x.startsWith("app-")); return a ? a.slice(4) : null; };
  const from = t => { const a = appOf(t); return a ? APPS[a] || a : "Discord or site"; };
  const ago = at => { const m = Math.max(1, Math.round((Date.now() - at) / 60000)); return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  const STATUS = { open: "Needs a reply", waiting: "Waiting on them", resolved: "Resolved", closed: "Closed" };

  function mount(host, { h, api, toast, readOnly = false }) {
    let filter = { status: "active", kind: "", source: "", q: "" }, data = null, openId = 0, drafts = {}, timer = 0;
    const list = h("div", { class: "hd-list", role: "list" }), view = h("div", { class: "hd-view" }), top = h("div", { class: "hd-top" });
    const wrap = h("div", { class: "hd" }, top, h("div", { class: "hd-cols" }, list, view));
    host.replaceChildren(wrap);
    const oops = e => toast(e.message || "Something went wrong.", "error");
    const btn = (text, go, cls = "gray") => { const b = h("button", { type: "button", class: `btn ${cls} small`, text }); b.addEventListener("click", async () => { b.disabled = true; try { await go(b); } catch (e) { oops(e); } b.disabled = false; }); return b; };

    const search = h("input", { type: "search", placeholder: "Search words, a name or #number", "aria-label": "Search the help desk" });
    let soon = 0; search.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(() => { filter.q = search.value.trim(); load().catch(oops); }, 250); });
    const pick = (label, key, opts) => { const s = h("select", { "aria-label": label }, ...opts.map(([v, t]) => h("option", { value: v, text: t }))); s.addEventListener("change", () => { filter[key] = s.value; load().catch(oops); }); return s; };
    const kindSel = pick("What kind", "kind", [["", "Everything"], ["bug", "Bugs"], ["help", "Questions"], ["idea", "Ideas"]]);
    const srcSel = pick("Where from", "source", [["", "From anywhere"], ["hometown", "Hometown"], ["site", "The website"], ["streamify", "Streamify"], ["booster", "Lucado Booster"], ["discord", "Discord or site"]]);

    function drawTop() {
      const c = data.counts;
      const chip = (id, text, n) => h("button", { type: "button", class: "hd-chip" + (filter.status === id ? " on" : ""), "aria-pressed": String(filter.status === id), onclick: () => { filter.status = id; load().catch(oops); } }, text, n != null ? h("i", { text: String(n) }) : null);
      top.replaceChildren(
        h("div", { class: "hd-chips" }, chip("active", "Everything open", c.open + c.waiting), chip("open", "Needs a reply", c.open), chip("waiting", "Waiting on them", c.waiting), chip("resolved", "Resolved", c.resolved), chip("closed", "Closed", c.closed)),
        h("div", { class: "hd-tools" }, search, kindSel, srcSel, btn("Saved replies", () => { openId = -1; drawCanned(); drawList(); })),
        h("p", { class: "muted small hd-sum", text: [`${c.week} new this week`, `${c.bugs} open bug${c.bugs === 1 ? "" : "s"}`, c.rating ? `rated ${c.rating.toFixed(1)} of 5` : ""].filter(Boolean).join(", ") + "." }));
    }
    function drawList() {
      if (!data.tickets.length) { list.replaceChildren(h("p", { class: "muted hd-none", text: filter.q || filter.kind || filter.source ? "Nothing matches that." : "All caught up. Nothing is waiting on you." })); return; }
      list.replaceChildren(...data.tickets.map(t => {
        const [kind, icon] = KINDS[kindOf(t)];
        return h("button", { type: "button", class: "hd-row" + (t.id === openId ? " on" : "") + (t.status === "open" ? " todo" : ""), "data-id": String(t.id), onclick: () => show(t.id).catch(oops) },
          h("span", { class: "hd-ic", text: icon, title: kind }),
          h("span", { class: "hd-main" }, h("b", {}, t.tags.includes("urgent") ? h("em", { class: "hd-urgent", text: "Urgent" }) : null, t.subject), h("span", { class: "hd-last", text: (t.lastRole === "staff" ? "You: " : "") + t.last }),
            h("small", { class: "muted", text: `#${t.id}, ${t.user_name || "someone"}${t.server ? ` in ${t.server}` : ""}, ${from(t)}${t.version ? " " + t.version : ""}, ${ago(t.updated_at)}` })),
          t.isNew ? h("i", { class: "hd-new", text: "New" }) : null);
      }));
    }

    async function show(id, keep = false) {
      openId = id; drawList(); wrap.classList.add("reading");
      if (!keep) view.replaceChildren(h("p", { class: "muted hd-none", text: "Opening…" }));
      const r = await api("/api/admin/help/one?id=" + id), t = r.ticket;
      if (openId !== id) return;
      const [kind, icon] = KINDS[kindOf(t)], live = ["open", "waiting"].includes(t.status), c = t.context || {};
      const box = h("textarea", { rows: "4", maxlength: "1500", "aria-label": "Your reply", placeholder: `Reply to ${t.user_name || "them"}. ${appOf(t) ? "They see it in the app" + (String(t.user_id).startsWith("app:") ? "." : ", on the site and in their Discord DMs.") : "They get it in their Discord DMs and on the site."}` });
      box.value = drafts[id] || ""; box.addEventListener("input", () => { drafts[id] = box.value; });
      const again = async () => { await load(); await show(id, true); };
      const send = async done => { const body = box.value.trim(); if (!body) { box.focus(); return; } await api("/api/admin/tickets/reply", { id, body }); drafts[id] = ""; if (done) await api("/api/admin/tickets/status", { id, status: "resolved" }); toast(done ? "Sent and resolved." : "Sent."); await again(); };
      box.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(false).catch(oops); } });
      const tag = (name, text) => btn(t.tags.includes(name) ? `Not ${text}` : `Mark ${text}`, async () => { await api("/api/admin/help/tags", { id, tags: t.tags.includes(name) ? t.tags.filter(x => x !== name) : [...t.tags, name] }); await again(); });
      const facts = [["App", appOf(t) ? from(t) : null], ["Version", c.version], ["System", c.system], ["Music from", c.player], ["Page they were on", c.page], ["Running for", c.uptime], ["Signed in", c.signedIn], ["Where", c.place ? `${c.place.name} (${c.place.x}, ${c.place.y}, ${c.place.z}), world ${c.place.dim}` : null], ...(c.facts || [])].filter(x => x[1]);
      const lines = (title, arr, open) => arr && arr.length ? h("details", { class: "hd-more", ...(open ? { open: "" } : {}) }, h("summary", { text: `${title} (${arr.length})` }), h("pre", { text: arr.join("\n") }), btn("Copy", async () => { await navigator.clipboard.writeText(arr.join("\n")); toast("Copied."); })) : null;
      const thread = h("div", { class: "hd-thread" }, ...r.messages.map(m => m.role === "system" ? h("p", { class: "hd-sys muted small", text: `${m.body} ${new Date(m.at).toLocaleString()}` })
        : h("div", { class: "hd-msg " + (m.role === "staff" ? "mine" : "") }, h("small", { class: "muted", text: `${m.role === "staff" ? "Support" : t.user_name || "Them"}, ${new Date(m.at).toLocaleString()}` }), h("div", { class: "hd-bubble", text: m.body }))));
      view.replaceChildren(
        h("div", { class: "hd-head" }, h("button", { type: "button", class: "btn gray small hd-back", text: "Back to the list", onclick: () => { openId = 0; wrap.classList.remove("reading"); drawList(); idle(); } }),
          h("h3", { text: `${icon} ${t.subject}` }),
          h("p", { class: "muted small", text: `#${t.id}, ${kind.toLowerCase()} from ${t.user_name || "someone"}${String(t.user_id).startsWith("app:") ? " (not signed in)" : ""}, ${new Date(t.created_at).toLocaleString()}` }),
          h("div", { class: "hd-acts" }, h("span", { class: "hd-st " + t.status, text: STATUS[t.status] }), t.rating ? h("span", { class: "hd-st", text: "⭐".repeat(t.rating) }) : null,
            live ? btn("Resolve", async () => { await api("/api/admin/tickets/status", { id, status: "resolved" }); toast("Resolved. They've been told."); await again(); }) : btn("Reopen", async () => { await api("/api/admin/tickets/status", { id, status: "open" }); await again(); }),
            t.status !== "closed" ? btn("Close", async () => { if (!confirm("Close this for good? They'd have to open a new one to reply.")) return; await api("/api/admin/tickets/status", { id, status: "closed" }); await again(); }) : null,
            tag("urgent", "urgent"), kindOf(t) !== "bug" ? tag("bug", "a bug") : null)),
        r.about ? root.TicketCard.make(h, r.about, { nudge: readOnly ? null : async () => { try { await api("/api/admin/tickets/nudge", { id }); toast("Reminder sent to the host."); return true; } catch (e) { toast(e.message); return false; } }, open: x => show(x).catch(oops) }) : null,
        c.shot ? h("a", { class: "hd-shot", href: `/town/bug/${c.shot}.jpg`, target: "_blank", rel: "noopener" }, h("img", { src: `/town/bug/${c.shot}.jpg`, alt: "What they saw when they sent it" })) : null,
        r.same && r.same.length ? h("div", { class: "hd-others" }, h("h4", { text: `The same error, from ${r.same.length} other report${r.same.length === 1 ? "" : "s"}` }), ...r.same.map(o => h("button", { type: "button", class: "hd-link", text: `#${o.id} ${o.subject} (${STATUS[o.status].toLowerCase()})`, onclick: () => show(o.id).catch(oops) }))) : null,
        thread,
        t.status === "closed" ? h("p", { class: "muted", text: "This one's closed. Reopen it to reply." }) : h("div", { class: "hd-reply" },
          r.canned.length ? h("div", { class: "hd-chips" }, ...r.canned.slice(0, 12).map(x => h("button", { type: "button", class: "hd-chip", title: x.body, text: x.title, onclick: () => { box.value = (box.value ? box.value + "\n\n" : "") + x.body.replaceAll("{name}", t.user_name || "there"); drafts[id] = box.value; box.focus(); } }))) : null,
          box, h("div", { class: "hd-acts" }, btn("Send", () => send(false), "blue"), btn("Send and resolve", () => send(true)), h("span", { class: "muted small", text: "Ctrl+Enter sends." }))),
        facts.length ? h("dl", { class: "hd-facts" }, ...facts.flatMap(([k, v]) => [h("dt", { text: k }), h("dd", { text: String(v) })])) : null,
        lines("Errors", c.errors, true), lines("What they did before this", c.trail, !c.errors?.length), lines("App log", c.log, false),
        !r.about && r.others.length ? h("div", { class: "hd-others" }, h("h4", { text: "Others from this person" }), ...r.others.map(o => h("button", { type: "button", class: "hd-link", text: `#${o.id} ${o.subject} (${STATUS[o.status].toLowerCase()})`, onclick: () => show(o.id).catch(oops) }))) : null);
      if (readOnly) view.querySelectorAll(".hd-reply, .hd-acts button").forEach(x => { x.hidden = true; });
      if (!keep) view.scrollTop = 0;
    }

    function drawCanned() {
      wrap.classList.add("reading");
      const name = h("input", { type: "text", maxlength: "60", placeholder: "Short name, like Update first", "aria-label": "Name" }), text = h("textarea", { rows: "5", maxlength: "1500", placeholder: "Hi {name}, …", "aria-label": "Text" });
      const redo = r => { data.canned = r.canned; drawCanned(); };
      view.replaceChildren(h("div", { class: "hd-head" }, h("button", { type: "button", class: "btn gray small hd-back", text: "Back to the list", onclick: () => { openId = 0; wrap.classList.remove("reading"); drawList(); idle(); } }), h("h3", { text: "Saved replies" }), h("p", { class: "muted small", text: "Answers you type a lot. Put {name} where their name goes." })),
        ...data.canned.map(c => h("div", { class: "hd-canned" }, h("b", { text: c.title }), h("p", { text: c.body }), readOnly ? null : btn("Remove", async () => redo(await api("/api/admin/help/canned", { remove: c.id })), "red"))),
        readOnly ? null : h("div", { class: "hd-reply" }, name, text, h("div", { class: "hd-acts" }, btn("Save it", async () => redo(await api("/api/admin/help/canned", { title: name.value, body: text.value })), "blue"))));
    }
    const idle = () => view.replaceChildren(h("div", { class: "hd-none" }, h("p", { class: "muted", text: "Pick one on the left to read it and reply." })));

    async function load() {
      const q = new URLSearchParams(Object.entries(filter).filter(([, v]) => v));
      data = await api("/api/admin/help?" + q); drawTop(); drawList();
    }
    // opening this page counts as seeing what's new, but the "New" marks stay until the next visit
    load().then(() => { idle(); api("/api/admin/bugs/seen", {}).catch(() => {}); const want = Number((location.hash.match(/^#\/help\/(\d+)/) || [])[1]); if (want) show(want).catch(oops); }).catch(e => host.replaceChildren(h("div", { class: "notice warn", text: e.message })));
    timer = setInterval(() => { if (!wrap.isConnected) return clearInterval(timer); if (!document.hidden) load().catch(() => {}); }, 30_000);
  }
  root.AdminHelp = { mount };
})(typeof globalThis !== "undefined" ? globalThis : this);
