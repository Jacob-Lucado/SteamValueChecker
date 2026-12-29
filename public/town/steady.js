// Menus get rebuilt whenever something changes. This keeps your place when they do: how far you'd scrolled, and the box you were typing in.
const SKIP = /^(on|same|new|got|hot|me|next|off)$/, WHERE = ".sheet, [role=dialog], .hbside, .mv, .photo, .phone";
const nameOf = n => n.tagName + [...n.classList].filter(c => !SKIP.test(c)).map(c => "." + CSS.escape(c)).join("");
const boxOf = n => n.closest(WHERE), view = b => [...b.querySelectorAll("[aria-current=page], [aria-selected=true], .tabs .on, .side .on, .seg .on")].map(n => n.dataset.k ?? n.textContent.replace(/[\d.,:]+/g, "")).join("|");
/** Where a thing sits inside its window, in a way that still works after the window's been rebuilt. */
const trail = (n, b) => { const s = nameOf(n); return [s, [...b.querySelectorAll(s)].indexOf(n)]; }, find = (b, [s, i]) => b.querySelectorAll(s)[i] ?? null;
export function keepSteady(root) {
  const seen = new Map(); let typing = null;
  const look = b => (b.isConnected && !b.hidden ? b : null);
  root.addEventListener("scroll", e => { const n = e.target; if (!(n instanceof Element)) return; const b = boxOf(n); if (!b || n.classList.contains("sheet")) return; const t = trail(n, b), key = t.join("#") + nameOf(b); if (n.scrollTop < 2 && n.scrollLeft < 2) { seen.delete(key); return; } seen.delete(key); seen.set(key, { n, b, t, top: n.scrollTop, left: n.scrollLeft, v: view(b) }); if (seen.size > 10) seen.delete(seen.keys().next().value); }, { capture: true, passive: true });
  const type = e => { const n = e.target; if (!n.matches?.("input, textarea")) { typing = null; return; } const b = boxOf(n); let a = null, z = null; try { a = n.selectionStart; z = n.selectionEnd; } catch { /* some boxes don't have a cursor */ } typing = b && { n, b, t: trail(n, b), v: view(b), label: n.placeholder + n.ariaLabel, a, z, text: n.value }; };
  for (const k of ["focusin", "input", "keyup", "click"]) root.addEventListener(k, type, true); root.addEventListener("focusout", e => { if (e.relatedTarget) typing = null; }, true);
  const same = q => { const b = look(q.b) ?? (q.b.isConnected ? null : [...root.querySelectorAll(nameOf(q.b))].find(look)); return b && view(b) === q.v ? b : null; };
  new MutationObserver(() => {
    for (const [k, q] of seen) { if (q.n.isConnected) { if (q.b.hidden) seen.delete(k); continue; } const b = same(q), n = b && find(b, q.t); if (!n) { seen.delete(k); continue; } q.n = n; q.b = b; if (n.scrollTop < 2) n.scrollTop = q.top; if (n.scrollLeft < 2) n.scrollLeft = q.left; }
    if (typing && !typing.n.isConnected) { const q = typing, b = same(q), n = b && find(b, q.t); typing = null; if (n && document.activeElement === document.body && n.placeholder + n.ariaLabel === q.label) { if (!n.value && q.text && n.type !== "checkbox") n.value = q.text; n.focus({ preventScroll: true }); try { if (q.a !== null) n.setSelectionRange(q.a, q.z); } catch { /* no cursor to put back */ } } }
  }).observe(root, { childList: true, subtree: true });
}
/** Fresh news shouldn't rebuild a window while you've got a dropdown open or a slider held. It waits until you've let go. */
export function patient(host, fn) {
  let due = null, held = false; const busy = () => held || document.activeElement?.tagName === "SELECT" && host.contains(document.activeElement), go = () => setTimeout(() => { if (due && !busy()) { const a = due; due = null; fn(...a); } }, 60);
  host.addEventListener("pointerdown", () => { held = true; }, true); addEventListener("pointerup", () => { if (held) { held = false; go(); } }, true); addEventListener("pointercancel", () => { held = false; go(); }, true); host.addEventListener("change", e => { if (e.target.tagName === "SELECT") e.target.blur(); go(); }, true); host.addEventListener("focusout", go, true);
  return (...a) => { const e = window.event; if (!host.hidden && busy() && (!e || e.type === "message")) { due = a; return; } due = null; fn(...a); };
}
