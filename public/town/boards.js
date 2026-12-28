// The Ads page in the staff panel: what's showing on the island, how it's doing, and a form to make more.
import { $, icon } from "./kit.js";

// Pictures come from our own folder. This path keeps them in the staff's own panel even with an ad blocker on.
const pic = v => (v ? v.replace(/^\/ads\//, "/town/pic/") : v), KINDS = [["card", "Card"], ["image", "Picture"], ["video", "Clip"], ["youtube", "YouTube"]];
const PLACES = { town: "Hometown", site: "The website", arcade: "The Arcade", junkies: "Game Junkies" };
const fresh = () => ({ id: null, kind: "card", name: "", title: "", text: "", button: "", url: "", image: null, video: null, youtube: "", colors: ["#1b1f4a", "#6d5cff"], places: Object.keys(PLACES), on: true, secs: 14, repeat: 0 });
const address = u => { try { return new URL(u, location.origin).href; } catch { return null; } }, short = u => { const a = address(u); return a ? a.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "").slice(0, 46) : u; };

export function makeBoards(X, { adm, b, why, redraw, D }) {
  let form = null, busy = false, saving = 0;
  const link = u => $("a", { class: "plink", href: address(u) ?? "#", target: "_blank", rel: "noopener" }, short(u), icon("out", 13));
  /** How it'll look. */
  function shot(a) {
    const art = a.kind === "youtube" ? /(?:[?&]v=|youtu\.be\/|shorts\/|live\/|embed\/)([A-Za-z0-9_-]{11})/.exec(a.youtube ?? "")?.[1] ?? (/^[A-Za-z0-9_-]{11}$/.test(a.youtube ?? "") ? a.youtube : null) : null, src = a.kind === "youtube" ? art && `https://i.ytimg.com/vi/${art}/hqdefault.jpg` : pic(a.image);
    const inside = [a.kind === "video" && a.video ? Object.assign($("video", { loop: true, autoplay: true, playsinline: true }), { muted: true, src: pic(a.video) }) : src ? $("img", { src, alt: "", loading: "lazy" }) : null, a.kind === "card" || a.title || a.text ? $("span", { class: "ptext" }, a.title ? $("b", { text: a.title }) : a.kind === "card" ? $("b", { text: "Your headline" }) : null, a.text ? $("small", { text: a.text }) : null, a.button && a.url ? $("em", { text: a.button }) : null) : null], css = { background: `linear-gradient(120deg, ${a.colors?.[0] ?? "#1b1f4a"}, ${a.colors?.[1] ?? "#6d5cff"})` };
    return a.url && address(a.url) ? $("a", { class: `pshow k-${a.kind}`, css, href: address(a.url), target: "_blank", rel: "noopener", title: `Opens ${short(a.url)}` }, ...inside) : $("div", { class: `pshow k-${a.kind}`, css }, ...inside);
  }
  async function send(file, k) {
    busy = true; redraw(); try { const r = await fetch("/api/admin/pics/upload", { method: "POST", headers: { "X-Requested-With": "dashboard" }, body: file }), j = await r.json(); if (!r.ok) throw new Error(j.error); if (k === "video" && j.kind !== "video") throw new Error("That's a picture. Pick an MP4 or WebM."); if (k === "image" && j.kind === "video") throw new Error("That's a clip. Pick a picture, or switch to Clip."); if (form) form[k] = j.url; } catch (e) { X.toast(e.message || "That didn't upload."); } busy = false; redraw();
  }
  function editor() {
    const f = form, view = $("div", { class: "pview" }, shot(f)), again = () => view.replaceChildren(shot(f));
    const inp = (k, label, max, hint = "", type = "text") => $("label", { class: "bf" }, $("span", { text: label }), $("input", { type, maxlength: max, value: String(f[k] || ""), placeholder: hint, min: 0, oninput: e => { f[k] = type === "number" ? Number(e.target.value) || 0 : e.target.value; again(); } }));
    const color = i => $("label", { class: "bf" }, $("span", { text: i ? "Second color" : "First color" }), $("input", { type: "color", value: f.colors[i], oninput: e => { f.colors[i] = e.target.value; again(); } })), up = (k, accept, name) => $("label", { class: "btn small alt up" }, busy ? "Uploading" : f[k] ? `Change the ${name}` : `Pick a ${name}`, $("input", { type: "file", accept, disabled: busy, onchange: e => { if (e.target.files[0]) void send(e.target.files[0], k); } }));
    return $("form", { class: "pform", onsubmit: e => { e.preventDefault(); saving = Date.now(); adm("ad", { do: "save", ad: f }); } }, $("h4", { text: f.id ? "Change this ad" : "A new ad" }), $("div", { class: "seg" }, KINDS.map(([k, n]) => $("button", { type: "button", class: f.kind === k ? "on" : "", "aria-pressed": String(f.kind === k), onclick: () => { f.kind = k; redraw(); } }, n))),
      $("div", { class: "pcols" }, $("div", {}, f.kind === "youtube" ? inp("youtube", "YouTube link", 200, "https://youtu.be/...") : null, f.kind === "video" ? up("video", "video/mp4,video/webm", "clip") : null, f.kind === "card" || f.kind === "image" ? up("image", "image/png,image/jpeg,image/webp,image/gif", "picture") : null, inp("title", "Headline", 60, "Never overpay for a game again"), inp("text", "A line under it", 140), inp("url", "Where a click goes", 600, "https://yoursite.com or /town"), inp("button", "Words on the button", 24, "Take a look")), $("div", {}, view, f.kind === "card" ? $("div", { class: "row" }, color(0), color(1)) : null, $("div", { class: "row pnums" }, inp("secs", "Seconds on screen", 3, "", "number"), inp("repeat", "Play it every (minutes)", 4, "Leave empty for the normal rotation", "number")))),
      $("div", { class: "bf" }, $("span", { text: "Where it shows" }), $("div", { class: "seg" }, Object.entries(PLACES).map(([k, n]) => { const on = f.places.includes(k); return $("button", { type: "button", class: on ? "on" : "", "aria-pressed": String(on), onclick: () => { f.places = on ? f.places.filter(p => p !== k) : [...f.places, k]; redraw(); } }, n); }))),
      $("div", { class: "row" }, $("button", { type: "submit", class: "btn small", disabled: busy }, icon("check", 15), f.id ? "Save changes" : "Add it"), b("Never mind", () => { form = null; redraw(); })));
  }
  function one(a) {
    const sees = `${a.seen.toLocaleString()} seen, ${a.click.toLocaleString()} click${a.click === 1 ? "" : "s"}`; return $("article", { class: "pcardy" + (a.on ? "" : " off") }, shot(a), $("div", { class: "pinfo" }, $("b", { text: a.name || a.title || "Untitled" }), $("small", { text: `${a.on ? "Showing" : "Switched off"}. ${sees}.` }), a.url ? link(a.url) : $("small", { text: "No link on this one" }), $("small", { text: `${a.places.map(p => PLACES[p]).join(", ")}${a.repeat ? `. Plays every ${a.repeat} min` : ""}` })),
      $("div", { class: "acts2" }, b("Play now", () => { adm("ad", { k: a.id }); X.toast("Playing for everybody."); }, "", "play"), ["video", "youtube"].includes(a.kind) ? b("Big screens", () => { adm("ad", { k: a.id, screens: true }); X.toast("On the big screens now."); }, "alt", "tv") : null, b(a.on ? "Turn off" : "Turn on", () => adm("ad", { k: a.id, do: "turn", on: !a.on })), a.kind === "code" ? null : b("Edit", () => { form = { ...fresh(), ...structuredClone(a), youtube: a.youtube ? `https://youtu.be/${a.youtube}` : "" }; redraw(); }), b("Delete", () => why(`Delete "${a.name || a.title || "this ad"}" for good?`, () => adm("ad", { k: a.id, do: "remove" }), { word: "Delete it", bare: true }), "bad")));
  }
  return {
    /** The server saved it, so the form can go. */
    saved() { if (saving && Date.now() - saving < 8000) { form = null; X.toast("Saved. It's in the rotation."); } saving = 0; },
    page() {
      const L = D().ads ?? [], R = D().adrules ?? {}, on = $("input", { type: "checkbox", class: "sw_", checked: R.on !== false, "aria-label": "Ads on", onchange: e => adm("ad", { do: "rules", on: e.target.checked }) });
      return [$("div", { class: "ptop" }, $("div", {}, $("h4", { text: `${L.filter(a => a.on).length} showing, ${L.length} in all` }), $("small", { text: "They take turns on the billboards, the posters and the corner of the screen." })), form ? null : b("Add an ad", () => { form = fresh(); redraw(); }, "", "plus")), form ? editor() : null,
        $("div", { class: "prules" }, $("label", { class: "opt" }, $("span", {}, $("b", { text: "Show ads" }), $("small", { text: "Everywhere: the island, the site and the Arcade" })), on), $("div", { class: "opt" }, $("span", {}, $("b", { text: "One every" }), $("small", { text: "For each person" })), $("div", { class: "seg" }, [5, 12, 20, 30, 60].map(m => $("button", { type: "button", class: R.every === m ? "on" : "", onclick: () => adm("ad", { do: "rules", every: m }) }, `${m} min`))))),
        L.length ? $("div", { class: "pgrid" }, L.map(one)) : $("p", { class: "hint", text: "Nothing here yet. Press Add an ad, or bring back the ten that came with the game." }), $("div", { class: "row" }, b("Bring back the ones that came with it", () => adm("ad", { do: "starters" })))];
    }
  };
}
