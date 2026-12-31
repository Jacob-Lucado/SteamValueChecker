// The backpack, and the eight slots you carry on the bar.
import * as G from "./gear.js";
import * as CR from "./craft.js";
import { $, icon, sound } from "./kit.js";
import { face } from "./crafting.js";

import { KIT, nameOf, only, owns } from "./bar.js";

export function makePack(X, { mat, close }) {
  const { S, send } = X; let sel = null, sort = "all", drag = null;
  const worn = () => (S.bag.armor ? `armor${S.bag.armor}` : null), art = (k, n) => (KIT[k] ? icon(KIT[k][1], Math.round(n * 0.62)) : face($, icon, k, n)), hue = k => (S.bag.gear[k] ? G.LEVELS[S.bag.gear[k] - 1][1] : /^armor/.test(k) ? "#7fd0ff" : "#8f7bd1");
  const again = () => { if (X.panels.open === "bag") X.panels.bag("pack"); };
  const place = (k, i) => { if (/^armor/.test(k)) return X.toast("You're already wearing that."); if (only(k)) { X.off.put(k); return again(); } X.bar.put(k, i); sound.play("item_equip", 0.25); again(); };
  // ----- dragging: from the backpack to the bar, along the bar, or off it -----
  function grab(e, k, from = -1) {
    if (e.button > 0 || /^armor/.test(k)) return; const x0 = e.clientX, y0 = e.clientY; let ghost = null;
    const over = q => document.elementFromPoint(q.clientX, q.clientY)?.closest?.("[data-slot]"), move = q => { if (!ghost) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 7) return; drag = k; ghost = $("div", { class: "pkghost" }, art(k, 58)); document.body.append(ghost); document.body.classList.add("dragging"); } q.preventDefault(); ghost.style.transform = `translate(${q.clientX - 34}px, ${q.clientY - 34}px)`; for (const s of document.querySelectorAll(".pkbar .hit")) s.classList.remove("hit"); over(q)?.classList.add("hit"); };
    const up = q => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); if (!ghost) return; ghost.remove(); document.body.classList.remove("dragging"); const s = q.type === "pointerup" ? over(q) : null; sel = k; if (s) place(k, Number(s.dataset.slot)); else if (from >= 0 && q.type === "pointerup") { X.bar.drop(from); again(); } setTimeout(() => { drag = null; }, 0); };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  const pick = k => { if (drag) return; sel = k; again(); };
  /** One thing in the backpack. */
  function cell(k, slots) {
    const it = G.ITEMS[k], n = it && it.max > 1 ? S.bag.items[k] : 0, i = slots.indexOf(k); return $("button", { type: "button", class: "pkc" + (sel === k ? " on" : ""), vars: { "--c": hue(k) }, data: { k }, "aria-pressed": String(sel === k), "aria-label": `${/^armor/.test(k) ? CR.nameOf(k) : nameOf(k)}${n ? `, ${n}` : ""}`, title: /^armor/.test(k) ? CR.nameOf(k) : nameOf(k), onpointerdown: e => grab(e, k), onclick: () => pick(k), ondblclick: () => { if (/^armor/.test(k)) return; X.hold(k); close(); } }, art(k, 58), n ? $("b", { text: String(n) }) : null, i >= 0 ? $("kbd", { text: String(i + 1) }) : /^armor/.test(k) ? $("kbd", { text: "On" }) : X.off?.k === k ? $("kbd", { text: "Off hand" }) : null);
  }
  function about(k) {
    const B = S.bag, t = G.TOOLS[k], it = G.ITEMS[k], on = X.bar.has(k); if (!k) return $("aside", { class: "pkinfo" }, $("p", { class: "hint", text: "Pick something to see what it does." }));
    if (/^armor/.test(k)) { const a = B.armor, next = Object.values(CR.RECIPES).find(r => CR.armorOf(r.out) === a + 1); return $("aside", { class: "pkinfo" }, $("div", { class: "pkart", vars: { "--c": hue(k) } }, art(k, 124)), $("h3", { text: CR.ARMOR[a][0] }), $("p", { text: `You're wearing it. Monsters do ${Math.round(CR.ARMOR[a][1] * 100)}% less damage to you.` }), next ? $("button", { type: "button", class: "btn", onclick: () => X.craft.open(next.at) }, icon("hammer", 17), `Make ${CR.ARMOR[a + 1][0].toLowerCase()}`) : $("p", { class: "max", text: "As good as it gets" })); }
    const lv = B.gear[k], ch = B.charm?.[k], mul = ch === "sharp" ? 1.15 : 1, up = t && lv < G.LEVELS.length ? G.upCost(k, lv) : null, dmg = l => Math.round(t.dmg * G.LEVELS[l - 1][2] * mul);
    return $("aside", { class: "pkinfo" }, $("div", { class: "pkart", vars: { "--c": hue(k) } }, art(k, 124)), $("h3", { text: nameOf(k) }), t ? $("p", { class: "lvl", vars: { "--c": hue(k) } }, $("span", { class: "rarb", text: G.LEVELS[lv - 1][0] }), ` ${dmg(lv)}${t.pellets ? ` x ${t.pellets}` : ""} damage`) : it?.max > 1 ? $("p", { class: "lvl", text: `You have ${B.items[k]} of ${it.max}` }) : null, $("p", { text: t?.info ?? it?.info ?? KIT[k][2] }), ch ? $("p", { class: "chline", css: { color: CR.CHARMS[ch][3] }, text: `${CR.CHARMS[ch][0]}. ${CR.CHARMS[ch][1]}` }) : null,
      $("div", { class: "row" }, it?.off ? $("button", { type: "button", class: "btn", onclick: () => { X.off.put(k); again(); } }, X.off.k === k ? "Put it away" : "In your other hand") : null, only(k) ? null : $("button", { type: "button", class: "btn" + (it?.off ? " alt" : ""), onclick: () => { close(); X.hold(k); } }, k === "build" ? "Open the builder" : "Hold it"), only(k) ? null : on ? $("button", { type: "button", class: "btn alt", onclick: () => { X.bar.drop(X.bar.list().indexOf(k)); again(); } }, "Take off the bar") : $("button", { type: "button", class: "btn alt", onclick: () => { const L = X.bar.list(), free = L.indexOf(null); if (free < 0) return X.toast("The bar's full. Pick the slot you want to swap."); place(k, free); } }, "Put on the bar")),
      up ? $("div", { class: "pkup" }, $("b", { text: `Make it ${G.LEVELS[lv][0].toLowerCase()} for ${dmg(lv + 1)} damage` }), $("div", { class: "cost" }, Object.entries(up).map(([m, n]) => mat(m, n, B.inv[m] ?? 0))), $("button", { type: "button", class: "btn small", disabled: !G.canPay(B.inv, up), onclick: () => send({ t: "up", k }) }, icon("up", 15), "Upgrade")) : t ? $("p", { class: "max", text: "As good as it gets" }) : null);
  }
  function page() {
    const B = S.bag, slots = X.bar.list(), land = S.myPlot !== null, tools = Object.keys(G.TOOLS).filter(k => B.gear[k]).sort((a, b) => (b === "pick") - (a === "pick") || B.gear[b] - B.gear[a]), items = Object.keys(G.ITEMS).filter(k => k !== "board" && B.items[k] > 0), kit = Object.keys(KIT).filter(k => k !== "hands" && owns(B, k, land)), w = worn();
    const L = sort === "gear" ? [...tools, w].filter(Boolean) : sort === "items" ? items : sort === "kit" ? kit : [...tools, w, ...items, ...kit].filter(Boolean); if (!sel || !(sel === w || owns(B, sel, land))) sel = X.held() ?? "pick";
    const empty = Math.max(0, Math.ceil(Math.max(L.length + 1, 24) / 8) * 8 - L.length), mats = Object.keys(G.MATS).filter(k => B.inv[k] > 0);
    return $("div", { class: "pk" }, $("div", { class: "pkmain" }, $("div", { class: "seg" }, [["all", "Everything"], ["gear", "Weapons and tools"], ["items", "Supplies"], ["kit", "Everyday"]].map(([k, n]) => $("button", { type: "button", class: sort === k ? "on" : "", "aria-pressed": String(sort === k), onclick: () => { sort = k; again(); } }, n))),
      $("div", { class: "pkgrid" }, L.map(k => cell(k, slots)), Array.from({ length: empty }, () => $("i", { class: "pkc none" }))), $("h4", { text: "Materials" }), mats.length ? $("div", { class: "pkmats" }, mats.map(k => $("span", { class: "mat big", vars: { "--c": G.MATS[k][1] } }, icon(k, 22), $("b", { text: String(B.inv[k]) }), $("small", { text: G.MATS[k][0] })))) : $("p", { class: "hint", text: "Chop a tree or hit a rock to get started." }), $("button", { type: "button", class: "btn small", onclick: () => X.craft.open() }, icon("hammer", 16), "Craft something")), about(sel),
    $("div", { class: "pkbar" }, $("small", { text: X.touch ? "Your bar. Pick something, then tap a slot." : "Your bar. Drag things here, or point at one and press 1 to 8." }), $("div", {}, slots.map((k, i) => $("button", { type: "button", class: "pkc" + (k ? "" : " none") + (k && k === X.held() ? " held" : ""), vars: { "--c": k ? hue(k) : "#8f7bd1" }, data: k ? { slot: i, k } : { slot: i }, "aria-label": k ? `Slot ${i + 1}, ${nameOf(k)}` : `Slot ${i + 1}, empty`, onpointerdown: e => { if (k) grab(e, k, i); }, onclick: () => { if (drag) return; if (sel && sel !== k && !X.bar.has(sel)) return place(sel, i); if (k) pick(k); else if (sel) place(sel, i); } }, k ? art(k, 54) : null, k && G.ITEMS[k]?.max > 1 ? $("b", { text: String(B.items[k]) }) : null, $("kbd", { text: String(i + 1) }))))));
  }
  let hover = null; document.addEventListener("pointerover", e => { hover = e.target.closest?.(".pk [data-k]") ?? null; });
  window.addEventListener("keydown", e => { const n = /^Digit([1-8])$/.exec(e.code); if (!n || X.panels?.open !== "bag" || !document.querySelector(".pk") || e.target.matches?.("input, textarea")) return; e.stopImmediatePropagation(); e.preventDefault(); const k = (hover?.isConnected && hover.dataset.k) || sel; if (k) { sel = k; place(k, Number(n[1]) - 1); } }, true);
  return { page };
}
