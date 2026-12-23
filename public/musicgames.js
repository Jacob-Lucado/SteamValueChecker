// The Games tab in the music player: start a crowd game, play along, and see who's best in this server.
(() => {
  "use strict";
  window.MusicGames = ({ api, h, toast }) => {
    let gid = "", timer = 0, open = false, d = null, sig = "", busy = false;
    const live = h("section", { class: "mg-live", "aria-live": "polite" }), pick = h("div"), best = h("div"), extra = h("div"), walk = h("div"), el = h("div", { class: "mg" }, live, pick, best, walk, extra);
    const post = async (action, more = {}, quiet = false) => { try { const r = await api("/api/music/games", { guild_id: gid, action, ...more }); if (r.said && !quiet) toast(r.said); await load(); return r; } catch (e) { toast(e.message, "error"); return null; } };
    const btn = (text, fn, cls = "mu-mini", off = false) => h("button", { type: "button", class: cls, text, disabled: off, onclick: async e => { const b = e.currentTarget; b.disabled = true; await fn(); b.disabled = off; } });
    const bar = (n, all) => { const e = h("i"); e.style.width = (all ? Math.round(n / all * 100) : 0) + "%"; return h("div", { class: "mg-bar" }, e); };
    const say = t => h("p", { class: "mg-note" }, ...String(t || "").split("**").map((x, i) => (i % 2 ? h("b", { text: x }) : document.createTextNode(x))));
    const board = b => (b && b.length ? h("ol", { class: "mg-board" }, ...b.map(([n, p]) => h("li", {}, h("span", { text: n }), h("b", { text: String(p) })))) : null);
    const clock = ms => h("span", { class: "mg-clock", "data-end": String(Date.now() + ms) });
    function ask(action, hint, label, done) {
      const i = h("input", { type: "text", maxlength: "200", placeholder: hint, "aria-label": hint, autocomplete: "off" });
      return h("form", { class: "mu-form", onsubmit: async e => { e.preventDefault(); const t = i.value.trim(); if (!t) return; const r = await post(action, { text: t }); if (r) { i.value = ""; done?.(r); } i.focus(); } }, i, h("button", { class: "mu-go", type: "submit", text: label }));
    }
    const choice = (o, i, all, can) => h("button", { type: "button", class: "mg-pick", disabled: !can, onclick: () => post("vote", { arg: String(i) }) }, h("b", { text: o.title }), h("span", { text: o.artist }), bar(o.n, all), h("em", { text: String(o.n) }));

    function game() {
      const s = d.state, out = [];
      if (d.game === "quiz" && s.quiz) {
        const q = s.quiz;
        if (q.said) out.push(h("div", { class: "mg-said" }, q.said.cover ? h("img", { src: q.said.cover, alt: "", referrerpolicy: "no-referrer" }) : null, h("div", {}, h("b", { text: q.said.title }), h("span", { text: "by " + q.said.artist }))));
        else if (q.left) out.push(h("div", { class: "mg-slots", "aria-label": "The hidden title" }, ...q.blanks.split(/\s+/).filter(Boolean).map(w => h("span", {}, ...[...w].map(c => h("i", { class: c === "_" ? "" : "s", text: c === "_" ? "" : c }))))), h("p", { class: "mu-hint" }, q.hint || "Listen in the voice channel and type what you hear. ", " ", clock(q.left)), ask("guess", "The song's title, or the artist", "Guess", r => toast(r.right === "title" ? "🎉 That's it!" : r.right === "artist" ? "👏 That's the artist. What's the song?" : "Not that one. Try again.", r.right ? undefined : "error")));
        else out.push(h("p", { class: "mu-hint", text: "Finding a song…" }));
        out.push(board(q.board)); if (d.run && q.left && !q.said) out.push(btn("Skip this song", () => post("skip")));
      }
      if (d.game === "boss" && s.boss) { const b = s.boss; out.push(h("div", { class: "mg-boss" }, h("b", { text: b.name }), h("span", { text: `${b.hp} / ${b.max}` }), bar(b.hp, b.max)), b.end ? null : h("p", { class: "mu-hint" }, "Gets away in ", clock(b.left)), b.end ? null : btn("⚔️ Attack", () => post("hit", {}, true), "mu-go"), board(b.top)); }
      if (d.game === "vote" && s.vote) { const v = s.vote, all = v.opts.reduce((a, o) => a + o.n, 0); out.push(h("div", { class: "mg-picks" }, ...v.opts.map((o, i) => { const e = choice(o, i, all, v.won < 0); e.classList.toggle("won", v.won === i); return e; })), v.won < 0 ? h("p", { class: "mu-hint" }, "Closes in ", clock(v.left)) : null); }
      if (d.game === "cup" && s.cup) { const k = s.cup; if (k.champ) out.push(h("div", { class: "mg-said" }, h("div", {}, h("b", { text: "👑 " + k.champ.title }), h("span", { text: k.champ.artist })))); else { const all = k.a.n + k.b.n; out.push(h("p", { class: "mu-hint" }, `${k.round}${k.of > 1 ? `, match ${k.match} of ${k.of}` : ""}. `, clock(k.left)), h("div", { class: "mg-picks" }, ...[k.a, k.b].map((o, i) => { const e = choice(o, i, all, k.won < 0); e.classList.toggle("won", k.won === i); return e; }))); } }
      if (d.game === "aux" && s.aux) {
        const a = s.aux; out.push(h("p", { class: "mu-hint" }, a.step === "hat" ? `${a.hat} in the hat. Drawing in ` : a.step === "pick" ? `Waiting for ${a.who} to pick. ` : a.step === "play" ? `Keep ${a.keep}, pass ${a.pass}. ` : a.word + " ", a.step === "said" ? "" : clock(a.left)));
        if (a.step === "play") out.push(h("div", { class: "mg-said" }, h("div", {}, h("b", { text: a.title }), h("span", { text: "picked by " + a.who }))), h("div", { class: "mu-actions" }, btn("👍 Keep", () => post("vote", { arg: "0" }), "mu-mini go"), btn("👎 Pass", () => post("vote", { arg: "1" }), "mu-mini bad")));
        out.push(btn("Join the hat", () => post("join")));
      }
      if (d.game === "sing" && s.sing) {
        const k = s.sing; if (k.stars) out.push(h("div", { class: "mg-said" }, h("div", {}, h("b", { text: "★".repeat(k.stars) }), h("span", { text: k.word }))));
        else {
          if (!k.wait) out.push(h("div", { class: "mg-stars" }, ...[1, 2, 3, 4, 5].map(n => h("button", { type: "button", "aria-label": n + (n === 1 ? " star" : " stars"), class: k.votes && n <= Math.round(k.avg) ? "on" : "", text: "★", onclick: () => post("rate", { arg: String(n) }) })), h("span", { class: "mu-hint", text: k.votes ? `${k.avg} from ${k.votes} vote${k.votes === 1 ? "" : "s"}` : "How are they doing?" })));
          if (k.line_up.length) out.push(h("p", { class: "mu-hint", text: "In line: " + k.line_up.join(", ") }));
        }
        out.push(btn("🎤 Get in line, or leave it", () => post("join")));
      }
      if (d.game === "bingo" && s.bingo) { const b = s.bingo, g = h("div", { class: "mg-cells" + (b.size === 3 ? " three" : "") }, ...b.cells.map((c, i) => h("button", { type: "button", class: (c.on ? "on" : "") + (b.line.includes(i) ? " line" : ""), disabled: b.line.length > 0, "aria-pressed": String(c.on), onclick: () => post("cell", { arg: String(i) }) }, c.t, c.n && !c.on ? h("small", { text: `${c.n} called it` }) : null))); out.push(h("p", { class: "mu-hint", text: d.run ? "Press a square to tick it off when it happens." : "Press the squares you think will happen. You win if they make the line." }), g); }
      return out.filter(Boolean);
    }
    function paint() {
      const typing = document.activeElement && live.contains(document.activeElement) && document.activeElement.tagName === "INPUT" ? document.activeElement : null, had = typing?.value;
      const key = JSON.stringify([d.game, d.note, d.pick, d.state, d.run], (k, v) => (k === "left" ? (v ? 1 : 0) : k === "sing" && v ? { ...v, line: 0, next: 0, n: 0, from: 0, length: 0, until: 0 } : v));
      if (key !== sig) {
        sig = key; const g = d.games.find(x => x.id === d.game);
        live.hidden = !d.game && !d.note && !d.pick; live.replaceChildren(...[g ? h("div", { class: "mg-head" }, h("h3", { text: `${g.icon} ${g.name}` }), d.run ? btn("Stop", () => post("stop"), "mu-mini bad") : null) : null, d.note ? say(d.note) : null, ...(d.game ? game() : []), d.pick ? ask("pick", "A station or a kind of music, like lofi or jazz", "Put it on") : null].filter(Boolean));
        if (typing) { const i = live.querySelector("input"); if (i) { i.value = had; i.focus(); i.setSelectionRange(had.length, had.length); } }
      }
      const pk = JSON.stringify([d.run, d.game, d.style]);
      if (pick.dataset.k !== pk) {
        pick.dataset.k = pk; const style = h("select", { "aria-label": "Kind of music", disabled: !d.run }, h("option", { value: "", text: "Any kind of music" }), ...d.styles.map(s => h("option", { value: s.id, text: s.name }))); style.value = d.style; style.addEventListener("change", () => post("style", { value: style.value }));
        pick.replaceChildren(h("h3", { class: "mu-h", text: d.game ? "Other games" : "Start a game" }), h("p", { class: "mu-hint", text: d.run ? "People play from Discord, this player's chat and your Twitch chat. Add the Crowd stage overlay to show it on stream." : "A DJ or manager starts these. You can play along here, in Discord or in chat." }), h("div", { class: "mu-form" }, style),
          h("div", { class: "mg-games" }, ...d.games.map(g => h("button", { type: "button", class: "mg-game" + (g.id === d.game ? " on" : ""), disabled: !d.run || Boolean(d.game), onclick: async e => { const b = e.currentTarget; b.disabled = true; if (!(await post("start", { game: g.id }))) b.disabled = false; } }, h("i", { text: g.icon }), h("b", { text: g.name }), h("span", { text: g.blurb })))));
      }
      best.replaceChildren(...(d.top.length ? [h("h3", { class: "mu-h", text: "Best players here" }), h("ol", { class: "mg-top" }, ...d.top.map(t => h("li", { class: t.me ? "me" : "" }, h("b", { text: t.name }), h("span", { text: [t.quiz && `${t.quiz} quiz points`, t.wins && `${t.wins} won`, t.damage && `${t.damage} damage`].filter(Boolean).join(" · ") }))))] : []));
      const wk = JSON.stringify([d.run, d.walks, d.hello]);
      if (walk.dataset.k !== wk && !walk.contains(document.activeElement)) {
        walk.dataset.k = wk; const sel = h("select", { "aria-label": "Walk-ups" }, ...[["", "Off"], ["1", "On"], ["2", "On, and people write their own line"]].map(([v, t]) => h("option", { value: v, text: t }))); sel.value = d.walks; sel.addEventListener("change", async () => { sel.blur(); await post("walks", { value: sel.value }); });
        walk.replaceChildren(...(d.run || d.walks ? [h("h3", { class: "mu-h", text: "Walk-ups" }), h("p", { class: "mu-hint", text: "When someone joins the voice channel, their name makes an entrance on the Crowd stage overlay." }), d.run ? h("div", { class: "mu-form" }, sel) : null] : []).filter(Boolean));
        if (d.walks === "2") { const i = h("input", { type: "text", maxlength: "40", value: d.hello, placeholder: "The legend returns", "aria-label": "Your entrance line", autocomplete: "off" }); walk.append(h("form", { class: "mu-form", onsubmit: async e => { e.preventDefault(); i.blur(); e.submitter?.blur(); await post("hello", { text: i.value.trim() }); } }, i, h("button", { class: "mu-go", type: "submit", text: "Save my line" }))); }
      }
      if (d.run && !extra.childElementCount) {
        const box = h("textarea", { rows: "8", maxlength: "3000", "aria-label": "Bingo squares, one per line" }); box.value = d.squares.join("\n");
        extra.replaceChildren(h("details", { class: "mg-squares" }, h("summary", { text: "Bingo squares" }), h("p", { class: "mu-hint", text: "One per line, at least 9. Each board picks some at random. Clear the box to go back to the starter set." }), box, btn("Save squares", async () => { const r = await post("squares", { squares: box.value.split("\n") }); if (r) { box.value = r.squares.join("\n"); toast("Saved. The next board uses them."); } }, "mu-go")));
      }
    }
    async function load() { if (busy || !gid) return; busy = true; const g = gid; try { const r = await api("/api/music/games?guild=" + encodeURIComponent(g)); if (g === gid) { d = r; paint(); } } catch (e) { if (!d) live.replaceChildren(h("p", { class: "mu-empty", text: e.message })); } finally { busy = false; } }
    setInterval(() => { if (open) for (const c of live.querySelectorAll(".mg-clock")) c.textContent = Math.max(0, Math.ceil((Number(c.dataset.end) - Date.now()) / 1000)) + " s"; }, 250);
    return {
      el,
      show(id) { if (id !== gid) { gid = id; d = null; sig = ""; delete pick.dataset.k; delete walk.dataset.k; for (const x of [live, pick, best, walk, extra]) x.replaceChildren(); } open = true; clearInterval(timer); load(); timer = setInterval(() => { if (!document.hidden) load(); }, 1500); },
      hide() { open = false; clearInterval(timer); }
    };
  };
})();
