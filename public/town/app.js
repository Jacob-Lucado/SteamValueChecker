// Hometown: your Discord server's own little town. Walk around with everyone who's online, chat and emote, throw
// snowballs, claim a plot and build on it with the Forge, and do quests for the townsfolk to earn credits for outfits.
import * as T from "/activity/three-0.187-full.js";
import { BLOCKS, makeLayout, buildWorld, makeCharacter, animate, updatePet, cropModel, labelSprite, bubbleSprite } from "./world.js";
import { createBlocks, makeAtmosphere, makePost, wind, QUALITIES } from "./look.js";

const $ = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k === "style") n.style.cssText = v; else n.setAttribute(k, v === true ? "" : v); } n.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return n; };
const app = document.getElementById("app");
const gid = (location.pathname.match(/^\/town\/(\d{5,25})/) ?? [])[1] ?? null;

// ---------- sounds (the Arcade's recordings) ----------
const audio = (() => {
  let ac = null, gain = null, muted = false; const bufs = new Map();
  try { muted = localStorage.getItem("svc_town_mute") === "1"; } catch { /* fine */ }
  const ctx = () => { if (!ac) { try { ac = new AudioContext(); gain = ac.createGain(); gain.gain.value = muted ? 0 : 0.8; gain.connect(ac.destination); } catch { return null; } } if (ac.state === "suspended") ac.resume().catch(() => {}); return ac; };
  addEventListener("pointerdown", ctx, { capture: true }); addEventListener("keydown", ctx, { capture: true });
  const load = n => { if (!bufs.has(n)) bufs.set(n, fetch(`/activity/sounds/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => ctx()?.decodeAudioData(b, ok, no))).catch(() => null)); return bufs.get(n); };
  const play = async (n, vol = 0.5, rate = 1) => { const a = ctx(); if (!a || muted) return; const b = await load(n); if (!b) return; const s = a.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; const g = a.createGain(); g.gain.value = vol; s.connect(g); g.connect(gain); s.start(); };
  let music = null;
  const loop = async (n, vol) => { const a = ctx(); if (!a) return; const b = await load(n); if (!b || music) return; const s = a.createBufferSource(); s.buffer = b; s.loop = true; const g = a.createGain(); g.gain.value = vol; s.connect(g); g.connect(gain); s.start(); music = s; };
  const beds = new Map();
  const bed = async (n, vol) => { const a = ctx(); if (!a) return; let B = beds.get(n); if (!B) { B = { g: a.createGain(), on: false }; B.g.gain.value = 0; B.g.connect(gain); beds.set(n, B); } if (!B.on && vol > 0.01) { B.on = true; const b = await load(n); if (!b) return; const s = a.createBufferSource(); s.buffer = b; s.loop = true; s.connect(B.g); s.start(); } B.g.gain.setTargetAtTime(vol, a.currentTime, 1.5); };
  return { play, loop, bed, preload: ns => ns.forEach(load), get muted() { return muted; }, toggle() { muted = !muted; try { localStorage.setItem("svc_town_mute", muted ? "1" : "0"); } catch { /* fine */ } if (gain) gain.gain.value = muted ? 0 : 0.8; return muted; } };
})();

// ---------- boot ----------
async function boot() {
  if (!gid) return directory();
  let info;
  try { info = await (await fetch(`/api/town/${gid}`, { headers: { Accept: "application/json" } })).json(); } catch { info = null; }
  if (!info) return message("Couldn't reach the town", "Check your connection and refresh.");
  if (!info.signedIn) return message(`Welcome to ${info.name ?? "Hometown"}`, "Sign in with Discord to walk around town with everyone from the server.", $("a", { class: "btn big", href: `/auth/login?next=town-${gid}`, text: "Sign in with Discord" }));
  if (!info.member) return message("This town is for members", "You need to be in that Discord server (and the bot needs to be there too) to visit its town.", $("a", { class: "btn", href: "/town", text: "See your towns" }));
  play(info);
}
function message(title, text, ...extra) {
  app.replaceChildren($("div", { class: "boot" }, $("img", { src: "/logo.png", alt: "", width: 72, height: 72 }), $("h1", { text: title }), $("p", { text }), ...extra, $("a", { class: "back", href: "/", text: "Back to Steam Value Checker" })));
}
async function directory() {
  let r = null; try { r = await (await fetch("/api/towns", { headers: { Accept: "application/json" } })).json(); } catch { /* shown below */ }
  if (!r?.signedIn) return message("Hometown", "Every server with Steam Value Checker gets its own little town. Sign in to find yours.", $("a", { class: "btn big", href: "/auth/login?next=towns", text: "Sign in with Discord" }));
  if (!r.towns?.length) return message("No towns yet", "Add Steam Value Checker to a server you're in, and that server gets a town.", $("a", { class: "btn", href: "/invite?src=town", text: "Add the bot" }));
  app.replaceChildren($("div", { class: "boot dir" }, $("h1", { text: "Your towns" }), $("p", { text: "Pick a server to visit its town." }),
    $("div", { class: "towns" }, ...r.towns.map(t => $("a", { class: "town-card", href: `/town/${t.id}` }, t.icon ? $("img", { src: t.icon, alt: "" }) : $("span", { class: "ph", text: (t.name || "?").slice(0, 1) }), $("b", { text: t.name }), $("small", { text: t.online ? `${t.online} online now` : "Nobody there right now" })))),
    $("a", { class: "back", href: "/", text: "Back to Steam Value Checker" })));
}

// ---------- the game ----------
function play(info) {
  app.replaceChildren($("div", { class: "boot" }, $("img", { src: "/logo.png", alt: "", width: 72, height: 72 }), $("p", { text: `Walking into ${info.name}…` })));
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/town/live?g=${gid}`);
  let G = null;
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } if (m.t === "hello" && !G) G = start(ws, m, info); else G?.onMessage(m); };
  ws.onclose = e => { if (!G) message("Couldn't get into town", e.code === 1006 ? "The connection dropped. Refresh to try again." : "Refresh to try again."); else G.closed(e.code); };
}

function start(ws, H, info) {
  const L = makeLayout(H);
  const send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const coarse = Boolean(window.matchMedia?.("(pointer: coarse)").matches);

  // ---------- page ----------
  const canvas = $("canvas", { class: "view" });
  const credEl = $("b", { class: "creds", text: String(H.credits) }), onlineEl = $("span", { class: "online" });
  const questBox = $("div", { class: "quests" }), toasts = $("div", { class: "toasts" }), prompt = $("div", { class: "prompt", hidden: true });
  const chatLog = $("div", { class: "chatlog" }), chatIn = $("input", { class: "chatin", type: "text", maxlength: "160", placeholder: "Press Enter to chat", "aria-label": "Chat" });
  const palette = $("div", { class: "palette", hidden: true }), panel = $("div", { class: "panel", hidden: true }), emotes = $("div", { class: "emotes", hidden: true });
  const tools = $("div", { class: "tools" }), muteBtn = $("button", { class: "chip", type: "button", text: audio.muted ? "🔇" : "🔊", title: "Sound" });
  const inviteBtn = $("button", { class: "chip", type: "button", text: "Invite" });
  const timeBtn = $("button", { class: "chip", type: "button", title: "Time of day" }), qualBtn = $("button", { class: "chip", type: "button", title: "Graphics quality" });
  const stick = $("div", { class: "stick" }, $("div", { class: "knob" })), jumpBtn = $("button", { class: "jump", type: "button", text: "Jump" });
  app.replaceChildren(canvas,
    $("div", { class: "hud" },
      $("div", { class: "topl" }, $("div", { class: "town" }, info.icon ? $("img", { src: info.icon, alt: "" }) : null, $("b", { text: H.town.name }), onlineEl), inviteBtn, muteBtn, timeBtn, qualBtn, $("a", { class: "chip", href: "/town", text: "Towns" })),
      $("div", { class: "topr" }, $("div", { class: "wallet" }, "🪙 ", credEl, $("small", { text: " credits" })), questBox),
      toasts, prompt, panel, emotes,
      $("div", { class: "chat" }, chatLog, chatIn),
      $("div", { class: "bottom" }, palette, tools),
      coarse ? $("div", { class: "touch" }, stick, jumpBtn) : $("div", { class: "keys" }, ...[["WASD", "Move"], ["Space", "Jump"], ["Shift", "Run"], ["Drag", "Look"], ["F", "Talk"], ["E", "Emotes"], ["M", "Map"], ["P", "Photo"]].map(([k, v]) => $("span", {}, $("kbd", { text: k }), " " + v)))));
  muteBtn.onclick = () => { muteBtn.textContent = audio.toggle() ? "🔇" : "🔊"; };
  inviteBtn.onclick = async () => { try { await navigator.clipboard.writeText(location.origin + "/town/" + gid); toast("Town link copied. Share it with the server!"); } catch { toast(location.origin + "/town/" + gid); } };

  // ---------- 3D ----------
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(55, 1, 0.1, 700);
  const W = buildWorld(scene, L, { icon: info?.icon ? String(info.icon).replace(/\?.*$/, "") + "?size=128" : null });
  const atmos = makeAtmosphere(scene, renderer, W);
  let quality = coarse ? "medium" : "high";
  try { const q = localStorage.getItem("town:quality"); if (QUALITIES.some(([k]) => k === q)) quality = q; } catch { /* no storage */ }
  let post = null;
  const setQuality = q => {
    quality = q; post?.dispose(); post = makePost(renderer, scene, camera, q);
    W.sun.shadow.mapSize.set(q === "high" ? 4096 : 2048, q === "high" ? 4096 : 2048); W.sun.shadow.map?.dispose(); W.sun.shadow.map = null;
    qualBtn.textContent = (QUALITIES.find(([k]) => k === q) ?? QUALITIES[0])[1]; resize();
  };
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post?.setSize(); };
  addEventListener("resize", resize);
  setQuality(quality);
  timeBtn.textContent = atmos.label();
  timeBtn.onclick = () => { timeBtn.textContent = atmos.cycle(); };
  qualBtn.onclick = () => { const i = QUALITIES.findIndex(([k]) => k === quality), q = QUALITIES[(i + 1) % QUALITIES.length][0]; try { localStorage.setItem("town:quality", q); } catch { /* no storage */ } setQuality(q); toast(`Graphics: ${QUALITIES.find(([k]) => k === q)[1].replace("✨ ", "")}`); };

  // ---------- blocks on plots ----------
  const blockLayer = createBlocks(scene);
  const setBlock = (x, y, z, b) => blockLayer.set(x, y, z, b);
  const plots = new Map(); // slot -> { owner, name, sign }
  function showPlot(slot, owner, name) {
    const [ox, oz] = L.plotOrigin(slot), was = plots.get(slot);
    if (was?.sign) scene.remove(was.sign);
    const sign = labelSprite(owner === H.you ? "Your plot" : `${name}'s plot`, { bg: owner === H.you ? "rgba(255,150,40,.92)" : "rgba(255,255,255,.92)", fg: owner === H.you ? "#fff" : "#1d2f4f", w: 3.4 });
    sign.position.set(ox + L.plotSize / 2, 2.2, oz - 0.2); scene.add(sign);
    plots.set(slot, { owner, name, sign });
    W.pads[slot].material = owner === H.you ? W.padMine : W.padMat;
  }
  let myPlot = H.myPlot;
  for (const p of H.plots) { showPlot(p.slot, p.owner, p.name); const [ox, oz] = L.plotOrigin(p.slot); for (const [x, y, z, b] of p.blocks) setBlock(ox + x, y, oz + z, b); }
  const solidAt = (x, y, z) => y < L.terrain(x, z) || blockLayer.has(`${x},${y},${z}`);

  // ---------- people ----------
  const me = { id: H.you, x: H.me.x, y: H.me.y, z: H.me.z, vx: 0, vy: 0, vz: 0, yaw: H.me.yaw ?? Math.PI, ground: true, look: H.me.look, C: null, sendAt: 0, anim: 0 };
  me.C = makeCharacter(me.look, H.me.name ?? "You", { mine: true }); scene.add(me.C.root);
  const others = new Map();
  function addOther(p) { if (others.has(p.id) || p.id === me.id) return; const C = makeCharacter(p.look, p.name); C.root.position.set(p.x, p.y, p.z); scene.add(C.root); others.set(p.id, { ...p, C, tx: p.x, ty: p.y, tz: p.z, tyaw: p.yaw ?? 0, speed: 0, anim: 0 }); }
  for (const p of H.roster) addOther(p);
  const npcs = L.npcs.map(n => { const C = makeCharacter(n.look, n.name, { npc: true }); C.root.position.set(n.x, 0, n.z); C.root.rotation.y = n.yaw; scene.add(C.root); const mark = labelSprite("!", { bg: "#ffd43b", fg: "#1d2f4f", w: 0.9 }); mark.position.y = 3.15; C.root.add(mark); return { ...n, C, mark }; });
  const updateOnline = () => { onlineEl.textContent = ` · ${others.size + 1} online`; };
  updateOnline();

  // ---------- quests ----------
  let quests = H.quests, owned = new Set(H.owned), credits = H.credits;
  const QUESTS = H.questList;
  function drawQuests() {
    const open = QUESTS.filter(q => !quests.done[q.id]), done = QUESTS.length - open.length;
    questBox.replaceChildren($("div", { class: "qhead" }, $("b", { text: "Quests" }), $("span", { text: ` ${done} / ${QUESTS.length}` })),
      ...open.slice(0, 4).map(q => { const n = Math.min(q.goal, quests.stats[q.stat] ?? 0); return $("div", { class: "q" }, $("span", { class: "box" }), $("div", {}, $("div", { text: q.title }), $("small", { text: `${q.goal > 1 ? `${n} / ${q.goal} · ` : ""}+${q.pay} credits · ${L.npcs.find(x => x.id === q.npc)?.name ?? ""}` }))); }),
      ...(open.length ? [] : [$("div", { class: "q done", text: "Every quest done. Nice!" })]));
    for (const n of npcs) n.mark.visible = QUESTS.some(q => q.npc === n.id && !quests.done[q.id]);
  }
  drawQuests();
  function toast(text, kind = "") { const t = $("div", { class: "toast " + kind, text }); toasts.append(t); setTimeout(() => t.classList.add("out"), 3600); setTimeout(() => t.remove(), 4200); }

  // ---------- chat ----------
  function say(id, name, text) {
    const line = $("div", { class: "line" }, $("b", { text: name + ": " }), text); chatLog.append(line); while (chatLog.children.length > 8) chatLog.firstChild.remove();
    setTimeout(() => line.classList.add("old"), 12000);
    const who = id === me.id ? me : others.get(id); if (!who) return;
    if (who.C.bubble) who.C.root.remove(who.C.bubble);
    const b = bubbleSprite(text); b.position.y = 3.2; who.C.root.add(b); who.C.bubble = b; who.C.bubbleT = 6;
  }
  chatIn.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { const t = chatIn.value.trim(); if (t) send({ t: "chat", text: t }); chatIn.value = ""; chatIn.blur(); } if (e.key === "Escape") chatIn.blur(); });

  // ---------- tools ----------
  const TOOLS = [["hand", "✋", "Hand"], ["forge", "🔨", "Forge"], ["garden", "🌱", "Garden"], ["snow", "❄️", "Snowball"], ["rod", "🎣", "Fishing"], ["emote", "😀", "Emotes"]];
  let tool = "hand", brush = 6, erase = false;
  function setTool(t) {
    tool = t; tools.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
    palette.hidden = t !== "forge"; emotes.hidden = t !== "emote"; seeds.hidden = t !== "garden"; ghost.visible = false;
    if (t === "garden" && myPlot === null) toast("Get a plot from Pip, buy seeds here and plant them on it. You can water anyone's plants.");
    if (t !== "rod") stopFishing(true);
    if (t === "rod" && Math.hypot(me.x - L.pond.x, me.z - L.pond.z) > L.pond.r + 6) toast("Head to the pond east of the plaza, then click the water to cast.");
    if (t === "forge" && myPlot === null) toast("Talk to Pip at the Plots booth to get a plot, then build here with the Forge.");
  }
  TOOLS.forEach(([id, icon, label], i) => tools.append($("button", { type: "button", "data-t": id, title: `${label} (${i + 1})`, onclick: () => setTool(id) }, $("span", { class: "ic", text: icon }), $("small", { text: label }))));
  palette.append(...BLOCKS.slice(1).map((B, i) => { const btn = $("button", { type: "button", title: B.name, class: i + 1 === brush ? "on" : "", onclick: () => { brush = i + 1; erase = false; palette.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === btn)); } }); btn.style.background = "#" + B.c.toString(16).padStart(6, "0"); return btn; }),
    $("button", { type: "button", class: "erase", title: "Remove blocks (or right-click)", text: "⌫", onclick: e => { erase = !erase; e.currentTarget.classList.toggle("on", erase); } }),
    $("button", { type: "button", class: "auto", title: "Describe something and the Forge builds it", onclick: () => autoPanel() }, "✨ Auto-build"));
  emotes.append(...[["wave", "👋"], ["dance", "💃"], ["cheer", "🙌"], ["clap", "👏"], ["sit", "🪑"]].map(([k, ic]) => $("button", { type: "button", title: k, onclick: () => emote(k) }, $("span", { text: ic }), $("small", { text: k }))));
  function emote(k) { send({ t: "emote", k }); me.C.emote = k; me.C.emoteT = 0; }

  // forge ghost
  const ghost = new T.Mesh(new T.BoxGeometry(1.02, 1.02, 1.02), new T.MeshBasicMaterial({ color: 0x4dabf7, transparent: true, opacity: 0.35, depthWrite: false }));
  ghost.add(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.02, 1.02, 1.02)), new T.LineBasicMaterial({ color: 0xffffff }))); ghost.visible = false; scene.add(ghost);
  setTool("hand");
  const ray = new T.Raycaster(), mouse = new T.Vector2(), groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0), hitPt = new T.Vector3();
  let target = null; // { x, y, z, place: [x,y,z], ok }
  const inMyPlot = (x, z) => { if (myPlot === null) return false; const [ox, oz] = L.plotOrigin(myPlot); return x >= ox && x < ox + L.plotSize && z >= oz && z < oz + L.plotSize; };
  function aim() {
    ray.setFromCamera(mouse, camera); target = null;
    const h = blockLayer.raycast(ray);
    if (h && h.distance < 30) {
      const [bx, by, bz] = h.key.split(",").map(Number), n = h.normal;
      target = { hit: [bx, by, bz], place: [bx + Math.round(n.x), by + Math.round(n.y), bz + Math.round(n.z)] };
    } else if (ray.ray.intersectPlane(groundPlane, hitPt) && hitPt.distanceTo(camera.position) < 40) {
      const x = Math.floor(hitPt.x), z = Math.floor(hitPt.z); target = { hit: null, place: [x, 0, z] };
    }
    if (target && tool === "garden") { const [x, y, z] = target.place; target.ok = inMyPlot(x, z) && y >= 0 && y < L.plotH - 1; ghost.position.set(x + 0.5, y + 0.5, z + 0.5); ghost.visible = true; ghost.material.color.setHex(target.ok ? 0x51cf66 : 0xff4d4d); return; }
    if (!target || tool !== "forge") { ghost.visible = false; return; }
    const [x, y, z] = erase && target.hit ? target.hit : target.place;
    target.ok = inMyPlot(x, z) && y >= 0 && y < L.plotH && (!erase || Boolean(target.hit));
    ghost.position.set(x + 0.5, y + 0.5, z + 0.5); ghost.visible = true; ghost.material.color.setHex(target.ok ? (erase ? 0xff6b6b : 0x4dabf7) : 0xff4d4d);
  }
  function forge(remove) {
    if (!target) return;
    const [x, y, z] = remove ? (target.hit ?? []) : target.place;
    if (x === undefined || !inMyPlot(x, z) || y < 0 || y >= L.plotH) { if (myPlot === null) toast("Get a plot from Pip first."); else toast("You can only build on your own plot."); return; }
    if (!remove && Math.abs(x + 0.5 - me.x) < 0.7 && Math.abs(z + 0.5 - me.z) < 0.7 && y >= Math.floor(me.y) && y < me.y + 1.8) return; // not inside yourself
    setBlock(x, y, z, remove ? 0 : brush); send({ t: "place", x, y, z, b: remove ? 0 : brush });
    audio.play(remove ? "crunch_quick" : "bricks_place", 0.35, 0.9 + Math.random() * 0.2);
  }

  // snowballs
  const snowballs = [], snowGeo = new T.SphereGeometry(0.16, 10, 8), snowMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  function throwFrom(x, y, z, vx, vy, vz, mine, by) { const s = new T.Mesh(snowGeo, snowMat); s.position.set(x, y, z); s.castShadow = true; scene.add(s); snowballs.push({ s, vx, vy, vz, mine, by, t: 0 }); }
  function throwSnow() {
    ray.setFromCamera(mouse, camera);
    const dir = ray.ray.direction.clone(); dir.y += 0.12; dir.normalize();
    const v = dir.multiplyScalar(20);
    throwFrom(me.x, me.y + 1.4, me.z, v.x, v.y, v.z, true, me.id); send({ t: "snow", vx: v.x, vy: v.y, vz: v.z });
    me.yaw = Math.atan2(v.x, v.z); audio.play("whoosh_1", 0.3, 1.3);
  }
  const puffs = [];
  function puff(x, y, z) { for (let i = 0; i < 10; i++) { const p = new T.Mesh(snowGeo, snowMat); p.scale.setScalar(0.5); p.position.set(x, y, z); scene.add(p); puffs.push({ p, v: [(Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4], t: 0 }); } }

  // ---------- talking to the townsfolk ----------
  let nearNpc = null;
  function openNpc(n) {
    const qs = QUESTS.filter(q => q.npc === n.id);
    const rows = qs.map(q => { const v = Math.min(q.goal, quests.stats[q.stat] ?? 0), done = Boolean(quests.done[q.id]); return $("div", { class: "nq" + (done ? " done" : "") }, $("span", { class: "box" }, done ? "✓" : ""), $("div", {}, $("div", { text: q.title }), $("div", { class: "bar" }, $("i", { style: `width:${(v / q.goal) * 100}%` }))), $("small", { text: done ? "Done" : `+${q.pay}` })); });
    const acts = [];
    if (n.id === "pip") acts.push(myPlot === null ? $("button", { class: "btn", type: "button", text: "Claim a plot", onclick: () => { send({ t: "claim" }); closePanel(); } }) : $("button", { class: "btn", type: "button", text: "Take me to my plot", onclick: () => { goPlot(); closePanel(); } }));
    if (n.id === "pip" && myPlot !== null) acts.push($("button", { class: "btn ghost", type: "button", text: "✨ Auto-build", onclick: () => autoPanel() }));
    if (n.id === "juniper") acts.push($("button", { class: "btn", type: "button", text: "Open the wardrobe", onclick: () => wardrobe() }));
    if (n.id === "biscuit") acts.push($("button", { class: "btn", type: "button", text: "Give me snowballs", onclick: () => { setTool("snow"); closePanel(); toast("Snowball ready. Click to throw!"); } }));
    if (n.id === "fern") {
      const items = Object.entries(garden.basket), count = items.reduce((t, [, v]) => t + v, 0), worth = items.reduce((t, [c, v]) => t + (CROP[c]?.sell ?? 0) * v, 0);
      acts.push($("button", { class: "btn", type: "button", text: count ? `Sell my harvest (${count} for ${worth} 🪙)` : "Give me the Garden tool", onclick: () => { if (count) send({ t: "sellcrops" }); else { setTool("garden"); closePanel(); } } }));
      acts.push($("button", { class: "btn ghost", type: "button", text: "🌱 Seed prices", onclick: () => seedBook() }));
    }
    if (n.id === "rowan") {
      const worth = fishing.bag.reduce((t, b) => t + (b.v || 0), 0);
      acts.push($("button", { class: "btn", type: "button", text: fishing.bag.length ? `Sell my catch (${fishing.bag.length} for ${worth} 🪙)` : "Give me a rod", onclick: () => { if (fishing.bag.length) send({ t: "sell" }); else { setTool("rod"); closePanel(); toast("Rod ready! Click the water to cast."); } } }));
      acts.push($("button", { class: "btn ghost", type: "button", text: "📖 Fish journal", onclick: () => journal() }));
    }
    if (n.id === "maple") acts.push($("button", { class: "btn ghost", type: "button", text: "Copy the town link", onclick: () => inviteBtn.click() }));
    panel.replaceChildren($("div", { class: "npc" }, $("div", { class: "nh" }, $("b", { text: n.name }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })), $("p", { class: "say", text: n.hi }), ...rows, $("div", { class: "acts" }, ...acts)));
    panel.hidden = false; audio.play("pop_2", 0.25, 1.4);
  }
  function closePanel() { panel.hidden = true; panel.replaceChildren(); }
  function goPlot() { if (myPlot === null) return; const [ox, oz] = L.plotOrigin(myPlot); me.x = ox + L.plotSize / 2; me.z = oz - 1.2; me.y = 0; me.yaw = 0; camYaw = Math.PI; }

  // ---------- auto-build: describe it, the Forge builds it ----------
  const BUILD = H.build ?? { cost: 60, daily: 12 };
  const IDEAS = ["a cozy log cabin with a red roof", "a stone castle tower", "a giant snowman in a top hat", "a cherry blossom tree", "a little pyramid", "a fountain with blue water", "a lighthouse by the sea", "a candy-colored ice cream shop"];
  let lastIdea = "", autoMode = "replace", autoBusy = false;
  function autoPanel() {
    if (myPlot === null) { toast("Talk to Pip at the Plots booth to get a plot first."); return; }
    const box = $("textarea", { class: "abin", maxlength: "240", rows: "3", placeholder: "What should the Forge build? Try \"a snowy cabin with a red roof and a chimney\"" });
    box.value = lastIdea;
    const go = $("button", { class: "btn", type: "button", text: `Build it · ${BUILD.cost} 🪙` });
    const note = $("small", { class: "abnote", text: credits < BUILD.cost ? `You have ${credits} credits. Quests pay more.` : `You have ${credits} credits. Up to ${BUILD.daily} builds a day.` });
    const modes = $("div", { class: "opts" }, ...[["replace", "Replace my plot"], ["add", "Add to what's there"]].map(([v, t]) => $("button", { type: "button", class: autoMode === v ? "on" : "", text: t, onclick: e => { autoMode = v; modes.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } })));
    const ideas = $("div", { class: "opts ideas" }, ...IDEAS.slice().sort(() => Math.random() - 0.5).slice(0, 4).map(t => $("button", { type: "button", text: t, onclick: () => { box.value = t; box.focus(); } })));
    go.onclick = () => {
      const text = box.value.trim(); if (text.length < 3) { box.focus(); return; }
      if (autoBusy) return;
      lastIdea = text; autoBusy = true; go.disabled = true; go.textContent = "Designing…";
      send({ t: "autobuild", prompt: text, mode: autoMode });
    };
    box.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); go.click(); } if (e.key === "Escape") box.blur(); });
    panel.replaceChildren($("div", { class: "npc ab" },
      $("div", { class: "nh" }, $("b", { text: "✨ Auto-build" }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })),
      $("p", { class: "say", text: "Say what you want and the Forge designs it and builds it on your plot, block by block." }),
      box, $("small", { class: "ablabel", text: "Ideas" }), ideas, $("small", { class: "ablabel", text: "Where it goes" }), modes,
      $("div", { class: "acts" }, go), note));
    panel.hidden = false; setTimeout(() => box.focus(), 30);
  }
  // the yellow scaffolding that stands over a plot while a build goes up
  const scaffolds = new Map(); // slot -> { g, t, label, h }
  function scaffoldGeo(w, h, d) {
    const pts = [], add = (a, b) => pts.push(...a, ...b);
    for (let x = 0; x <= w; x += 2) for (const z of [0, d]) add([x, 0, z], [x, h, z]);
    for (let z = 2; z < d; z += 2) for (const x of [0, w]) add([x, 0, z], [x, h, z]);
    for (let y = 0; y <= h; y += 2) { add([0, y, 0], [w, y, 0]); add([0, y, d], [w, y, d]); add([0, y, 0], [0, y, d]); add([w, y, 0], [w, y, d]); }
    for (let y = 0; y < h; y += 4) { add([0, y, 0], [w, y + 4 > h ? h : y + 4, d]); add([w, y, 0], [0, y + 4 > h ? h : y + 4, d]); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); return g;
  }
  const scaffMat = new T.LineBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.85 });
  function scaffoldOn(slot, name) {
    scaffoldOff(slot);
    const [ox, oz] = L.plotOrigin(slot), w = L.plotSize, h = L.plotH;
    const g = new T.LineSegments(scaffoldGeo(w, h, w), scaffMat); g.position.set(ox, 0, oz); scene.add(g);
    const label = labelSprite(name ? `${name} is building…` : "Building…", { bg: "rgba(255,212,59,.95)", fg: "#1d2f4f", w: 4.2 }); label.position.set(ox + w / 2, h + 1.6, oz + w / 2); label.userData.y = h + 1.6; scene.add(label);
    scaffolds.set(slot, { g, label, t: 0 });
  }
  function scaffoldResize(slot, size, title) {
    const s = scaffolds.get(slot); if (!s) return;
    const [w, h, d] = [Math.max(2, size[0]), Math.max(2, size[1] + 1), Math.max(2, size[2])];
    s.g.geometry.dispose(); s.g.geometry = scaffoldGeo(w, h, d);
    if (title) { const [ox, oz] = L.plotOrigin(slot); scene.remove(s.label); s.label = labelSprite(title, { bg: "rgba(255,212,59,.95)", fg: "#1d2f4f", w: 4.6 }); s.label.position.set(ox + w / 2, h + 1.6, oz + d / 2); s.label.userData.y = h + 1.6; scene.add(s.label); }
  }
  function scaffoldOff(slot) { const s = scaffolds.get(slot); if (!s) return; scene.remove(s.g); scene.remove(s.label); s.g.geometry.dispose(); scaffolds.delete(slot); }
  function scaffoldTick(dt) { for (const s of scaffolds.values()) { s.t += dt; s.g.material.opacity = 0.55 + Math.sin(s.t * 6) * 0.3; s.label.position.y = s.label.userData.y + Math.sin(s.t * 3) * 0.15; } }
  let lastBuild = null;
  function buildCard(m) {
    panel.replaceChildren($("div", { class: "npc ab" },
      $("div", { class: "nh" }, $("b", { text: m.name }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })),
      m.description ? $("p", { class: "say", text: m.description }) : null,
      $("div", { class: "abstats" }, ...[[`${m.size[0]}W × ${m.size[2]}L × ${m.size[1]}H`, "Size"], [m.count.toLocaleString(), "Blocks"], [`${BUILD.cost} 🪙`, "Cost"]].map(([v, k]) => $("div", {}, $("b", { text: v }), $("small", { text: k })))),
      $("div", { class: "acts" }, $("button", { class: "btn", type: "button", text: "Build something else", onclick: () => autoPanel() }), $("button", { class: "btn ghost", type: "button", text: "Done", onclick: closePanel }))));
    panel.hidden = false;
  }

  // ---------- wardrobe ----------
  const PARTS = { pet: ["none", "duck", "bunny", "cat", "dog", "fox", "penguin"], hair: ["short", "bald", "spiky", "long", "bun", "mohawk"], shirt: ["tee", "hoodie", "jacket", "stripes"], pants: ["jeans", "shorts"], hat: ["none", "beanie", "cap", "party", "cowboy", "headphones", "tophat", "crown", "halo"] };
  const SWATCH = { skin: ["#ffe0c4", "#f2c6a0", "#e7b48a", "#c98c62", "#9a6440", "#6b4128"], hairColor: ["#1f1a17", "#5a3a22", "#c96b2c", "#e8c26a", "#f2f2f2", "#8c5ad8", "#e5484d", "#3d7be0"], shirtColor: ["#4da3ff", "#e5484d", "#f0bf3a", "#2fb5a6", "#8c5ad8", "#f08cc0", "#2b2d33", "#f2f2f2"], pantsColor: ["#3b4a6b", "#2b2d33", "#8a5a36", "#4b5a7a", "#2f6f5e"], hatColor: ["#ff7a3d", "#e5484d", "#3d7be0", "#2b2d33", "#f2f2f2", "#2fb5a6", "#f08cc0"] };
  const FREE = new Set(["pet_none", "hat_none", "hair_short", "hair_bald", "shirt_tee", "pants_jeans", "pants_shorts"]);
  function wardrobe() {
    let draft = { ...me.look };
    const preview = () => me.C.setLook(draft);
    const body = $("div", { class: "wr" });
    const draw = () => {
      body.replaceChildren(
        ...Object.entries(SWATCH).map(([k, list]) => $("div", { class: "wrow" }, $("small", { text: { skin: "Skin", hairColor: "Hair color", shirtColor: "Shirt color", pantsColor: "Pants color", hatColor: "Hat color" }[k] }), $("div", { class: "sw" }, ...list.map(c => { const b = $("button", { type: "button", class: draft[k] === c ? "on" : "", onclick: () => { draft[k] = c; preview(); draw(); } }); b.style.background = c; return b; })))),
        ...Object.entries(PARTS).map(([kind, list]) => $("div", { class: "wrow" }, $("small", { text: { pet: "Pet 🐾", hair: "Hair", shirt: "Shirt", pants: "Pants", hat: "Hat" }[kind] }), $("div", { class: "opts" }, ...list.map(v => {
          const key = `${kind}_${v}`, price = H.shop[key], has = FREE.has(key) || owned.has(key);
          return $("button", { type: "button", class: (draft[kind] === v ? "on " : "") + (has ? "" : "lock"), onclick: () => { if (!has) { if (confirm(`Buy ${v} for ${price} credits?`)) send({ t: "buy", item: key }); return; } draft[kind] = v; preview(); draw(); } }, v, has ? null : $("em", { text: ` 🪙${price}` }));
        })))));
    };
    draw();
    panel.replaceChildren($("div", { class: "npc wardrobe" }, $("div", { class: "nh" }, $("b", { text: "Wardrobe" }), $("button", { class: "x", type: "button", text: "×", onclick: () => { me.C.setLook(me.look); closePanel(); wardrobeOpen = false; } })),
      $("p", { class: "say", text: "Pick a look. Locked items cost credits; do quests to earn more." }), body,
      $("div", { class: "acts" }, $("button", { class: "btn", type: "button", text: "Wear it", onclick: () => { send({ t: "look", look: draft }); me.look = draft; closePanel(); wardrobeOpen = false; audio.play("item_equip", 0.4); } }))));
    panel.hidden = false; wardrobeOpen = true; wardrobeRedraw = draw;
  }
  let wardrobeOpen = false, wardrobeRedraw = null;

  // ---------- gardening ----------
  const CROP = Object.fromEntries((H.garden?.list ?? []).map(c => [c.id, c]));
  const garden = { basket: H.garden?.basket ?? {}, max: H.garden?.basketMax ?? 80, seed: (H.garden?.list ?? [])[0]?.id ?? "carrot", skew: (H.garden?.now ?? Date.now()) - Date.now() };
  const crops = new Map(); // "x,y,z" -> { c, st, w, g, tag }
  const cropGroup = new T.Group(); scene.add(cropGroup);
  const emojiTex = {}; const emojiSprite = (e, size = 0.55) => { const tex = emojiTex[e] ??= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.font = "48px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(e, 32, 36); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })(); const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthWrite: false })); sp.scale.setScalar(size); return sp; };
  const seeds = $("div", { class: "palette seeds", hidden: true });
  seeds.append(...Object.values(CROP).map(c => $("button", { type: "button", class: "seed" + (c.id === garden.seed ? " on" : ""), title: `${c.name}: ${c.seed} credits, sells for ${c.sell}, about ${c.mins} min`, onclick: e => { garden.seed = c.id; seeds.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } }, $("span", { text: c.icon }), $("small", { text: `${c.seed}🪙` }))));
  document.querySelector(".bottom").prepend(seeds);
  function drawCrop(k, data) {
    const old = crops.get(k); if (old) { cropGroup.remove(old.g); }
    if (!data) { crops.delete(k); return; }
    const [x, y, z] = k.split(",").map(Number), g = cropModel(data.c, data.st);
    g.position.set(x, y, z); g.userData.key = k;
    const thirsty = data.st < 3 && !data.w, ready = data.st >= 3;
    if (thirsty || ready) { const tag = emojiSprite(ready ? "✨" : "💧", 0.5); tag.position.set(0.5, data.c === "goldcorn" || data.c === "sunflower" ? 1.9 : 1.1, 0.5); g.add(tag); g.userData.tag = tag; }
    cropGroup.add(g); crops.set(k, { ...data, g });
  }
  for (const pl of H.plots) { const [ox, oz] = L.plotOrigin(pl.slot); for (const [key, c] of Object.entries(pl.crops ?? {})) { const [lx, y, lz] = key.split(",").map(Number); drawCrop(`${ox + lx},${y},${oz + lz}`, c); } }
  const plotAt = (x, z) => { for (const [slot, pl] of plots) { const [ox, oz] = L.plotOrigin(slot); if (x >= ox && x < ox + L.plotSize && z >= oz && z < oz + L.plotSize) return pl; } return null; };
  function cropEvent(m) {
    const before = crops.get(m.k); drawCrop(m.k, m.crop);
    const [x, y, z] = m.k.split(",").map(Number);
    if (m.by) { droplets(x + 0.5, y + 0.6, z + 0.5); if (m.by !== me.id && plotAt(x, z)?.owner === me.id) toast(`💧 ${others.get(m.by)?.name ?? "A neighbor"} watered your ${CROP[m.crop?.c]?.name.toLowerCase() ?? "plant"}`); }
    if (m.crop && before && m.crop.st > before.st && plotAt(x, z)?.owner === me.id && m.crop.st >= 3) toast(`✨ Your ${CROP[m.crop.c]?.name.toLowerCase()} is ready to pick!`);
    if (!m.crop && m.picked && m.picked !== me.id) { /* someone else picked their own */ }
  }
  const drops = [];
  function droplets(x, y, z) { for (let i = 0; i < 10; i++) { const d = new T.Mesh(snowGeo, new T.MeshBasicMaterial({ color: 0x74c0fc, transparent: true, opacity: 0.9 })); d.scale.setScalar(0.25); d.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.8 + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.5); scene.add(d); drops.push({ d, vy: -1 - Math.random(), t: 0.8 }); } }
  function gardenTick(dt, now) {
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t -= dt; d.vy -= 9 * dt; d.d.position.y += d.vy * dt; d.d.material.opacity = Math.max(0, d.t); if (d.t <= 0) { scene.remove(d.d); d.d.material.dispose(); drops.splice(i, 1); } }
    for (const c of crops.values()) if (c.g.userData.tag) c.g.userData.tag.position.y += Math.sin(now * 0.004 + c.g.position.x) * 0.002;
  }
  function gardenClick() {
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObject(cropGroup, true).find(h => h.distance < 14);
    if (hit) {
      let o = hit.object; while (o && !o.userData.key) o = o.parent;
      const c = o && crops.get(o.userData.key); if (!c) return;
      const [x, y, z] = o.userData.key.split(",").map(Number), mine = plotAt(x, z)?.owner === me.id, C = CROP[c.c];
      if (Math.hypot(me.x - x - 0.5, me.z - z - 0.5) > 6.5) { toast("Walk a little closer."); return; }
      if (c.st >= 3) { if (mine) send({ t: "harvest", x, y, z }); else toast("That's a neighbor's plant. Only they can pick it."); return; }
      if (!c.w) { send({ t: "water", x, y, z }); audio.play("water_splashing", 0.3, 1.3); droplets(x + 0.5, y + 0.6, z + 0.5); me.yaw = Math.atan2(x + 0.5 - me.x, z + 0.5 - me.z); return; }
      const left = Math.max(0, C.mins * 60000 / 3 - (Date.now() + garden.skew - c.w)), mins = Math.ceil(left / 60000);
      toast(`${C.icon} ${C.name}: stage ${c.st + 1} of 3, ${mins <= 1 ? "under a minute" : `about ${mins} min`} until it's thirsty again.`);
      return;
    }
    aim();
    if (!target) return;
    const [x, y, z] = target.place;
    if (!inMyPlot(x, z)) { toast(myPlot === null ? "Get a plot from Pip first." : "Plant on your own plot. You can water anyone's plants though!"); return; }
    if (crops.has(`${x},${y},${z}`)) return;
    send({ t: "plant", x, y, z, c: garden.seed }); audio.play("shovel_dig", 0.4);
  }
  function seedBook() {
    panel.replaceChildren($("div", { class: "npc journal" },
      $("div", { class: "nh" }, $("b", { text: "🌱 Seeds" }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })),
      $("p", { class: "say", text: "Pick the Garden tool (press 3), choose a seed below the toolbar and click your plot's lawn (or a grass or dirt block) to plant. Water it when you see 💧. Three drinks and it's ready to pick (✨)." }),
      $("div", { class: "jgrid" }, ...Object.values(CROP).map(c => $("div", { class: "jcell" }, $("div", { class: "ji", text: c.icon }), $("b", { text: c.name }), $("small", { text: `Seed ${c.seed} · sells ${c.sell} · ~${c.mins} min` })))),
      $("p", { class: "say", text: `Basket: ${Object.values(garden.basket).reduce((a, b) => a + b, 0)} / ${garden.max}` })));
    panel.hidden = false;
  }
  // background sound: wind and birds by day, crickets at night
  let ambAt = 0, birdAt = 0;
  function ambience(now) {
    if (now - ambAt < 1000) return; ambAt = now;
    const night = isNight();
    audio.bed("ambient_wind", night ? 0.05 : 0.14); audio.bed("ambient_night", night ? 0.22 : 0);
    if (!night && now > birdAt) { birdAt = now + 6000 + Math.random() * 14000; audio.play("bird_tweet", 0.12 + Math.random() * 0.1, 0.85 + Math.random() * 0.4); }
  }

  // ---------- fishing ----------
  const FISH = Object.fromEntries((H.fishing?.list ?? []).map(f => [f.id, f]));
  const TIER = { junk: ["Junk", "#8a8f98"], common: ["Common", "#6b7c93"], uncommon: ["Uncommon", "#2fb36b"], rare: ["Rare", "#3d7be0"], epic: ["Epic", "#8c5ad8"], legendary: ["Legendary", "#f0a020"] };
  const fishing = { bag: H.fishing?.bag ?? [], journal: H.fishing?.journal ?? {}, max: H.fishing?.bagMax ?? 30 };
  const bubble = (who, text) => { if (who.C.bubble) who.C.root.remove(who.C.bubble); const b = bubbleSprite(text); b.position.y = 3.2; who.C.root.add(b); who.C.bubble = b; who.C.bubbleT = 1.6; };
  const bobGeo = new T.SphereGeometry(0.13, 12, 8), bobMat = new T.MeshStandardMaterial({ color: 0xe5484d, roughness: 0.4 }), bobTop = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const makeBob = () => { const g = new T.Group(); g.add(new T.Mesh(bobGeo, bobMat)); const b = new T.Mesh(bobGeo, bobTop); b.scale.setScalar(0.7); b.position.y = 0.09; g.add(b); scene.add(g); return g; };
  const fish = { state: "idle", bob: null, c: null, at: [0, 0], from: null, to: null, line: null };
  const bobs = new Map(); // other people's bobbers
  const theirBob = id => { let b = bobs.get(id); if (!b) { b = makeBob(); b.userData.bite = 0; bobs.set(id, b); } return b; };
  const dropBob = id => { const b = bobs.get(id); if (b) { scene.remove(b); bobs.delete(id); } };
  const rod = new T.Group();
  {
    const pole = new T.Mesh(new T.CylinderGeometry(0.018, 0.035, 1.9, 6), new T.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.6 })); pole.position.y = 0.95; rod.add(pole);
    const reel = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.06, 10), new T.MeshStandardMaterial({ color: 0x2b2d33, metalness: 0.5, roughness: 0.4 })); reel.rotation.z = Math.PI / 2; reel.position.y = 0.25; rod.add(reel);
    const tip = new T.Object3D(); tip.position.y = 1.9; rod.add(tip); rod.userData.tip = tip; rod.rotation.x = 1.15; rod.position.set(0, -0.52, 0.05);
  }
  fish.line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
  fish.line.visible = false; fish.line.frustumCulled = false; scene.add(fish.line);
  const splashes = [];
  function splash(x, z) { for (let i = 0; i < 8; i++) { const d = new T.Mesh(snowGeo, new T.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.9 })); d.scale.setScalar(0.35); d.position.set(x, W.waterY + 0.1, z); scene.add(d); splashes.push({ d, v: [(Math.random() - 0.5) * 2.4, 2 + Math.random() * 2, (Math.random() - 0.5) * 2.4], t: 0.7 }); } }
  function stopFishing(tell) {
    if (fish.state !== "idle" && tell) send({ t: "uncast" });
    fish.state = "idle"; fish.c = null; if (fish.bob) { scene.remove(fish.bob); fish.bob = null; } fish.line.visible = false;
  }
  const isNight = () => { const d = new Date(), mode = atmos.mode, h = mode === "auto" ? d.getHours() + d.getMinutes() / 60 : mode; return h >= 20 || h < 5.5; };
  function fishClick() {
    if (fish.state !== "idle") { send({ t: "reel" }); if (fish.state === "bite") audio.play("water_splashing", 0.35); return; }
    if (Math.hypot(me.x - L.pond.x, me.z - L.pond.z) > L.pond.r + 3.2) { toast("Walk up to the pond (or out on the dock) to fish."); return; }
    if (fishing.bag.length >= fishing.max) { toast("Your bucket is full. Sell your catch to Captain Rowan."); return; }
    ray.setFromCamera(mouse, camera);
    const hit = new T.Vector3(); if (!ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -W.waterY), hit)) return;
    if (Math.hypot(hit.x - L.pond.x, hit.z - L.pond.z) > L.pond.r - 0.6 || Math.hypot(hit.x - me.x, hit.z - me.z) > 9.5) { toast("Aim at the water, not too far out."); return; }
    me.yaw = Math.atan2(hit.x - me.x, hit.z - me.z);
    fish.state = "wait"; fish.c = null; fish.at = [me.x, me.z];
    fish.bob = makeBob(); fish.bob.userData.fly = 0;
    fish.from = new T.Vector3(me.x, me.y + 2.2, me.z); fish.to = new T.Vector3(hit.x, W.waterY + 0.05, hit.z); fish.bob.position.copy(fish.from);
    send({ t: "cast", x: Math.round(hit.x * 100) / 100, z: Math.round(hit.z * 100) / 100, night: isNight() });
    audio.play("whoosh_1", 0.3, 0.8);
  }
  const tipPos = new T.Vector3();
  function fishTick(dt, now) {
    const arm = me.C.rig.arms?.[1];
    if (arm) { if (tool === "rod" && rod.parent !== arm) arm.add(rod); if (tool !== "rod" && rod.parent) rod.parent.remove(rod); }
    if (tool === "rod" && arm && !me.C.emote && Math.hypot(me.vx, me.vz) < 0.4) arm.rotation.x = fish.state === "idle" ? -0.5 : -0.9;
    if (fish.bob) {
      const b = fish.bob, u = b.userData;
      if (u.fly < 1) { u.fly = Math.min(1, u.fly + dt * 2.2); b.position.lerpVectors(fish.from, fish.to, u.fly); b.position.y += Math.sin(u.fly * Math.PI) * 2.2; if (u.fly === 1) { audio.play("pop_2", 0.25); splash(b.position.x, b.position.z); } }
      else b.position.y = W.waterY + 0.05 + (fish.state === "bite" ? -0.12 + Math.sin(now * 0.05) * 0.05 : Math.sin(now * 0.004) * 0.025);
      rod.userData.tip.getWorldPosition(tipPos);
      const pos = fish.line.geometry.attributes.position; pos.setXYZ(0, tipPos.x, tipPos.y, tipPos.z); pos.setXYZ(1, b.position.x, b.position.y + 0.08, b.position.z); pos.needsUpdate = true; fish.line.visible = true;
      if (Math.hypot(me.x - fish.at[0], me.z - fish.at[1]) > 2) { stopFishing(true); toast("You walked off and reeled in."); }
    }
    for (const b of bobs.values()) { const u = b.userData; if (u.bite > 0) u.bite -= dt; b.position.y = W.waterY + 0.05 + (u.bite > 0 ? -0.12 : Math.sin(now * 0.004 + b.position.x) * 0.025); }
    for (let i = splashes.length - 1; i >= 0; i--) { const s = splashes[i]; s.t -= dt; s.v[1] -= 9 * dt; s.d.position.x += s.v[0] * dt; s.d.position.y += s.v[1] * dt; s.d.position.z += s.v[2] * dt; s.d.material.opacity = Math.max(0, s.t); if (s.t <= 0) { scene.remove(s.d); s.d.material.dispose(); splashes.splice(i, 1); } }
  }
  function landed(m) {
    stopFishing(false);
    const F = FISH[m.fish.f] ?? { name: "Something", icon: "🐟", tier: "common" }, [tierName, tierColor] = TIER[F.tier] ?? TIER.common;
    fishing.bag.push(m.fish); const page = fishing.journal[m.fish.f] ??= { n: 0, best: 0 }; page.n++; page.best = Math.max(page.best, m.fish.s);
    audio.play(F.tier === "legendary" || F.tier === "epic" ? "vibraphone_level_complete" : "coin_collect", 0.45);
    me.C.emote = "cheer"; me.C.emoteT = 0;
    const tier = $("div", { class: "tier", text: tierName }); tier.style.color = tierColor;
    panel.replaceChildren($("div", { class: "npc catch" },
      $("div", { class: "nh" }, $("b", { text: F.tier === "junk" ? "Oh well..." : "Got one!" }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })),
      $("div", { class: "fishbig", text: F.icon }),
      $("div", { class: "fishname" }, $("b", { text: F.name }), m.isNew ? $("span", { class: "newtag", text: "NEW" }) : m.record ? $("span", { class: "newtag", text: "RECORD" }) : null),
      tier,
      $("div", { class: "abstats" }, ...[[`${m.fish.s} cm`, "Size"], [`${m.fish.v} 🪙`, "Worth"], [`${m.bag} / ${fishing.max}`, "Bucket"]].map(([v, k]) => $("div", {}, $("b", { text: v }), $("small", { text: k })))),
      $("div", { class: "acts" }, $("button", { class: "btn", type: "button", text: "Keep fishing", onclick: closePanel }), $("button", { class: "btn ghost", type: "button", text: "📖 Journal", onclick: () => journal() }))));
    panel.hidden = false;
  }
  function journal() {
    const list = Object.values(FISH), found = list.filter(f => fishing.journal[f.id]).length;
    panel.replaceChildren($("div", { class: "npc journal" },
      $("div", { class: "nh" }, $("b", { text: `📖 Fish journal  ${found} / ${list.length}` }), $("button", { class: "x", type: "button", text: "×", onclick: closePanel })),
      $("div", { class: "jgrid" }, ...list.map(f => {
        const pg = fishing.journal[f.id], [tn, tc] = TIER[f.tier];
        const cell = $("div", { class: "jcell" + (pg ? "" : " unk") }, $("div", { class: "ji", text: pg ? f.icon : "❓" }), $("b", { text: pg ? f.name : "???" }), $("small", { text: pg ? `Best ${pg.best} cm · ×${pg.n}` : f.night ? "🌙 Bites at night" : tn }));
        cell.style.borderColor = tc; return cell;
      })),
      $("p", { class: "say", text: `Bucket: ${fishing.bag.length} / ${fishing.max}. Sell to Captain Rowan by the dock.` })));
    panel.hidden = false;
  }

  // ---------- minimap ----------
  const mapCanvas = $("canvas", { class: "minimap", width: "360", height: "360", title: "Map (M)" });
  document.querySelector(".hud").append(mapCanvas);
  let mapOn = !coarse; try { const v = localStorage.getItem("town:map"); if (v) mapOn = v === "1"; } catch { /* no storage */ }
  mapCanvas.hidden = !mapOn;
  function toggleMap() { mapOn = !mapOn; mapCanvas.hidden = !mapOn; try { localStorage.setItem("town:map", mapOn ? "1" : "0"); } catch { /* no storage */ } }
  mapCanvas.addEventListener("click", toggleMap);
  let mapAt = 0;
  function mapTick(now) {
    if (!mapOn || now - mapAt < 120) return; mapAt = now;
    const x = mapCanvas.getContext("2d"), S = 360, sc = S / 110, cx = me.x, cz = me.z;
    const P = (wx, wz) => [S / 2 + (wx - cx) * sc, S / 2 + (wz - cz) * sc];
    const disc = (wx, wz, r, c) => { const [a, b] = P(wx, wz); x.fillStyle = c; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    x.save(); x.clearRect(0, 0, S, S); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 4, 0, 7); x.clip();
    x.fillStyle = "#79b85a"; x.fillRect(0, 0, S, S);
    disc(0, -2, 17 * sc, "#c9c5bb");
    x.fillStyle = "#c9c5bb";
    for (const [x0, z0, x1, z1] of [[-3, 14, 3, L.plotsZ0], [-L.width / 2 - 3, L.plotsZ0 - 3, L.width / 2 + 3, L.plotsZ0], [-34, -2, -16, 2], [16, -2, 34, 2], [-3, -20, 3, -15], [39.5, -2, 42.5, L.pond.z - 1.2]]) { const [a, b] = P(x0, z0); x.fillRect(a, b, (x1 - x0) * sc, (z1 - z0) * sc); }
    for (let sl = 0; sl < L.plotCols * L.plotRows; sl++) { const [ox, oz] = L.plotOrigin(sl), [a, b] = P(ox, oz); x.fillStyle = sl === myPlot ? "#ffd43b" : plots.get(sl) ? "#a8d88a" : "#94c77a"; x.fillRect(a, b, L.plotSize * sc, L.plotSize * sc); }
    disc(L.pond.x, L.pond.z, L.pond.r * sc, "#3d9ae0");
    { const [a, b] = P(L.dock.x0, L.dock.z0); x.fillStyle = "#c9a06e"; x.fillRect(a, b, (L.dock.x1 - L.dock.x0) * sc, (L.dock.z1 - L.dock.z0) * sc); }
    disc(-42, 10, 12 * sc, "#f4f8ff");
    { const [a, b] = P(-9, -31); x.fillStyle = "#e8e4da"; x.fillRect(a, b, 18 * sc, 11 * sc); }
    x.font = "bold 18px system-ui"; x.textAlign = "center"; x.textBaseline = "middle";
    for (const n of npcs) { disc(n.x, n.z, 8, "#ffd43b"); const [a, b] = P(n.x, n.z); x.fillStyle = "#1d2f4f"; x.fillText("!", a, b + 1); }
    for (const o of others.values()) { const [a, b] = P(o.x, o.z); x.fillStyle = "#ffffff"; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.strokeStyle = "#1d2f4f"; x.lineWidth = 2; x.stroke(); }
    x.restore();
    x.save(); x.translate(S / 2, S / 2); x.rotate(Math.PI - me.yaw); x.fillStyle = "#ff8a3d"; x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 10); x.lineTo(0, 5); x.lineTo(-10, 10); x.closePath(); x.fill(); x.stroke(); x.restore();
    x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 6; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 4, 0, 7); x.stroke();
  }

  // ---------- photos ----------
  let snapQ = false;
  function takePhoto() { document.body.classList.add("snapping"); snapQ = true; }
  function savePhoto() {
    try {
      const url = renderer.domElement.toDataURL("image/png"), a = document.createElement("a");
      a.href = url; a.download = `hometown-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`; document.body.append(a); a.click(); a.remove();
      audio.play("pop_2", 0.4, 1.4); toast("📸 Photo saved");
    } catch { toast("Couldn't save the photo on this device."); }
    const flash = $("div", { class: "flash" }); document.body.append(flash); setTimeout(() => flash.remove(), 400);
    document.body.classList.remove("snapping");
  }

  // ---------- input ----------
  const keys = new Set(); let camYaw = (me.yaw ?? Math.PI) + Math.PI, camPitch = 0.42, camDist = 9, drag = null, joy = null, jumpQ = 0;
  const typing = () => { const a = document.activeElement; return a === chatIn || a?.tagName === "TEXTAREA" || a?.tagName === "INPUT"; };
  addEventListener("keydown", e => {
    if (typing()) return;
    const k = e.key.toLowerCase();
    if (k === "enter") { e.preventDefault(); chatIn.focus(); return; }
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(k)) { e.preventDefault(); keys.add(k); }
    if (k === " ") jumpQ = 0.15;
    if (k === "f" && nearNpc) openNpc(nearNpc);
    if (k === "e") setTool(tool === "emote" ? "hand" : "emote");
    if (k === "escape") { closePanel(); setTool("hand"); }
    if (["1", "2", "3", "4", "5", "6"].includes(k)) setTool(TOOLS[Number(k) - 1][0]);
    if (k === "m") toggleMap();
    if (k === "p") takePhoto();
  });
  addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
  addEventListener("blur", () => keys.clear());
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => {
    canvas.setPointerCapture?.(e.pointerId);
    if (coarse && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.45) { joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, button: e.button };
  });
  canvas.addEventListener("pointermove", e => {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (joy && e.pointerId === joy.id) { const dx = e.clientX - joy.x0, dy = e.clientY - joy.y0, m = Math.hypot(dx, dy), lim = 60; joy.x = (m > lim ? dx / m * lim : dx) / lim; joy.y = (m > lim ? dy / m * lim : dy) / lim; stick.firstChild.style.transform = `translate(${joy.x * 30}px,${joy.y * 30}px)`; return; }
    if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved > 6) { camYaw -= dx * 0.006; camPitch = Math.max(0.08, Math.min(1.25, camPitch + dy * 0.004)); } drag.x = e.clientX; drag.y = e.clientY; }
  });
  canvas.addEventListener("pointerup", e => {
    if (joy && e.pointerId === joy.id) { joy = null; stick.firstChild.style.transform = ""; return; }
    if (drag && e.pointerId === drag.id) {
      if (drag.moved <= 6) { // a click, not a look-around drag
        mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); aim();
        if (tool === "forge") forge(drag.button === 2 || erase);
        else if (tool === "snow") throwSnow();
        else if (tool === "rod") fishClick();
        else if (tool === "garden") gardenClick();
        else { // clicking a townsperson talks to them
          ray.setFromCamera(mouse, camera);
          const hit = npcs.find(n => ray.ray.distanceToPoint(new T.Vector3(n.x, 1.2, n.z)) < 1 && Math.hypot(n.x - me.x, n.z - me.z) < 10);
          if (hit) openNpc(hit);
        }
      }
      drag = null;
    }
  });
  canvas.addEventListener("wheel", e => { e.preventDefault(); camDist = Math.max(4, Math.min(22, camDist + Math.sign(e.deltaY) * 0.9)); }, { passive: false });
  jumpBtn.addEventListener("pointerdown", e => { e.preventDefault(); jumpQ = 0.15; });

  // ---------- movement ----------
  const GRAV = 26, JUMP = 9, WALK = 4.6, RUN = 7.4;
  const groundAt = (x, z, feet) => {
    const xi = Math.floor(x), zi = Math.floor(z); let top = L.terrain(xi, zi);
    for (let y = Math.floor(feet + 1.05); y >= 0; y--) if (blockLayer.has(`${xi},${y},${zi}`)) { top = Math.max(top, y + 1); break; }
    return top;
  };
  const blockedAt = (x, z, feet) => {
    for (const [x0, z0, x1, z1, top] of L.walls) if (x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3 && feet < top) return true;
    for (const n of npcs) if (Math.hypot(x - n.x, z - n.z) < 0.6) return true;
    const xi = Math.floor(x), zi = Math.floor(z);
    if (L.terrain(xi, zi) - feet > 1.05) return true;
    for (let y = Math.floor(feet + 1.05); y <= Math.floor(feet + 1.7); y++) if (solidAt(xi, y, zi)) return true;
    return Math.abs(x) > 115 || z < -110 || z > L.plotsEnd + 60;
  };
  const fwd = new T.Vector3(), right = new T.Vector3();
  function moveMe(dt) {
    let ix = 0, iz = 0;
    if (!typing()) {
      if (keys.has("w") || keys.has("arrowup")) iz += 1; if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
      if (keys.has("a") || keys.has("arrowleft")) ix -= 1; if (keys.has("d") || keys.has("arrowright")) ix += 1;
    }
    if (joy) { ix += joy.x; iz -= joy.y; }
    const im = Math.hypot(ix, iz); if (im > 1) { ix /= im; iz /= im; }
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); right.set(-fwd.z, 0, fwd.x);
    const wx = fwd.x * iz + right.x * ix, wz = fwd.z * iz + right.z * ix, speed = keys.has("shift") ? RUN : WALK;
    const k = Math.min(1, dt * (me.ground ? 14 : 4));
    me.vx += (wx * speed - me.vx) * k; me.vz += (wz * speed - me.vz) * k;
    if (Math.hypot(wx, wz) > 0.1) me.yaw = Math.atan2(wx, wz);
    jumpQ = Math.max(0, jumpQ - dt);
    if (jumpQ > 0 && me.ground) { me.vy = JUMP; me.ground = false; jumpQ = 0; audio.play("pop_2", 0.18, 1.2); }
    me.vy -= GRAV * dt;
    // sideways, one axis at a time, with a free step up onto anything a block high
    const nx = me.x + me.vx * dt; if (!blockedAt(nx, me.z, me.y)) me.x = nx; else me.vx = 0;
    const nz = me.z + me.vz * dt; if (!blockedAt(me.x, nz, me.y)) me.z = nz; else me.vz = 0;
    const floor = groundAt(me.x, me.z, me.y);
    me.y += me.vy * dt;
    if (me.y <= floor) { if (floor - me.y < 1.1) { me.y = floor; me.vy = 0; me.ground = true; } }
    else if (me.y > floor + 0.05) me.ground = false;
    if (me.ground && floor > me.y) me.y = floor;
  }

  // ---------- hidden supply crates: a giveaway prize somewhere in town, first to walk into it wins ----------
  let crate = null, crateObj = null, grabAt = 0;
  function makeCrate() {
    const g = new T.Group(), wood = new T.MeshStandardMaterial({ color: 0xc27a2c, roughness: 0.7, emissive: 0x5a2a00, emissiveIntensity: 0.35 });
    const band = new T.MeshStandardMaterial({ color: 0xffd34d, metalness: 0.6, roughness: 0.3, emissive: 0xffb02e, emissiveIntensity: 0.6 });
    const box = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(1.1, 0.9, 1.1), wood); body.castShadow = true; box.add(body);
    for (const y of [-0.3, 0.3]) { const b = new T.Mesh(new T.BoxGeometry(1.16, 0.12, 1.16), band); b.position.y = y; box.add(b); }
    const lid = new T.Mesh(new T.BoxGeometry(1.2, 0.18, 1.2), band); lid.position.y = 0.52; box.add(lid);
    box.position.y = 0.9; g.add(box);
    // A tall beam you can spot from across town, like a supply drop flare.
    const beam = new T.Mesh(new T.CylinderGeometry(0.35, 0.9, 60, 16, 1, true), new T.MeshBasicMaterial({ color: 0xffc04d, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    beam.position.y = 30; g.add(beam);
    const glow = new T.PointLight(0xffb02e, 6, 14, 1.6); glow.position.y = 1.6; g.add(glow);
    g.userData = { box, beam, glow };
    return g;
  }
  function setCrate(c, announce) {
    if (crateObj) { scene.remove(crateObj); crateObj.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); crateObj = null; }
    crate = c || null;
    if (!crate) return;
    crateObj = makeCrate();
    crateObj.position.set(crate.x, groundAt(crate.x, crate.z, 40), crate.z);
    scene.add(crateObj);
    if (announce) { toast(`🎁 A supply crate just dropped in town! Follow the beam of light.`, "big"); audio.play("pop_2", 0.4, 0.7); }
  }
  function crateTick(dt, now) {
    if (!crateObj) return;
    const u = crateObj.userData;
    u.box.rotation.y += dt * 1.4; u.box.position.y = 0.9 + Math.sin(now * 0.003) * 0.18;
    u.beam.material.opacity = 0.16 + Math.sin(now * 0.004) * 0.06; u.glow.intensity = 5 + Math.sin(now * 0.006) * 2;
    const d = Math.hypot(me.x - crate.x, me.z - crate.z);
    if (d < 2.6 && now - grabAt > 1500) { grabAt = now; send({ t: "grab", id: crate.id }); }
  }
  if (H.crate) setTimeout(() => { setCrate(H.crate, false); toast(`🎁 There's a supply crate hidden in town! Look for the beam of light.`); }, 1200);

  // ---------- boss fights: the server's boss shows up in town, and snowballs hurt it ----------
  let boss = null, bossObj = null, bossReady = 0, bossHurt = 0;
  const bossBar = $("div", { class: "bossbar", hidden: true });
  app.append(bossBar);
  function makeBoss(name) {
    const g = new T.Group(), skin = new T.MeshStandardMaterial({ color: 0x3b1f4a, roughness: 0.6, emissive: 0x2a0030, emissiveIntensity: 0.5 });
    const body = new T.Mesh(new T.SphereGeometry(2.6, 28, 20), skin); body.scale.set(1, 1.15, 1); body.position.y = 4; body.castShadow = true; g.add(body);
    const eyeMat = new T.MeshBasicMaterial({ color: 0xff2d2d });
    for (const s of [-1, 1]) {
      const eye = new T.Mesh(new T.SphereGeometry(0.42, 12, 10), eyeMat); eye.position.set(s * 0.9, 4.7, 2.3); g.add(eye);
      const horn = new T.Mesh(new T.ConeGeometry(0.45, 1.8, 12), new T.MeshStandardMaterial({ color: 0xf4e6c8, roughness: 0.5 })); horn.position.set(s * 1.5, 6.6, 0); horn.rotation.z = -s * 0.5; g.add(horn);
      const arm = new T.Mesh(new T.CapsuleGeometry(0.5, 1.8, 6, 10), skin); arm.position.set(s * 2.9, 3.4, 0.3); arm.rotation.z = s * 0.7; g.add(arm);
    }
    const mouth = new T.Mesh(new T.BoxGeometry(1.6, 0.25, 0.3), new T.MeshBasicMaterial({ color: 0x120008 })); mouth.position.set(0, 3.6, 2.45); g.add(mouth);
    const aura = new T.PointLight(0xff3355, 8, 22, 1.5); aura.position.y = 5; g.add(aura);
    const tag = labelSprite(`👹 ${name}`, { bg: "rgba(120,10,30,.8)", w: 4.4 }); tag.position.y = 8.6; g.add(tag);
    g.userData = { body, aura };
    return g;
  }
  function drawBossBar() {
    if (!boss) { bossBar.hidden = true; return; }
    const pct = Math.max(0, Math.round(boss.hp / boss.max * 100)), wait = Math.max(0, Math.ceil((bossReady - Date.now()) / 1000));
    bossBar.hidden = false;
    bossBar.replaceChildren($("b", { text: `👹 ${boss.name}` }), $("span", { class: "hp" }, (() => { const i = $("i"); i.style.width = pct + "%"; return i; })()),
      $("span", { class: "sub", text: `${boss.hp} / ${boss.max} HP · ${wait ? `catching your breath (${wait}s)` : "throw snowballs at it! (4)"}` }));
  }
  function setBoss(b, announce) {
    if (bossObj && (!b || b.id !== boss?.id)) { scene.remove(bossObj); bossObj.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); bossObj = null; }
    boss = b || null;
    if (boss && !bossObj) {
      bossObj = makeBoss(boss.name); bossObj.position.set(boss.x, groundAt(boss.x, boss.z, 40), boss.z); scene.add(bossObj);
      if (announce) { toast(`👹 ${boss.name} just showed up in town! Grab snowballs (4) and fight it.`, "big"); audio.play("pop_2", 0.5, 0.5); }
    }
    drawBossBar();
  }
  function bossTick(dt, now) {
    if (!bossObj) return;
    const u = bossObj.userData;
    bossObj.position.y = groundAt(boss.x, boss.z, 40) + Math.sin(now * 0.0016) * 0.5;
    bossObj.rotation.y += angle(bossObj.rotation.y, Math.atan2(me.x - boss.x, me.z - boss.z)) * Math.min(1, dt * 2);
    bossHurt = Math.max(0, bossHurt - dt * 3);
    u.body.material.emissive.setHex(bossHurt > 0 ? 0xff2244 : 0x2a0030); u.body.material.emissiveIntensity = 0.5 + bossHurt;
    u.aura.intensity = 7 + Math.sin(now * 0.005) * 2;
    if (Math.floor(now / 1000) !== bossTick.s) { bossTick.s = Math.floor(now / 1000); drawBossBar(); }
  }
  /** A snowball of mine reached the boss. */
  function snowHitsBoss(p) {
    if (!boss || !bossObj) return false;
    const c = bossObj.position;
    if (Math.hypot(p.x - c.x, p.z - c.z) > 3.2 || p.y < c.y || p.y > c.y + 7.5) return false;
    bossHurt = 1;
    if (Date.now() >= bossReady) { bossReady = Date.now() + 2500; send({ t: "bosshit", id: boss.id }); } // the server's 20s pause is the real limit
    return true;
  }
  if (H.boss) setTimeout(() => { setBoss(H.boss, false); toast(`👹 ${H.boss.name} is in town! Throw snowballs (4) to fight it.`); }, 1600);

  // ---------- messages from the server ----------
  function onMessage(m) {
    if (m.t === "s") { for (const [id, x, y, z, yaw, a] of m.p) { const o = others.get(id); if (o) { o.tx = x; o.ty = y; o.tz = z; o.tyaw = yaw; o.anim = a; } } return; }
    if (m.t === "fix") { me.x = m.x; me.y = m.y; me.z = m.z; return; }
    if (m.t === "bosshit") { bossReady = Date.now() + 20_000; toast(m.defeated ? "💀 You landed the final blow!" : `${m.crit ? "💥 Critical hit!" : "⚔️ Hit!"} You have ${m.entries} entr${m.entries === 1 ? "y" : "ies"}.`, m.crit || m.defeated ? "big" : ""); drawBossBar(); return; }
    if (m.e === "boss") { if (!m.boss && boss && m.down) toast("💀 The boss is down! Winners are being drawn in Discord.", "big"); setBoss(m.boss, Boolean(m.boss) && !boss); return; }
    if (m.e === "bosshp") { if (boss) { boss.hp = m.hp; bossHurt = 1; drawBossBar(); } if (m.crit && m.name !== me.name) toast(`💥 ${m.name} landed a critical hit!`); if (m.defeated) toast(`💀 ${m.name} took down the boss!`, "big"); return; }
    if (m.t === "grabbed") { toast(m.text, "big"); audio.play("pop_2", 0.5, 1.4); if (crateObj) puff(crate.x, 1.5, crate.z); return; }
    if (m.e === "crate") { if (!m.crate && crate && m.gone) toast("The supply crate is empty. Nice hunting, everyone!"); setCrate(m.crate, Boolean(m.crate)); return; }
    if (m.e === "crategrab") { toast(`🎁 ${m.name} found the crate!`); return; }
    if (m.t === "toast") { if (fish.state === "wait" && !fish.c) stopFishing(false); return toast(m.text); }
    if (m.t === "cast") { fish.c = m.c; return; }
    if (m.e === "crop") { cropEvent(m); return; }
    if (m.t === "planted") { credits = m.credits; credEl.textContent = String(credits); return; }
    if (m.t === "harvested") { garden.basket = m.basket; const C = CROP[m.c]; audio.play("leaf_scrunch_" + (1 + Math.floor(Math.random() * 3)), 0.5); toast(`${C?.icon ?? "🌱"} +1 ${C?.name ?? "crop"}`); return; }
    if (m.t === "soldcrops") { garden.basket = {}; credits = m.credits; credEl.textContent = String(credits); audio.play("coin_collect", 0.5); toast(`Sold ${m.count} crops for ${m.total} credits!`, "gold"); closePanel(); return; }
    if (m.t === "bite") { if (fish.state !== "wait") return; fish.state = "bite"; audio.play("splash_quick", 0.5); if (fish.bob) splash(fish.bob.position.x, fish.bob.position.z); bubble(me, "❗ Click!"); navigator.vibrate?.(80); return; }
    if (m.t === "miss") { stopFishing(false); toast(m.text); return; }
    if (m.t === "catch") { landed(m); return; }
    if (m.t === "sold") { fishing.bag = []; credits = m.credits; credEl.textContent = String(credits); audio.play("coin_collect", 0.5); toast(`Sold ${m.count} for ${m.total} credits!`, "gold"); closePanel(); return; }
    if (m.e === "cast") { if (others.has(m.id)) theirBob(m.id).position.set(m.x, W.waterY + 0.05, m.z); return; }
    if (m.e === "bite") { const b = bobs.get(m.id); if (b) { b.userData.bite = 1.2; splash(b.position.x, b.position.z); } return; }
    if (m.e === "uncast") { dropBob(m.id); return; }
    if (m.e === "caught") { if (m.id !== me.id) { dropBob(m.id); const F = FISH[m.f]; if (F && ["rare", "epic", "legendary"].includes(F.tier)) toast(`${m.name} caught a ${F.name} ${F.icon}`, F.tier === "legendary" ? "gold" : ""); } return; }
    if (m.t === "undo") return toast("That block can't go there.");
    if (m.t === "stats") { quests = { ...quests, stats: m.stats }; drawQuests(); return; }
    if (m.t === "quest") { quests.done[m.id] = Date.now(); credits = m.credits; credEl.textContent = String(credits); drawQuests(); toast(`✨ ${m.title}  +${m.pay} credits`, "gold"); audio.play("xylophone_chime_quick", 0.45, 1.1); return; }
    if (m.t === "bought") { owned = new Set(m.owned); credits = m.credits; credEl.textContent = String(credits); toast("Bought! Pick it and press Wear it.", "gold"); audio.play("coin_collect", 0.4); if (wardrobeOpen) wardrobeRedraw?.(); return; }
    if (m.e === "join") { addOther(m); updateOnline(); toast(`${m.name} walked into town`); return; }
    if (m.e === "leave") { const o = others.get(m.id); if (o) { dropBob(m.id); o.C.dispose?.(); scene.remove(o.C.root); others.delete(m.id); updateOnline(); } return; }
    if (m.e === "chat") return say(m.id, m.name, m.text);
    if (m.e === "emote") { const o = m.id === me.id ? null : others.get(m.id); if (o) { o.C.emote = m.k; o.C.emoteT = 0; } return; }
    if (m.e === "look") { const o = others.get(m.id); if (o) { o.look = m.look; o.C.setLook(m.look); } return; }
    if (m.e === "snow") { throwFrom(m.x, m.y, m.z, m.vx, m.vy, m.vz, false, m.id); return; }
    if (m.e === "splat") { const o = m.id === me.id ? me : others.get(m.id); if (o) { puff((o.x ?? 0), (o.y ?? 0) + 1.3, (o.z ?? 0)); audio.play("splat_quick", 0.4); if (m.id === me.id) toast(`${others.get(m.by)?.name ?? "Someone"} got you with a snowball!`); } return; }
    if (m.e === "set") { setBlock(m.x, m.y, m.z, m.b); return; }
    if (m.t === "buildfail") { autoBusy = false; toast(m.text); if (!panel.hidden && panel.querySelector(".ab")) autoPanel(); return; }
    if (m.t === "built") { credits = m.credits; credEl.textContent = String(credits); return; }
    if (m.e === "buildstart") { scaffoldOn(m.slot, m.id === me.id ? null : m.name); if (m.id === me.id) audio.play("bricks_crunchy", 0.35); return; }
    if (m.e === "buildplan") {
      for (const [x, y, z] of m.clear) setBlock(x, y, z, 0);
      scaffoldResize(m.slot, m.size, m.name);
      if (m.id === me.id) { lastBuild = m; closePanel(); toast(`🔨 Building "${m.name}"…`, "gold"); }
      return;
    }
    if (m.e === "buildpart") { for (const [x, y, z, b] of m.blocks) setBlock(x, y, z, b); if (plots.get(m.slot)?.owner === me.id || Math.random() < 0.3) audio.play("bricks_place", 0.12, 0.9 + Math.random() * 0.3); return; }
    if (m.e === "builddone") {
      scaffoldOff(m.slot);
      if (m.id === me.id) { autoBusy = false; if (m.name && lastBuild) { audio.play("vibraphone_level_complete", 0.4); buildCard(lastBuild); } }
      else if (m.name) toast(`${plots.get(m.slot)?.name ?? "Someone"} built "${m.name}"`);
      return;
    }
    if (m.e === "plot") { showPlot(m.slot, m.owner, m.name); if (m.owner === me.id) { myPlot = m.slot; toast("The plot is yours! Pick the Forge and start building.", "gold"); goPlot(); setTool("forge"); } return; }
  }
  function closed(code) {
    const why = code === 4000 ? "You opened this town in another tab." : code === 4001 ? "You were away for a while." : "The connection dropped.";
    const box = $("div", { class: "gone" }, $("b", { text: "Disconnected" }), $("p", { text: why }), $("button", { class: "btn", type: "button", text: "Rejoin", onclick: () => location.reload() }));
    app.append(box);
  }

  // ---------- loop ----------
  audio.preload(["pop_2", "whoosh_1", "splat_quick", "xylophone_chime_quick", "bricks_place", "crunch_quick", "coin_collect", "item_equip"]);
  let last = performance.now();
  const camPos = new T.Vector3(me.x, me.y + 6, me.z + 9);
  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    moveMe(dt); scaffoldTick(dt);
    me.C.root.position.set(me.x, me.y, me.z);
    me.C.root.rotation.y += angle(me.C.root.rotation.y, me.yaw) * Math.min(1, dt * 14);
    const mySpeed = Math.hypot(me.vx, me.vz);
    animate(me.C, { speed: mySpeed, air: !me.ground, dt, now });
    me.anim = !me.ground ? 3 : mySpeed > 5.5 ? 2 : mySpeed > 0.4 ? 1 : 0;
    if (now - me.sendAt > 100) { me.sendAt = now; send({ t: "in", x: Math.round(me.x * 100) / 100, y: Math.round(me.y * 100) / 100, z: Math.round(me.z * 100) / 100, yaw: Math.round(me.yaw * 100) / 100, a: me.anim }); }
    for (const o of others.values()) {
      const k = Math.min(1, dt * 10), px = o.x, pz = o.z;
      o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.z += (o.tz - o.z) * k;
      o.C.root.position.set(o.x, o.y, o.z); o.C.root.rotation.y += angle(o.C.root.rotation.y, o.tyaw) * Math.min(1, dt * 10);
      o.speed += (Math.hypot(o.x - px, o.z - pz) / Math.max(dt, 1e-3) - o.speed) * 0.25;
      animate(o.C, { speed: o.speed, air: o.anim === 3, dt, now }); updatePet(o.C, dt, now);
    }
    updatePet(me.C, dt, now); fishTick(dt, now); mapTick(now); gardenTick(dt, now); ambience(now); crateTick(dt, now); bossTick(dt, now);
    for (const C of [me.C, ...[...others.values()].map(o => o.C)]) if (C.bubble) { C.bubbleT -= dt; if (C.bubbleT <= 0) { C.root.remove(C.bubble); C.bubble = null; } }
    // townsfolk look at you when you're close
    nearNpc = null;
    for (const n of npcs) {
      const d = Math.hypot(n.x - me.x, n.z - me.z);
      animate(n.C, { speed: 0, dt, now }); updatePet(n.C, dt, now);
      if (d < 7) n.C.root.rotation.y += angle(n.C.root.rotation.y, Math.atan2(me.x - n.x, me.z - n.z)) * Math.min(1, dt * 4);
      if (d < 3.6 && (!nearNpc || d < Math.hypot(nearNpc.x - me.x, nearNpc.z - me.z))) nearNpc = n;
      n.mark.position.y = 3.15 + Math.sin(now * 0.004) * 0.1;
    }
    if (nearNpc && panel.hidden) { prompt.hidden = false; prompt.textContent = coarse ? `Tap ${nearNpc.name} to talk` : `Press F to talk to ${nearNpc.name}`; } else prompt.hidden = true;
    // snowballs and puffs
    for (let i = snowballs.length - 1; i >= 0; i--) {
      const b = snowballs[i]; b.t += dt; b.vy -= 18 * dt; b.s.position.x += b.vx * dt; b.s.position.y += b.vy * dt; b.s.position.z += b.vz * dt;
      const p = b.s.position; let done = p.y < groundAt(p.x, p.z, p.y) || b.t > 4 || solidAt(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z));
      if (!done && b.mine && snowHitsBoss(p)) done = true;
      if (!done && b.mine) for (const o of others.values()) if (Math.hypot(o.x - p.x, o.z - p.z) < 0.6 && p.y > o.y && p.y < o.y + 2.1) { send({ t: "hit", id: o.id }); done = true; break; }
      if (done) { puff(p.x, Math.max(p.y, 0.2), p.z); scene.remove(b.s); snowballs.splice(i, 1); }
    }
    for (let i = puffs.length - 1; i >= 0; i--) { const f = puffs[i]; f.t += dt; f.v[1] -= 9 * dt; f.p.position.x += f.v[0] * dt; f.p.position.y += f.v[1] * dt; f.p.position.z += f.v[2] * dt; f.p.scale.setScalar(Math.max(0, 0.5 - f.t * 0.6)); if (f.t > 0.8) { scene.remove(f.p); puffs.splice(i, 1); } }
    if (tool === "forge" || tool === "garden") aim();
    // world bits
    W.clouds.children.forEach((c, i) => { c.position.x += dt * (0.6 + (i % 3) * 0.2); if (c.position.x > 200) c.position.x = -200; });
    // camera: behind you, over the shoulder
    const tx = me.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist, ty = me.y + 1.6 + Math.sin(camPitch) * camDist, tz = me.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camPos.x += (tx - camPos.x) * Math.min(1, dt * 9); camPos.y += (ty - camPos.y) * Math.min(1, dt * 7); camPos.z += (tz - camPos.z) * Math.min(1, dt * 9);
    camera.position.copy(camPos); camera.lookAt(me.x, me.y + 1.3, me.z);
    wind.value = now / 1000; W.tick(now / 1000);
    atmos.update(dt, me, post);
    if (post) post.render(); else renderer.render(scene, camera);
    if (snapQ) { snapQ = false; savePhoto(); }
  }
  const angle = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  requestAnimationFrame(frame);
  setInterval(() => send({ t: "ping", c: Date.now() }), 15000);
  return { onMessage, closed };
}

boot();
