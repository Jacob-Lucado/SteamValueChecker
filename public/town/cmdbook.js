// The commands window: everything you can type in chat, in groups, with a search. Press one and it's ready in the chat box.
import { $, icon } from "./kit.js";
const MINE = [[0, "/w name message", "Whisper to somebody"], [0, "/r message", "Answer the last whisper"], [0, "/bug", "Tell us something's broken"], [0, "/help", "This list"]];
const GROUPS = [
  ["For everybody", "chat", "#ffd21f", "w r bug help report staff"],
  ["Looking after people", "shield", "#7fdcff", "warn mute unmute kick ban unban freeze freezeall tp bring gather unstick protect heal healall kill mod demote admin clear slow lock"],
  ["Getting about", "map", "#9be57a", "warp world planet star fly ghost god info"],
  ["The world", "sun", "#ffe14d", "day rain time weather regrow fill reset editor chests forts skip announce"],
  ["Monsters and vehicles", "paw", "#ffb066", "peace stopmobs killmobs summon car plants ophanim clearcars parkcars clearmobs"],
  ["Events and pranks", "bolt", "#d6b8ff", "event prank calm groove launch giant turn everybody fireworks countdown"],
  ["Giving things", "gift", "#ff9cc3", "give giveall items itemsall xp dustall stardust coin"]
];
const SAYS = { healall: "Everybody back to full health", fireworks: "Fireworks over the plaza", xp: "Give somebody XP", warn: "A warning on their screen", unmute: "Let them talk again", kick: "Out for a minute", unban: "Let them back in", mod: "Make somebody a mod", demote: "Take their badge", admin: "Make somebody an admin", heal: "Full health", kill: "Knock them out" };
const nameOf = c => c.slice(1).split(" ")[0];
export function openCommands(X, list, { ranks, badge, use }) {
  const all = [...MINE, ...list.filter(q => !MINE.some(m => nameOf(m[1]) === nameOf(q[1])))].map(([r, c, t]) => ({ r, name: nameOf(c), rest: c.split(" ").slice(1).join(" "), say: t && !/^[a-z]+(, [a-z]+){4,}$/i.test(t) ? t : SAYS[nameOf(c)] ?? (t ? "Pick one of these" : ""), more: null, c, t })); let only = -1, q = "";
  for (const k of all) { const m = /^(Any of: )?((?:[\w ]+, ){5,}[\w ]+)(\..*)?$/.exec(k.t ?? ""); if (m) { k.more = m[2]; k.say = (SAYS[k.name] ?? (k.name === "car" ? "Put a vehicle in front of you" : "Pick one of these")) + (m[3] ?? ""); } }
  const body = $("div", { class: "cbk" }), top = Math.max(0, ...all.map(k => k.r));
  const row = k => $("div", { class: "cbr" }, $("button", { type: "button", class: "cbt", "aria-label": `Type ${k.c} in chat`, onclick: () => use(`/${k.name}${k.rest ? " " : ""}`) }, $("b", { text: `/${k.name}` }), k.rest ? $("i", { text: k.rest }) : null), k.r ? badge(k.r) : null, $("p", { text: k.say }), k.more ? $("details", {}, $("summary", { text: `See all ${k.more.split(", ").length}` }), $("div", { class: "cbm" }, k.more.split(", ").map(w => $("button", { type: "button", onclick: () => use(`/${k.name} ${w}`) }, w)))) : null);
  function draw() {
    const w = q.trim().toLowerCase().replace(/^\//, ""), L = all.filter(k => (only < 0 || k.r === only) && (!w || `${k.name} ${k.say} ${k.more ?? ""}`.toLowerCase().includes(w))), used = new Set(); const kids = GROUPS.map(([t, ic, c, names]) => { const N = names.split(" "), G = L.filter(k => N.includes(k.name)).sort((a, b) => N.indexOf(a.name) - N.indexOf(b.name)); G.forEach(k => used.add(k)); return G.length ? $("section", { vars: { "--c": c } }, $("h3", {}, icon(ic, 24), t), $("div", { class: "cbg" }, G.map(row))) : null; }); const rest = L.filter(k => !used.has(k)); if (rest.length) kids.push($("section", { vars: { "--c": "#fff" } }, $("h3", {}, icon("star", 24), "More"), $("div", { class: "cbg" }, rest.map(row))));
    body.replaceChildren(...(L.length ? kids.filter(Boolean) : [$("p", { class: "hint", text: "Nothing matches that." })]));
  }
  const find = $("input", { type: "search", class: "cbf", placeholder: "Find a command", "aria-label": "Find a command", oninput: e => { q = e.target.value; draw(); } }), seg = top ? $("div", { class: "seg" }, [[-1, "All"], [0, "Everybody"], ...[1, 2, 3].filter(r => r <= top).map(r => [r, ranks[r]])].map(([v, n]) => $("button", { type: "button", class: v === only ? "on" : "", onclick: e => { only = v; for (const s of seg.children) s.className = s === e.currentTarget ? "on" : ""; draw(); } }, n))) : null;
  draw(); X.panels.show("cmds", "Commands", $("div", { class: "cbw" }, $("div", { class: "cbh" }, find, seg), $("p", { class: "hint", text: "Press a command to put it in the chat box. The lighter words are yours to fill in." }), body), { wide: true });
}
