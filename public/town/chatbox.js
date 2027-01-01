// The chat: who hears you, private messages, pictures, and scrolling back through it.
import { nameIn, placeCalled } from "./chatplan.js";
import { $, icon, store } from "./kit.js";
import { makeEmoji, onlyEmoji, withEmoji } from "./emoji.js";
import { makeGifs } from "./gifs.js";
const { min } = Math, KEEP = 200, SHOUT = 50;
export function makeChatBox(X, { el, wrap, H, me, people, phone, send, toast, sound, badge, keyName, photo }) {
  const tabs = new Map(), blocked = new Set(); let cur = null, last = null, stuck = true, fresh = 0;
  const row = $("div", { class: "chtabs", role: "tablist", "aria-label": "Who you're talking to" }), down = $("button", { type: "button", class: "chnew", hidden: true, onclick: () => bottom() });
  const pick = $("input", { type: "file", accept: "image/*,image/gif", hidden: true, onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) file(f); } });
  const shoot = $("button", { type: "button", class: "chic", "aria-label": "Take a photo to share", onclick: () => { el.say.blur(); photo(); } }, icon("camera", 18)), attach = $("button", { type: "button", class: "chic", "aria-label": "Share a picture", hidden: true, onclick: () => pick.click() }, icon("plus", 16));
  const loud = $("button", { type: "button", class: "chic loud", "aria-label": `Tell everyone on every planet, ${SHOUT} credits`, onmousedown: e => e.preventDefault(), onclick: shout }, icon("megaphone", 18), $("small", { text: String(SHOUT) }));
  el.log.tabIndex = -1; el.chat.prepend(down, row); const emo = makeEmoji({ say: el.say, host: el.bl }), face = $("button", { type: "button", class: "chic", "aria-label": "Emoji", onmousedown: e => e.preventDefault(), onclick: () => { gifs.shut(); emo.open(); } }, icon("smile", 20)), gifs = makeGifs({ host: el.bl, say: el.say, toast, send: u => submit(u), mine: () => pick.click(), canUpload: () => !attach.hidden }), gifB = $("button", { type: "button", class: "chic gifc", "aria-label": "GIFs", onclick: () => { emo.shut(); gifs.open(); } }, "GIF"); el.chat.append($("div", { class: "chrow" }, el.say, face, gifB, shoot, loud, attach, pick));
  const open = () => el.bl.contains(document.activeElement), bottom = () => { stuck = true; fresh = 0; down.hidden = true; el.log.scrollTop = 1e7; };
  el.log.addEventListener("scroll", () => { stuck = el.log.scrollTop + el.log.clientHeight > el.log.scrollHeight - 26; if (stuck) { fresh = 0; down.hidden = true; } }, { passive: true });

  // ----- lines -----
  /** Puts a line in. who: whose private conversation it belongs to, if it's one. */
  function add(n, who = null) {
    if (who) n.dataset.who = who; n.hidden = Boolean(cur) && who !== cur; el.log.append(n); while (el.log.childElementCount > KEEP) el.log.firstElementChild.remove(); n.classList.add("new"); setTimeout(() => n.classList.remove("new"), who ? 16_000 : 9000);
    if (n.hidden) return; if (stuck || !open()) bottom(); else { fresh++; down.hidden = false; down.textContent = fresh === 1 ? "1 new message" : `${fresh} new messages`; }
  }
  const thumb = (id, by) => $("button", { type: "button", class: "chpic", "aria-label": `Picture from ${by.name}. Make it bigger`, onclick: () => big(id, by) }, $("img", { src: `/town/photo/${id}.jpg`, alt: "", loading: "lazy", onload: () => { if (stuck) bottom(); } }));
  const moving = (u, by) => $("button", { type: "button", class: "chpic gif", "aria-label": `GIF from ${by.name}. Make it bigger`, onclick: () => big(u, by) }, $("img", { src: u, alt: "GIF", loading: "lazy", referrerpolicy: "no-referrer", onload: () => { if (stuck) bottom(); }, onerror: e => e.target.parentElement.replaceWith($("small", { class: "sys", text: "(that GIF isn't there anymore)" })) }));
  const nameB = (id, name) => (id && id !== H.you ? $("button", { type: "button", class: "chname", onclick: () => to(id, name) }, name) : $("b", { text: name }));
  const words = m => (!m.text ? [] : onlyEmoji(m.text) ? [$("span", { class: "jumbo", text: m.text })] : m.l ? X.cards.words(m.text, m.l) : [m.text]);
  function line(name, text, cls = "", r = 0, L = null, nr = null) { add($("p", { class: cls, ...(nr ? { "data-n": String(nr) } : {}) }, badge(r), name ? $("b", { text: name }) : null, name ? " " : null, ...words({ text, l: L }))); }
  function said(m) {
    if (blocked.has(m.id)) return false; add($("p", { class: (m.id === H.you ? "me" : "") + (m.all ? " all" : "") + (m.r ? ` r${m.r}` : ""), ...(m.n ? { "data-n": String(m.n) } : {}) }, m.all ? $("i", { class: "toall", text: "Everyone" }) : null, badge(m.r), nameB(people.get(m.id)?.bot || people.get(m.id)?.np ? null : m.id, m.name), " ", ...words(m), m.pic ? thumb(m.pic, m) : m.gif ? moving(m.gif, m) : null)); return true;
  }
  function dm(m) {
    const mine = m.id === H.you, id = mine ? m.to : m.id, name = mine ? m.toName : m.name; if (!mine && blocked.has(id)) return; tab(id, name); last = id;
    add($("p", { class: "dm" + (mine ? " me" : ""), ...(m.n ? { "data-n": String(m.n) } : {}) }, $("i", { text: mine ? "To" : "From" }), " ", nameB(id, name), " ", ...words(m), m.pic ? thumb(m.pic, m) : m.gif ? moving(m.gif, m) : null), id);
    if (!mine) { sound.play("pop_2", 0.45); if (cur !== id || !open()) { tabs.get(id).n++; if (tabs.get(id).n === 1 && !store.get("dmtold", 0)) { store.set("dmtold", 1); toast(phone ? "That one's private. Tap their name to answer." : "That one's private. Type /r to answer it."); } } } draw();
  }

  // ----- who hears you -----
  const tab = (id, name) => { const t = tabs.get(id) ?? { n: 0 }; t.name = name; tabs.set(id, t); while (tabs.size > 6) tabs.delete([...tabs.keys()].find(k => k !== cur && k !== id)); return t; };
  function go(id) { cur = id; if (id) { tabs.get(id).n = 0; last = id; } for (const n of el.log.children) n.hidden = Boolean(cur) && n.dataset.who !== cur; draw(); bottom(); if (!phone || id) el.say.focus(); }
  function to(id, name) { if (id === H.you) return; X.panels.close(); document.exitPointerLock?.(); tab(id, name); go(id); }
  const shut = id => { tabs.delete(id); if (cur === id) go(null); else draw(); };
  function block(id, on, name = "") { on ? blocked.add(id) : blocked.delete(id); send({ t: "block", id, on }); if (on) { shut(id); toast(`You won't hear from ${name || "them"} anymore. You can undo it from the people list.`); } else toast(`You can hear ${name || "them"} again.`); }
  function draw() {
    const T = (id, name, n = 0) => $("button", { type: "button", role: "tab", class: id === cur ? "on" : "", "aria-selected": String(id === cur), onclick: () => go(id) }, id ? icon("lock", 14) : null, $("span", { text: name }), n ? $("em", { text: String(min(n, 99)) }) : null);
    row.replaceChildren(T(null, placeCalled(me.dim ?? 0)), ...[...tabs].map(([id, t]) => T(id, t.name, t.n)), ...(cur ? [$("button", { type: "button", class: "sub", onclick: () => block(cur, true, tabs.get(cur).name) }, "Block"), $("button", { type: "button", class: "sub", "aria-label": "Close this conversation", onclick: () => shut(cur) }, icon("close", 12))] : []));
    row.classList.toggle("ping", [...tabs.values()].some(t => t.n)); attach.hidden = X.rules?.pics !== true && !(X.rank > 0); shoot.hidden = X.rules?.photos === false && !(X.rank > 0); hint();
  }
  function hint() { el.say.placeholder = cur ? `Message ${tabs.get(cur)?.name}` : phone || open() ? `Say something on ${placeCalled(me.dim ?? 0).replace(/^The /, "the ").replace(/^In here$/, "this floor")}` : `Press ${keyName("Slash")} to chat`; }
  /** Sends what was typed. /w and a name whispers, /r answers the last whisper. */
  function submit(text, extra = {}) {
    const bug = /^\/bug(?:\s+(.*))?$/i.exec(text ?? ""); if (bug) return X.bug({ text: bug[1] ?? "" }); if (text) text = withEmoji(text); emo.shut();
    if (!text && !extra.pic) return; const w = /^\/(?:w|msg|dm|whisper|tell)\s+(.+)$/i.exec(text), r = /^\/r(?:eply)?\s+(.+)$/i.exec(text);
    if (w) { const p = nameIn(w[1], [...people.values()].filter(q => !q.mine && !q.bot && !q.np)); if (!p) return toast("Nobody by that name is here."); const rest = w[1].slice(p.name.length).trim(); tab(p.id, p.name); if (rest) send({ t: "dm", to: p.id, text: rest, ...extra }); else go(p.id); draw(); return; }
    if (r) { if (!last) return toast("Nobody's messaged you yet."); return send({ t: "dm", to: last, text: r[1], ...extra }); }
    if (cur && text[0] !== "/" && !extra.all) return send({ t: "dm", to: cur, text, ...extra }); send({ t: "chat", text, ...extra });
  }
  /** Everybody, on every planet. It costs credits. */
  function shout() { const t = el.say.value.trim(); if (!t || t[0] === "/") return toast(`Type something first, then this tells everyone on every planet for ${SHOUT} credits.`); submit(t, { all: true }); el.say.value = ""; if (phone) el.say.blur(); }
  el.say.addEventListener("keydown", e => { if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); return shout(); } const by = { ArrowUp: -44, ArrowDown: 44, PageUp: -el.log.clientHeight, PageDown: el.log.clientHeight }[e.key]; if (by) { e.preventDefault(); el.log.scrollBy({ top: by }); } else if (e.key === "Tab" && tabs.size) { e.preventDefault(); const L = [null, ...tabs.keys()]; go(L[(L.indexOf(cur) + (e.shiftKey ? L.length - 1 : 1)) % L.length]); } });
  addEventListener("wheel", e => { if (!open() || X.panels.open || el.log.contains(e.target)) return; e.preventDefault(); e.stopPropagation(); el.log.scrollTop += e.deltaY; }, { capture: true, passive: false });
  el.bl.addEventListener("focusin", () => { if (cur && tabs.get(cur)?.n) tabs.get(cur).n = 0; draw(); if (stuck) bottom(); }); el.bl.addEventListener("focusout", () => setTimeout(() => { if (open()) return; hint(); bottom(); }, 0));

  // ----- pictures -----
  /** Puts a picture where the server can hand it out, then says it. */
  async function share(url, text = "", from = "game") { const r = await fetch("/api/town/photo", { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify({ image: url }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That picture didn't go through. Try again in a moment."); submit(text, { pic: j.id, from }); }
  async function file(f) {
    if (attach.hidden) return toast("Only photos you take in the game can go in this chat."); let b; try { b = await createImageBitmap(f); } catch { return toast("I can't read that one. Try a JPG or a PNG."); }
    if (f.type === "image/gif" && f.size <= 4_000_000) { b.close(); const d = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(null); r.readAsDataURL(f); }); try { const t = el.say.value.trim(); await share(d, t[0] === "/" ? "" : t, "file"); el.say.value = ""; } catch (e) { toast(e.message); } return; } if (f.type === "image/gif") toast("That GIF's over 4 MB, so it goes as a still picture.");
    let k = min(1, 1600 / Math.max(b.width, b.height)), q = 0.86, d; const c = document.createElement("canvas"); do { c.width = Math.max(1, b.width * k); c.height = Math.max(1, b.height * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); d = c.toDataURL("image/jpeg", q); q -= 0.14; k *= 0.85; } while (d.length > 1_150_000 && q > 0.2); b.close();
    try { const t = el.say.value.trim(); await share(d, t[0] === "/" ? "" : t, "file"); el.say.value = ""; } catch (e) { toast(e.message); }
  }
  el.say.addEventListener("paste", e => { const f = [...e.clipboardData?.files ?? []].find(q => q.type.startsWith("image/")); if (f) { e.preventDefault(); file(f); } });
  /** The picture, as big as it goes. */
  function big(id, by) {
    wrap.querySelector(".picbig")?.remove(); const web = /^https:/.test(id), src = web ? id : `/town/photo/${id}.jpg`, was = document.activeElement, end = () => { box.remove(); removeEventListener("keydown", key, true); was?.focus?.({ preventScroll: true }); }, key = e => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); end(); } }, x = $("button", { type: "button", class: "btn alt", onclick: end }, "Close");
    const box = $("div", { class: "picbig", role: "dialog", "aria-label": `Picture from ${by.name}`, onclick: e => { if (e.target === box) end(); } }, $("img", { src, alt: `Picture from ${by.name}` }), $("div", { class: "row" }, $("b", { text: by.name }), web ? null : $("a", { class: "btn", href: src, download: "hometown.jpg" }, "Save it"), !web && by.id === H.you || !web && X.rank > 0 ? $("button", { type: "button", class: "btn bad", onclick: () => { send({ t: "unpic", id }); end(); } }, "Take it down") : null, x)); wrap.append(box); addEventListener("keydown", key, true); x.focus();
  }
  const gone = id => { for (const n of el.log.querySelectorAll(`.chpic img[src*="${id}"]`)) n.parentElement.replaceWith($("small", { class: "sys", text: "(picture taken down)" })); if (wrap.querySelector(`.picbig img[src*="${id}"]`)) wrap.querySelector(".picbig").remove(); };
  if (X.rules) draw();
  return {
    line, said, dm, to, block, submit, share, big, hint, draw, blocked, get cur() { return cur ? tabs.get(cur).name : placeCalled(me.dim ?? 0); },
    on(m) { if (m.e === "dm") dm(m); else if (m.e === "unpic") gone(m.id); else if (m.t === "blocks") { blocked.clear(); for (const id of m.L) blocked.add(id); } else return false; return true; },
    moved() { draw(); if (!store.get("chattold", 0)) { store.set("chattold", 1); line("", `Chat's for whoever's in the same place now, so this is ${placeCalled(me.dim ?? 0)}. Shift and Enter tells everybody for ${SHOUT} credits. Press somebody's name to message them wherever they are.`, "sys"); } },
    wipe() { for (const n of [...el.log.children]) if (!n.dataset.who) n.remove(); }
  };
}
