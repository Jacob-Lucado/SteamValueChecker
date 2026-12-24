// Game Night Arcade's card and dice tables: Texas Hold'em, Blackjack, Connect Four and Liar's Dice.
// app.js hands over the helpers they share and gets back the two screens it draws.
export function createTables({ h, avatar, act, muteBtn, sfx, pmove, api, serverNow, S, redraw = () => {} }) {
  // ---------- the 3D table (table3d.js), shared by the four table games; the flat ones below step in where 3D can't run ----------
  let t3 = null, t3state = "";
  function table3d() {
    if (t3state === "") { t3state = "loading"; import("./table3d.js").then(m => { t3 = m.createTable3D(); t3state = "on"; redraw(); }).catch(e => { console.error("[table3d]", e); t3state = "off"; redraw(); }); }
    return t3state;
  }
  /** puts the table and its labels on screen. lay() says where everything goes, and runs again if the screen is turned */
  function scene3(kind, els, lay, extra = null) {
    const go = () => { t3.start(kind); lay(t3); t3.end(); }; t3.onTurn = go; go();
    return h("div", { class: "t3 " + kind }, t3.canvas, ...els.filter(Boolean), extra);
  }
  const waiting3 = () => h("div", { class: "t3" }, h("div", { class: "rr-loading", text: "Setting the table…" }));
  const plate = (s, sub, cls = "", more = null) => h("div", { class: "splate " + cls }, avatar(s, 30), h("div", {}, h("b", { text: s.name }), h("span", { text: sub })), more);
  function poker3(t, me) {
    const n = t.seats.length, mi = Math.max(0, t.seats.findIndex(s => s.id === me)), winners = new Map((t.result?.winners || []).map(w => [w.id, w])), at = i => ((i - mi) + n) % n;
    const plates = t.seats.map((s, i) => { const w = winners.get(s.id); return h("div", { class: "t3seat" + (i === t.toAct ? " turn" : "") + (s.folded || s.out ? " dim" : "") + (w ? " won" : "") }, plate(s, s.out ? "Out" : s.stack.toLocaleString("en-US"), "", i === t.dealer ? h("span", { class: "dealer", title: "Dealer", text: "D" }) : null), w ? h("div", { class: "sact win", text: `+${w.amount.toLocaleString("en-US")}${w.hand ? ` ${w.hand}` : ""}` }) : s.id === me && t.mine ? h("div", { class: "sact mine3", text: t.mine }) : s.last ? h("div", { class: "sact", text: s.last }) : null); });
    const bets = t.seats.map(s => (s.bet ? h("div", { class: "t3num", text: s.bet.toLocaleString("en-US") }) : null)), pot = t.pot ? h("div", { class: "t3num pot3", text: `Pot ${t.pot.toLocaleString("en-US")}` }) : null;
    return scene3("poker", [...plates, ...bets, pot], T => {
      const up = T.tall, pz = up ? 1.9 : 1.75;
      t.board.forEach((c, i) => T.card(`${t.hand}:b${i}`, c, (i - 2) * (up ? 1.36 : 1.5), up ? -0.6 : -0.55, { delay: (i < 3 ? i : 0) * 0.12, size: 1.08 }));
      T.chips("pot", t.pot - t.seats.reduce((a, s) => a + (s.bet || 0), 0), 0, pz, { max: 9, cols: 3 }); if (pot) T.pin(pot, up ? 0 : 3.1, 0.6, up ? pz + 1.35 : pz);
      t.seats.forEach((s, i) => {
        const k = at(i), my = k === 0 && s.id === me, [x, z, a] = T.seat(k, n, my ? 0.68 : 0.72), nx = -Math.sin(a), nz = Math.cos(a), ry = my ? 0 : (Math.PI / 2 - a > Math.PI ? Math.PI / 2 - a - Math.PI * 2 : Math.PI / 2 - a) * 0.12;
        if (!s.folded && !s.out) s.cards.forEach((c, j) => T.card(`${t.hand}:${s.id}:${j}`, c, x + (j - 0.5) * (my ? 1.5 : 0.78), z + (my ? 0 : j * 0.05), { ry: ry + (j - 0.5) * (my ? -0.1 : -0.16), y: my ? 0.42 : 0.02 + j * 0.03, tilt: my ? 0.42 : 0, size: my ? 1.3 : 0.86, delay: (j * n + k) * 0.07 }));
        const side = my ? 2.7 : up ? 1.55 : 1.75, sx = x + (Math.abs(Math.cos(a)) > 0.75 && !my ? 0 : side) , sz = z + (Math.abs(Math.cos(a)) > 0.75 && !my ? 1.6 : 0.1); T.chips(`s${s.id}`, s.out ? 0 : s.stack, sx, sz, { max: 6, cols: 2 });
        const [b0, b1] = T.seat(k, n, 0.44), bx = my ? (up ? -2 : -2.9) : b0, bz = my ? (up ? b1 + 0.9 : 3.1) : b1; T.chips(`${t.hand}:${t.street}:bet${s.id}`, s.bet || 0, bx, bz, { max: 8, from: [x, 0, z], sweep: [0, 0, pz] }); if (bets[i]) T.pin(bets[i], bx + (my ? -1 : 0.95), 0.2, bz);
        const [px, pz2] = my && T.flat ? [-5.2, 4.6] : T.seat(k, n, 1, 0.95); T.pin(plates[i], px, 0.3, pz2);
      });
    });
  }
  function blackjack3(t) {
    const n = t.seats.length, val = (v, cls = "") => h("b", { class: "bjval " + cls, text: String(v) }), dv = t.dealer.cards.length ? val(t.dealer.value) : null, dl = h("div", { class: "t3num", text: "Dealer" });
    const plates = t.seats.map((s, i) => h("div", { class: "t3seat" + (i === t.toAct && t.phase === "play" ? " turn" : "") + (s.out ? " dim" : "") + (s.won > 0 ? " won" : "") }, plate(s, s.out ? "Out" : `${s.stack.toLocaleString("en-US")}${s.bet ? `, bet ${s.bet}` : ""}`), s.result ? h("div", { class: "sact" + (s.won > 0 ? " win" : ""), text: `${s.result}${s.won ? ` ${s.won > 0 ? "+" : ""}${s.won}` : ""}` }) : null)), vals = t.seats.map(s => (s.cards.length ? val(s.value, s.value > 21 ? "bust" : "") : null));
    return scene3("blackjack", [...plates, ...vals, dv, dl], T => {
      const up = T.tall, dz = up ? -6.8 : -3.1, m = t.dealer.cards.length; t.dealer.cards.forEach((c, i) => T.card(`${t.hand}:d${i}`, c, (i - (m - 1) / 2) * 1.35, dz, { size: 1.08, delay: i < 2 ? 0.3 + i * 0.4 : 0.1 })); if (dv) T.pin(dv, (m / 2) * 1.35 + 0.75, 0.2, dz); T.pin(dl, 0, 0.2, dz - 1.6);
      const cols = up ? Math.min(n, 2) : n, rows = Math.ceil(n / cols), gap = rows > 1 ? Math.min(6, 9.4 / (rows - 1)) : 0;
      t.seats.forEach((s, i) => {
        // in a row along your side of the table; two rows when the screen is narrow
        const row = up ? Math.floor(i / cols) : 0, inRow = up ? Math.min(cols, n - row * cols) : n, q = up ? i % cols : i, f = inRow === 1 ? 0 : q / (inRow - 1) * 2 - 1, x = f * (up ? T.D.a * 0.48 : T.D.a * 0.78), z = up ? (rows > 1 ? -1.8 : 2.5) + row * gap : 3 - f * f * 2.3, sz = n > 5 || up ? 0.84 : 1.05, w = Math.min(0.62, 2.1 / Math.max(1, s.cards.length - 1));
        s.cards.forEach((c, j) => T.card(`${t.hand}:${s.id}:${j}`, c, x + (j - (s.cards.length - 1) / 2) * w * sz, z, { y: 0.02 + j * 0.024, size: sz, ry: -f * 0.16, delay: j < 2 ? (i + j * n) * 0.09 : 0 }));
        T.chips(`${t.hand}:bet${s.id}`, s.bet || 0, x + (up ? 1.25 : 1.75), z + (up ? -0.5 : -0.4), { max: 8, from: [x, 0, T.D.b], sweep: s.won > 0 ? [x, 0, T.D.b * 0.95] : [0, 0, dz] }); if (vals[i]) T.pin(vals[i], x, 0.2, z - 1.15 * sz - 0.35);
        T.pin(plates[i], x, 0.2, z + (up ? 1.95 : 1.95));
      });
    });
  }
  let ldRound = 0, ldShown = false;
  function liars3(t) {
    const r = t.reveal, n = t.seats.length, mi = Math.max(0, t.seats.findIndex(s => s.me)); if (ldShown && !r) ldRound++; ldShown = Boolean(r);
    const plates = t.seats.map((s, i) => h("div", { class: "t3seat" + (i === t.turn && !r ? " turn" : "") + (s.count ? "" : " dim") + (r && r.loser === i ? " lost" : "") }, plate(s, s.count ? `${s.count} ${s.count === 1 ? "die" : "dice"}` : "Out"))), bid = h("div", { class: "t3bid" }, h("small", { text: t.bid ? `${t.seats[t.bidder]?.name} bids` : "No bid yet" }), h("strong", { text: t.bid ? `${t.bid.q} ×` : "Open the bidding" }));
    return scene3("liars", [...plates, bid], T => {
      if (t.bid) T.die("bid", t.bid.f, T.tall ? 1.1 : 1.35, 0.25, { size: 2.3, roll: `${t.bid.q}:${t.bid.f}` }); T.pin(bid, t.bid ? (T.tall ? -1.2 : -1.3) : 0, 0.6, 0.1);
      t.seats.forEach((s, i) => { const k = ((i - mi) + n) % n, [x, z] = T.seat(k, n, 0.68), [px, pz] = T.seat(k, n, 1, 0.95), open = Boolean(s.dice); T.pin(plates[i], px, 0.3, pz); if (!s.count) return;
        if (!s.me) T.cup(`c${s.id}`, x, z, open, ldRound); const d = s.dice ?? []; d.forEach((v, j) => { const wide = s.me ? 1.05 : 0.8, per = s.me ? d.length : 3, row = Math.floor(j / per), inRow = Math.min(per, d.length - row * per); T.die(`${s.id}:${j}`, v, x + (j % per - (inRow - 1) / 2) * wide, z + row * 0.8 - (d.length > per ? 0.4 : 0), { size: s.me ? 1.35 : 1, roll: ldRound, hit: Boolean(r && (v === r.bid.f || v === 1)) }); }); });
    });
  }
  let c4Seen = new Set();
  function connect43(t) {
    const colors = ["", "red", "yellow"], win = new Set((t.win || []).map(([r, c]) => r + ":" + c)), now = new Set(), was = c4Seen; if (!t.board.flat().some(Boolean)) was.clear();
    const picks = Array.from({ length: 7 }, (_, c) => (t.myTurn && !t.board[0][c] ? h("button", { class: `c4pick ${t.mine === 0 ? "red" : "yellow"}`, type: "button", "aria-label": `Drop in column ${c + 1}`, onclick: () => pmove({ col: c }) }) : null));
    const el = scene3("connect4", picks, T => { t.board.forEach((row, r) => row.forEach((v, c) => { if (!v) return; const k = r + ":" + c; now.add(k); T.disc(r, c, colors[v], !was.has(k) && Boolean(t.last && t.last[0] === r && t.last[1] === c), win.has(k)); })); picks.forEach((b, c) => { if (b) { const [x, y, z] = T.column(c); T.pin(b, x, y + 0.35, z); } }); });
    c4Seen = now; return el;
  }
  // ---------- Texas Hold'em ----------
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
  function cardEl(c, cls = "") {
    if (!c || c === "??") return h("span", { class: "pcard back " + cls });
    const red = c[1] === "h" || c[1] === "d";
    return h("span", { class: "pcard " + (red ? "red " : "") + cls }, h("b", { text: c[0] === "T" ? "10" : c[0] }), h("i", { text: SUIT[c[1]] }));
  }
  let pokerSeen = { hand: 0, street: "", board: 0, pot: 0, turn: -1 };
  function pokerSounds(t, me) {
    const s = pokerSeen;
    if (t.hand !== s.hand) sfx.play("card"), sfx.play("card", 1, 0.12);
    else if (t.board.length > s.board) for (let i = 0; i < t.board.length - s.board; i++) sfx.play("card", 1, i * 0.1);
    if (t.pot > s.pot && t.hand === s.hand) sfx.play("chip");
    if (t.street === "showdown" && s.street !== "showdown" && t.result?.winners?.some(w => w.id === me)) sfx.play("chip"), sfx.play("chip", 1, 0.15);
    const myTurn = t.toAct >= 0 && t.seats[t.toAct]?.id === me;
    if (myTurn && s.turn !== t.toAct) sfx.play("turn");
    pokerSeen = { hand: t.hand, street: t.street, board: t.board.length, pot: t.pot, turn: myTurn ? t.toAct : -1 };
  }
  function tableScreen(v) {
    const t = v.table, n = t.seats.length;
    pokerSounds(t, v.me);
    const meI = t.seats.findIndex(s => s.id === v.me);
    const winners = new Map((t.result?.winners || []).map(w => [w.id, w]));
    // seats around an oval, with you at the bottom
    const seats = t.seats.map((s, i) => {
      const k = ((i - (meI >= 0 ? meI : 0)) + n) % n, ang = Math.PI / 2 + (2 * Math.PI * k) / n;
      const x = 50 + 44 * Math.cos(ang), y = 50 + 40 * Math.sin(ang);
      const w = winners.get(s.id);
      return h("div", { class: "seat" + (i === t.toAct ? " turn" : "") + (s.folded && !s.out ? " folded" : "") + (s.out ? " out" : "") + (w ? " won" : "") + (s.id === v.me ? " me" : ""), style: { left: x + "%", top: y + "%" } },
        h("div", { class: "scards" }, ...s.cards.map(c => cardEl(c, "sm"))),
        h("div", { class: "splate" }, avatar(s, 34), h("div", {}, h("b", { text: s.name }), h("span", { text: s.out ? "Out" : `${s.stack.toLocaleString("en-US")}` })),
          i === t.dealer ? h("span", { class: "dealer", title: "Dealer", text: "D" }) : null),
        w ? h("div", { class: "sact win", text: `+${w.amount}${w.hand ? " · " + w.hand : ""}` }) : s.last ? h("div", { class: "sact", text: s.last }) : null,
        s.bet ? h("div", { class: "sbet", text: String(s.bet) }) : null);
    });
    const felt = h("div", { class: "felt" },
      h("div", { class: "center" },
        h("div", { class: "board" }, ...[0, 1, 2, 3, 4].map(i => t.board[i] ? cardEl(t.board[i], "lg") : h("span", { class: "pcard slot lg" }))),
        h("div", { class: "pot", text: t.pot ? `Pot ${t.pot.toLocaleString("en-US")}` : "" }),
        t.mine ? h("div", { class: "mine", text: t.mine }) : null),
      ...seats);
    const three = table3d(), stage = three === "on" ? poker3(t, v.me) : three === "loading" ? waiting3() : felt;
    const o = t.you;
    let bar;
    if (o) {
      const pot = t.pot;
      const slide = h("input", { type: "range", min: String(o.minTo), max: String(o.maxTo), step: String(Math.max(1, Math.round(t.bb / 2))), value: String(o.minTo), "aria-label": "Raise to" });
      const amt = h("b", { class: "amt", text: String(o.minTo) });
      slide.addEventListener("input", () => { amt.textContent = slide.value; });
      const preset = (label, to) => h("button", { class: "btn ghost small", text: label, onclick: () => { slide.value = String(Math.max(o.minTo, Math.min(o.maxTo, Math.round(to)))); amt.textContent = slide.value; } });
      bar = h("div", { class: "actbar" },
        h("div", { class: "turnline" }, h("span", { text: "Your turn" }), h("span", { id: "turnsecs" }), h("div", { class: "turnbar" }, h("i", { id: "turnbar" }))),
        h("div", { class: "acts" },
          h("button", { class: "btn fold", text: "Fold", onclick: () => pmove({ type: "fold" }) }),
          h("button", { class: "btn call", text: o.check ? "Check" : `Call ${o.call}`, onclick: () => pmove({ type: o.check ? "check" : "call" }) }),
          o.canRaise ? h("div", { class: "raise" },
            h("div", { class: "presets" }, preset("Min", o.minTo), preset("½ pot", t.current + pot / 2), preset("Pot", t.current + pot), h("button", { class: "btn ghost small", text: "All in", onclick: () => pmove({ type: "allin" }) })),
            h("div", { class: "rrow" }, slide, h("button", { class: "btn raisebtn", onclick: () => pmove({ type: Number(slide.value) >= o.maxTo ? "allin" : "raise", to: Number(slide.value) }) }, o.check ? "Bet " : "Raise to ", amt))) : null));
    } else {
      const who = t.toAct >= 0 ? t.seats[t.toAct] : null;
      bar = h("div", { class: "actbar idle" }, h("span", { text: t.street === "showdown" ? (t.result?.winners?.length ? t.result.winners.map(w => `${t.seats.find(s => s.id === w.id)?.name} wins ${w.amount}${w.hand ? ` with ${w.hand.toLowerCase()}` : ""}`).join(" · ") : "") : who ? `${who.name} is thinking…` : "Dealing…" }),
        who && who.id !== v.me ? h("div", { class: "turnbar" }, h("i", { id: "turnbar" })) : null);
    }
    return h("div", { class: "screen table" + (three === "off" ? "" : " t3screen") },
      h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
        h("div", { class: "where" }, muteBtn(), h("span", { class: "gname", text: "🃏 Texas Hold'em" }), h("span", { class: "rnd", text: `Hand ${t.hand} · Blinds ${t.sb}/${t.bb}` }),
          v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null)),
      stage, bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
  }
  // ---------- Blackjack, Connect Four, Liar's Dice ----------
  function turnHeader(v, label) {
    return h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
      h("div", { class: "where" }, muteBtn(), h("span", { class: "gname", text: label }), h("span", { class: "rnd", id: "turnsecs2" }), v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null));
  }
  let turnSeen = "";
  // ---------- Relic Rush: the 3D runner lives in its own file, loaded when a race starts ----------
  let run = null;
  function runnerScreen(v, t) {
    if (!run || run.seed !== t.seed) {
      run?.ctl?.destroy?.();
      const el = h("div", { class: "rr" }, h("div", { class: "rr-loading", text: "Building the course…" }));
      run = { seed: t.seed, el, ctl: null };
      const mine = run;
      import("./runner.js").then(m => {
        if (run !== mine) return;
        mine.ctl = m.mountRunner(el, { h, sfx, clock: serverNow, getRace: () => (S.view?.turn?.kind === "runner" ? S.view.turn : null),
          // progress goes up a few times a second, outside the usual one-move-at-a-time guard
          report: move => api("api/move", { instance: S.instance, move }).catch(() => {}) });
      }).catch(() => { el.replaceChildren(h("div", { class: "rr-loading", text: "Relic Rush needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "🏃 Relic Rush"), run.el);
  }
  // ---------- Desk Derby GP: the kart racer, in its own file ----------
  let gpRun = null;
  function gpScreen(v, t) {
    if (!gpRun || gpRun.match !== t.match) {
      gpRun?.ctl?.destroy?.();
      const el = h("div", { class: "rr dd" }, h("div", { class: "rr-loading", text: "Laying the track…" }));
      gpRun = { match: t.match, el, ctl: null }; const mine = gpRun;
      if (!t.inMatch) el.replaceChildren(h("div", { class: "rr-loading", text: "All eight karts are taken. You'll be in the next one." }));
      else import("./gp.js").then(m => { if (gpRun === mine) mine.ctl = m.mountGp(el, { h, sfx, match: t.match, token: () => S.session }); })
        .catch(e => { console.error("[gp]", e); el.replaceChildren(h("div", { class: "rr-loading", text: "Desk Derby GP needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "🏁 Desk Derby GP"), gpRun.el);
  }
  // ---------- Stat Stick: hit things, get stronger, in its own file ----------
  let stickRun = null;
  function stickScreen(v, t) {
    if (!stickRun || stickRun.match !== t.match) {
      stickRun?.ctl?.destroy?.();
      const el = h("div", { class: "rr dd" }, h("div", { class: "rr-loading", text: "Waking the monsters…" }));
      stickRun = { match: t.match, el, ctl: null }; const mine = stickRun;
      if (!t.inMatch) el.replaceChildren(h("div", { class: "rr-loading", text: "All eight spots are taken. You'll be in the next one." }));
      else import("./stick.js").then(m => { if (stickRun === mine) mine.ctl = m.mountStick(el, { h, sfx, match: t.match, token: () => S.session }); })
        .catch(e => { console.error("[stick]", e); el.replaceChildren(h("div", { class: "rr-loading", text: "Stat Stick needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "🪓 Stat Stick"), stickRun.el);
  }
  // ---------- Desk Derby: the slingshot kart, in its own file ----------
  let derbyRun = null;
  function derbyScreen(v, t) {
    if (!derbyRun || derbyRun.match !== t.match) {
      derbyRun?.ctl?.destroy?.();
      const el = h("div", { class: "rr dd" }, h("div", { class: "rr-loading", text: "Clearing the desk…" }));
      derbyRun = { match: t.match, el, ctl: null }; const mine = derbyRun;
      import("./derby.js").then(m => {
        if (derbyRun !== mine) return;
        mine.ctl = m.mountDerby(el, { h, sfx, clock: serverNow, getGame: () => (S.view?.turn?.kind === "derby" ? S.view.turn : null),
          report: move => api("api/move", { instance: S.instance, move }) });
      }).catch(e => { console.error("[derby]", e); el.replaceChildren(h("div", { class: "rr-loading", text: "Desk Derby needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "🏎️ Desk Derby"), derbyRun.el);
  }
  // ---------- Voxel Strike: the shooter runs full screen from its own files ----------
  let fpsRun = null;
  // ---------- Hop Heroes: the platformer, also in its own file ----------
  let hopRun = null;
  function hopScreen(v, t) {
    if (!hopRun || hopRun.seed !== t.seed) {
      hopRun?.ctl?.destroy?.();
      const el = h("div", { class: "rr" }, h("div", { class: "rr-loading", text: "Building the level…" }));
      hopRun = { seed: t.seed, el, ctl: null };
      const mine = hopRun;
      import("./platformer.js").then(m => {
        if (hopRun !== mine) return;
        mine.ctl = m.mountHop(el, { h, sfx, clock: serverNow, getRace: () => (S.view?.turn?.kind === "hop" ? S.view.turn : null),
          report: move => api("api/move", { instance: S.instance, move }).catch(() => {}) });
      }).catch(() => { el.replaceChildren(h("div", { class: "rr-loading", text: "Hop Heroes needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "⭐ Hop Heroes"), hopRun.el);
  }
  // ---------- Ice Breakers: the hexagon ice, in its own file ----------
  let iceRun = null;
  function iceScreen(v, t) {
    if (!iceRun || iceRun.seed !== t.seed) {
      iceRun?.ctl?.destroy?.();
      const el = h("div", { class: "rr ib" }, h("div", { class: "rr-loading", text: "Freezing the ice…" }));
      iceRun = { seed: t.seed, el, ctl: null }; const mine = iceRun;
      import("./icebreak.js").then(m => {
        if (iceRun !== mine) return;
        mine.ctl = m.mountIce(el, { h, sfx, clock: serverNow, getGame: () => (S.view?.turn?.kind === "ice" ? S.view.turn : null),
          report: move => api("api/move", { instance: S.instance, move }).catch(() => {}) });
      }).catch(e => { console.error("[ice]", e); el.replaceChildren(h("div", { class: "rr-loading", text: "Ice Breakers needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen rrscreen" }, turnHeader(v, "🧊 Ice Breakers"), iceRun.el);
  }
  function fpsScreen(v, t) {
    if (!fpsRun || fpsRun.match !== t.match) {
      fpsRun?.ctl?.destroy?.();
      const el = h("div", { class: "vs" }, h("div", { class: "rr-loading", text: "Dropping into the arena…" }));
      fpsRun = { match: t.match, el, ctl: null }; const mine = fpsRun;
      if (!t.inMatch) el.replaceChildren(h("div", { class: "rr-loading", text: "A match is on. You'll be in the next one." }));
      else import("./fps.js").then(m => { if (fpsRun === mine) mine.ctl = m.mountFps(el, { h, match: t.match, token: () => S.session, clock: serverNow }); })
        .catch(() => { el.replaceChildren(h("div", { class: "rr-loading", text: "Voxel Strike needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen vsscreen" }, turnHeader(v, "🔫 Voxel Strike"), fpsRun.el);
  }
  // ---------- Wildbound: the critter-catching adventure, in its own file ----------
  let wildRun = null;
  function wildScreen(v, t) {
    if (!wildRun || wildRun.seed !== t.seed) {
      wildRun?.ctl?.destroy?.();
      const el = h("div", { class: "vs" }, h("div", { class: "rr-loading", text: "Drawing the world…" }));
      wildRun = { seed: t.seed, el, ctl: null }; const mine = wildRun;
      import("./wildbound.js").then(m => {
        if (wildRun !== mine) return;
        mine.ctl = m.mountWild(el, { h, sfx, clock: serverNow, getGame: () => (S.view?.turn?.kind === "wild" ? S.view.turn : null),
          report: move => api("api/move", { instance: S.instance, move }).catch(() => {}) });
      }).catch(() => { el.replaceChildren(h("div", { class: "rr-loading", text: "Wildbound didn't load. Try again in a moment." })); });
    }
    return h("div", { class: "screen vsscreen" }, turnHeader(v, "🌿 Wildbound"), wildRun.el);
  }
  // ---------- Crypt Crawl: the co-op dungeon crawler, in its own file ----------
  let cryptRun = null;
  function cryptScreen(v, t) {
    if (!cryptRun || cryptRun.match !== t.match) {
      cryptRun?.ctl?.destroy?.();
      const el = h("div", { class: "vs" }, h("div", { class: "rr-loading", text: "Lighting the torches…" }));
      cryptRun = { match: t.match, el, ctl: null }; const mine = cryptRun;
      if (!t.inMatch) el.replaceChildren(h("div", { class: "rr-loading", text: "A party's already down in the crypt. You'll be in the next run." }));
      else import("./crypt.js").then(m => { if (cryptRun === mine) mine.ctl = m.mountCrypt(el, { h, sfx, match: t.match, token: () => S.session, clock: serverNow }); })
        .catch(() => { el.replaceChildren(h("div", { class: "rr-loading", text: "Crypt Crawl needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen vsscreen" }, turnHeader(v, "💀 Crypt Crawl"), cryptRun.el);
  }
  // ---------- Blocklands: the server's survival world, in its own file ----------
  let realmRun = null;
  function realmScreen(v, t) {
    if (!t.match) return h("div", { class: "screen vsscreen" }, turnHeader(v, "⛏️ Blocklands"), h("div", { class: "vs" }, h("div", { class: "rr-loading", text: "Opening your server's world…" })));
    if (!realmRun || realmRun.match !== t.match) {
      realmRun?.ctl?.destroy?.();
      const el = h("div", { class: "vs" }, h("div", { class: "rr-loading", text: "Opening your server's world…" }));
      realmRun = { match: t.match, el, ctl: null }; const mine = realmRun;
      import("./realm.js").then(m => { if (realmRun === mine) mine.ctl = m.mountRealm(el, { h, sfx, match: t.match, token: () => S.session, races: () => S.races() }); })
        .catch(e => { console.error("[blocklands]", e); el.replaceChildren(h("div", { class: "rr-loading", text: "Blocklands needs 3D graphics, which this device can't do right now." })); });
    }
    return h("div", { class: "screen vsscreen" }, turnHeader(v, "⛏️ Blocklands"), realmRun.el);
  }
  function turnScreen(v) {
    const t = v.turn;
    if (t.kind === "runner") return runnerScreen(v, t);
    if (t.kind === "derby") return derbyScreen(v, t);
    if (t.kind === "gp") return gpScreen(v, t);
    if (t.kind === "stick") return stickScreen(v, t);
    if (t.kind === "fps") return fpsScreen(v, t);
    if (t.kind === "hop") return hopScreen(v, t);
    if (t.kind === "ice") return iceScreen(v, t);
    if (t.kind === "crypt") return cryptScreen(v, t);
    if (t.kind === "realm") return realmScreen(v, t);
    if (t.kind === "wild") return wildScreen(v, t);
    // little sounds as things happen
    const sig = JSON.stringify([t.phase, t.hand, t.dealer?.cards?.length, t.seats?.map(s => s.cards?.length ?? s.count), t.last, t.bid, Boolean(t.reveal)]);
    if (turnSeen && sig !== turnSeen) { if (t.kind === "connect4") sfx.play("chip"); else if (t.kind === "liars") sfx.play(t.reveal ? "rail" : "card"); else sfx.play("card"); }
    turnSeen = sig;
    if (t.kind === "blackjack") return blackjackScreen(v, t);
    if (t.kind === "connect4") return connect4Screen(v, t);
    return liarsScreen(v, t);
  }
  function blackjackScreen(v, t) {
    const y = t.you;
    const dealer = h("div", { class: "bjdealer" }, h("small", { text: "Dealer" }), h("div", { class: "bjcards" }, ...t.dealer.cards.map(c => cardEl(c, "lg"))), t.dealer.cards.length ? h("b", { class: "bjval", text: String(t.dealer.value) }) : null);
    const seats = h("div", { class: "bjseats" }, ...t.seats.map((s, i) => h("div", { class: "bjseat" + (i === t.toAct ? " turn" : "") + (s.out ? " out" : "") + (s.me ? " me" : "") },
      h("div", { class: "bjcards" }, ...s.cards.map(c => cardEl(c))), s.cards.length ? h("b", { class: "bjval" + (s.value > 21 ? " bust" : ""), text: String(s.value) }) : null,
      s.result ? h("div", { class: "bjres " + (s.won > 0 ? "good" : s.won < 0 ? "bad" : ""), text: `${s.result}${s.won ? ` ${s.won > 0 ? "+" : ""}${s.won}` : ""}` }) : null,
      h("div", { class: "splate" }, avatar(s, 30), h("div", {}, h("b", { text: s.name }), h("span", { text: s.out ? "Out" : `${s.stack.toLocaleString("en-US")}${s.bet ? ` · bet ${s.bet}` : ""}` }))))));
    let bar;
    if (y?.canBet) bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: `Hand ${t.hand} of ${t.hands}: place your bet` })),
      h("div", { class: "acts" }, ...t.bets.map(b => h("button", { class: "btn chipbtn", onclick: () => pmove({ bet: b }) }, h("span", { class: "chipicon", text: String(b) })))));
    else if (y?.myTurn) bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: "Your turn" })),
      h("div", { class: "acts" }, h("button", { class: "btn call", text: "Hit", onclick: () => pmove({ type: "hit" }) }), h("button", { class: "btn fold", text: "Stand", onclick: () => pmove({ type: "stand" }) }),
        y.canDouble ? h("button", { class: "btn raisebtn", text: "Double down", onclick: () => pmove({ type: "double" }) }) : null));
    else bar = h("div", { class: "actbar idle" }, h("span", { text: t.phase === "bet" ? "Waiting for bets…" : t.phase === "play" ? `${t.seats[t.toAct]?.name ?? "Someone"} is playing…` : t.log.at(-1) || "" }));
    const three = table3d();
    return h("div", { class: "screen bjscreen" + (three === "off" ? "" : " t3screen") }, turnHeader(v, `♠️ Blackjack · hand ${t.hand}/${t.hands}`), three === "on" ? blackjack3(t) : three === "loading" ? waiting3() : h("div", { class: "bjfelt" }, dealer, h("div", { class: "bjrule", text: "Blackjack pays 3 to 2 · Dealer stands on all 17s" }), seats), bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
  }
  function connect4Screen(v, t) {
    const colors = ["", "red", "yellow"];
    const winSet = new Set((t.win || []).map(([r, c]) => r + ":" + c));
    const board = h("div", { class: "c4board" + (t.myTurn ? " live" : "") },
      ...t.board.flatMap((row, r) => row.map((cell, c) => h("button", { class: "c4cell", "aria-label": `Column ${c + 1}`, disabled: !t.myTurn, onclick: () => pmove({ col: c }) },
        cell ? h("span", { class: `disc ${colors[cell]}` + (t.last && t.last[0] === r && t.last[1] === c ? " drop" : "") + (winSet.has(r + ":" + c) ? " win" : ""), style: { "--r": String(r + 1) } }) : null))));
    const players = h("div", { class: "pplayers" }, ...t.seats.map((s, i) => h("div", { class: "pp" + (i === t.turn && t.winner === null ? " turn" : "") }, h("span", { class: `disc mini ${s.color}` }), avatar(s, 32), h("div", {}, h("b", { text: s.name }), h("span", { text: i === t.mine ? "You" : s.bot ? "Bot" : "" })))));
    const msg = t.winner === null ? (t.myTurn ? "Your turn: tap a column" : `${t.seats[t.turn].name} is thinking…`) : t.log.at(-1);
    const three = table3d();
    return h("div", { class: "screen c4screen" + (three === "off" ? "" : " t3screen") }, turnHeader(v, "🔴 Connect Four"), players, three === "on" ? connect43(t) : three === "loading" ? waiting3() : board, h("div", { class: "poolmsg", text: msg }));
  }
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = (n, cls = "") => h("span", { class: "die " + cls }, ...Array.from({ length: 9 }, (_, i) => h("i", { class: PIPS[n]?.includes(i) ? "on" : "" })));
  const ldPick = { q: 1, f: 2 };
  function liarsScreen(v, t) {
    const r = t.reveal;
    const seats = h("div", { class: "ldseats" }, ...t.seats.map((s, i) => h("div", { class: "ldseat" + (i === t.turn && !r ? " turn" : "") + (s.count === 0 ? " out" : "") + (s.me ? " me" : "") + (r && r.loser === i ? " lost" : "") },
      h("div", { class: "splate" }, avatar(s, 30), h("div", {}, h("b", { text: s.name }), h("span", { text: s.count ? `${s.count} ${s.count === 1 ? "die" : "dice"}` : "Out" }))),
      h("div", { class: "ldcup" }, ...(s.dice ? s.dice.map(d => die(d, r && (d === r.bid.f || d === 1) ? "hit" : "")) : Array.from({ length: s.count }, () => h("span", { class: "die back" })))))));
    const bid = t.bid ? h("div", { class: "ldbid" }, h("small", { text: `${t.seats[t.bidder]?.name} bids` }), h("strong", { text: `${t.bid.q} ×` }), die(t.bid.f, "big")) : h("div", { class: "ldbid" }, h("small", { text: "No bid yet" }), h("strong", { text: "Open the bidding" }));
    let bar;
    if (r) bar = h("div", { class: "actbar idle" }, h("span", { text: `There were ${r.actual} × ${r.bid.f}s (ones are wild). ${t.seats[r.loser].name} loses a die.` }));
    else if (t.myTurn) {
      const minQ = t.bid ? t.bid.q : 1;
      if (ldPick.q < minQ) ldPick.q = minQ;
      if (t.bid && ldPick.q === t.bid.q && ldPick.f <= t.bid.f) { if (t.bid.f < 6) ldPick.f = t.bid.f + 1; else { ldPick.q = t.bid.q + 1; ldPick.f = 2; } }
      const qOut = h("b", { class: "bignum small", text: String(ldPick.q) }), faces = h("div", { class: "row tight" });
      const paintFaces = () => faces.replaceChildren(...[2, 3, 4, 5, 6].map(f => h("button", { class: "facebtn" + (ldPick.f === f ? " on" : ""), onclick: () => { ldPick.f = f; paintFaces(); } }, die(f))));
      paintFaces();
      bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: "Your turn: raise the bid or call it" })),
        h("div", { class: "acts ld" },
          h("div", { class: "row tight" }, h("button", { class: "btn ghost small", text: "−", onclick: () => { ldPick.q = Math.max(1, ldPick.q - 1); qOut.textContent = ldPick.q; } }), qOut, h("button", { class: "btn ghost small", text: "+", onclick: () => { ldPick.q = Math.min(t.total, ldPick.q + 1); qOut.textContent = ldPick.q; } }), h("span", { class: "muted", text: "×" })),
          faces,
          h("button", { class: "btn call", text: "Bid", onclick: () => pmove({ q: ldPick.q, f: ldPick.f }) }),
          t.bid ? h("button", { class: "btn fold", text: "Liar!", onclick: () => pmove({ type: "liar" }) }) : null));
    } else bar = h("div", { class: "actbar idle" }, h("span", { text: `${t.seats[t.turn]?.name ?? "Someone"} is deciding…` }));
    const three = table3d();
    return h("div", { class: "screen ldscreen" + (three === "off" ? "" : " t3screen") }, turnHeader(v, "🎲 Liar's Dice"), three === "on" ? liars3(t) : three === "loading" ? waiting3() : h("div", { class: "ldtable" }, bid, h("p", { class: "muted small", text: `${t.total} dice on the table · ones are wild` }), seats), bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
  }

  return { tableScreen, turnScreen };
}
