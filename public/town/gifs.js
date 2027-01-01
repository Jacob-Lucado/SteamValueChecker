// The GIF button in the chat: search when the site has a GIPHY key, and a place to paste a link either way.
import { $ } from "./kit.js";
export function makeGifs({ host, say, send, toast, mine, canUpload }) {
  let box = null, soon = 0; const shut = () => { box?.remove(); box = null; };
  async function look(grid, find, note) {
    const q = find.value.trim(); if (/^https:\/\//i.test(q)) return; try { const r = await fetch(`/api/town/gifs?q=${encodeURIComponent(q)}`), j = await r.json().catch(() => ({})); if (!box) return; if (!r.ok) throw new Error(j.error); if (!j.on) { find.placeholder = "Paste a GIPHY or Tenor link"; note.textContent = "Find one on giphy.com or tenor.com, copy its link, and paste it here or straight into the chat."; grid.hidden = true; return; }
      note.textContent = "Powered by GIPHY"; grid.replaceChildren(...(j.list.length ? j.list.map(g => $("button", { type: "button", class: "gifb", "aria-label": g.name || "GIF", onclick: () => { send(g.url); shut(); } }, $("img", { src: g.small, alt: "", loading: "lazy" }))) : [$("p", { text: "Nothing by that name." })])); } catch (e) { note.textContent = e.message || "That didn't work. You can still paste a link."; }
  }
  function open() {
    if (box) return shut(); const grid = $("div", { class: "gifg" }), note = $("small"), go = () => { const v = find.value.trim(); if (/^https:\/\/([\w-]+\.)*(giphy|tenor)\.com\//i.test(v)) { send(v); shut(); say.focus(); } else if (/^https?:/i.test(v)) toast("Only GIPHY and Tenor links turn into GIFs."); };
    const find = $("input", { type: "text", maxlength: 300, placeholder: "Find a GIF, or paste a link", "aria-label": "Find a GIF or paste a link", oninput: () => { clearTimeout(soon); soon = setTimeout(() => look(grid, find, note), 350); }, onpaste: () => setTimeout(go, 0), onkeydown: e => { e.stopPropagation(); if (e.key === "Escape") { shut(); say.focus(); } if (e.key === "Enter") { e.preventDefault(); go(); } } });
    box = $("div", { class: "empick" }, find, grid, $("div", { class: "giff" }, note, canUpload() ? $("button", { type: "button", class: "btn small", onclick: () => { shut(); mine(); } }, "One of mine") : null)); say.form.append(box); find.focus(); void look(grid, find, note);
  }
  host.addEventListener("focusout", () => setTimeout(() => { if (box && !host.contains(document.activeElement)) shut(); }, 0)); return { open, shut };
}
