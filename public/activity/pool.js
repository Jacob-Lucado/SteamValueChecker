// Game Night Arcade's pool table: aiming, the 3D table (with a flat fallback), ball drawing and shooting.
// app.js hands over the helpers it shares, plus S, a live view of the state that app.js keeps changing (the current view,
// whether a move is in flight, and the room), and gets back what it needs to draw the pool screen.
export function createPool({ h, avatar, act, api, take, toast, muteBtn, serverNow, sfx, S }) {
  const BALL = { 1: "#f5c400", 2: "#1f4fd1", 3: "#d8261c", 4: "#5b2a86", 5: "#f07b18", 6: "#0f7b3e", 7: "#7a1f1f", 8: "#111111" };
  const ballColor = n => BALL[n > 8 ? n - 8 : n] ?? "#ddd";
  // the shot being replayed, what you're aiming, and the balls as they stand
  const cue = { seen: -1, frames: null, at: 0, balls: [], aim: 0, power: 0.55, spin: 0, place: null, dragging: false, aimSet: false };
  function takePool(pv) {
    if (pv.anim && pv.anim.shot !== cue.seen && pv.anim.frames) { cue.frames = pv.anim.frames; cue.at = pv.anim.at; cue.seen = pv.anim.shot; cue.place = null; cue.aimSet = false; cue.locked = false; cue.pull = null; sfx.shot(pv.anim.sounds, pv.anim.at); }
    // a fresh rack, a foul, and your turn coming up each get a sound
    if (cue.lastShot === undefined || pv.shot < cue.lastShot) { cue.lastShot = pv.shot; cue.waitAfter = 0; if (pv.breakShot) sfx.play("rack"); } // a new game
    if (pv.shot !== cue.lastShot) { cue.lastShot = pv.shot; cue.waitAfter = pv.animUntil; cue.pendingMsg = pv.msg; cue.wasMine = pv.yourTurn; }
    if (cue.waitAfter && serverNow() >= cue.waitAfter) {
      cue.waitAfter = 0;
      if (/^Foul/.test(cue.pendingMsg || "")) sfx.play("foul");
      else if (pv.yourTurn && !pv.over) sfx.play("turn");
    }
    else if (pv.anim && pv.anim.shot !== cue.seen && !pv.anim.frames) cue.seen = -1; // missed it: ask for it again
    if (!pv.anim && cue.seen !== -1) cue.seen = -1;
    cue.balls = pv.balls;
    if (pv.breakShot && pv.yourTurn && !cue.breakSet) { cue.power = 0.92; cue.breakSet = true; } // a break wants power
    if (!pv.breakShot) cue.breakSet = false;
    if (pv.yourTurn && pv.inHand && !cue.place) { const c = pv.balls.find(b => b[0] === 0); cue.place = c ? [c[1], c[2]] : [250, 250]; }
    if (!pv.inHand) cue.place = null;
  }
  const RAIL = 44;
  const TW = 1088, TH = 588; // the table's drawing size; the canvas itself matches the screen pixels it covers
  let SCALE = 1;
  // The table you play on depends on your Arcade level: a new cloth (and rails) every few levels.
  const CLOTHS = [
    { at: 0, name: "Classic Blue", a: "#1c9cc4", b: "#0f6f92", edge: "#0e6b8f", r1: "#6b3d1d", r2: "#3b200d" },
    { at: 2, name: "Tournament Green", a: "#22a05c", b: "#0f6b3a", edge: "#0d5e33", r1: "#6b3d1d", r2: "#3b200d" },
    { at: 5, name: "Ruby", a: "#c0303f", b: "#7d1522", edge: "#6d111c", r1: "#3a2a22", r2: "#1a110c" },
    { at: 10, name: "Royal Purple", a: "#7c4dcc", b: "#4a2490", edge: "#3f1f7c", r1: "#2c2c34", r2: "#111116" },
    { at: 15, name: "Midnight", a: "#2b3445", b: "#121822", edge: "#0f141c", r1: "#1c1c1c", r2: "#050505" },
    { at: 20, name: "Gold Edition", a: "#2b3445", b: "#121822", edge: "#0f141c", r1: "#e9c46a", r2: "#9a6b12" }
  ];
  const clothFor = lvl => [...CLOTHS].reverse().find(c => (lvl ?? 0) >= c.at) ?? CLOTHS[0];
  const creatorImg = new Image(); creatorImg.src = "creator.png";
  function poolScreen(v) {
    const g = v.pool, me = g.players.findIndex(p => p.id === v.me);
    const canvas = poolCanvas();
    const players = h("div", { class: "pplayers" }, ...g.players.map((p, i) => h("div", { class: "pp" + (i === g.turn && !g.over ? " turn" : "") },
      avatar(p, 36), h("div", {}, h("b", { text: p.name }), h("span", { text: g.variant === "pool8" ? (p.group ? p.group[0].toUpperCase() + p.group.slice(1) : "Open table") : p.bot ? "Bot" : "" })),
      g.variant === "pool8" && p.group ? h("div", { class: "grp" }, ...[1, 2, 3, 4, 5, 6, 7].map(k => p.group === "solids" ? k : k + 8).map(n => h("span", { class: "mini" + (g.sunk.includes(n) ? " gone" : "") + (n > 8 ? " striped" : ""), style: { background: n > 8 ? "#fff" : ballColor(n), "--c": ballColor(n) } }))) : null)));
    const mine = g.yourTurn;
    const powerIn = h("input", { id: "powerIn", type: "range", min: "5", max: "100", value: String(Math.round(cue.power * 100)), "aria-label": "Power" });
    const powerOut = h("b", { id: "powerOut", text: `${Math.round(cue.power * 100)}%` });
    powerIn.addEventListener("input", () => { cue.power = Number(powerIn.value) / 100; powerOut.textContent = powerIn.value + "%"; });
    const spinB = (label, val) => h("button", { class: "btn ghost small" + (cue.spin === val ? " on" : ""), text: label, onclick: e => { cue.spin = val; e.currentTarget.parentElement.querySelectorAll(".btn").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } });
    // fine-tune buttons: a tap turns 0.1 degrees; hold to keep turning, faster the longer you hold
    const nudge = d => { const b = h("button", { class: "btn ghost small", text: d < 0 ? "◀" : "▶", title: "Fine-tune the aim (hold to keep turning; arrow keys work too)" }); let t = null, n = 0;
      const go = () => { cue.aim += d * Math.min(8, 1 + n / 6); cue.aimSet = true; cue.locked = true; paintLock(); n++; t = setTimeout(go, n === 1 ? 300 : 40); };
      const stop = () => { clearTimeout(t); t = null; n = 0; };
      b.addEventListener("pointerdown", e => { e.preventDefault(); go(); }); for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, stop); return b; };
    const controls = mine ? h("div", { class: "poolctl" },
      h("div", { class: "pcol" }, h("small", { text: g.inHand ? "Ball in hand: drag the white ball first" : "Press on the table, pull back, let go to shoot" }),
        h("div", { class: "row tight" }, nudge(-Math.PI / 1800), nudge(Math.PI / 1800), h("button", { class: "btn ghost small lockbtn", id: "aimlock", onclick: () => { cue.locked = !cue.locked; paintLock(); } }))),
      h("div", { class: "pcol grow" }, h("small", {}, "Power ", powerOut), powerIn),
      h("div", { class: "pcol" }, h("small", { text: "Spin" }), h("div", { class: "row tight" }, spinB("Draw", -1), spinB("Center", 0), spinB("Follow", 1))),
      h("button", { class: "btn big shootbtn", text: "Shoot", onclick: poolShoot }))
      : h("div", { class: "poolctl idle" }, h("span", { text: g.over ? g.msg : `${g.players[g.turn]?.name} is shooting…` }));
    startPoolLoop();
    setTimeout(paintLock, 0);
    return h("div", { class: "screen poolscreen" },
      h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
        h("div", { class: "where" }, viewBtn(), muteBtn(), h("span", { class: "gname", text: `🎱 ${g.name}` }), h("span", { class: "rnd", id: "poolsecs" }), v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null)),
      players, h("div", { class: "tablewrap" }, canvas), h("div", { class: "poolmsg", id: "poolmsg", text: g.msg || "" }), controls, clothNote(v));
  }
  function clothNote(v) {
    const lvl = v.level?.level ?? 0, now_ = clothFor(lvl), next = CLOTHS.find(c => c.at > lvl);
    return h("div", { class: "clothnote" }, h("span", { class: "swatch", style: { background: now_.a, borderColor: now_.r1 } }), `Your table: ${now_.name}`,
      next ? h("span", { class: "muted", text: ` · ${next.name} unlocks at level ${next.at}` }) : h("span", { class: "muted", text: " · the best table there is" }));
  }
  function tableXY(canvas, e) {
    if (cue.mode === "3d") return cue.r3d.pick(e.clientX, e.clientY) ?? [-9999, -9999];
    const r = canvas.getBoundingClientRect(), k = TW / r.width; return [(e.clientX - r.left) * k - RAIL, (e.clientY - r.top) * k - RAIL];
  }
  // One canvas for the whole game (screens around it are redrawn, the table isn't). It tries 3D first and
  // falls back to the flat table where 3D graphics aren't available.
  function poolCanvas() {
    if (cue.canvasEl) return cue.canvasEl;
    const canvas = h("canvas", { id: "pooltable", class: "pooltable", width: TW, height: TH });
    cue.canvasEl = canvas; cue.mode = "loading";
    hookPool(canvas);
    import(`./pool3d.js?v=${document.body.dataset.p3d || "1"}`)
      .then(m => { try { cue.r3d = m.createPool3D(canvas); cue.mode = "3d"; canvas.classList.add("gl"); paintViewBtn(); } catch { cue.mode = "2d"; } })
      .catch(() => { cue.mode = "2d"; });
    return canvas;
  }
  function viewBtn() {
    const b = h("button", { class: "btn ghost small", id: "viewbtn", title: "Switch between the 3D view and looking straight down", onclick: () => { if (!cue.r3d) return; cue.r3d.setView(cue.r3d.view === "3d" ? "top" : "3d"); paintViewBtn(); } });
    setTimeout(paintViewBtn, 0);
    return b;
  }
  function paintViewBtn() { const b = document.getElementById("viewbtn"); if (!b) return; b.hidden = cue.mode !== "3d"; b.textContent = cue.r3d?.view === "top" ? "🎥 3D view" : "📐 Top view"; }
  function cuePos() { if (cue.place) return cue.place; const c = cue.balls.find(b => b[0] === 0); return c ? [c[1], c[2]] : null; }
  // Aiming: move over the table to aim (until you click). Press where you want to aim, pull back for power, let go to shoot.
  // A short click just locks the aim, so you can reach for the Shoot button without it moving.
  const PULL = 230; // table units of pull for full power
  function setPower(p) {
    cue.power = Math.max(0.05, Math.min(1, p));
    const s = document.getElementById("powerIn"), o = document.getElementById("powerOut");
    if (s) s.value = String(Math.round(cue.power * 100)); if (o) o.textContent = Math.round(cue.power * 100) + "%";
  }
  // Aiming. The aim follows the pointer (smoothed on screen only; the shot uses the exact angle).
  // Press and drag back to set power; sliding sideways while you drag fine-tunes the aim at 1/8 speed. Let go to shoot.
  // A quick click locks or unlocks the aim, so you can reach for the buttons without it moving.
  // Keys: Left/Right fine-tune (Shift for bigger steps), Up/Down change power, Space shoots, L locks.
  const FINE = 1 / 8;
  function aimAt(x, y) { const c = cuePos(); if (!c || Math.hypot(x - c[0], y - c[1]) < 3) return; cue.aim = Math.atan2(y - c[1], x - c[0]); cue.aimSet = true; }
  function hookPool(canvas) {
    canvas.addEventListener("pointerdown", e => {
      const g = S.view?.pool; if (!g?.yourTurn || cue.frames) return;
      const [x, y] = tableXY(canvas, e), c = cuePos();
      canvas.setPointerCapture(e.pointerId);
      if (g.inHand && c && Math.hypot(x - c[0], y - c[1]) < 30) { cue.dragging = true; return; }
      if (!c) return;
      // touch has no hover, so a touch with no aim yet aims where you put your finger
      if (e.pointerType !== "mouse" && !cue.aimSet) aimAt(x, y);
      cue.pull = { x, y, before: cue.power, aim: cue.aim, pulled: 0, moved: 0, touch: e.pointerType !== "mouse" };
    });
    canvas.addEventListener("pointermove", e => {
      const g = S.view?.pool; if (!g?.yourTurn) return;
      const [x, y] = tableXY(canvas, e), T = g.table;
      if (cue.dragging) { cue.place = [Math.max(T.R, Math.min((g.inHand === "kitchen" ? T.L * 0.25 : T.L - T.R), x)), Math.max(T.R, Math.min(T.W - T.R, y))]; return; }
      const p = cue.pull;
      if (p) {
        const dx = x - p.x, dy = y - p.y, ax = Math.cos(p.aim), ay = Math.sin(p.aim);
        const back = -(dx * ax + dy * ay), side = dx * -ay + dy * ax; // along the aim (backwards) and across it
        p.moved = Math.max(p.moved, Math.hypot(dx, dy));
        if (back > 6) { p.pulled = back; setPower(back / PULL); }
        else if (p.pulled) { p.pulled = Math.max(0, back); setPower(Math.max(0.05, back / PULL)); }
        // sideways while pulling: fine aim, measured as an angle around the cue ball
        const c = cuePos(); if (c && p.pulled > 6) { const r = Math.max(60, Math.hypot(p.x - c[0], p.y - c[1])); cue.aim = p.aim - Math.atan2(side, r) * FINE; cue.locked = true; }
        else if (p.touch && !p.pulled && p.moved > 10) aimAt(x, y); // on touch, dragging without pulling back re-aims
        return;
      }
      if (!cue.locked && e.pointerType === "mouse") aimAt(x, y);
    });
    const up = () => {
      if (cue.dragging) { cue.dragging = false; return; }
      const p = cue.pull; cue.pull = null;
      if (!p) return;
      if (p.pulled > 8) return void poolShoot(); // pulled back and let go: shoot
      setPower(p.before);
      if (p.moved < 6) { // a click: lock or unlock right here
        if (!cue.locked && p.touch) aimAt(p.x, p.y);
        cue.locked = !cue.locked; paintLock();
      }
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", () => { cue.dragging = false; if (cue.pull) { setPower(cue.pull.before); cue.aim = cue.pull.aim; cue.pull = null; } });
    window.addEventListener("keydown", e => {
      const g = S.view?.pool; if (!g?.yourTurn || cue.frames || !document.getElementById("pooltable") || /input|textarea|select/i.test(e.target?.tagName ?? "")) return;
      const step = (e.shiftKey ? 1 : 0.1) * Math.PI / 180;
      if (e.key === "ArrowLeft") cue.aim -= step; else if (e.key === "ArrowRight") cue.aim += step;
      else if (e.key === "ArrowUp") setPower(cue.power + 0.02); else if (e.key === "ArrowDown") setPower(cue.power - 0.02);
      else if (e.key === " ") poolShoot();
      else if (e.key === "l" || e.key === "L") { cue.locked = !cue.locked; paintLock(); return; }
      else return;
      e.preventDefault(); if (e.key.startsWith("Arrow") && e.key !== "ArrowUp" && e.key !== "ArrowDown") { cue.aimSet = true; cue.locked = true; paintLock(); }
    });
  }
  function paintLock() {
    const b = document.getElementById("aimlock"); if (!b) return;
    b.textContent = cue.locked ? "🔒 Locked" : "🔓 Free aim"; b.title = cue.locked ? "Your aim is locked. Click the table to aim somewhere else, or press this to aim freely." : "Your aim follows the mouse. Click the table to lock it.";
    b.classList.toggle("on", Boolean(cue.locked));
  }
  let poolLoop = false;
  function startPoolLoop() {
    if (poolLoop) return; poolLoop = true;
    const frame = () => { if (S.view?.pool && S.view.phase === "table") paintPool(); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }
  function paintPool() {
    const c = document.getElementById("pooltable"); if (!c) return;
    if (cue.mode === "loading") return; // waiting to hear whether 3D works here
    const g = S.view.pool, T = g.table;
    // what's drawn eases toward the real aim (about 35 ms), so it glides instead of jumping between pointer samples
    const tNow = performance.now(), dt = Math.min(100, tNow - (cue.shownAt ?? tNow)); cue.shownAt = tNow;
    if (cue.shown === undefined || cue.pull || Math.abs(Math.atan2(Math.sin(cue.aim - cue.shown), Math.cos(cue.aim - cue.shown))) < 1e-4) cue.shown = cue.aim;
    else cue.shown += Math.atan2(Math.sin(cue.aim - cue.shown), Math.cos(cue.aim - cue.shown)) * (1 - Math.exp(-dt / 35));
    // balls: mid-replay or at rest
    let balls = cue.balls, moving = false;
    if (cue.frames) {
      // between two recorded frames, so the replay is smooth at any frame rate
      const fi = Math.max(0, (serverNow() - cue.at) / 1000 * 30), i = Math.floor(fi), k = fi - i;
      if (i < cue.frames.length - 1) {
        const A = cue.frames[i], B = cue.frames[i + 1], nb = new Map();
        for (let q = 0; q < B.length; q += 3) nb.set(B[q], [B[q + 1], B[q + 2]]);
        balls = [];
        for (let q = 0; q < A.length; q += 3) { const to = nb.get(A[q]); if (to) balls.push([A[q], A[q + 1] + (to[0] - A[q + 1]) * k, A[q + 2] + (to[1] - A[q + 2]) * k]); else balls.push([A[q], A[q + 1], A[q + 2], true]); }
        moving = true;
      } else cue.frames = null;
    }
    const show = balls.filter(b => !b[3]).map(b => (b[0] === 0 && cue.place && !moving ? [0, cue.place[0], cue.place[1]] : b));
    // balls that just dropped slide into the pocket and sink
    for (const b of balls) if (b[3] && !sinking.has(b[0])) sinking.set(b[0], { x: b[1], y: b[2], t: performance.now(), pocket: nearestPocket(g, b[1], b[2]) });
    const sinkNow = [];
    for (const [n, s] of sinking) {
      // about 0.7 s: it rolls over the lip (easing out), then falls into the pocket with gravity
      const k = Math.min(1, (performance.now() - s.t) / 700);
      if (k >= 1 && !moving) { sinking.delete(n); continue; }
      if (k >= 1) continue;
      const roll = 1 - (1 - Math.min(1, k / 0.45)) ** 2, fall = Math.max(0, (k - 0.25) / 0.75), d = fall * fall;
      sinkNow.push({ n, x: s.x + (s.pocket[0] - s.x) * roll, y: s.y + (s.pocket[1] - s.y) * roll, k, d });
    }
    if (!moving) for (const n of [...sinking.keys()]) if (!balls.some(b => b[0] === n && b[3])) sinking.delete(n);
    const aiming = !moving && g.yourTurn;
    if (cue.mode === "3d") {
      const cb = show.find(b => b[0] === 0);
      cue.r3d.render({ balls: show, sinking: sinkNow, cloth: clothFor(S.view.level?.level),
        guide: aiming ? guideData(g, show) : null, stick: aiming && cb ? { x: cb[1], y: cb[2], angle: cue.shown, pull: cue.power } : null });
    } else paint2D(c, g, T, show, sinkNow, aiming);
    const secs = document.getElementById("poolsecs"); if (secs) secs.textContent = !g.over && !moving ? `${Math.max(0, Math.ceil((g.deadline - serverNow()) / 1000))}s` : "";
  }
  // the flat table, for devices without 3D graphics
  function paint2D(c, g, T, show, sinkNow, aiming) {
    const ctx = c.getContext("2d");
    const want = Math.max(300, Math.round(c.getBoundingClientRect().width * Math.min(3, window.devicePixelRatio || 1)));
    if (Math.abs(c.width - want) > 1) { c.width = want; c.height = Math.round(want * TH / TW); }
    SCALE = c.width / TW;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.imageSmoothingQuality = "high";
    const CW = TW, CH = TH;
    ctx.clearRect(0, 0, CW, CH);
    const cl = clothFor(S.view.level?.level);
    const grd = ctx.createLinearGradient(0, 0, 0, CH); grd.addColorStop(0, cl.r1); grd.addColorStop(1, cl.r2);
    ctx.fillStyle = grd; roundRect(ctx, 0, 0, CW, CH, 26); ctx.fill();
    ctx.fillStyle = cl.edge; ctx.fillRect(RAIL - 10, RAIL - 10, T.L + 20, T.W + 20);
    const cloth = ctx.createRadialGradient(RAIL + T.L / 2, RAIL + T.W / 2, 60, RAIL + T.L / 2, RAIL + T.W / 2, T.L * 0.65); cloth.addColorStop(0, cl.a); cloth.addColorStop(1, cl.b);
    ctx.fillStyle = cloth; ctx.fillRect(RAIL, RAIL, T.L, T.W);
    if (creatorImg.complete && creatorImg.naturalWidth) {
      const s = T.W * 0.72, w = s * creatorImg.naturalWidth / creatorImg.naturalHeight;
      ctx.save(); ctx.globalAlpha = 0.11; ctx.drawImage(creatorImg, RAIL + T.L / 2 - w / 2, RAIL + T.W / 2 - s / 2, w, s); ctx.restore();
    }
    ctx.strokeStyle = "#ffffff22"; ctx.beginPath(); ctx.moveTo(RAIL + T.L * 0.25, RAIL); ctx.lineTo(RAIL + T.L * 0.25, RAIL + T.W); ctx.stroke();
    ctx.fillStyle = "#e8d8b0"; for (let i = 1; i < 8; i++) { if (i === 4) continue; dot(ctx, RAIL + T.L * i / 8, RAIL / 2 - 2, 3); dot(ctx, RAIL + T.L * i / 8, RAIL + T.W + RAIL / 2 + 2, 3); } for (let i = 1; i < 4; i++) { dot(ctx, RAIL / 2 - 2, RAIL + T.W * i / 4, 3); dot(ctx, RAIL + T.L + RAIL / 2 + 2, RAIL + T.W * i / 4, 3); }
    // open pockets: a leather lip, then a shaft that darkens as it goes down
    for (const [px, py, pr] of g.pockets) {
      const x = RAIL + px, y = RAIL + py, r = pr * 0.85;
      ctx.fillStyle = "#2a1a10"; dot(ctx, x, y, r + 3);
      const gr = ctx.createRadialGradient(x - r * 0.15, y - r * 0.15, r * 0.1, x, y, r); gr.addColorStop(0, "#000"); gr.addColorStop(0.65, "#0b0705"); gr.addColorStop(1, "#3a2617");
      ctx.fillStyle = gr; dot(ctx, x, y, r);
    }
    if (aiming) aimGuide(ctx, g, show);
    // a sinking ball is cut off by the edge of the hole and darkens as it falls
    for (const s of sinkNow) {
      const p = nearestPocket(g, s.x, s.y), pr = (g.pockets.find(q => q[0] === p[0] && q[1] === p[1])?.[2] ?? 28) * 0.85, d = s.d ?? s.k;
      ctx.save();
      if (d > 0) { ctx.beginPath(); ctx.arc(RAIL + p[0], RAIL + p[1], pr, 0, Math.PI * 2); ctx.clip(); }
      drawBall(ctx, s.n, RAIL + s.x, RAIL + s.y, T.R * (1 - 0.3 * d), true);
      if (d > 0) { ctx.globalAlpha = Math.min(0.92, d * 1.1); ctx.fillStyle = "#000"; dot(ctx, RAIL + s.x, RAIL + s.y, T.R); }
      ctx.restore();
    }
    for (const [n, x, y] of show) { roll(n, x, y, T.R); drawBall(ctx, n, RAIL + x, RAIL + y, T.R); }
    if (aiming) drawCueStick(ctx, show, T.R);
  }
  function roundRect(ctx, x, y, w, h_, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h_, r); ctx.arcTo(x + w, y + h_, x, y + h_, r); ctx.arcTo(x, y + h_, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  // ---- balls that really roll ----
  // Each ball keeps an orientation (a 3x3 rotation). Moving d units turns it d/r radians about the axis across its path,
  // so the number and stripe roll over the top. Balls are drawn a pixel at a time as lit spheres.
  const orient = new Map(), sinking = new Map(), sprite = document.createElement("canvas");
  function rotM(ax, ay, az, a) {
    const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay, t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax, t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
  }
  const mul = (A, B) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
  function roll(n, x, y, r) {
    let o = orient.get(n);
    if (!o) {
      const up = rotM(0, 1, 0, Math.PI / 2); // body x -> world -z: the number faces us
      const tilt = rotM(Math.cos(n), Math.sin(n), 0, (Math.random() - 0.5) * 0.7), spinZ = rotM(0, 0, 1, Math.random() * 6.28);
      o = { m: mul(spinZ, mul(tilt, up)), x, y }; orient.set(n, o);
    }
    const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
    if (d > 0.001 && d < 80) o.m = mul(rotM(dy / d, -dx / d, 0, d / r), o.m); // top of the ball moves the way it travels
    o.x = x; o.y = y;
  }
  function nearestPocket(g, x, y) { let best = g.pockets[0]; for (const p of g.pockets) if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(best[0] - x, best[1] - y)) best = p; return [best[0], best[1]]; }
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const LIGHT = (() => { const v = [-0.45, -0.55, -0.7], l = Math.hypot(...v); return v.map(x => x / l); })();
  function drawBall(ctx, n, x, y, r, sinkingNow = false) {
    const m = orient.get(n)?.m ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
    // shadow
    if (!sinkingNow) { ctx.fillStyle = "#00000059"; ctx.beginPath(); ctx.ellipse(x + r * 0.28, y + r * 0.38, r * 0.98, r * 0.82, 0, 0, Math.PI * 2); ctx.fill(); }
    const px = Math.max(8, Math.ceil(r * 2 * SCALE)), half = px / 2;
    sprite.width = px; sprite.height = px;
    const sc = sprite.getContext("2d"), img = sc.createImageData(px, px), d = img.data;
    const base = n === 0 ? [246, 246, 238] : hex(ballColor(n)), white = [248, 246, 236];
    const striped = n > 8, spot = Math.cos(0.6); // number circle: about 29 degrees across
    for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
      const sx = (i + 0.5 - half) / half, sy = (j + 0.5 - half) / half, q = sx * sx + sy * sy;
      if (q > 1) continue;
      const sz = -Math.sqrt(1 - q); // the surface facing us
      // into the ball's own frame (transpose of its rotation)
      const bx = m[0] * sx + m[3] * sy + m[6] * sz, by = m[1] * sx + m[4] * sy + m[7] * sz, bz = m[2] * sx + m[5] * sy + m[8] * sz;
      let col = base;
      if (n > 0) { if (bx > spot) col = white; else if (striped && Math.abs(bz) > 0.45) col = white; }
      // light: a soft diffuse and a sharp highlight
      const diff = Math.max(0, -(sx * LIGHT[0] + sy * LIGHT[1] + sz * LIGHT[2]));
      const shade = col === white || n === 0 ? 0.86 + 0.22 * diff : 0.74 + 0.4 * diff; // white stays white, not gray
      const spec = Math.pow(diff, 36) * 0.5 + Math.pow(Math.max(0, 1 - Math.hypot(sx + 0.38, sy + 0.42) / 0.3), 2) * 0.7;
      const edge = Math.min(1, (1 - q) * px * 0.9); // soft edge
      const o = (j * px + i) * 4;
      d[o] = Math.min(255, col[0] * shade + 255 * spec); d[o + 1] = Math.min(255, col[1] * shade + 255 * spec); d[o + 2] = Math.min(255, col[2] * shade + 255 * spec); d[o + 3] = 255 * edge;
    }
    sc.putImageData(img, 0, 0);
    ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    // the number, where its white circle faces us
    if (n > 0) {
      const wx = m[0], wy = m[3], wz = m[6], face = -wz;
      if (face > 0.15) {
        ctx.save(); ctx.translate(x + wx * r, y + wy * r);
        ctx.globalAlpha *= Math.min(1, (face - 0.15) * 2.5);
        ctx.fillStyle = "#111"; ctx.font = `800 ${(r * (n > 9 ? 0.6 : 0.72) * (0.55 + 0.45 * face)).toFixed(1)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(n), 0, 0.5); ctx.restore();
      }
    }
  }
  /** Where the aimed cue ball first touches a ball (the ghost ball), and where that ball heads. */
  function guideData(g, balls) {
    const c = balls.find(b => b[0] === 0); if (!c) return null;
    const T = g.table, dx = Math.cos(cue.shown ?? cue.aim), dy = Math.sin(cue.shown ?? cue.aim);
    let best = null;
    for (const [n, x, y] of balls) {
      if (n === 0) continue;
      const fx = x - c[1], fy = y - c[2], t = fx * dx + fy * dy; if (t <= 0) continue;
      const d2 = fx * fx + fy * fy - t * t, rr = 4 * T.R * T.R; if (d2 > rr) continue;
      const hit = t - Math.sqrt(rr - d2); if (!best || hit < best.t) best = { t: hit, n, x, y };
    }
    let tRail = Infinity;
    for (const [lim, comp, base] of [[T.R, dx, c[1]], [T.L - T.R, dx, c[1]], [T.R, dy, c[2]], [T.W - T.R, dy, c[2]]]) { if (!comp) continue; const tt = (lim - base) / comp; if (tt > 0 && tt < tRail) tRail = tt; }
    const len = best ? best.t : tRail, gx = c[1] + dx * len, gy = c[2] + dy * len;
    let obj = null;
    if (best) { const ox = best.x - gx, oy = best.y - gy, ol = Math.hypot(ox, oy) || 1; obj = [best.x, best.y, best.x + ox / ol * 110, best.y + oy / ol * 110]; }
    return { from: [c[1], c[2]], to: [gx, gy], obj, good: best ? g.targets.includes(best.n) : false };
  }
  function aimGuide(ctx, g, balls) {
    const d = guideData(g, balls); if (!d) return;
    const T = g.table;
    ctx.save(); ctx.strokeStyle = "#ffffffcc"; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(RAIL + d.from[0], RAIL + d.from[1]); ctx.lineTo(RAIL + d.to[0], RAIL + d.to[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(RAIL + d.to[0], RAIL + d.to[1], T.R, 0, Math.PI * 2); ctx.strokeStyle = "#ffffffaa"; ctx.stroke();
    if (d.obj) { ctx.strokeStyle = d.good ? "#3ddc97" : "#f43f5e"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(RAIL + d.obj[0], RAIL + d.obj[1]); ctx.lineTo(RAIL + d.obj[2], RAIL + d.obj[3]); ctx.stroke(); }
    ctx.restore();
  }
  function drawCueStick(ctx, balls, r) {
    const c = balls.find(b => b[0] === 0); if (!c) return;
    const back = 14 + cue.power * 70, dx = Math.cos(cue.shown ?? cue.aim), dy = Math.sin(cue.shown ?? cue.aim);
    const sx = RAIL + c[1] - dx * (r + back), sy = RAIL + c[2] - dy * (r + back);
    ctx.save(); ctx.lineCap = "round";
    ctx.strokeStyle = "#00000055"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(sx + 3, sy + 4); ctx.lineTo(sx - dx * 420 + 3, sy - dy * 420 + 4); ctx.stroke();
    const grd = ctx.createLinearGradient(sx, sy, sx - dx * 420, sy - dy * 420); grd.addColorStop(0, "#f1e4c8"); grd.addColorStop(0.03, "#3b82f6"); grd.addColorStop(0.05, "#e9d3a7"); grd.addColorStop(0.7, "#a0622d"); grd.addColorStop(1, "#2b1608");
    ctx.strokeStyle = grd; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - dx * 420, sy - dy * 420); ctx.stroke();
    ctx.restore();
  }
  async function poolShoot() {
    const g = S.view?.pool; if (!g?.yourTurn || S.busy) return;
    S.busy = true;
    try {
      const m = { type: "shoot", angle: cue.aim, power: cue.power, spin: cue.spin, ...(g.inHand && cue.place ? { x: cue.place[0], y: cue.place[1] } : {}) };
      take(await api("api/move", { instance: S.instance, move: m }));
    } catch (e) { toast(e.message, "bad"); } finally { S.busy = false; }
  }

  return { cue, takePool, poolScreen };
}
