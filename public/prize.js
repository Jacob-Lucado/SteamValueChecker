// The page behind a prize link. It asks who you are before it shows anything worth having.
const token = location.pathname.split("/").pop(), box = document.getElementById("box");
const el = (tag, p = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(p)) k === "text" ? n.textContent = v : k.startsWith("on") ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v); n.append(...kids.filter(Boolean)); return n; };
const show = (...k) => box.replaceChildren(...k.filter(Boolean)), art = d => d.image ? el("img", { class: "art", src: d.image, alt: d.game }) : null;
async function open(d, b) {
  b.disabled = true; const r = await fetch(`/api/prize/${token}`, { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: "{}" }).catch(() => null), j = await r?.json().catch(() => null);
  if (!r?.ok) { b.disabled = false; b.textContent = "That didn't work. Try again"; return; }
  const link = /^https:\/\//i.test(j.key), copy = el("button", { class: "btn", type: "button", text: "Copy it", onclick: async () => { try { await navigator.clipboard.writeText(j.key); copy.textContent = "Copied"; } catch { getSelection().selectAllChildren(key); } } }), key = el("code", { class: "key", text: j.key });
  show(art(d), el("h1", { text: d.game }), el("p", { text: "Here it is. Enjoy it, you earned it." }), key, el("div", { class: "row" }, copy, j.steam ? el("a", { class: "btn alt", href: `https://store.steampowered.com/account/registerkey?key=${encodeURIComponent(j.key)}`, target: "_blank", rel: "noopener noreferrer", text: "Add it on Steam" }) : link ? el("a", { class: "btn alt", href: j.key, target: "_blank", rel: "noopener noreferrer", text: "Open the link" }) : null), el("small", { text: "You can come back to this page if you need it again. Don't share the key." }));
}
(async () => {
  const r = await fetch(`/api/prize/${token}`).catch(() => null), d = r?.ok ? await r.json() : null;
  if (!d) show(el("h1", { text: "There's nothing here" }), el("p", { text: "This prize link doesn't work. Check that you copied all of it." }), el("a", { class: "btn", href: "/town", text: "Play Hometown" }));
  else if (!d.signedIn) show(art(d), el("h1", { text: d.game }), el("p", { text: "Somebody found the hidden coin and won this. Sign in with the Discord account that found it to get the key." }), el("a", { class: "btn", href: `/auth/login?next=prize-${token}`, text: "Sign in with Discord" }));
  else if (!d.yours) show(el("h1", { text: "This one isn't yours" }), el("p", { text: "It belongs to the person who found the coin. There's always another one hidden somewhere." }), el("a", { class: "btn", href: "/town", text: "Go look for it" }));
  else { const b = el("button", { class: "btn", type: "button", text: "Show my key", onclick: () => open(d, b) }); show(art(d), el("h1", { text: `You won ${d.game}` }), el("p", { text: "You found the hidden coin before anybody else did." }), b); }
})();
