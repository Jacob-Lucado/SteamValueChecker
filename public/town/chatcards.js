// Links in the chat: short ones you can click, a card that says what each is, and buttons to play it, keep it or send it to a TV.
import { $, icon } from "./kit.js";
const KIND = { video: ["Video", "tv"], song: ["Song", "note"], radio: ["Radio", "radio"], page: ["Link", "eye"] };
export function makeChatCards(X, { log, send, toast }) {
  const lately = []; let mix = [], asked = false;
  const link = q => { const a = $("a", { class: "chlink", href: `https://${q.s}`, target: "_blank", rel: "noopener noreferrer", text: q.s, "data-tip": `Goes to ${q.h}` }); return a; };
  /** A chat message with its links picked out. */
  const words = (text, L) => { let out = [text]; for (const q of L ?? []) out = out.flatMap(s => { if (typeof s !== "string" || !q.s) return [s]; const P = s.split(q.s); return P.flatMap((v, i) => (i ? [link(q), v] : [v])); }); return out.filter(v => v !== ""); };
  /** Where it can go right now: the TV you're at, and every big screen you're allowed to use. */
  const screens = () => { const own = X.screens.close(X.me), staff = X.rank > 0, may = staff || X.rules?.tv !== false; return [own && may ? [own, "This TV"] : null, ...(staff || X.rules?.plaza ? [["plaza", "Plaza stage"]] : []), ...(may ? [["s1", "Neon Heights"], ["s2", "The beach"], ["s3", "The caves"], ["s4", "The speedway"], ["s5", "Undertown"]] : [])].filter(Boolean); };
  const put = (c, on) => { if (c.kind === "radio") send({ t: "tv", url: c.src, name: c.title, on }); else send({ t: "tv", add: c.src, on }); };
  function menu(at, c) {
    const old = at.parentElement.querySelector(".chmenu"); if (old) return old.remove(); const L = screens(), b = (name, ic, f) => $("button", { type: "button", onclick: () => { f(); m.remove(); } }, icon(ic, 15), name), m = $("div", { class: "chmenu" }, ...L.map(([k, n]) => b(n, "tv", () => put(c, k))),
      c.kind === "radio" && X.S?.myPlot !== null ? b("The radio at my place", "radio", () => send({ t: "hradio", slot: X.S.myPlot, url: c.src, name: c.title })) : null, c.kind === "radio" && (X.rank > 0 || X.rules?.radio) ? b("The whole town's radio", "radio", () => send({ t: "radio", url: c.src, name: c.title })) : null, c.kind !== "radio" ? b("Only me", "eye", () => X.pc.play(c.src, c.title)) : null); at.after(m); m.scrollIntoView({ block: "nearest" });
  }
  /** The card itself. id: which one it is on the server. s: its short link. */
  function card(id, s, c, plain = false) {
    const play = Boolean(c.src), [name, ic] = KIND[c.kind] ?? KIND.page, go = play ? $("button", { type: "button", class: "chb go", onclick: () => menu(go, c) }, icon("play", 14), "Play on") : null;
    return $("article", { class: `chcard k-${c.kind}` }, c.pic ? $("img", { src: `/town/link/${c.pic}`, alt: "", loading: "lazy", onerror: e => e.target.replaceWith($("span", { class: "chp" }, icon(ic, 26))) }) : $("span", { class: "chp" }, icon(ic, 26)), $("div", {}, $("small", { text: `${name} from ${c.site || c.host}` }), $("b", { text: c.title }), c.text ? $("p", { text: c.text }) : null, $("div", { class: "chbs" }, go, play && !plain ? $("button", { type: "button", class: "chb", onclick: () => send({ t: "mix", add: id }) }, icon("heart", 14), "Save") : null, s ? $("a", { class: "chb", href: `https://${s}`, target: "_blank", rel: "noopener noreferrer" }, "Open") : null, s && !plain ? $("button", { type: "button", class: "chb", onclick: async e => { const t = e.currentTarget; try { await navigator.clipboard.writeText(`https://${s}`); t.textContent = "Copied"; } catch { toast(s); } } }, "Copy") : null)));
  }
  return {
    words,
    got(m) { const n = card(m.id, m.s, m.c); lately.unshift({ id: m.id, s: m.s, c: m.c }); lately.length = Math.min(lately.length, 12); const line = log.querySelector(`[data-n="${Number(m.n)}"]`); if (line) line.after(n); else log.append(n); n.classList.add("new"); setTimeout(() => n.classList.remove("new"), 14_000); log.scrollTop = 1e6; if (m.c.src && !X.toldLinks) { X.toldLinks = true; toast(`Press ${X.keyName("KeyT")}, then click the card to play it or keep it.`); } },
    mine(L) { mix = L ?? []; if (X.panels.open === "tv") X.panels.tv(); },
    /** The playlist page in the TV window. on: which screen to play on. */
    page(on) {
      if (!asked) { asked = true; send({ t: "mix" }); } const inp = $("input", { type: "text", placeholder: "Paste a video, a song or a station", "aria-label": "Link to keep", maxlength: "1500" }), L = lately.filter(q => q.c.src && !mix.some(v => v.src === q.c.src)).slice(0, 5);
      return $("div", { class: "mixp" }, $("form", { class: "row", onsubmit: e => { e.preventDefault(); if (inp.value.trim()) { send({ t: "mix", url: inp.value.trim() }); inp.value = ""; } } }, inp, $("button", { type: "submit", class: "btn small" }, icon("heart", 15), "Keep it")), mix.length ? $("div", { class: "row" }, $("button", { type: "button", class: "btn small", onclick: () => send({ t: "mix", on, all: true }) }, icon("play", 15), "Play the first five"), $("small", { text: `${mix.length} saved` })) : $("p", { class: "hint", text: "Your playlist's empty. Paste a link here, or press Save on any song, video or station somebody posts in chat." }),
        mix.length ? $("ul", { class: "mixl" }, mix.map((q, i) => $("li", {}, q.id ? $("img", { src: `https://i.ytimg.com/vi/${q.id}/default.jpg`, alt: "", loading: "lazy" }) : icon(KIND[q.kind]?.[1] ?? "note", 24), $("b", { text: q.title }), $("button", { type: "button", class: "btn small", onclick: () => send({ t: "mix", on, one: i }) }, "Play"), q.kind !== "radio" ? $("button", { type: "button", class: "btn small alt", onclick: () => { X.panels.close(); X.pc.play(q.src, q.title); } }, "Only me") : null, $("button", { type: "button", class: "xb", "aria-label": `Take out ${q.title}`, onclick: () => send({ t: "mix", del: i, src: q.src }) }, icon("close", 14))))) : null,
        L.length ? $("h4", { text: "From the chat" }) : null, L.length ? $("div", { class: "mixc" }, L.map(q => card(q.id, q.s, q.c))) : null);
    }
  };
}
