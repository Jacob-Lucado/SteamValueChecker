// Live chat with the team. It sits in the corner of the help pages, and the same chat opens in a window of its own at /livechat.
// LiveChat.show(page) puts the button on a page, LiveChat.hide() takes it away. The conversation stays with you either way.
(function (root) {
  "use strict";
  const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === null || v === undefined || v === false) continue; if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : v); } n.append(...kids.filter(x => x !== null && x !== undefined)); return n; };
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* the chat still works until the page closes */ } } };
  let token = store.get("lc-id"); if (!/^[a-f0-9]{48}$/.test(token || "")) { token = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join(""); store.set("lc-id", token); }
  async function call(path, body) {
    const r = await fetch(path, { method: body ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: { "X-Chat": token, ...(body ? { "Content-Type": "application/json", "X-Requested-With": "dashboard" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't go through. Try again."); return j;
  }
  const clock = at => new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  function words(node, body) { for (const p of String(body).split(/(https?:\/\/[^\s<>"']+)/g)) { if (/^https?:\/\//.test(p)) { const u = p.replace(/[.,;:!?)\]]+$/, ""); node.append(el("a", { href: u, target: "_blank", rel: "noopener noreferrer", text: u }), p.slice(u.length)); } else for (const [i, x] of p.split(/`([^`\n]+)`|\*\*([^*\n]+)\*\*/g).entries()) { if (x) node.append(i % 3 === 1 ? el("code", { text: x }) : i % 3 === 2 ? el("b", { text: x }) : x); } } return node; }

  /** Makes a picture small enough to send. Drawing it again also leaves out where it was taken. */
  async function shrink(file) {
    if (!/^image\//.test(file?.type || "")) throw new Error("Only pictures can go in the chat."); if (file.size > 25e6) throw new Error("That picture is too big.");
    const url = URL.createObjectURL(file); try {
      const img = new Image(); img.src = url; await img.decode().catch(() => { throw new Error("I can't open that picture. Use PNG, JPG or WebP."); });
      for (const [max, q] of [[2000, .86], [1400, .8], [1000, .7]]) { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, "image/jpeg", q)); if (b && b.size < 1.6e6) return b; }
      throw new Error("That picture is too big. Try a smaller one.");
    } finally { URL.revokeObjectURL(url); }
  }

  /** The conversation itself. `onNews` hears about answers that arrive while it's closed. */
  function build(box, { page = "", popped = false, start = null, onNews = () => {}, onClose = null } = {}) {
    let last = 0, chat = null, timer = 0, dead = false, visible = true, typedAt = 0, first = true, st = null, sending = false;
    const status = el("span", { class: "lc-status" }), log = el("div", { class: "lc-log", role: "log", "aria-live": "polite" }), typing = el("div", { class: "lc-typing", "aria-live": "polite" });
    const name = el("input", { type: "text", maxlength: "32", placeholder: "Your name (optional)", "aria-label": "Your name", class: "lc-name", value: store.get("lc-name") || "" });
    const input = el("textarea", { rows: "1", maxlength: "1000", placeholder: "Write a message", "aria-label": "Message" }), send = el("button", { type: "submit", class: "lc-send", "aria-label": "Send", text: "➤" });
    const err = el("p", { class: "lc-err", role: "alert", hidden: true }), end = el("button", { type: "button", class: "lc-link", text: "End chat", hidden: true });
    const chips = el("div", { class: "lc-chips" }), human = el("button", { type: "button", class: "lc-human", text: "Talk to a person", hidden: true });
    const fileIn = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/gif", hidden: true }), clip = el("button", { type: "button", class: "lc-ic lc-clip", title: "Send a picture", "aria-label": "Send a picture", onclick: () => fileIn.click() }, el("span", { "aria-hidden": "true", text: "📎" }));
    const form = el("form", { class: "lc-form" }, name, el("div", { class: "lc-row" }, clip, input, send), fileIn);
    const pop = popped ? null : el("button", { type: "button", class: "lc-ic", title: "Open in its own window", "aria-label": "Open the chat in its own window", text: "⧉", onclick: () => { const w = window.open("/livechat?from=" + encodeURIComponent(page), "svc-livechat", "popup,width=420,height=640"); if (w) { w.focus(); onClose?.(); } } });
    box.replaceChildren(el("header", { class: "lc-head" }, el("div", {}, el("b", { text: "Live chat" }), status), el("span", { class: "lc-tools" }, end, pop, onClose ? el("button", { type: "button", class: "lc-ic", "aria-label": "Close the chat", text: "✕", onclick: onClose }) : null)), log, typing, chips, human, err, form);
    const oops = m => { err.textContent = m; err.hidden = !m; };
    const hello = () => el("p", { class: "lc-hello", text: st?.bot ? `Hi! Ask away. You get a quick answer${st.ai ? " or our AI helper" : ""} first, and a person whenever you want one.${st.online ? " Someone's here right now." : ""}` : st?.online ? "Hi! Someone's here right now. What can we help with?" : st?.signedIn ? "Hi! Nobody's at the desk right now. Leave a message and we'll answer here, and in your Discord DMs." : "Hi! Nobody's at the desk right now. Leave a message and check back here for the answer. Sign in with Discord first and we can DM you too." });
    // the picture needs the chat's own token, so it's fetched rather than linked
    function picture(m) {
      const b = el("button", { type: "button", class: "lc-pic", "aria-label": "Open the picture" }, el("span", { text: "Loading picture…" }));
      fetch("/api/public/live/pic?id=" + m.pic, { headers: { "X-Chat": token }, credentials: "same-origin" }).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(x => { const u = URL.createObjectURL(x), low = log.scrollHeight - log.scrollTop - log.clientHeight < 120, img = el("img", { src: u, alt: m.role === "user" ? "Your picture" : "Picture from " + (m.name || "support") }); img.onload = () => { if (low) log.scrollTop = log.scrollHeight; }; b.replaceChildren(img); b.onclick = () => { const back = el("div", { class: "lc-big", role: "dialog", "aria-label": "Picture", tabindex: "-1" }, el("img", { src: u, alt: "" })), shut = () => { back.remove(); b.focus(); }; back.onclick = shut; back.onkeydown = e => { e.stopPropagation(); shut(); }; document.body.append(back); back.focus(); }; }).catch(() => b.replaceChildren(el("span", { text: "This picture is gone." })));
      return b;
    }
    function helped(m) {
      const box = el("div", { class: "lc-helped" }, el("span", { text: "Did that help?" })), say = yes => async () => { box.replaceChildren(el("span", { text: yes ? "Glad to hear it." : "Sorry about that. We'll get someone." })); try { await call("/api/public/live/rate", { id: m.id, yes }); if (!yes) await poll(); } catch { /* it's only a thumbs up */ } };
      box.append(el("button", { type: "button", text: "Yes", onclick: say(true) }), el("button", { type: "button", text: "No", onclick: say(false) })); log.querySelectorAll(".lc-helped").forEach(x => x.remove()); return box; // only under the newest answer
    }
    async function sendPic(file) {
      if (!file || sending) return; sending = true; clip.disabled = true; oops(""); status.textContent = "Sending the picture…"; store.set("lc-name", name.value.trim());
      try { const b = await shrink(file), r = await fetch(`/api/public/live/pic?page=${encodeURIComponent(page)}&name=${encodeURIComponent(name.value.trim())}`, { method: "POST", credentials: "same-origin", headers: { "X-Chat": token, "X-Requested-With": "dashboard", "Content-Type": "image/jpeg" }, body: b }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't upload. Try again."); await poll(); } catch (x) { oops(x.message); }
      sending = false; clip.disabled = false;
    }
    fileIn.addEventListener("change", () => { sendPic(fileIn.files[0]); fileIn.value = ""; });
    const dropped = l => [...(l || [])].find(f => /^image\//.test(f.type)); input.addEventListener("paste", e => { const f = dropped(e.clipboardData?.files); if (f) { e.preventDefault(); sendPic(f); } });
    box.addEventListener("dragover", e => { if (e.dataTransfer?.types?.includes("Files")) e.preventDefault(); }); box.addEventListener("drop", e => { e.preventDefault(); sendPic(dropped(e.dataTransfer?.files)); });
    function add(m) { const near = log.scrollHeight - log.scrollTop - log.clientHeight < 90; log.append(m.role === "system" ? el("p", { class: "lc-sys", text: m.body }) : el("div", { class: "lc-msg " + (m.role === "user" ? "mine" : "") }, el("small", { text: `${m.role === "user" ? "You" : m.name || "Support"}, ${clock(m.at)}` }), m.pic ? picture(m) : null, m.body ? words(el("div", { class: "lc-bub" }), m.body) : null, m.role === "bot" ? helped(m) : null)); if (near || m.role === "user") log.scrollTop = log.scrollHeight; }
    async function poll() {
      clearTimeout(timer); if (dead) return;
      try {
        const r = await call("/api/public/live?after=" + last + "&page=" + encodeURIComponent(page)); st = r;
        if (chat && r.chat && chat.id !== r.chat.id) { last = 0; log.replaceChildren(); chat = r.chat; return poll(); }
        chat = r.chat; status.textContent = !r.on ? "Closed" : r.online ? "Online now" : "Away, but we read everything"; status.className = "lc-status" + (r.on && r.online ? " on" : "");
        if (first && !r.messages.length) { log.replaceChildren(start ? el("p", { class: "lc-hello", text: start.hello }) : hello()); if (start) { input.value = start.words; grow(); input.setSelectionRange(input.value.length, input.value.length); } } if (r.messages.length && !last) log.replaceChildren();
        for (const m of r.messages) if (m.id > last) { add(m); last = m.id; if (!first && m.role !== "user" && m.role !== "system") { onNews(m, visible); } }
        const open = chat?.status === "open"; human.hidden = !(r.on && open && r.bot && !r.waiting && !r.agent && last); chips.replaceChildren(...(!r.on || open ? [] : r.suggest || []).map(q => el("button", { type: "button", text: q, onclick: () => submit(q) })));
        typing.textContent = r.typing ? "Typing…" : ""; name.hidden = r.signedIn || Boolean(chat && chat.status === "open"); end.hidden = !(chat && chat.status === "open"); form.hidden = !r.on && !(chat && chat.status === "open");
        if (!r.on && form.hidden) log.replaceChildren(el("p", { class: "lc-hello" }, "Live chat is closed right now. ", el("a", { href: "/support", target: popped ? "_blank" : null, text: "Open a ticket" }), " and we'll get back to you."));
        first = false;
      } catch { status.textContent = "Reconnecting…"; }
      timer = setTimeout(poll, document.hidden ? 15000 : visible && st?.typing ? 1200 : chat?.status === "open" ? 2500 : visible ? 8000 : chat?.status === "open" ? 6000 : 60000);
    }
    const submit = async body => { if (!body || sending) return; const typed = body === input.value.trim(); sending = true; send.disabled = true; oops(""); store.set("lc-name", name.value.trim()); try { await call("/api/public/live/send", { body, name: name.value, page }); if (start) { start = null; await call("/api/public/live/person", {}).catch(() => {}); } if (typed) { input.value = ""; grow(); } await poll(); } catch (x) { oops(x.message); } sending = false; send.disabled = false; input.focus({ preventScroll: true }); };
    form.addEventListener("submit", e => { e.preventDefault(); submit(input.value.trim()); });
    human.addEventListener("click", async () => { human.disabled = true; try { await call("/api/public/live/person", {}); await poll(); } catch (x) { oops(x.message); } human.disabled = false; });
    const grow = () => { input.rows = Math.min(5, Math.max(1, input.value.split("\n").length)); };
    input.addEventListener("input", () => { grow(); if (chat?.status === "open" && input.value && Date.now() - typedAt > 2500) { typedAt = Date.now(); call("/api/public/live/typing", {}).catch(() => {}); } });
    input.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
    end.addEventListener("click", async () => { try { await call("/api/public/live/end", {}); await poll(); } catch (x) { oops(x.message); } });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !dead) poll(); }); poll();
    return { ask: submit, focus: () => input.focus({ preventScroll: true }), seen: v => { visible = v; if (v) { log.scrollTop = log.scrollHeight; poll(); } }, page: p => { page = p; }, stop: () => { dead = true; clearTimeout(timer); } };
  }

  let dock = null;
  function show(page) {
    if (dock) { dock.root.hidden = false; dock.chat?.page(page); dock.page = page; return; }
    const css = document.querySelector('link[href^="/livechat.css"]') || document.head.appendChild(el("link", { rel: "stylesheet", href: "/livechat.css" })), dot = el("i", { class: "lc-dot", hidden: true });
    const panel = el("section", { class: "lc-panel", "aria-label": "Live chat", hidden: true }), btn = el("button", { type: "button", class: "lc-open", "aria-expanded": "false" }, el("span", { class: "lc-bubble", "aria-hidden": "true" }), "Live chat", dot);
    dock = { root: el("div", { class: "lc" }, panel, btn), chat: null, page, css };
    const set = on => { if (on && !dock.chat) dock.chat = build(panel, { page: dock.page, onClose: () => set(false), onNews: (_m, seen) => { if (!seen) dot.hidden = false; } }); panel.hidden = !on; btn.hidden = on; btn.setAttribute("aria-expanded", String(on)); dock.chat?.seen(on); if (on) { dot.hidden = true; dock.chat.focus(); } else btn.focus({ preventScroll: true }); };
    btn.addEventListener("click", () => set(true)); panel.addEventListener("keydown", e => { if (e.key === "Escape") set(false); }); document.body.append(dock.root); dock.set = set;
    if (location.hash === "#chat" || /[?&]chat=1/.test(location.search)) set(true);
  }
  /** Things people come here to ask for. The chat goes straight to a person instead of the quick answers. */
  const ABOUT = { character: { page: "Custom character", hello: "Want a character that's all yours? Tell us what you have in mind: their look, their colors, anything they should wear. You can send pictures too. A staff member answers right here.", words: "Hi! I'd like a custom made character. " } }, about = ABOUT[new URLSearchParams(location.search).get("about")] ?? null;
  root.LiveChat = { shrink, show, hide: () => { if (dock) dock.root.hidden = true; }, open: page => { show(page); dock.set(true); }, ask: (page, q) => { show(page); dock.set(true); dock.chat.ask(q); } };
  const own = document.getElementById("livechat"); if (own) build(own, { start: about, page: about?.page ?? (new URLSearchParams(location.search).get("from") || "Chat window").slice(0, 60), popped: true, onNews: () => { if (document.hidden) document.title = "New message · Live chat"; } }).focus();
  if (own) document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "Live chat · Steam Value Checker"; });
})(window);
