// The Themes page: every theme as a small picture of itself. A click puts it on right away. Supporter themes can be tried by
// anyone and kept with a pass. app.js hands over its helpers and calls LooksUI.view(ctx).
(function (root) {
  "use strict";
  // [id, name, what it's like, comes with a supporter pass]
  const LOOKS = [
    ["", "Classic", "The look you know, in light or dark."],
    ["pit", "Pit garage", "Warning-light amber on plum asphalt. Nib parks on the footer."],
    ["holo", "Holo card", "Foil edges that catch the light, like the one card nobody trades.", true],
    ["woods", "Mushroom woods", "A clearing in the woods, and somebody watching from the footer."],
    ["crt", "Night terminal", "Green letters, scan lines and a bit of glow.", true],
    ["snow", "Snow day", "Snowmen, ice blue and one red scarf."],
    ["road", "Rainbow road", "Race day in space.", true],
    ["setlist", "Set list", "Paper, tape-straight corners and a yellow marker."],
    ["neon", "Neon club", "A cube in a crown and a lot of purple."],
    ["vinyl", "Record shop", "Oxblood, brass and grooves in the background.", true],
    ["blueprint", "Blueprint", "White lines on drafting blue. Everything is an outline."],
    ["bubble", "Bubblegum", "Pink, round, and there's a slime."],
    ["lava", "Cinder pit", "For the PC that already runs hot.", true],
    ["crystal", "Crystal cave", "Blue glass and quiet water."],
    ["desk", "Mixing desk", "Sage metal and buttons you could press."],
    ["beige", "Beige box", "Your family's first computer."],
    ["midnight", "Midnight", "True black for OLED screens."]
  ];
  const nameOf = id => (LOOKS.find(l => l[0] === id) || LOOKS[0])[1];

  function css() { if (document.getElementById("looks-css")) return Promise.resolve(); return new Promise(done => { const l = document.createElement("link"); l.id = "looks-css"; l.rel = "stylesheet"; l.href = "/looks.css"; l.onload = l.onerror = done; document.head.append(l); }); }

  async function view(ctx) {
    const { api, app, h, pageHead, state, toast } = ctx, T = window.svcTheme;
    await css();
    const pro = () => Boolean(state.me && state.me.supporter);
    const list = h("div", { class: "lk-list" }), tray = h("div", { class: "lk-try", role: "status", hidden: true });

    const pic = id => {
      const p = h("span", { class: "lk-pic", "aria-hidden": "true" }, h("span", { class: "lk-bar" }, h("i"), h("i"), h("i"), h("i")), h("span", { class: "lk-word", text: "Your library" }),
        h("span", { class: "lk-card" }, h("i"), h("i"), h("i"), h("span", { class: "lk-btn", text: "Check" })), h("span", { class: "lk-card" }, h("span", { class: "lk-big", text: "$1,204" }), h("i", { style: "margin-top:9px" }), h("i")));
      p.dataset.look = id || "classic"; return p;
    };

    async function pick(id, name, lock) {
      if (lock && !pro()) { T.tryLook(id); showTray(id, name); draw(); return; }
      tray.hidden = true; T.setLook(id); draw();
      if (state.me) try { const r = await api("/api/look", { look: id }); state.me.look = r.look; } catch (e) { toast(e.message, "error"); }
    }
    function showTray(id, name) {
      tray.replaceChildren(h("span", {}, h("b", { text: `You're trying ${name}. ` }), "Look around. It comes with a supporter pass, so it goes away when you reload."),
        h("a", { class: "btn blue", href: "#/tip", text: "Get a pass" }), h("button", { type: "button", class: "btn gray", text: "Go back", onclick: () => { T.setLook(T.has(state.me?.look || "") && state.me ? state.me.look || "" : ""); tray.hidden = true; draw(); } }));
      tray.hidden = false;
    }
    function draw() {
      const now = T.look(); const at = document.activeElement?.dataset?.id;
      list.replaceChildren(...LOOKS.map(([id, name, text, lock]) => h("button", { type: "button", class: "lk-item", "data-id": id, "aria-pressed": String(now === id), onclick: () => pick(id, name, lock) }, pic(id),
        h("span", { class: "lk-name" }, name, now === id ? h("small", { text: "On now" }) : lock ? h("small", { text: pro() ? "Supporter" : "Supporter, try it" }) : null), h("span", { class: "lk-text", text }))));
      if (at !== undefined) list.querySelector(`[data-id="${at}"]`)?.focus({ preventScroll: true });
    }
    draw();
    const surprise = h("button", { type: "button", class: "btn blue", text: "Surprise me", onclick: () => { const can = LOOKS.filter(l => l[0] !== T.look() && (!l[3] || pro())), l = can[Math.floor(Math.random() * can.length)]; pick(...[l[0], l[1], l[3]]); toast(`${l[1]} it is.`, "ok"); } });
    app.replaceChildren(pageHead("Themes", "Pick how the site looks. It follows you to Game Junkies, and to your other devices when you're signed in.", surprise), list, tray,
      h("div", { class: "panel" }, h("h3", { text: "The apps have themes too" }), h("p", { class: "muted" }, "Streamify, Lucado Booster and the phone apps each have their own set, and one pass opens the supporter ones in all of them. ", h("a", { href: "/streamify/help/themes", text: "Streamify's themes" }), ", ", h("a", { href: "#/booster", text: "Lucado Booster" }), "."),
        h("p", { class: "muted", text: "Hard to read? Turn on High contrast in the settings gear. It goes over any theme." })));
  }

  /** After signing in: use the account's theme, and put a supporter theme away when the pass has ended. */
  function sync(me, toast) {
    const T = window.svcTheme; if (!T || !T.look || !me) return;
    const here = T.look(), lock = LOOKS.find(l => l[0] === here)?.[3];
    if (me.look && me.look !== here) T.setLook(me.look);
    else if (lock && !me.supporter) { T.setLook(""); if (toast) toast(`${nameOf(here)} comes with a supporter pass, so you're back on Classic.`, "warn"); }
  }
  root.LooksUI = { view, sync, LOOKS };
})(window);
