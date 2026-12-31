// The stream overlay panel: a live preview of the compact now-playing card, its options, and each person's own OBS link.
// It is used by the music studio's Stream tab and the dashboard's Music page, so both look and work the same.
(() => {
  const DEFAULTS = { style: "card", theme: "dark", accent: "4da3ff", scale: 1, anchor: "bl", art: 1, progress: 1, viz: 1, label: 1, src: 1, next: 0, bg: 100, opacity: 100, preview: "live", backdrop: "checker", view: "close", mode: "always", hold: 10, pause: 6, pal: "", vs: "bars", w: 0, sens: "1" };
  const SIZES = { speakers: [700, 210], marquee: [620, 210], card: [520, 170], minimal: [500, 120], bar: [820, 120], square: [330, 410], vinyl: [520, 180], neon: [520, 150], poster: [390, 390], ticker: [690, 80], compact: [360, 100], capsule: [580, 120], split: [610, 190], backdrop: [570, 180], ring: [530, 160], cassette: [550, 190], island: [480, 110] , polaroid: [330, 420], glitch: [540, 150], crt: [570, 170], headline: [940, 200], ticket: [560, 180], led: [660, 150], comic: [550, 180], handheld: [600, 220], holo: [540, 150], chrome: [540, 150], aurora: [560, 170], goldrecord: [540, 180] };
  const FEEL = [["0.6", "Gentle"], ["1", "Normal"], ["1.5", "Strong"]];
  const LOOKS = [["card", "Card"], ["vinyl", "Spinning record"], ["neon", "Neon outline"], ["poster", "Poster (big cover)"], ["backdrop", "Blurred cover"], ["ring", "Beat ring"], ["capsule", "Capsule"], ["split", "Split"], ["cassette", "Cassette"], ["island", "Island"], ["square", "Square cover"], ["bar", "Wide bar"], ["ticker", "Slim strip"], ["compact", "Small chip"], ["minimal", "Minimal text"], ["polaroid", "Polaroid"], ["glitch", "Glitch"], ["crt", "Old TV"], ["headline", "Headline (no card)"], ["ticket", "Concert ticket"], ["led", "LED sign"], ["comic", "Comic book"], ["handheld", "Handheld console"], ["speakers", "Speakers"], ["marquee", "Theater marquee"], ["holo", "✦ Holo foil (Supporter)"], ["chrome", "✦ Liquid chrome (Supporter)"], ["aurora", "✦ Aurora (Supporter)"], ["goldrecord", "✦ Gold record (Supporter)"]];
  const PALS = [["", "Use my accent color"], ["cover", "Match each song's cover"], ["midnight", "Midnight"], ["daylight", "Daylight"], ["mono", "Mono"], ["sunset", "Sunset"], ["synthwave", "Synthwave"], ["ocean", "Ocean"], ["forest", "Forest"], ["candy", "Candy"], ["gold", "Gold"], ["steam", "Steam"], ["spring", "Spring"], ["summer", "Summer"], ["autumn", "Autumn"], ["winter", "Winter"], ["christmas", "Christmas"], ["halloween", "Halloween"]];
  const SHAPES = [["bars", "Bars"], ["mirror", "Mirror"], ["peaks", "Bars with falling peaks"], ["blocks", "LED blocks"], ["dots", "Dot matrix"], ["wave", "Wave"], ["ribbon", "Ribbons"], ["area", "Mountain"], ["glow", "Glow line"], ["spikes", "Spikes"], ["circle", "Circle"], ["meter", "Level meter"], ["blast", "Bass blast (whole card)"], ["towers", "3D towers"], ["flames", "Flames"], ["galaxy", "Galaxy"], ["strings", "Guitar strings"], ["rings", "Spinning rings"]];
  const BOOLEAN_ATTRS = new Set(["hidden", "disabled", "checked", "selected", "readonly"]);

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs ?? {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (BOOLEAN_ATTRS.has(k)) e[k] = Boolean(v); else e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return e;
  }

  // ---- Streamify extras: the full-screen visualizer and the music pet, each with live previews and its own link ----
  // our own worlds come first (pictures in viz-worlds.jpg), then the other 3D ones; those match vizgl.js, and their pictures are in viz-scenes.jpg in the same order, three to a row
  const DEEP = [["wormhole", "Wormhole (3D)"], ["blackhole", "Black hole (3D)"], ["terrain", "Neon mountains (3D)"], ["fractal", "Fractal bloom (3D)"], ["liquid", "Liquid metal (3D)"], ["nebula", "Nebula (3D)"], ["city", "Neon city (3D)"], ["temple", "Infinite temple (3D)"], ["storm", "Lightning storm (3D)"], ["lattice", "Endless lattice (3D)"], ["supernova", "Supernova (3D)"], ["shatter", "Shattered cover (3D)"], ["orb", "Plasma globe (3D)"], ["ocean", "Midnight ocean (3D)"], ["borealis", "Northern lights (3D)"], ["galaxy", "Spiral galaxy (3D)"], ["speakers", "Speaker wall (3D)"], ["hyper", "Hyperspace (3D)"], ["cubes", "Cube wave (3D)"], ["jelly", "Jellyfish (3D)"], ["inferno", "Inferno (3D)"], ["disco", "Disco ball (3D)"], ["rainfall", "Code tunnel (3D)"], ["crystal", "Crystal cave (3D)"], ["vinyl", "Giant record (3D)"], ["stage", "Laser show (3D)"], ["window", "Rainy window (3D)"], ["tornado", "Tornado (3D)"], ["lavaworld", "Lava planet (3D)"], ["bulb", "Mandelbulb (3D)"], ["dna", "DNA helix (3D)"], ["forest", "Firefly forest (3D)"], ["saturn", "Ringed planet (3D)"], ["gyro", "Gyroscope (3D)"], ["drive", "Night drive (3D)"], ["winter", "Winter village (3D)"], ["circuit", "Circuit city (3D)"], ["harbor", "Harbor fireworks (3D)"], ["koi", "Koi pond (3D)"], ["lanterns", "Sky lanterns (3D)"], ["gears", "Clockwork (3D)"], ["pyramid", "Desert pyramid (3D)"], ["piano", "Falling notes (3D)"], ["glass", "Stained glass (3D)"], ["boombox", "Boombox (3D)"], ["mirror", "Infinity mirror (3D)"], ["volcano", "Volcano (3D)"], ["blossom", "Cherry blossoms (3D)"], ["ufo", "UFO (3D)"], ["trip", "Feedback trip (3D)"], ["heart", "Beating heart (3D)"], ["eclipse", "Solar eclipse (3D)"], ["hive", "Honeycomb (3D)"], ["harp", "Laser harp (3D)"], ["ink", "Ink in water (3D)"]];
  const WORLDS = [["ravemaw", "The Maw goes off"], ["ravefox", "Fox in the woods"], ["ravedragon", "Crystal dragon"], ["raveshark", "Land shark"], ["raveeye", "One big eye"], ["ravewizard", "Wizard's night out"], ["snowchoir", "Snowman choir"], ["mushmosh", "Mushroom mosh"], ["cinderpit", "Cinder pit"], ["geodenight", "Geode night"], ["glitchclub", "Glitch club"], ["deskrun", "Desk run"], ["rugrun", "Arcade carpet run"], ["shelfrun", "Fridge shelf run"], ["boardrun", "Motherboard run"], ["skyway", "RGB Skyway"], ["keycity", "Keycap city"], ["allin", "All in"], ["dicebox", "Loose dice"], ["shelf", "Game shelf"], ["tags", "Sale day"], ["blockparty", "Block hills"]];
  const SCENES = [...WORLDS, ...DEEP, ["caps", "Keycaps"], ["stubs", "Price tags"], ["stacks", "Chip stacks"], ["orbit", "Orbit (cover in the middle)"], ["cover", "Big cover"], ["horizon", "Synthwave horizon"], ["tunnel", "Tunnel"], ["warp", "Warp speed"], ["skyline", "Skyline"], ["aurora", "Aurora"], ["fountain", "Fountain"], ["fireworks", "Fireworks on the beat"], ["kaleido", "Kaleidoscope"], ["spiral", "Spiral"], ["scope", "Oscilloscope"], ["plasma", "Plasma"], ["hexes", "Hex grid"], ["lava", "Lava lamp"], ["rain", "Code rain"], ["bloom", "Bloom"], ["ribbons", "Ribbons"]];
  const PETS = [["cat", "Cat"], ["dog", "Dog"], ["fox", "Fox"], ["penguin", "Penguin"], ["duck", "Duck"], ["dino", "Dino"], ["alien", "Alien"], ["slime", "Slime"], ["ghost", "Ghost"], ["robot", "Robot"], ["frog", "Frog"], ["bunny", "Bunny"]];
  // ---- one click into OBS: only inside the Streamify app, which talks to OBS for the page ----
  const SvcObs = window.SvcObs = (() => {
    const wv = window.chrome && window.chrome.webview, waiting = new Map();
    const can = Boolean(wv) && /StreamifyApp\//.test(navigator.userAgent);
    if (can) wv.addEventListener("message", e => { const d = e.data; const f = d && waiting.get(d.id); if (f) { waiting.delete(d.id); f(d); } });
    return {
      can,
      add(name, url) {
        return new Promise(resolve => {
          if (!can) return resolve({ ok: false, message: "Open this page in the Streamify app to add overlays to OBS in one click." });
          const id = Math.random().toString(36).slice(2);
          waiting.set(id, resolve); setTimeout(() => { if (waiting.delete(id)) resolve({ ok: false, message: "Streamify didn't answer. Update the app and try again." }); }, 15000);
          wv.postMessage({ type: "obs-add", id, name, url });
        });
      },
      /** Swaps old links already in OBS for these ones. */
      refresh(urls) {
        return new Promise(resolve => {
          const id = Math.random().toString(36).slice(2);
          waiting.set(id, resolve); setTimeout(() => { if (waiting.delete(id)) resolve({ ok: false, message: "Update Streamify to 2.5.1 or newer, then try again." }); }, 15000);
          wv.postMessage({ type: "obs-refresh", id, urls });
        });
      },
      button(label, name, getUrl, toast) {
        if (!can) return null;
        const b = h("button", { class: "ovp-btn obs", type: "button", text: "Add to OBS", title: "Adds it to the scene that's live in OBS, sized to your canvas" });
        b.addEventListener("click", async () => { const u = getUrl(); if (!u) return; b.disabled = true; b.textContent = "Adding…"; const r = await SvcObs.add(name, u); b.disabled = false; b.textContent = "Add to OBS"; toast(r.message || (r.ok ? "Added to OBS." : "Couldn't add it."), r.ok ? "ok" : "error"); });
        return b;
      }
    };
  })();

  // ---- links that follow the studio: the link never changes, the look is saved to your account, and an overlay that's open in
  // OBS loads itself again when you change something here. Streamify and the Discord music bot each have their own looks. ----
  const makeLooks = (kind, KEYS) => {
    const cred = kind === "bot" ? "token" : "streamify", AT = `svc_${kind}_looks_at`, ON = `svc_${kind}_follow`, EV = `svc-follow-${kind}`;
    const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* blocked */ } };
    const wait = new Map(), known = new Map(); let api = null, timer = 0, onFail = () => {};
    const split = link => { const u = new URL(link, location.origin), p = u.searchParams, id = p.get(cred); for (const k of ["streamify", "token", "demo"]) p.delete(k); return { page: u.pathname, q: p.toString(), id }; };
    async function send() {
      clearTimeout(timer); if (!wait.size || !api) return; const looks = Object.fromEntries(wait); wait.clear();
      try { const r = await api("/api/streamify/looks", { kind, looks, state: Object.fromEntries(KEYS.map(k => [k, get(k)]).filter(x => x[1])) }); set(AT, String(r.at)); }
      catch (e) { for (const [k, v] of Object.entries(looks)) if (!wait.has(k)) wait.set(k, v); onFail(e); }
    }
    return {
      EV, on: () => get(ON) !== "0",
      turn(on) { set(ON, on ? "1" : "0"); window.dispatchEvent(new Event(EV)); },
      /** Before the studio is drawn: settings changed on another device win over older ones here. */
      async open(call, fail) {
        api = call; onFail = fail || onFail; known.clear();
        try {
          const r = await api(`/api/streamify/looks?kind=${kind}`);
          if (r.at > (Number(get(AT)) || 0)) { for (const k of KEYS) set(k, typeof r.state[k] === "string" ? r.state[k] : null); set(AT, String(r.at)); }
          // what's on stream now, so only real differences get saved. If this browser can't remember settings, what it shows isn't worth saving on its own.
          const sure = !r.at || get(AT) === String(r.at); for (const [page, q] of Object.entries(r.looks)) known.set(page, sure ? q : null);
        } catch { /* the studio still works, with this device's settings */ }
      },
      /** Notes the look behind a link, and saves it when it isn't what's on stream. */
      note(link) { const { page, q } = split(link), was = known.get(page); known.set(page, q); if (was === q || was === null) return; wait.set(page, q); clearTimeout(timer); timer = setTimeout(send, 500); },
      flush: send,
      short(link) { const { page, id } = split(link); return `${page}?${cred}=${encodeURIComponent(id)}&studio=1`; }
    };
  };
  const SfyLooks = window.SvcLooks = makeLooks("sfy", ["svc_sfy_ov", "svc_sfy_stage", "svc_sfy_stage_cam", "svc_sfy_stage_next", "svc_sfy_stage_scan", "svc_sfy_credits", "svc_sfy_extra"]);
  const BotLooks = window.SvcBotLooks = makeLooks("bot", ["svc_music_ov", "svc_bot_stage", "svc_bot_stage_cam", "svc_bot_stage_next", "svc_bot_voice", "svc_bot_credits", "svc_bot_extra"]);

  // ---- theme packs: one click styles every music overlay to match ----
  const month = new Date().getMonth();
  const SEASON = month === 11 ? "christmas" : month === 9 ? "halloween" : month <= 1 ? "winter" : month <= 4 ? "spring" : month <= 7 ? "summer" : "autumn";
  const PACKS = [
    { id: "cover", name: "Match my music", blurb: "Every overlay takes its colors from each song's cover", c: ["#ff7a59", "#22d3ee"], ov: { style: "card", pal: "cover", vs: "mirror" }, st: { scene: "orbit", pal: "cover", pet: "cat", ppal: "midnight", lstyle: "karaoke", lpal: "cover", lfont: "sans" } },
    { id: "lastlap", name: "Last Lap", blurb: "Four karts on a rainbow in space, neon tubes and glowing lyrics", c: ["#ff2fd1", "#22d3ee"], ov: { style: "neon", pal: "synthwave", vs: "glow" }, cam: "eq", st: { scene: "skyway", pal: "synthwave", pet: "robot", ppal: "synthwave", lstyle: "neon", lpal: "synthwave", lfont: "display" } },
    { id: "bossfight", name: "King Cap's Gig", blurb: "A crowned mushroom that jumps on every kick, with words that bounce", c: ["#b06bff", "#ff5a5f"], ov: { style: "ring", pal: "candy", vs: "circle" }, cam: "rings", st: { scene: "mushmosh", pal: "candy", pet: "frog", ppal: "candy", lstyle: "bounce", lpal: "candy", lfont: "rounded" } },
    { id: "highroller", name: "High Roller", blurb: "Chips that stack as it gets louder, a spinning record and golden karaoke", c: ["#f5c542", "#14633d"], ov: { style: "vinyl", pal: "gold", vs: "area" }, cam: "glow", st: { scene: "allin", pal: "gold", pet: "fox", ppal: "gold", lstyle: "karaoke", lpal: "gold", lfont: "serif" } },
    { id: "keycapcity", name: "Keycap City", blurb: "A city of keycaps where every column is part of the song", c: ["#4da3ff", "#b98aff"], ov: { style: "card", pal: "midnight", vs: "towers" }, st: { scene: "keycity", pal: "midnight", pet: "cat", ppal: "midnight", lstyle: "scroll", lpal: "midnight", lfont: "display" } },
    { id: "saleday", name: "Sale Day", blurb: "A wall of price tags swinging to the music, soft colors", c: ["#ffd23f", "#3ddc97"], ov: { style: "polaroid", pal: "spring", vs: "bars" }, st: { scene: "tags", pal: "spring", pet: "duck", ppal: "spring", lstyle: "bounce", lpal: "spring", lfont: "rounded" } },
    { id: "snowgig", name: "Snowman Choir", blurb: "Snowmen and gingerbread guards singing along in the snow", c: ["#cfe4ff", "#e63946"], ov: { style: "split", pal: "winter", vs: "peaks" }, st: { scene: "snowchoir", pal: "winter", pet: "penguin", ppal: "winter", lstyle: "single", lpal: "winter", lfont: "rounded" } },
    { id: "midnight", name: "Midnight Club", blurb: "Clean blues, glassy card, lyrics that scroll", c: ["#4da3ff", "#7c6cff"], ov: { style: "card", pal: "midnight", vs: "bars" }, st: { scene: "orbit", pal: "midnight", pet: "cat", ppal: "midnight", lstyle: "scroll", lpal: "midnight", lfont: "sans" } },
    { id: "synth", name: "Synthwave Drive", blurb: "Neon tubes, a sunset horizon and glowing lyrics", c: ["#ff2fd1", "#22d3ee"], ov: { style: "neon", pal: "synthwave", vs: "glow" }, st: { scene: "horizon", pal: "synthwave", pet: "robot", ppal: "synthwave", lstyle: "neon", lpal: "synthwave", lfont: "display" } },
    { id: "lofi", name: "Lo-fi Café", blurb: "Warm cassette, cozy colors, soft subtitles", c: ["#e8833a", "#b5482b"], ov: { style: "cassette", pal: "autumn", vs: "dots" }, st: { scene: "cover", pal: "autumn", pet: "slime", ppal: "autumn", lstyle: "single", lpal: "autumn", lfont: "serif" } },
    { id: "vinyl", name: "Vinyl Lounge", blurb: "A spinning record in gold, karaoke lyrics", c: ["#f5c542", "#e08e0b"], ov: { style: "vinyl", pal: "gold", vs: "area" }, st: { scene: "orbit", pal: "gold", pet: "frog", ppal: "gold", lstyle: "karaoke", lpal: "gold", lfont: "serif" } },
    { id: "arcade", name: "Arcade", blurb: "Candy colors, LED bars, fireworks and bouncing words", c: ["#ff8ad8", "#8ae3ff"], ov: { style: "island", pal: "candy", vs: "blocks" }, st: { scene: "fireworks", pal: "candy", pet: "bunny", ppal: "candy", lstyle: "bounce", lpal: "candy", lfont: "rounded" } },
    { id: "ocean", name: "Deep Ocean", blurb: "Blurred cover, aurora and drifting waves", c: ["#1fb5c7", "#3b82f6"], ov: { style: "backdrop", pal: "ocean", vs: "wave" }, st: { scene: "aurora", pal: "ocean", pet: "ghost", ppal: "ocean", lstyle: "wave", lpal: "ocean", lfont: "rounded" } },
    { id: "rave", name: "Forest Rave", blurb: "A beat ring, spikes and a tunnel to fall into", c: ["#4ade80", "#a3e635"], ov: { style: "ring", pal: "forest", vs: "spikes" }, st: { scene: "tunnel", pal: "forest", pet: "frog", ppal: "forest", lstyle: "bounce", lpal: "forest", lfont: "display" } },
    { id: "mono", name: "Mono Minimal", blurb: "Black and white, a level meter and typed-out lyrics", c: ["#e5e7eb", "#9ca3af"], ov: { style: "capsule", pal: "mono", vs: "meter" }, st: { scene: "skyline", pal: "mono", pet: "robot", ppal: "mono", lstyle: "type", lpal: "mono", lfont: "mono" } },
    { id: "crt", name: "Late Night TV", blurb: "A glowing green old TV, a meter and typed-out lyrics", c: ["#b7ff9a", "#4ade80"], ov: { style: "crt", pal: "forest", vs: "meter" }, st: { scene: "skyline", pal: "forest", pet: "robot", ppal: "forest", lstyle: "type", lpal: "forest", lfont: "mono" } },
    { id: "glitch", name: "Glitchcore", blurb: "Chromatic split, warp speed and neon lyrics", c: ["#ff2fd1", "#8f3cff"], ov: { style: "glitch", pal: "synthwave", vs: "spikes" }, st: { scene: "warp", pal: "synthwave", pet: "alien", ppal: "synthwave", lstyle: "neon", lpal: "synthwave", lfont: "display" } },
    { id: "polaroid", name: "Scrapbook", blurb: "A pinned-up polaroid, soft colors and words that pop in", c: ["#f6a6c1", "#7bd88f"], ov: { style: "polaroid", pal: "spring", vs: "bars" }, st: { scene: "cover", pal: "spring", pet: "bunny", ppal: "spring", lstyle: "bounce", lpal: "spring", lfont: "rounded" } },
    { id: "holodream", pro: true, name: "✦ Holo Dream", blurb: "Iridescent foil, holographic 3D lyrics and a plasma camera frame", c: ["#ff9de6", "#9ad7ff"], ov: { style: "holo", pal: "candy", vs: "glow" }, cam: "plasma", st: { scene: "kaleido", pal: "candy", pet: "bunny", ppal: "candy", lstyle: "chroma", lpal: "candy", lfont: "rounded" } },
    { id: "chrome", pro: true, name: "✦ Chrome Night", blurb: "Liquid chrome, a stage spotlight on the lyrics, sparks round your camera", c: ["#e9edf1", "#6b737c"], ov: { style: "chrome", pal: "mono", vs: "mirror" }, cam: "orbit", st: { scene: "skyline", pal: "mono", pet: "robot", ppal: "mono", lstyle: "spotlight", lpal: "mono", lfont: "display" } },
    { id: "goldstd", pro: true, name: "✦ Gold Standard", blurb: "A spinning gold record, gold lyrics in the spotlight", c: ["#f5c542", "#b8860b"], ov: { style: "goldrecord", pal: "gold", vs: "area" }, cam: "orbit", st: { scene: "orbit", pal: "gold", pet: "fox", ppal: "gold", lstyle: "spotlight", lpal: "gold", lfont: "serif" } },
    { id: "northern", pro: true, name: "✦ Northern Lights", blurb: "Aurora card and scene, holo lyrics, a plasma frame", c: ["#2ef2b5", "#3b82f6"], ov: { style: "aurora", pal: "ocean", vs: "wave" }, cam: "plasma", st: { scene: "aurora", pal: "ocean", pet: "penguin", ppal: "ocean", lstyle: "chroma", lpal: "ocean", lfont: "sans" } },
    { id: "horizon", name: "Event Horizon", blurb: "A black hole that swallows the song, with a galaxy on the card", c: ["#a8dcff", "#e6f4ff"], ov: { style: "backdrop", pal: "winter", vs: "galaxy" }, st: { scene: "blackhole", pal: "winter", pet: "alien", ppal: "winter", lstyle: "single", lpal: "winter", lfont: "display" } },
    { id: "metro", name: "Neon Metropolis", blurb: "Fly through a city where every building is part of the song", c: ["#ff2fd1", "#22d3ee"], ov: { style: "neon", pal: "synthwave", vs: "towers" }, st: { scene: "city", pal: "synthwave", pet: "robot", ppal: "synthwave", lstyle: "neon", lpal: "synthwave", lfont: "display" } },
    { id: "tempest", name: "Tempest", blurb: "Lightning on the loud parts, rain in between, strings on the card", c: ["#4da3ff", "#7c6cff"], ov: { style: "backdrop", pal: "midnight", vs: "strings" }, st: { scene: "storm", pal: "midnight", pet: "ghost", ppal: "midnight", lstyle: "wave", lpal: "midnight", lfont: "sans" } },
    { id: "block", name: "Block Party", blurb: "Speakers that pump, a wall of subwoofers and words that bounce", c: ["#ff7a59", "#ff3d81"], ov: { style: "speakers", pal: "sunset", vs: "bars" }, cam: "eq", st: { scene: "speakers", pal: "sunset", pet: "dog", ppal: "sunset", lstyle: "bounce", lpal: "sunset", lfont: "display" } },
    { id: "opening", name: "Opening Night", blurb: "Your song up in lights, a laser show and golden karaoke", c: ["#ffd866", "#b3261e"], ov: { style: "marquee", pal: "gold", vs: "mirror" }, cam: "glow", st: { scene: "stage", pal: "gold", pet: "penguin", ppal: "gold", lstyle: "karaoke", lpal: "gold", lfont: "display" } },
    { id: "heartbeat", name: "Heartbeat", blurb: "A heart that thumps on every kick, with neon lyrics", c: ["#ff8ad8", "#ff3d6e"], ov: { style: "ring", pal: "candy", vs: "circle" }, cam: "rings", st: { scene: "heart", pal: "candy", pet: "bunny", ppal: "candy", lstyle: "neon", lpal: "candy", lfont: "rounded" } },
    { id: "honey", name: "Honeycomb", blurb: "Warm gold cells that fill with honey as it gets louder", c: ["#f5c542", "#e08e0b"], ov: { style: "capsule", pal: "gold", vs: "blocks" }, cam: "glow", st: { scene: "hive", pal: "gold", pet: "duck", ppal: "gold", lstyle: "wave", lpal: "gold", lfont: "rounded" } },
    { id: "season", name: "This season", blurb: "Colors for the time of year, changing on their own next season", c: ["#e63946", "#2a9d5c"], ov: { style: "split", pal: SEASON, vs: "peaks" }, st: { scene: "fountain", pal: SEASON, pet: "cat", ppal: SEASON, lstyle: "scroll", lpal: SEASON, lfont: "rounded" } }
  ];

  const LYRIC_STYLES = [["scroll", "Scrolling list"], ["karaoke", "Karaoke fill"], ["single", "Subtitles"], ["bounce", "Words pop in"], ["neon", "Neon sign"], ["type", "Typewriter"], ["wave", "Wave"], ["spotlight", "✦ Spotlight (Supporter)"], ["chroma", "✦ Holo 3D (Supporter)"]];
  const FONTS = [["sans", "Clean"], ["rounded", "Rounded"], ["serif", "Classic serif"], ["mono", "Code"], ["display", "Big and bold"]];

  window.SvcStagePanels = function stage({ api, toast, bot = null }) {
    const st = { scene: "deskrun", mix: "all", order: "list", drop: 1, pal: "cover", cycle: 0, text: 1, clear: 0, pet: "cat", ppal: "midnight", size: 7, name: "", walk: 1, talk: 1, live: 1,
      lstyle: "scroll", lpal: "cover", lpos: "bottom", lalign: "center", lsize: 6, llines: 5, lcard: 0, lbeat: true, lfont: "sans", loff: 0,
      crew: 0, channel: "", cmax: 12, cstay: 5, cmds: 0, solo: 0,
      hstyle: "bar", hpal: "synthwave", hpos: "bottom", hcool: 4, hidle: 0,
      sens: 1, vpal: "midnight", vside: "right", vmin: 5, apal: "midnight", aasks: 1, aplays: 1, ahold: 7,
      gpal: "midnight", gside: "right", gquiz: "top", gbingo: "stay", vspal: "midnight", vsframe: "1", vsshow: "all", gdemo: bot ? "quiz" : "1", layout: "classic", inc_voice: 0, inc_queue: 0, inc_np: 1, inc_lyrics: 1, inc_crew: 1, inc_hype: 1, inc_vote: 0, inc_alerts: 1, inc_viz: 0 };
    const KEY = bot ? "svc_bot_stage" : "svc_sfy_stage", CRK = bot ? "svc_bot_credits" : "svc_sfy_credits", EXK = bot ? "svc_bot_extra" : "svc_sfy_extra";
    try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* fresh */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* blocked */ } };
    let sid = null;
    const CRED = bot ? "token" : "streamify", Looks = bot ? BotLooks : SfyLooks;
    const lyrUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("style", st.lstyle); p.set("pal", st.lpal); p.set("pos", st.lpos); if (st.lalign !== "center") p.set("align", st.lalign); p.set("size", String(st.lsize)); if (st.lstyle === "scroll") p.set("lines", String(st.llines)); if (st.lcard) p.set("card", "1"); if (st.lfont !== "sans") p.set("font", st.lfont); if (Number(st.loff)) p.set("offset", String(st.loff)); if (!st.lbeat) p.set("beat", "0"); feel(p); return "/lyrics?" + p; };
    const feel = p => { if (String(st.sens) !== "1") p.set("sens", String(st.sens)); };
    const vizUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("scene", st.scene); p.set("pal", st.pal); if (st.cycle) p.set("cycle", String(st.cycle)); if (st.mix !== "all") p.set("mix", st.mix); if (st.order !== "list") p.set("order", st.order); if (!st.drop) p.set("drop", "0"); if (!st.text) p.set("text", "0"); if (st.clear) p.set("bg", "clear"); feel(p); return "/visualizer?" + p; };
    const petUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("pet", st.solo ? "none" : st.pet); p.set("pal", st.ppal); p.set("size", String(st.size)); if (st.name) p.set("name", st.name); if (!st.walk) p.set("walk", "0"); if (!st.talk) p.set("talk", "0"); feel(p);
      if (st.crew) { p.set("crew", "1"); if (st.channel) p.set("channel", st.channel); if (Number(st.cmax) !== 12) p.set("max", String(st.cmax)); if (Number(st.cstay) !== 5) p.set("stay", String(st.cstay)); if (st.cmds) p.set("cmds", "1"); }
      return "/pet?" + p; };
    const hypeUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); if (st.channel) p.set("channel", st.channel); p.set("style", st.hstyle); p.set("pal", st.hpal); if (st.hpos === "top") p.set("pos", "top"); if (Number(st.hcool) !== 4) p.set("cool", String(st.hcool)); if (st.hidle) p.set("idle", "hide"); return "/hype?" + p; };
    const voteUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); if (st.channel) p.set("channel", st.channel); p.set("pal", st.vpal); if (st.vside === "left") p.set("side", "left"); if (Number(st.vmin) !== 5) p.set("min", String(st.vmin)); return "/vote?" + p; };
    const crowdUrl = (kind, what) => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", what || "1"); p.set("pal", st.gpal); if (st.gside === "left") p.set("side", "left"); if (st.gbingo === "pop") p.set("bingo", "pop"); if (st.gquiz === "bottom") p.set("quiz", "bottom"); return "/crowdstage?" + p; };
    const alertUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); if (st.channel) p.set("channel", st.channel); p.set("pal", st.apal); if (!st.aasks) p.set("asks", "0"); if (!st.aplays) p.set("plays", "0"); if (Number(st.ahold) !== 7) p.set("hold", String(st.ahold)); return "/requestalerts?" + p; };
    const qOf = make => { const p = new URLSearchParams(make("x").split("?")[1] || ""); for (const k of ["demo", "streamify", "token", "channel"]) p.delete(k); return p.toString(); };
    const sceneUrl = kind => {
      const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1");
      p.set("layout", st.layout); if (st.channel) p.set("channel", st.channel);
      const inc = ["np", "lyrics", "crew", "hype", "vote", "alerts", "viz", ...(bot ? ["voice", "queue"] : [])].filter(k => st["inc_" + k]); p.set("inc", inc.join(","));
      const npq = window.SvcNpQuery && window.SvcNpQuery[bot ? "bot" : "sfy"]; if (npq) p.set("q_np", npq());
      p.set("q_lyrics", qOf(lyrUrl)); p.set("q_crew", qOf(petUrl)); p.set("q_hype", qOf(hypeUrl)); p.set("q_vote", qOf(voteUrl)); p.set("q_alerts", qOf(alertUrl)); p.set("q_viz", qOf(vizUrl)); if (bot) { p.set("q_voice", qOf(crewUrl)); p.set("q_queue", qOf(queueUrl)); }
      return "/scene?" + p;
    };
    // the music bot's own two: who's in the voice channel, and the queue
    const vc = { look: "row", size: "96", max: "12", names: "1", chat: "1", pos: "bottom", side: "left", pal: "midnight", qlook: "panel", qn: "5", qpos: "tl", qnow: "1", qpal: "midnight", qbg: "card" };
    try { Object.assign(vc, JSON.parse(localStorage.getItem("svc_bot_voice") || "{}")); } catch { /* fresh */ }
    const crewUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set("token", sid); else p.set("demo", "1"); p.set("look", vc.look); p.set("size", vc.size); p.set("max", vc.max); p.set("pal", vc.pal); if (vc.names === "0") p.set("names", "0"); if (vc.chat === "0") p.set("chat", "0"); if (vc.look === "row" && vc.pos === "top") p.set("pos", "top"); if (vc.look === "list" && vc.side === "right") p.set("side", "right"); return "/voicecrew?" + p; };
    const queueUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set("token", sid); else p.set("demo", "1"); p.set("look", vc.qlook); p.set("n", vc.qn); p.set("pos", vc.qpos); p.set("pal", vc.qpal); if (vc.qnow === "0") p.set("now", "0"); if (vc.qbg === "clear") p.set("bg", "clear"); return "/queueboard?" + p; };
    const sels = [];
    const field = (label, control) => h("div", { class: "ovp-field" }, h("label", { text: label }), control);
    const sel = (key, opts, after) => { const s = h("select"); for (const [v, t] of opts) s.append(h("option", { value: v, text: t, selected: String(st[key]) === v })); s.addEventListener("change", () => { st[key] = s.value; save(); after(); }); sels.push([key, s]); return s; };
    const box = (key, label, after) => { const i = h("input", { type: "checkbox", checked: Boolean(st[key]) }); i.addEventListener("change", () => { st[key] = i.checked ? 1 : 0; save(); after(); }); return h("label", { class: "ovp-check" }, i, " " + label); };
    const full = link => new URL(link, location.origin).href; // works for a path and for a whole address
    const others = []; // [settings, key, its menu] for the panels that keep their settings to themselves
    const makers = [];
    const linkRow = (make, obsName) => {
      makers.push(make);
      const url = h("input", { type: "password", readonly: true, class: "ovp-url", autocomplete: "off", spellcheck: "false", "aria-label": "Link" });
      const copy = h("button", { class: "ovp-btn", type: "button", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(url.value); toast("Copied. Add it to OBS as a browser source.", "ok"); } catch { url.type = "text"; url.select(); } } });
      const row = h("div", { class: "ovp-row" }, url, copy, SvcObs.button("Add to OBS", obsName, () => { if (!sid) return null; Looks.flush(); return shown(); }, toast));
      const shown = () => { const l = make("link"); return full(Looks.on() ? Looks.short(l) : l); };
      return { row, paint: () => { row.hidden = !sid; if (!sid) return; url.value = shown(); Looks.note(make("link")); } };
    };

    // the visualizer
    const vFrame = h("iframe", { class: "ovp-frame", title: "Visualizer preview", loading: "lazy" });
    const vStage = h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, vFrame);
    const vLink = linkRow(vizUrl, "Music visualizer");
    // "What's playing now" runs the preview on your real Streamify feed (music and sound levels); the demo reel uses made-up songs
    const previewKind = () => (st.live && sid ? "link" : "demo");
    const vPaint = () => { vFrame.src = vizUrl(previewKind()); vLink.paint(); };
    const sceneSel = sel("scene", SCENES, vPaint);
    const scenes = h("div", { class: "ovp-gallery", hidden: true });
    // a page can only run so many 3D scenes at once, so the gallery shows a picture of those and a live preview of the rest
    const i3 = v => { const w = WORLDS.findIndex(x => x[0] === v), REST = SCENES.slice(WORLDS.length), n = w < 0 ? REST.findIndex(x => x[0] === v) : w, DEEP_ = w < 0 ? REST : WORLDS; if (n < 0) return null; const d = h("div", { class: "ovp-pic" + (w < 0 ? "" : " ours") }); d.style.backgroundPosition = `${(n % 3) * 50}% ${Math.floor(n / 3) * 100 / (Math.ceil(DEEP_.length / 3) - 1)}%`; return d; };
    const browse = h("button", { class: "ovp-mini", type: "button", text: "Browse all scenes", onclick: () => {
      scenes.hidden = !scenes.hidden; browse.textContent = scenes.hidden ? "Browse all scenes" : "Hide the scenes";
      if (scenes.hidden || scenes.childElementCount) return;
      for (const [v, name] of SCENES) {
        const tile = h("button", { type: "button", class: "ovp-tile" + (st.scene === v ? " on" : ""), "aria-label": name, onclick: () => { st.scene = v; sceneSel.value = v; save(); for (const t of scenes.children) t.classList.toggle("on", t === tile); vPaint(); } },
          i3(v) ?? h("iframe", { src: `/visualizer?demo=1&preview=1&lite=1&scene=${v}&pal=${encodeURIComponent(st.pal)}`, loading: "lazy", tabindex: "-1", title: name }), h("span", { text: name }));
        scenes.append(tile);
      }
    } });
    const viz = h("div", { class: "panel" }, h("h3", { text: "Full-screen visualizer" }),
      h("p", { class: "ovp-note", text: "A whole-screen music visualizer, with 16 worlds from our own Arcade games and 76 more scenes, for a \"Just chatting\" or BRB scene, or a second monitor. It moves to the music you hear (Streamify sends the sound levels while it's open) and shows the song in the corner. Add it to OBS as a 1920×1080 browser source." }),
      previewSeg(), vStage, h("div", { class: "ovp-row" }, browse), scenes,
      h("div", { class: "ovp-grid" }, field("Scene", sceneSel), field("Reaction to the music", sel("sens", FEEL, () => { vPaint(); pPaint(); mPaint(); })), field("Colors", sel("pal", PALS.filter(p => p[0]), vPaint)),
        field("Change scene by itself", sel("cycle", [["0", "Never"], ["30", "Every 30 seconds"], ["60", "Every minute"], ["180", "Every 3 minutes"], ["600", "Every 10 minutes"]], () => { st.cycle = Number(st.cycle); save(); vPaint(); })),
        field("Which scenes", sel("mix", [["all", "All of them"], ["ours", "Only our game worlds"], ["deep", "Only the 3D ones"], ["flat", "Only the flat ones"]], vPaint)), field("Order", sel("order", [["list", "One after another"], ["shuffle", "Shuffled"]], vPaint)),
        box("text", "Show the song", vPaint), box("drop", "Flash on big drops, and change scene there when it changes by itself", vPaint), box("clear", "See-through background (lay it over your camera; the game worlds switch to keycaps)", vPaint)),
      vLink.row, h("p", { class: "ovp-note", text: "Opened in a normal browser window: ← and → change the scene, H hides the song, F goes full screen." }));

    // the pet
    const pFrame = h("iframe", { class: "ovp-frame", title: "Pet preview", loading: "lazy" });
    const pStage = h("div", { class: "ovp-stage ovp-pet", "data-bg": "game" }, pFrame);
    const pLink = linkRow(petUrl, "Music pet and chat crew");
    const pPaint = () => { pFrame.src = petUrl(previewKind()); pLink.paint(); };
    function previewSeg() { // a function (not a const) so the panels above can use it before this line
      const wrap = h("div", { class: "ovp-seg", role: "radiogroup", "aria-label": "Preview" });
      for (const [v, t] of [[1, "What's playing now"], [0, "Demo reel"]]) wrap.append(h("button", { type: "button", role: "radio", class: st.live === v ? "on" : "", "aria-checked": String(st.live === v), text: t, onclick: () => { st.live = v; save(); for (const b of document.querySelectorAll(".sfy-prev .ovp-seg button")) { const on = b.textContent === t; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); } vPaint(); pPaint(); } }));
      return h("div", { class: "ovp-bar sfy-prev" }, h("div", { class: "ovp-seg-wrap" }, h("span", { class: "ovp-k", text: "Preview" }), wrap), h("span", { class: "ovp-note", text: "Nothing plays in the live preview while Streamify is quiet: start a song, or flip to the demo reel." }));
    };
    const chanIn = h("input", { type: "text", maxlength: "25", value: st.channel, placeholder: "yourchannel", "aria-label": "Twitch channel name", spellcheck: "false" });
    chanIn.addEventListener("change", () => { st.channel = chanIn.value.trim().replace(/^.*twitch\.tv\//i, "").replace(/[^a-z0-9_]/gi, "").toLowerCase(); chanIn.value = st.channel; if (st.channel && !st.crew) st.crew = 1; save(); pPaint(); });
    const nameIn = h("input", { type: "text", maxlength: "20", value: st.name, placeholder: "No name tag", "aria-label": "Pet name" });
    nameIn.addEventListener("change", () => { st.name = nameIn.value.trim(); save(); pPaint(); });
    const sizeIn = h("input", { type: "range", min: "3", max: "14", step: "1", value: String(st.size), "aria-label": "Pet size" });
    sizeIn.addEventListener("change", () => { st.size = Number(sizeIn.value); save(); pPaint(); });
    const pet = h("div", { class: "panel" }, h("h3", { text: "Music pet" }),
      h("p", { class: "ovp-note", text: "A little pixel buddy for the bottom of your stream. It dances to the beat, naps when the music stops, cheers when a new song starts and gives a shout-out to whoever requested it. Add it as a browser source as wide as your scene and about 300 tall." }),
      previewSeg(), pStage, h("div", { class: "ovp-grid" }, field("Pet", sel("pet", PETS, pPaint)), field("Colors", sel("ppal", PALS.filter(p => p[0] && p[0] !== "cover"), pPaint)), field("Size", sizeIn), field("Name tag", nameIn),
        box("walk", "Walks around while it dances", pPaint), box("talk", "Speech bubbles for new songs and requests", pPaint)),
      h("h4", { class: "ovp-h", text: "Chat crew" }),
      h("p", { class: "ovp-note", text: "Your Twitch chat joins the party. Everyone who chats walks on as their own little character in their chat color, with their message popping up over their head. Twitch emotes show in their bubbles, and subs, mods and VIPs wear a badge. They dance to the beat, cheer when their request comes on and wander off after a few quiet minutes. Chat can type !jump, !dance, !wave, !hug (or !hug @name) and !color blue. Raids march a whole crowd on, and subs, gifts and bits set off confetti. It only reads your chat, it never posts." }),
      h("div", { class: "ovp-grid" }, box("crew", "Show my chat as characters", pPaint), field("Your Twitch channel name", chanIn),
        field("Most characters at once", sel("cmax", [["6", "6"], ["12", "12"], ["20", "20"], ["30", "30"]], () => { st.cmax = Number(st.cmax); save(); pPaint(); })),
        field("Leave after going quiet for", sel("cstay", [["2", "2 minutes"], ["5", "5 minutes"], ["10", "10 minutes"], ["30", "30 minutes"]], () => { st.cstay = Number(st.cstay); save(); pPaint(); })),
        box("cmds", "Show chat commands too (like !discord)", pPaint), box("solo", "Only the chat crew, no pet of my own", pPaint)),
      pLink.row);

    // the lyrics
    const lFrame = h("iframe", { class: "ovp-frame", title: "Lyrics preview", loading: "lazy" });
    const lStage = h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, lFrame);
    const lLink = linkRow(lyrUrl, "Song lyrics");
    const lPaint = () => { lFrame.src = lyrUrl(previewKind()); lLink.paint(); };
    const lStyleSel = sel("lstyle", LYRIC_STYLES, lPaint);
    const lGallery = h("div", { class: "ovp-gallery", hidden: true });
    const lBrowse = h("button", { class: "ovp-mini", type: "button", text: "Browse all styles", onclick: () => {
      lGallery.hidden = !lGallery.hidden; lBrowse.textContent = lGallery.hidden ? "Browse all styles" : "Hide the styles";
      if (lGallery.hidden || lGallery.childElementCount) return;
      for (const [v, name] of LYRIC_STYLES) {
        const tile = h("button", { type: "button", class: "ovp-tile" + (st.lstyle === v ? " on" : ""), "aria-label": name, onclick: () => { st.lstyle = v; lStyleSel.value = v; save(); for (const t of lGallery.children) t.classList.toggle("on", t === tile); lPaint(); } },
          h("iframe", { src: `/lyrics?demo=1&bg=solid&credit=0&pos=middle&size=9&style=${v}&pal=${encodeURIComponent(st.lpal === "cover" ? "midnight" : st.lpal)}&lines=3`, loading: "lazy", tabindex: "-1", title: name }), h("span", { text: name }));
        lGallery.append(tile);
      }
    } });
    const offIn = h("input", { type: "range", min: "-2000", max: "2000", step: "100", value: String(st.loff), "aria-label": "Lyrics timing" });
    const offOut = h("span", { class: "ovp-val", text: (st.loff > 0 ? "+" : "") + (st.loff / 1000).toFixed(1) + " s" });
    offIn.addEventListener("input", () => { offOut.textContent = (offIn.value > 0 ? "+" : "") + (offIn.value / 1000).toFixed(1) + " s"; });
    offIn.addEventListener("change", () => { st.loff = Number(offIn.value); save(); lPaint(); });
    const lyrics = h("div", { class: "panel" }, h("h3", { text: "Synced lyrics" }),
      h("p", { class: "ovp-note", text: "The words to whatever's playing, in time with the song. They follow pauses and skips, and fade away for instrumentals or songs without lyrics. Add it as a browser source the size of your scene." }),
      previewSeg(), lStage, h("div", { class: "ovp-row" }, lBrowse), lGallery,
      h("div", { class: "ovp-grid" }, field("Style", lStyleSel), field("Colors", sel("lpal", PALS.filter(p => p[0]), lPaint)), field("Font", sel("lfont", FONTS, lPaint)),
        field("Where", sel("lpos", [["bottom", "Bottom"], ["middle", "Middle"], ["top", "Top"]], lPaint)), field("Line up", sel("lalign", [["center", "Center"], ["left", "Left"], ["right", "Right"]], lPaint)),
        field("Text size", sel("lsize", [["4", "Small"], ["6", "Medium"], ["8", "Large"], ["11", "Huge"]], () => { st.lsize = Number(st.lsize); save(); lPaint(); })),
        field("Lines showing (scrolling list)", sel("llines", [["3", "3"], ["5", "5"], ["7", "7"]], () => { st.llines = Number(st.llines); save(); lPaint(); })),
        field("Timing (move earlier or later)", h("div", { class: "ovp-row" }, offIn, offOut)), box("lcard", "On a card", lPaint), box("lbeat", "Move with the beat", lPaint)),
      lLink.row, h("p", { class: "ovp-note", text: "Lyrics come from LRCLIB, a free, open lyrics library. Remixes and flips use the original song's words when it can find them." }));

    // the theme packs
    const packRow = h("div", { class: "pk-grid" }, ...PACKS.map(pk => {
      const sw = h("span", { class: "pk-sw" }); sw.style.background = `linear-gradient(135deg, ${pk.c[0]}, ${pk.c[1]})`;
      return h("button", { type: "button", class: "pk", onclick: () => {
        Object.assign(st, pk.st); save();
        for (const [k, s2] of sels) s2.value = String(st[k]);
        window.dispatchEvent(new CustomEvent("svc-theme", { detail: { ov: pk.ov, bot: Boolean(bot) } }));
        st.hpal = pk.st.ppal; cf.cpal2 = pk.st.pal; if (pk.cam) cf.cstyle = pk.cam; try { localStorage.setItem(KEY + "_cam", JSON.stringify(cf)); } catch { /* blocked */ } setTimeout(mPaint, 0); for (const [k, s2] of sels) s2.value = String(st[k]);
        // and everything else that has colors
        const col = pk.st.ppal; st.gpal = st.vspal = col; save(); un.upal = sc.spal = cr.cpal = ex.wpal = ex.bpal = col; crSave(); exSave(); try { localStorage.setItem(KEY + "_next", JSON.stringify(un)); localStorage.setItem(KEY + "_scan", JSON.stringify(sc)); } catch { /* blocked */ }
        if (bot) { vc.pal = vc.qpal = col; try { localStorage.setItem("svc_bot_voice", JSON.stringify(vc)); } catch { /* blocked */ } }
        for (const [set, k, s2] of others) s2.value = String(set[k]);
        setTimeout(() => { gPaint(); vsPaint(); nPaint(); cPaint(); wPaint(); bPaint(); if (bot) { kPaint(); quPaint(); } else scPaint(); }, 0);
        st.vpal = st.apal = pk.st.ppal; save(); for (const [k, s2] of sels) s2.value = String(st[k]);
        vPaint(); pPaint(); lPaint(); hPaint(); voPaint(); aPaint(); setTimeout(sPaint, 300); toast(!Looks.on() ? `${pk.name} is on. Copy your links again to use it in OBS.` : `${pk.name} is on. Overlays using your studio links are changing now.`, "ok");
      } }, sw, h("b", { text: pk.name }), h("small", { text: pk.blurb }));
    }));
    // supporter looks: everyone can try them in the previews, they show on stream while a supporter pass is active
    const proNote = h("div", { class: "notice pk-pro", hidden: true });
    const paintPro = on => {
      proNote.hidden = false; proNote.classList.toggle("on", on);
      proNote.replaceChildren(on ? h("span", { text: "✦ Supporter looks are unlocked on your stream. Thanks for supporting!" })
        : h("span", null, "✦ marks Supporter looks: the holo, chrome, aurora and gold designs, two lyric styles, two camera frames and four theme packs. Try them all in the previews; they show on stream while you have a supporter pass. ", h("a", { href: "/tip", text: "Get a pass" })));
    };
    const followOn = h("input", { type: "checkbox", checked: Looks.on() }); followOn.addEventListener("change", () => Looks.turn(followOn.checked));
    const followBox = h("div", null,
      h("label", { class: "ovp-check" }, followOn, " My links follow the studio"),
      h("p", { class: "ovp-note", text: "Add each link to OBS once. After that, anything you change here shows up on stream by itself, right away. Links you copied before December 23, 2026 don't do this yet, so copy those one more time. Turn it off if you want two of the same overlay with different looks." }));
    if (!bot && SvcObs.can) {
      const b = h("button", { class: "ovp-btn obs", type: "button", text: "Update the ones in OBS" });
      b.addEventListener("click", async () => {
        if (!sid) return toast("Link Streamify to your account first.", "error");
        if (!confirm("Swap the links of the Streamify overlays already in OBS for ones that follow the studio? They stay where they are, and take on the looks picked on this page.")) return;
        if (!Looks.on()) Looks.turn(true); b.disabled = true; await Looks.flush();
        const urls = ["/overlay", ...makers.map(m => m("link"))].map(l => location.origin + (l === "/overlay" ? `/overlay?streamify=${sid}&studio=1` : Looks.short(l)));
        const r = await SvcObs.refresh(urls); b.disabled = false; toast(r.message, r.ok ? "ok" : "error");
      });
      followBox.append(h("div", { class: "ovp-row" }, b));
    }
    window.addEventListener(Looks.EV, () => { if (el.isConnected) { followOn.checked = Looks.on(); all(); } });
    const packs = h("div", { class: "panel" }, h("h3", { text: "Theme packs" }),
      h("p", { class: "ovp-note", text: "One click styles every overlay on this page to match." }), followBox, proNote, packRow);

    // the hype meter
    const hFrame = h("iframe", { class: "ovp-frame", title: "Hype meter preview", loading: "lazy" });
    const hStage = h("div", { class: "ovp-stage ovp-pet", "data-bg": "game" }, hFrame);
    const hLink = linkRow(hypeUrl, "Hype meter");
    const hPaint = () => { hFrame.src = hypeUrl(previewKind() === "link" && st.channel ? "link" : "demo"); hLink.paint(); };
    const chan2 = h("input", { type: "text", maxlength: "25", value: st.channel, placeholder: "yourchannel", "aria-label": "Twitch channel name", spellcheck: "false" });
    chan2.addEventListener("change", () => { st.channel = chan2.value.trim().replace(/^.*twitch\.tv\//i, "").replace(/[^a-z0-9_]/gi, "").toLowerCase(); chan2.value = st.channel; chanIn.value = st.channel; save(); hPaint(); pPaint(); });
    chanIn.addEventListener("change", () => { chan2.value = st.channel; hPaint(); });
    const hype = h("div", { class: "panel" }, h("h3", { text: "Hype meter" }),
      h("p", { class: "ovp-note", text: "A meter that fills as your chat gets louder and the music hits harder. New voices, emotes and \"LETS GO\" push it up, bits, subs and raids push it way up, the bass keeps it warm, and it cools off when things go quiet. Five levels, and confetti when it maxes out." }),
      hStage,
      h("div", { class: "ovp-grid" }, field("Your Twitch channel name", chan2), field("Style", sel("hstyle", [["bar", "Big bar"], ["slim", "Slim bar"], ["ring", "Ring"]], hPaint)),
        field("Colors", sel("hpal", PALS.filter(p => p[0] && p[0] !== "cover"), hPaint)), field("Where", sel("hpos", [["bottom", "Bottom"], ["top", "Top"]], hPaint)),
        field("Cools off", sel("hcool", [["2", "Slowly"], ["4", "Normally"], ["7", "Quickly"]], () => { st.hcool = Number(st.hcool); save(); hPaint(); })),
        box("hidle", "Hide it when chat's quiet", hPaint)),
      hLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source as wide as you like and about 150 tall (250 by 300 for the ring). It reads your chat, it never posts." }));

    // song votes
    const voFrame = h("iframe", { class: "ovp-frame", title: "Song vote preview", loading: "lazy" });
    const voLink = linkRow(voteUrl, "Rate this song");
    const voPaint = () => { voFrame.src = voteUrl("demo"); voLink.paint(); };
    const vote = h("div", { class: "panel" }, h("h3", { text: "Rate this song" }),
      h("p", { class: "ovp-note", text: "Chat rates each song as it plays by typing 1 to 5 (or +1 and -1). One vote each, the latest counts. The stars fill as votes land, and once enough people vote chat gets a verdict, from \"Chat loves this one\" to \"Chat wants a skip\". Uses your Twitch channel name from the chat crew." }),
      h("div", { class: "ovp-stage ovp-pet", "data-bg": "game" }, voFrame),
      h("div", { class: "ovp-grid" }, field("Colors", sel("vpal", PALS.filter(p => p[0] && p[0] !== "cover"), voPaint)), field("Side", sel("vside", [["right", "Right"], ["left", "Left"]], voPaint)),
        field("Votes before the verdict", sel("vmin", [["3", "3"], ["5", "5"], ["10", "10"], ["20", "20"]], () => { st.vmin = Number(st.vmin); save(); voPaint(); }))),
      voLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source about 400 wide and 260 tall." }));

    // the Crowd stage: the app's music quiz, walk-ups and boss fights
    const gFrame = h("iframe", { class: "ovp-frame", title: "Crowd stage preview", loading: "lazy" });
    const gStage = h("div", { class: "ovp-stage sc-stage", "data-bg": "game" }, gFrame);
    const gLink = linkRow(crowdUrl, "Crowd stage");
    const fitCrowd = () => { const w = gStage.clientWidth || 800, k = w / 1920; Object.assign(gFrame.style, { width: "1920px", height: "1080px", transform: `scale(${k})`, transformOrigin: "0 0" }); gStage.style.height = Math.round(1080 * k) + "px"; };
    if (window.ResizeObserver) new ResizeObserver(fitCrowd).observe(gStage);
    const gPaint = () => { gFrame.src = crowdUrl("demo", st.gdemo); gLink.paint(); fitCrowd(); };
    const crowd = h("div", { class: "panel" }, h("h3", { text: "Crowd stage" }),
      h("p", { class: "ovp-note", text: bot ? "The bot's crowd games on your stream: name that tune with letter boxes and a scoreboard, boss fights, votes on what plays next, the station bracket, pass the aux, karaoke and bingo, plus walk-ups when someone joins the voice channel. Start one with /together crowdgames or in the Games tab of the music player. Viewers can play from your Twitch chat if your channel is linked. It's empty until a game starts, so it can stay in your scene." : "The show from Streamify's Crowd page, on your stream: name that tune with letter boxes and a scoreboard, walk-ups for your regulars, boss fights where every chat message is a hit, chat voting on the next song, and stream bingo. It's empty until something happens, so it can stay in your scene. Needs Streamify 1.3 or newer on Windows, signed in." }),
      gStage,
      h("div", { class: "ovp-grid" }, field("Preview", sel("gdemo", [["1", "A bit of everything"], ["quiz", "Name that tune"], ["walk", "Walk-ups"], ["boss", "Boss fight"], ["vote", "Next song vote"], ["bingo", "Stream bingo"], ["aux", "Pass the aux"], ["bracket", "Song bracket"], ["karaoke", "Karaoke"], ["bets", "Hit or miss"], ["note", "Dedications and the theme"]].filter(x => !bot || ["quiz", "walk", "boss", "vote", "bingo", "aux", "bracket", "karaoke"].includes(x[0])), gPaint)), field("Colors", sel("gpal", PALS.filter(p => p[0] && p[0] !== "cover"), gPaint)),
        field("Boss on the (votes and bingo go on the other side)", sel("gside", [["right", "Right"], ["left", "Left"]], gPaint)), field("Quiz at the", sel("gquiz", [["top", "Top"], ["bottom", "Bottom"]], gPaint)),
        field("Bingo board", sel("gbingo", [["stay", "Always up during a game"], ["pop", "Only when something happens"]], gPaint))),
      gLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));

    // request alerts
    const aFrame = h("iframe", { class: "ovp-frame", title: "Request alerts preview", loading: "lazy" });
    const aLink = linkRow(alertUrl, "Song request alerts");
    const aPaint = () => { aFrame.src = alertUrl("demo"); aLink.paint(); };
    const alerts = h("div", { class: "panel" }, h("h3", { text: "Request alerts" }),
      h("p", { class: "ovp-note", text: "A pop-up at the top whenever someone asks for a song with !sr, and a big card with the cover when a requested song comes on, saying who it's for. Uses your Twitch channel name from the chat crew for the pop-ups." }),
      h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, aFrame),
      h("div", { class: "ovp-grid" }, field("Colors", sel("apal", PALS.filter(p => p[0] && p[0] !== "cover"), aPaint)),
        field("Big card stays for", sel("ahold", [["4", "4 seconds"], ["7", "7 seconds"], ["12", "12 seconds"]], () => { st.ahold = Number(st.ahold); save(); aPaint(); })),
        box("aasks", "Pop up when someone requests", aPaint), box("aplays", "Big card when a request plays", aPaint)),
      aLink.row);

    // everything in one link
    const sFrame = h("iframe", { class: "ovp-frame", title: "Music scene preview", loading: "lazy" });
    const sStage = h("div", { class: "ovp-stage sc-stage", "data-bg": "game" }, sFrame);
    const sLink = linkRow(sceneUrl, "Music scene");
    const sPaint = () => { sFrame.src = sceneUrl("demo"); sLink.paint(); fitScene(); };
    const fitScene = () => { const w = sStage.clientWidth || 800, k = w / 1920; sFrame.style.width = "1920px"; sFrame.style.height = "1080px"; sFrame.style.transform = `scale(${k})`; sFrame.style.transformOrigin = "0 0"; sStage.style.height = Math.round(1080 * k) + "px"; };
    if (window.ResizeObserver) new ResizeObserver(fitScene).observe(sStage);
    const scene = h("div", { class: "panel sc-panel" }, h("h3", { text: "Your whole music scene in one link" }),
      h("p", { class: "ovp-note", text: "Everything below, laid out together in a single browser source the size of your scene. Pick a layout and what's in it. It uses the looks you've set for each piece, and updates as you change them." }),
      sStage,
      h("div", { class: "ovp-grid" }, field("Layout", sel("layout", [["classic", "Classic (card top left, lyrics bottom)"], ["karaoke", "Karaoke (big lyrics in the middle)"], ["stage", "Stage (visualizer behind everything)"], ["corner", "Corner (card bottom right)"]], sPaint)),
        box("inc_np", "Now playing card", sPaint), box("inc_lyrics", "Lyrics", sPaint), box("inc_crew", "Pet and chat crew", sPaint), box("inc_hype", "Hype meter", sPaint),
        box("inc_vote", "Rate this song", sPaint), box("inc_alerts", "Request alerts", sPaint), box("inc_viz", "Visualizer", sPaint), ...(bot ? [box("inc_voice", "Voice crew", sPaint), box("inc_queue", "Queue board", sPaint)] : [])),
      sLink.row);

    // end-of-stream credits: they roll the songs this stream actually played
    const cr = { title: "Tonight's soundtrack", thanks: "Thanks for hanging out", speed: 55, cpal: "midnight", cclear: 0 };
    try { Object.assign(cr, JSON.parse(localStorage.getItem(CRK) || localStorage.getItem("svc_sfy_credits") || "{}")); } catch { /* fresh */ }
    const crSave = () => { try { localStorage.setItem(CRK, JSON.stringify(cr)); } catch { /* blocked */ } };
    const credUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("pal", cr.cpal); if (cr.title !== "Tonight's soundtrack") p.set("title", cr.title); if (cr.thanks !== "Thanks for hanging out") p.set("thanks", cr.thanks); if (Number(cr.speed) !== 55) p.set("speed", String(cr.speed)); if (cr.cclear) p.set("bg", "clear"); return "/credits?" + p; };
    const cFrame = h("iframe", { class: "ovp-frame", title: "Credits preview", loading: "lazy" });
    const cStage = h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, cFrame);
    const cLink = linkRow(credUrl, "Stream credits");
    const cPaint = () => { cFrame.src = credUrl(previewKind()); cLink.paint(); };
    const crText = (key, ph) => { const i = h("input", { type: "text", maxlength: key === "title" ? "60" : "80", value: cr[key], placeholder: ph, "aria-label": ph }); i.addEventListener("change", () => { cr[key] = i.value.trim() || ph; i.value = cr[key]; crSave(); cPaint(); }); return i; };
    const crSel = (key, opts) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(cr[key]) === v })); s2.addEventListener("change", () => { cr[key] = s2.value; crSave(); cPaint(); }); others.push([cr, key, s2]); return s2; };
    const crClear = h("input", { type: "checkbox", checked: Boolean(cr.cclear) }); crClear.addEventListener("change", () => { cr.cclear = crClear.checked ? 1 : 0; crSave(); cPaint(); });
    const credits = h("div", { class: "panel" }, h("h3", { text: "End-of-stream credits" }),
      h("p", { class: "ovp-note", text: "For your outro scene: every song from this stream rolls past like movie credits, with the covers and who requested them, how many songs and requests there were, the top requesters and artists, and a thank-you at the end. It loops and picks up new songs each time round." }),
      previewSeg(), cStage,
      h("div", { class: "ovp-grid" }, field("Title", crText("title", "Tonight's soundtrack")), field("Thank-you line", crText("thanks", "Thanks for hanging out")),
        field("Colors", crSel("cpal", PALS.filter(p => p[0] && p[0] !== "cover"))), field("Speed", crSel("speed", [["30", "Slow"], ["55", "Normal"], ["90", "Fast"]])),
        h("label", { class: "ovp-check" }, crClear, " See-through background")),
      cLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene. A \"stream\" is every song with no gap of more than an hour and a half." }));

    // the camera frame
    const cf = { cshape: "round", cstyle: "glow", cpal2: "cover", cthick: 8, cradius: 28 };
    try { Object.assign(cf, JSON.parse(localStorage.getItem(KEY + "_cam") || "{}")); } catch { /* fresh */ }
    const camUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("shape", cf.cshape); p.set("style", cf.cstyle); p.set("pal", cf.cpal2); if (Number(cf.cthick) !== 8) p.set("thick", String(cf.cthick)); if (cf.cshape === "round" && Number(cf.cradius) !== 28) p.set("radius", String(cf.cradius)); feel(p); return "/camframe?" + p; };
    const mFrame = h("iframe", { class: "ovp-frame", title: "Camera frame preview", loading: "lazy" });
    const mStage = h("div", { class: "ovp-stage cf-stage", "data-bg": "game" }, mFrame);
    const mLink = linkRow(camUrl, "Camera frame");
    const mPaint = () => { mFrame.src = camUrl(previewKind()); mLink.paint(); };
    const cfSel = (key, opts) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(cf[key]) === v })); s2.addEventListener("change", () => { cf[key] = s2.value; try { localStorage.setItem(KEY + "_cam", JSON.stringify(cf)); } catch { /* blocked */ } mPaint(); }); return s2; };
    const cam = h("div", { class: "panel" }, h("h3", { text: "Camera frame" }),
      h("p", { class: "ovp-note", text: "A border for your webcam that moves to the music: it swells and glows with the bass and can take its colors from each song's cover. Add it as a browser source the same size as your camera and put it on top." }),
      previewSeg(), mStage,
      h("div", { class: "ovp-grid" }, field("Style", cfSel("cstyle", [["glow", "Glow"], ["eq", "Equalizer around the edge"], ["neon", "Spinning neon"], ["rainbow", "Rainbow"], ["rings", "Rings on the beat"], ["plasma", "✦ Plasma (Supporter)"], ["orbit", "✦ Orbiting sparks (Supporter)"]])),
        field("Shape", cfSel("cshape", [["round", "Rounded"], ["rect", "Square corners"], ["circle", "Circle"], ["hex", "Hexagon"]])),
        field("Colors", cfSel("cpal2", PALS.filter(p => p[0]))), field("Thickness", cfSel("cthick", [["4", "Thin"], ["8", "Normal"], ["14", "Thick"], ["22", "Chunky"]])),
        field("Corner roundness", cfSel("cradius", [["12", "A little"], ["28", "Normal"], ["60", "Very round"]]))),
      mLink.row);

    // up next
    const un = { ulead: "15", upos: "br", upal: "midnight" };
    try { Object.assign(un, JSON.parse(localStorage.getItem(KEY + "_next") || "{}")); } catch { /* fresh */ }
    const nextUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("lead", un.ulead); p.set("pos", un.upos); p.set("pal", un.upal); return "/upnext?" + p; };
    const nFrame = h("iframe", { class: "ovp-frame", title: "Up next preview", loading: "lazy" });
    const nStage = h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, nFrame);
    const nLink = linkRow(nextUrl, "Up next");
    const nPaint = () => { nFrame.src = nextUrl(previewKind()); nLink.paint(); };
    const unSel = (key, opts) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(un[key]) === v })); s2.addEventListener("change", () => { un[key] = s2.value; try { localStorage.setItem(KEY + "_next", JSON.stringify(un)); } catch { /* blocked */ } nPaint(); }); others.push([un, key, s2]); return s2; };
    const upnext = h("div", { class: "panel" }, h("h3", { text: "Up next" }),
      h("p", { class: "ovp-note", text: "In the last seconds of each song, a card slides in with what's coming next and counts down to it. It only shows when something's waiting in the queue. The demo uses 20-second songs so you don't have to wait." }),
      previewSeg(), nStage,
      h("div", { class: "ovp-grid" }, field("Show it for the last", unSel("ulead", [["10", "10 seconds"], ["15", "15 seconds"], ["30", "30 seconds"]])),
        field("Where", unSel("upos", [["br", "Bottom right"], ["bl", "Bottom left"], ["bc", "Bottom middle"], ["tr", "Top right"], ["tl", "Top left"], ["tc", "Top middle"]])),
        field("Colors", unSel("upal", PALS.filter(p => p[0] && p[0] !== "cover")))),
      nLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));

    // the game card, fed by Lucado Booster
    const gc = { gstyle: "card", gcolor: "4da3ff", ghide: "" }; let gcKey = null;
    try { Object.assign(gc, JSON.parse(localStorage.getItem(KEY + "_gamecard") || "{}")); } catch { /* fresh */ }
    const gcUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set("k", gcKey); else p.set("demo", "1"); if (gc.gstyle === "bar") p.set("style", "bar"); if (gc.gcolor !== "4da3ff") p.set("color", gc.gcolor); if (gc.ghide) p.set("hide", gc.ghide); return "/gamecard?" + p; };
    const gcFrame = h("iframe", { class: "ovp-frame", title: "Game card preview", loading: "lazy" }), gcLink = h("input", { type: "password", readonly: true, class: "ovp-url", autocomplete: "off", spellcheck: "false", "aria-label": "Link" });
    const gcRow = h("div", { class: "ovp-row", hidden: true }, gcLink, h("button", { class: "ovp-btn", type: "button", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(gcLink.value); toast("Copied. Add it to OBS as a browser source.", "ok"); } catch { gcLink.type = "text"; gcLink.select(); } } }), SvcObs.button("Add to OBS", "Game card", () => (gcKey ? full(gcUrl("link")) : null), toast));
    const gcAsk = h("p", { class: "ovp-note" }, "It needs ", h("a", { href: "/booster", text: "Lucado Booster" }), " 1.5 on your PC. Open its Game Junkies page, sign in, and your link shows up here.");
    const gcPaint = () => { gcFrame.src = gcUrl("demo"); gcRow.hidden = !gcKey; gcAsk.hidden = Boolean(gcKey); if (gcKey) gcLink.value = full(gcUrl("link")); };
    const gcKeep = () => { try { localStorage.setItem(KEY + "_gamecard", JSON.stringify(gc)); } catch { /* blocked */ } gcPaint(); };
    const gcSel = (key, opts) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(gc[key]) === v })); s2.addEventListener("change", () => { gc[key] = s2.value; gcKeep(); }); return s2; };
    const gcColor = h("input", { type: "color", value: "#" + gc.gcolor }); gcColor.addEventListener("change", () => { gc.gcolor = gcColor.value.slice(1); gcKeep(); });
    const gamecard = bot ? null : h("div", { class: "panel" }, h("h3", { text: "Game card" }),
      h("p", { class: "ovp-note", text: "The game you're in, how long you've been playing, your FPS and how warm your graphics card is, straight from your PC. Between games it shows what's in your PC." }),
      h("div", { class: "ovp-stage ovp-strip", "data-bg": "game" }, gcFrame),
      h("div", { class: "ovp-grid" }, field("Size", gcSel("gstyle", [["card", "Card with the game's art"], ["bar", "Slim bar"]])), field("Leave out", gcSel("ghide", [["", "Nothing"], ["temp", "The temperature"], ["fps,temp", "FPS and temperature"], ["specs", "My PC's parts"]])), field("Color", gcColor)),
      gcRow, gcAsk, h("p", { class: "ovp-note", text: "Make the browser source 800 by 220, or 800 by 110 for the slim bar." }));
    gcPaint(); if (!bot) api("/api/streamify/gamecard", {}).then(r => { gcKey = r.key; gcPaint(); }).catch(() => { /* the preview still works */ });

    // the Hometown card: how you're doing on the island
    const tc = { show: "", color: "ffd23f" }; let tcKey = null; try { Object.assign(tc, JSON.parse(localStorage.getItem(KEY + "_towncard") || "{}")); } catch { /* fresh */ }
    const tcUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set("k", tcKey); else p.set("demo", "1"); if (tc.show) p.set(tc.show, "1"); if (tc.color !== "ffd23f") p.set("color", tc.color); return "/towncard?" + p; };
    const tcFrame = h("iframe", { class: "ovp-frame", title: "Hometown card preview", loading: "lazy" }), tcLink = h("input", { type: "password", readonly: true, class: "ovp-url", autocomplete: "off", spellcheck: "false", "aria-label": "Link" });
    const tcRow = h("div", { class: "ovp-row", hidden: true }, tcLink, h("button", { class: "ovp-btn", type: "button", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(tcLink.value); toast("Copied. Add it to OBS as a browser source.", "ok"); } catch { tcLink.type = "text"; tcLink.select(); } } }), SvcObs.button("Add to OBS", "Hometown card", () => (tcKey ? full(tcUrl("link")) : null), toast));
    const tcPaint = () => { tcFrame.src = tcUrl("demo"); tcRow.hidden = !tcKey; if (tcKey) tcLink.value = full(tcUrl("link")); }, tcKeep = () => { try { localStorage.setItem(KEY + "_towncard", JSON.stringify(tc)); } catch { /* blocked */ } tcPaint(); };
    const tcShow = h("select"); for (const [v, t] of [["", "The card while I'm on the island"], ["away", "The card all the time"], ["pops", "Just the big moments"]]) tcShow.append(h("option", { value: v, text: t, selected: tc.show === v })); tcShow.addEventListener("change", () => { tc.show = tcShow.value; tcKeep(); });
    const tcColor = h("input", { type: "color", value: "#" + tc.color }); tcColor.addEventListener("change", () => { tc.color = tcColor.value.slice(1); tcKeep(); });
    const towncard = bot ? null : h("div", { class: "panel" }, h("h3", { text: "Hometown card" }),
      h("p", { class: "ovp-note" }, "Your level on the ", h("a", { href: "/town", text: "Hometown" }), " island, how many are left in your storm run, and a big moment when you win one, bring down a giant or finish a planet."),
      h("div", { class: "ovp-stage ovp-strip", "data-bg": "game" }, tcFrame), h("div", { class: "ovp-grid" }, field("Show", tcShow), field("Color", tcColor)), tcRow, h("p", { class: "ovp-note", text: "Make the browser source 800 by 200." }));
    tcPaint(); if (!bot) api("/api/streamify/towncard", {}).then(r => { tcKey = r.key; tcPaint(); }).catch(() => { /* the preview still works */ });

    // ----- games chat plays, break screens and chat boxes. They only need a channel name, so their links work without the app -----
    const cg = { g: "race", auto: "8", goal: "200", land: "", words: "", mode: "starting", scene: "", min: "5", title: "", sub: "", foot: "", lay: "left", bchat: 1, look: "tags", n: "7", fade: "0", size: "1", side: "left" };
    try { Object.assign(cg, JSON.parse(localStorage.getItem(KEY + "_games") || "{}")); } catch { /* fresh */ }
    const cgKeep = () => { try { localStorage.setItem(KEY + "_games", JSON.stringify(cg)); } catch { /* blocked */ } };
    const openRow = (make, obsName, need = true) => {
      const url = h("input", { type: "text", readonly: true, class: "ovp-url", "aria-label": "Link", spellcheck: "false" }), ok = () => !need || Boolean(st.channel), ask = h("p", { class: "ovp-note", text: "Type your Twitch channel name above to get the link." });
      const copy = h("button", { class: "ovp-btn", type: "button", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(url.value); toast("Copied. Add it to OBS as a browser source.", "ok"); } catch { url.select(); } } });
      const row = h("div", { class: "ovp-row" }, url, copy, SvcObs.button("Add to OBS", obsName, () => (ok() ? full(make("link")) : null), toast));
      return { row: h("div", null, row, ask), paint: () => { row.hidden = !ok(); ask.hidden = ok(); url.value = full(make("link")); } };
    };
    const cgSel = (key, opts, after) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(cg[key]) === v })); s2.addEventListener("change", () => { cg[key] = s2.value; cgKeep(); after(); }); others.push([cg, key, s2]); return s2; };
    const cgText = (key, ph, max, after) => { const i = h("input", { type: "text", maxlength: String(max), value: cg[key], placeholder: ph, "aria-label": ph }); i.addEventListener("change", () => { cg[key] = i.value.trim(); cgKeep(); after(); }); return i; };
    const chans = [], chanBox = () => { const i = h("input", { type: "text", maxlength: "25", value: st.channel, placeholder: "yourchannel", "aria-label": "Twitch channel name", spellcheck: "false" }); i.addEventListener("change", () => { st.channel = i.value.trim().replace(/^.*twitch\.tv\//i, "").replace(/[^a-z0-9_]/gi, "").toLowerCase(); chanIn.value = st.channel; chanIn.dispatchEvent(new Event("change")); }); chans.push(i); return i; };
    const LANDS = [["", "Follow the season"], ["0", "Snow"], ["1", "Mushroom woods"], ["2", "Lava"], ["3", "Crystal caves"], ["4", "Neon"]];
    const GAMES = { race: ["Chat Grand Prix", "Viewers type !race and drop onto the grid with their name over a kart of their own. Every message pushes them along and !boost makes them fly. Mods can start one with !startrace. Between races it's empty."], raid: ["Raid boss", "Everyone who chats is a hero with a weapon. Each message is a hit, subs and bits hit hard, and the boss hits back. Beat it and the next one drops in."], tower: ["Block tower", "Every message drops a block with that viewer's name on it. Chat adds left or right to keep it from tipping over. It remembers your record."], pile: ["Chip pile", "Every message tosses a poker chip on the table, and bits and subs throw in gold ones. Fill the table and it all goes flying. The chips aren't worth anything, it's just for show."], globe: ["Snow globe", "Chat shakes it. Emotes float around inside, and a sub or a cheer puts that viewer's name on the plate."] };
    const cgUrl = kind => { const p = new URLSearchParams({ g: cg.g }); if (kind === "demo") p.set("demo", "1"); else p.set("channel", st.channel || ""); if (cg.g === "race") p.set("auto", cg.auto); if (cg.g === "pile" && kind !== "demo") p.set("goal", cg.goal); if (["raid", "globe"].includes(cg.g) && cg.land) p.set("land", cg.land); if (cg.g === "globe" && cg.words) p.set("words", cg.words); return "/chatgame?" + p; };
    const cgFrame = h("iframe", { class: "ovp-frame", title: "Chat game preview", loading: "lazy" }), cgLink = openRow(cgUrl, "Chat game"), cgInfo = h("p", { class: "ovp-note" });
    const cgAuto = field("A race opens by itself", cgSel("auto", [["0", "Never, only when a mod says so"], ["4", "Every 4 minutes"], ["8", "Every 8 minutes"], ["15", "Every 15 minutes"], ["30", "Every 30 minutes"]], () => cgLink.paint())), cgGoal = field("Chips to fill it", cgSel("goal", [["100", "100"], ["200", "200"], ["400", "400"], ["600", "600"]], () => cgLink.paint())), cgLand = field("Where", cgSel("land", LANDS, () => cgPaint())), cgWords = field("Words on the plate", cgText("words", "Happy holidays, chat", 32, () => cgPaint()));
    const cgPaint = () => { cgInfo.textContent = GAMES[cg.g][1]; cgAuto.hidden = cg.g !== "race"; cgGoal.hidden = cg.g !== "pile"; cgLand.hidden = !["raid", "globe"].includes(cg.g); cgWords.hidden = cg.g !== "globe"; cgFrame.src = cgUrl("demo"); cgLink.paint(); };
    const chatgames = h("div", { class: "panel" }, h("h3", { text: "Games your chat plays" }), h("p", { class: "ovp-note", text: "Real 3D games on your stream, played from Twitch chat, with the karts, heroes and monsters from our Arcade. They read your chat and never post in it." }),
      h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, cgFrame), cgInfo,
      h("div", { class: "ovp-grid" }, field("Game", cgSel("g", Object.entries(GAMES).map(([id, v]) => [id, v[0]]), () => cgPaint())), field("Your Twitch channel name", chanBox()), cgAuto, cgGoal, cgLand, cgWords),
      cgLink.row, h("p", { class: "ovp-note", text: "The background is see-through. Make the browser source the size of your scene, or 1920 by 500 for a race along the bottom." }));

    const WORLD = [["", "Pick one for me"], ...WORLDS], MODES = { starting: ["Starting soon", "Grab a drink and find a good seat"], brb: ["Be right back", "Don't touch the controller"], ending: ["Thanks for watching", "See you next time"] };
    const brUrl = kind => { const p = new URLSearchParams({ mode: cg.mode }); if (kind === "demo") p.set("demo", "1"); else { if (cg.bchat && st.channel) p.set("channel", st.channel); if (sid) p.set(CRED, sid); } if (!cg.bchat) p.set("chat", "0"); if (cg.scene) p.set("scene", cg.scene); if (cg.mode !== "ending") p.set("min", cg.min); for (const k of ["title", "sub", "foot"]) if (cg[k]) p.set(k, cg[k]); if (cg.lay === "mid") p.set("layout", "mid"); return "/breakroom?" + p; };
    const brFrame = h("iframe", { class: "ovp-frame", title: "Break room preview", loading: "lazy" }), brLink = openRow(brUrl, "Break room", false), brStage = h("div", { class: "ovp-stage ovp-wide" }, brFrame), brTitle = cgText("title", "", 60, () => brPaint()), brSub = cgText("sub", "", 120, () => brPaint()), brMin = field("Countdown", cgSel("min", [["0", "None"], ["1", "1 minute"], ["3", "3 minutes"], ["5", "5 minutes"], ["10", "10 minutes"], ["15", "15 minutes"], ["30", "30 minutes"]], () => brPaint()));
    const brPaint = () => { [brTitle.placeholder, brSub.placeholder] = MODES[cg.mode]; brMin.hidden = cg.mode === "ending"; brFrame.src = brUrl("demo"); brLink.paint(); };
    const brChat = h("input", { type: "checkbox", checked: Boolean(cg.bchat) }); brChat.addEventListener("change", () => { cg.bchat = brChat.checked ? 1 : 0; cgKeep(); brPaint(); });
    const breaks = h("div", { class: "panel" }, h("h3", { text: "Break room" }), h("p", { class: "ovp-note", text: "Starting soon, be right back and thanks for watching, set in one of 16 worlds from our games. The countdown starts over each time you switch to the scene, chat shows on the right, and the goodbye screen rolls the names of everyone who's talking." }),
      brStage, h("div", { class: "ovp-grid" }, field("Screen", cgSel("mode", Object.entries(MODES).map(([id, v]) => [id, v[0]]), () => brPaint())), field("World", cgSel("scene", WORLD, () => brPaint())), brMin, field("Layout", cgSel("lay", [["left", "Words on the left"], ["mid", "Words in the middle"]], () => brPaint())), field("Your Twitch channel name", chanBox()), field("Title", brTitle), field("Second line", brSub), field("Along the bottom", cgText("foot", "Your socials, or what's on tonight", 160, () => brPaint())), h("label", { class: "ovp-check" }, brChat, " Show chat")),
      brLink.row, h("p", { class: "ovp-note", text: "Make the browser source the size of your scene and tick \"Refresh browser when scene becomes active\" in OBS so the countdown starts fresh. Linked to your music, the world moves to it." }));

    const ctUrl = kind => { const p = new URLSearchParams({ look: cg.look }); if (kind === "demo") p.set("demo", "1"); else p.set("channel", st.channel || ""); if (cg.n !== "7") p.set("n", cg.n); if (cg.fade !== "0") p.set("fade", cg.fade); if (cg.size !== "1") p.set("size", cg.size); if (cg.side === "right") p.set("side", "right"); return "/chattags?" + p; };
    const ctFrame = h("iframe", { class: "ovp-frame", title: "Chat box preview", loading: "lazy" }), ctLink = openRow(ctUrl, "Chat box"), ctPaint = () => { ctFrame.src = ctUrl("demo"); ctLink.paint(); };
    const chatbox = h("div", { class: "panel" }, h("h3", { text: "Chat box" }), h("p", { class: "ovp-note", text: "Your chat as swinging price tags, keycaps that get pressed, arcade tickets or the pit wall's message board. Emotes show, first-time chatters get a badge, and deleted messages disappear here too." }),
      h("div", { class: "ovp-stage ovp-chat", "data-bg": "game" }, ctFrame), h("div", { class: "ovp-grid" }, field("Look", cgSel("look", [["tags", "Price tags"], ["keys", "Keycaps"], ["tickets", "Arcade tickets"], ["pit", "Pit wall"]], ctPaint)), field("Your Twitch channel name", chanBox()), field("Messages at once", cgSel("n", [["4", "4"], ["7", "7"], ["10", "10"], ["15", "15"]], ctPaint)), field("They stay for", cgSel("fade", [["0", "Until they're pushed off"], ["15", "15 seconds"], ["30", "30 seconds"], ["60", "A minute"]], ctPaint)), field("Text size", cgSel("size", [["0.8", "Small"], ["1", "Normal"], ["1.3", "Big"], ["1.7", "Huge"]], ctPaint)), field("Side", cgSel("side", [["left", "Left"], ["right", "Right"]], ctPaint))),
      ctLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source about 480 wide and 700 tall." }));
    chanIn.addEventListener("change", () => { for (const i of chans) i.value = st.channel; cgLink.paint(); brLink.paint(); ctLink.paint(); });
    cgPaint(); brPaint(); ctPaint();

    // the code that opens the request page
    const sc = { spos: "br", spal: "midnight", severy: "0", swords: "1" };
    try { Object.assign(sc, JSON.parse(localStorage.getItem(KEY + "_scan") || "{}")); } catch { /* fresh */ }
    const scanUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("pos", sc.spos); p.set("pal", sc.spal); if (sc.severy === "games") p.set("games", "1"); else if (sc.severy !== "0" && kind === "link") p.set("every", sc.severy); if (sc.swords === "0") p.set("words", "0"); return "/scan?" + p; };
    const scFrame = h("iframe", { class: "ovp-frame", title: "Scan to join preview", loading: "lazy" }), scLink = linkRow(scanUrl, "Scan to join"), scPaint = () => { scFrame.src = scanUrl("demo"); scLink.paint(); };
    const scSel = (key, opts) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(sc[key]) === v })); s2.addEventListener("change", () => { sc[key] = s2.value; try { localStorage.setItem(KEY + "_scan", JSON.stringify(sc)); } catch { /* blocked */ } scPaint(); }); others.push([sc, key, s2]); return s2; };
    const scan = bot ? null : h("div", { class: "panel" }, h("h3", { text: "Scan to join" }),
      h("p", { class: "ovp-note", text: "A code viewers scan to open your request page, where they pick songs, vote and play along. The words change with what's going on. Turn on your request page first." }),
      h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, scFrame),
      h("div", { class: "ovp-grid" }, field("When it shows", scSel("severy", [["0", "Always"], ["5", "Every 5 minutes, and during games"], ["10", "Every 10 minutes, and during games"], ["games", "Only during votes and games"]])),
        field("Where", scSel("spos", [["br", "Bottom right"], ["bl", "Bottom left"], ["tr", "Top right"], ["tl", "Top left"]])), field("Words", scSel("swords", [["1", "Show them"], ["0", "Only the code"]])), field("Colors", scSel("spal", PALS.filter(p => p[0] && p[0] !== "cover")))),
      scLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));

    // the album art wall and the top requesters board, built from this stream's songs
    const ex = { wcols: "8", wnp: 1, wpal: "midnight", bn: "5", bpos: "tl", bpal: "midnight" };
    try { Object.assign(ex, JSON.parse(localStorage.getItem(EXK) || localStorage.getItem("svc_sfy_extra") || "{}")); } catch { /* fresh */ }
    const exSave = () => { try { localStorage.setItem(EXK, JSON.stringify(ex)); } catch { /* blocked */ } };
    const exSel = (key, opts, after) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(ex[key]) === v })); s2.addEventListener("change", () => { ex[key] = s2.value; exSave(); after(); }); others.push([ex, key, s2]); return s2; };
    const wallUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("cols", ex.wcols); p.set("pal", ex.wpal); if (!Number(ex.wnp)) p.set("np", "0"); return "/wall?" + p; };
    const boardUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("n", ex.bn); p.set("pos", ex.bpos); p.set("pal", ex.bpal); return "/board?" + p; };
    const wFrame = h("iframe", { class: "ovp-frame", title: "Album art wall preview", loading: "lazy" }), wLink = linkRow(wallUrl, "Album art wall");
    const bFrame = h("iframe", { class: "ovp-frame", title: "Top requesters preview", loading: "lazy" }), bLink = linkRow(boardUrl, "Top requesters");
    const wPaint = () => { wFrame.src = wallUrl(previewKind()); wLink.paint(); }, bPaint = () => { bFrame.src = boardUrl(previewKind()); bLink.paint(); };
    const palOpts = PALS.filter(p => p[0] && p[0] !== "cover");
    const wall = h("div", { class: "panel" }, h("h3", { text: "Album art wall" }),
      h("p", { class: "ovp-note", text: "The covers of everything you've played this stream fill the screen, a tile flipping to a new cover every few seconds and the song that's on lit up, with a now-playing card in the middle. Made for BRB and starting-soon scenes." }),
      previewSeg(), h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, wFrame),
      h("div", { class: "ovp-grid" }, field("Covers across", exSel("wcols", [["5", "5 (big)"], ["8", "8"], ["11", "11 (small)"]], wPaint)), field("Colors", exSel("wpal", palOpts, wPaint)),
        field("Now playing card in the middle", exSel("wnp", [["1", "Show it"], ["0", "Just the covers"]], wPaint))),
      wLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));
    const board = h("div", { class: "panel" }, h("h3", { text: "Top requesters" }),
      h("p", { class: "ovp-note", text: "A live leaderboard of who's asked for the most songs this stream, rows sliding into place as it changes. A nice nudge for chat to keep requesting." }),
      previewSeg(), h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, bFrame),
      h("div", { class: "ovp-grid" }, field("How many", exSel("bn", [["3", "Top 3"], ["5", "Top 5"], ["10", "Top 10"]], bPaint)), field("Corner", exSel("bpos", [["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]], bPaint)),
        field("Colors", exSel("bpal", palOpts, bPaint))),
      bLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));

    const vcSel = (key, opts, after) => { const s2 = h("select"); for (const [v, t] of opts) s2.append(h("option", { value: v, text: t, selected: String(vc[key]) === v })); s2.addEventListener("change", () => { vc[key] = s2.value; try { localStorage.setItem("svc_bot_voice", JSON.stringify(vc)); } catch { /* blocked */ } after(); }); others.push([vc, key, s2]); return s2; };
    const kFrame = h("iframe", { class: "ovp-frame", title: "Voice crew preview", loading: "lazy" }), kLink = linkRow(crewUrl, "Voice crew"), kPaint = () => { kFrame.src = crewUrl("demo"); kLink.paint(); };
    const quFrame = h("iframe", { class: "ovp-frame", title: "Queue preview", loading: "lazy" }), quLink = linkRow(queueUrl, "Music queue"), quPaint = () => { quFrame.src = queueUrl("demo"); quFrame.parentElement?.style.setProperty("height", vc.qlook === "strip" ? "130px" : 172 + Number(vc.qn) * 58 + "px"); quLink.paint(); };
    const vcOn = h("input", { type: "checkbox", disabled: true }); vcOn.addEventListener("change", async () => { try { const r = await api("/api/music/overlay", { guild_id: bot.getGuild(), action: "crew", on: vcOn.checked }); vcOn.checked = r.crew; toast(r.crew ? "Voice crew is on. People in the channel show up on your stream." : "Voice crew is off.", "ok"); } catch (e) { vcOn.checked = !vcOn.checked; toast(e.message, "error"); } });
    const voice = !bot ? null : h("div", { class: "panel" }, h("h3", { text: "Voice crew" }),
      h("p", { class: "ovp-note", text: "Everyone in the voice channel with the music bot, bobbing to the song. What they type in the player's chat pops up over their head, reactions float away, and whoever's song is playing wears the headphones." }),
      h("label", { class: "ovp-check" }, vcOn, " Show the people in my voice channel on stream"),
      h("p", { class: "ovp-note", text: "This puts names, pictures and the player's chat on your stream, so tell your friends first. The player says when it's on, and anyone can hide themselves there. Until you turn it on, this overlay stays empty." }),
      h("div", { class: "ovp-stage ovp-wide", "data-bg": "game" }, kFrame),
      h("div", { class: "ovp-grid" }, field("Layout", vcSel("look", [["row", "A row, bouncing"], ["orbit", "Circling the album cover"], ["float", "Floating around"], ["list", "A list down the side"]], kPaint)), field("Size", vcSel("size", [["64", "Small"], ["96", "Normal"], ["130", "Big"], ["170", "Huge"]], kPaint)),
        field("Row sits at the", vcSel("pos", [["bottom", "Bottom"], ["top", "Top"]], kPaint)), field("List sits on the", vcSel("side", [["left", "Left"], ["right", "Right"]], kPaint)),
        field("Show up to", vcSel("max", [["6", "6 people"], ["12", "12 people"], ["20", "20 people"], ["30", "30 people"]], kPaint)), field("Names", vcSel("names", [["1", "Show"], ["0", "Hide"]], kPaint)),
        field("Chat bubbles", vcSel("chat", [["1", "Show"], ["0", "Hide"]], kPaint)), field("Colors", vcSel("pal", palOpts, kPaint))),
      kLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));
    const queue = !bot ? null : h("div", { class: "panel" }, h("h3", { text: "Queue board" }),
      h("p", { class: "ovp-note", text: "The song that's on, then everything coming up with its cover, length and who asked for it. Songs slide up a place as the queue moves." }),
      h("div", { class: "ovp-stage sc-stage", "data-bg": "game" }, quFrame),
      h("div", { class: "ovp-grid" }, field("Shape", vcSel("qlook", [["panel", "Panel in a corner"], ["strip", "One long strip"]], quPaint)), field("Corner", vcSel("qpos", [["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]], quPaint)),
        field("Songs to show", vcSel("qn", [["3", "3"], ["5", "5"], ["8", "8"], ["12", "12"]], quPaint)), field("The song that's on", vcSel("qnow", [["1", "Show it"], ["0", "Only what's next"]], quPaint)),
        field("Colors", vcSel("qpal", palOpts, quPaint)), field("Background", vcSel("qbg", [["card", "Dark card"], ["clear", "See-through"]], quPaint))),
      quLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source the size of your scene." }));

    // the Video screen: videos viewers asked for, and the video of the song that's on
    const vsUrl = kind => { const p = new URLSearchParams(); if (kind === "link") p.set(CRED, sid); else p.set("demo", "1"); p.set("pal", st.vspal || "midnight"); if (st.vslook && st.vslook !== "frame") p.set("look", st.vslook); else if (!st.vslook && st.vsframe === "0") p.set("look", "plain"); if (st.vsback === "1") p.set("back", "1"); if (st.vsbar === "0") p.set("bar", "0"); if (st.vsin && st.vsin !== "pop") p.set("in", st.vsin); if (st.vsshow && st.vsshow !== "all") p.set("show", st.vsshow); return `/videoscreen?${p}`; };
    const vsFrame = h("iframe", { class: "ovp-frame", title: "Video screen preview", loading: "lazy" }), vsLink = linkRow(vsUrl, "Video screen");
    const vsPaint = () => { if (bot) return; vsFrame.src = vsUrl("demo"); vsLink.paint(); };
    const vscreen = bot ? null : h("div", { class: "panel" }, h("h3", { text: "Video screen" }),
      h("p", { class: "ovp-note", text: "The music video of every song you play, found for you, and the YouTube videos your viewers ask for. Song requests show who asked. The picture has no sound of its own: that comes from your PC, like the rest of your music. Needs Streamify 2.3 with Pear open." }),
      h("div", { class: "ovp-stage sc-stage", "data-bg": "game" }, vsFrame),
      h("div", { class: "ovp-grid" }, field("Shows", sel("vsshow", [["all", "Song videos and !video requests"], ["asked", "Only !video requests"], ["music", "Only song videos"]], vsPaint)), field("Look", sel("vslook", [["frame", "Clean frame"], ["neon", "Neon sign"], ["tv", "Old television"], ["cinema", "Cinema"], ["polaroid", "Photo"], ["arcade", "Arcade machine"], ["glass", "Glass"], ["plain", "Just the video"]], vsPaint)), field("Behind it", sel("vsback", [["0", "Nothing, your scene shows"], ["1", "A glow that fills the screen"]], vsPaint)), field("Comes in", sel("vsin", [["pop", "Pop"], ["drop", "Drop down"], ["slide", "Slide in"], ["flip", "Flip"]], vsPaint)), field("Progress bar", sel("vsbar", [["1", "Show"], ["0", "Hide"]], vsPaint)), field("Colors", sel("vspal", PALS.filter(p => p[0] && p[0] !== "cover"), vsPaint))),
      vsLink.row, h("p", { class: "ovp-note", text: "Add it as a browser source as big as you want the video, like 960 by 640, and put it anywhere." }));

    const el = h("div", null, packs, scene, chatgames, breaks, chatbox, crowd, vscreen, voice, queue, lyrics, viz, pet, hype, vote, alerts, scan, upnext, gamecard, towncard, board, cam, wall, credits);
    const all = () => { vPaint(); pPaint(); lPaint(); hPaint(); voPaint(); gPaint(); vsPaint(); aPaint(); sPaint(); cPaint(); mPaint(); nPaint(); wPaint(); bPaint(); if (!bot) scPaint(); if (bot) { kPaint(); quPaint(); } };
    all();
    const linked = id => { sid = id || null; all(); };
    // "Put it on my stream" in the app opens this page right at the Crowd stage or the Video screen
    const goTo = { crowd, chatgames, breaks, chatbox, videoscreen: vscreen, scan, gamecard, towncard }[new URLSearchParams(location.search).get("show")];
    if (goTo) { let n = 0; const go = setInterval(() => { if (el.isConnected) goTo.scrollIntoView({ block: "start" }); if (++n > 6) clearInterval(go); }, 400); el.addEventListener("pointerdown", () => clearInterval(go), { once: true }); }
    // any change further down shows up in the scene preview and link
    el.addEventListener("change", e => { if (!scene.contains(e.target)) setTimeout(sPaint, 50); });
    window.addEventListener("svc-np-changed", () => { if (el.isConnected) sPaint(); });
    if (bot) {
      const none = h("div", { class: "notice", hidden: true, text: "Create your overlay link above first. These get links of their own from it. The previews below run on made-up songs." }); el.prepend(none);
      // again whenever another server is picked, or its link is made, reset or turned off
      const relink = async () => {
        const g = bot.getGuild();
        try { const r = await api("/api/music/overlay?guild=" + encodeURIComponent(g)); if (g !== bot.getGuild()) return; linked(r.on ? r.token : null); vcOn.checked = Boolean(r.crew); vcOn.disabled = !r.on; paintPro(Boolean(r.supporter)); none.hidden = r.on; } catch { linked(null); /* previews still work */ }
      };
      relink(); window.addEventListener("svc-bot-link", () => { if (el.isConnected) relink(); });
    } else {
      api("/api/streamify").then(r => { linked(r.overlayId); paintPro(Boolean(r.supporter)); if (!sid) el.prepend(h("div", { class: "notice", text: "Link the Streamify app to get your own links. The previews below run on made-up songs." })); }).catch(() => { /* previews still work */ });
    }
    return el;
  };

  window.SvcOverlayPanel = function create({ api, toast, getData = () => null, getGuild = () => "", storeKey = "svc_overlay_opts", streamify = false }) {
    const o = { ...DEFAULTS };
    try { Object.assign(o, JSON.parse(localStorage.getItem(storeKey) || "{}")); } catch { /* start fresh */ }
    const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(o)); } catch { /* storage blocked */ } };
    const Looks = streamify ? SfyLooks : BotLooks;
    const S = { token: null, sfy: null, base: location.origin + "/overlay", guild: "", loaded: false };

    // ---- what is playing, on a clock that only gets nudged by each refresh, so the bar glides ----
    const clock = { id: "", pos: 0, at: 0, running: false };
    function syncClock() {
      const st = getData()?.status, t = st?.current; if (!st) return;
      const now = performance.now(), id = t ? `${t.url ?? ""}|${t.title}` : "", running = Boolean(t) && !t.live && Boolean(st.playing) && !st.paused;
      const est = clock.running && clock.id === id ? clock.pos + (now - clock.at) / 1000 : null, truth = Number(st.position) || 0;
      clock.pos = running && est !== null && Math.abs(est - truth) < 1.5 ? est + (truth - est) * 0.2 : truth;
      clock.id = id; clock.at = now; clock.running = running;
    }
    const clockNow = () => (clock.running ? clock.pos + (performance.now() - clock.at) / 1000 : clock.pos);

    // ---- the URL for the preview and the real link ----
    const params = kind => {
      const p = new URLSearchParams();
      if (kind === "link") { if (streamify) p.set("streamify", S.sfy); else p.set("token", S.token); } else if (kind === "feed") p.set("feed", "parent"); else p.set("demo", "1");
      p.set("style", o.style); p.set("theme", o.theme); p.set("accent", o.accent); if (o.scale !== 1) p.set("scale", String(o.scale)); p.set("anchor", o.anchor);
      for (const k of ["art", "progress", "viz", "label", "src", "next", "bg", "opacity"]) if (o[k] !== DEFAULTS[k]) p.set(k, String(o[k]));
      if (o.mode === "popup") { p.set("mode", "popup"); p.set("hold", String(o.hold)); }
      if (o.pause !== DEFAULTS.pause) p.set("pause", String(o.pause));
      if (o.pal) p.set("pal", o.pal); if (o.vs !== "bars") p.set("vs", o.vs); if (o.w) p.set("w", String(o.w)); if (o.sens && String(o.sens) !== "1") p.set("sens", String(o.sens));
      return p.toString();
    };
    // Streamify previews read the real feed straight away (it's the same thing OBS will see); the bot's preview gets fed from this page
    (window.SvcNpQuery = window.SvcNpQuery || {})[streamify ? "sfy" : "bot"] = () => { const p = new URLSearchParams(params("demo")); p.delete("demo"); return p.toString(); };
    const src = () => "/overlay?" + params(o.preview === "demo" ? "demo" : streamify ? (S.sfy ? "link" : "demo") : "feed");

    // ---- the preview ----
    const frame = h("iframe", { class: "ovp-frame", title: "Preview of the stream overlay", loading: "lazy" });
    const hint = h("div", { class: "ovp-hint", hidden: true }, h("b", { text: "Nothing is playing right now." }), h("span", { text: " Start a song to see it here." }),
      h("button", { class: "ovp-mini", type: "button", text: "Show the demo reel", onclick: () => setOpt("preview", "demo") }));
    const stage = h("div", { class: "ovp-stage" }, frame, hint);
    const now = h("p", { class: "ovp-note" });
    function sizeStage() {
      const full = o.view === "scene", w = stage.clientWidth || 800;
      stage.dataset.bg = o.backdrop;
      if (full) { const k = w / 1920; frame.style.width = "1920px"; frame.style.height = "1080px"; frame.style.transform = `scale(${k})`; stage.style.height = Math.round(1080 * k) + "px"; }
      else { frame.style.width = "100%"; frame.style.height = "100%"; frame.style.transform = "none"; stage.style.height = ""; }
    }
    function pushNp() {
      if (streamify) {
        // never pass the demo off as the real thing: say so when this account has no Streamify link
        now.textContent = o.preview === "live"
          ? (S.sfy ? "Showing what Streamify is playing right now. Nothing shows while the app is quiet, so flip to the demo reel to see the looks."
            : S.loaded ? "This account isn't linked to the Streamify app, so you're seeing the demo reel. Signed in with a different account than usual? Sign in with the one you linked, or link the app on the Streamify page." : "")
          : "Showing the demo reel: made-up songs so you can see the fades and the song swap.";
        now.classList.toggle("warn", o.preview === "live" && S.loaded && !S.sfy);
        return;
      }
      const d = getData(), st = d?.status, t = st?.current; let np;
      if (!st?.active || !t) np = { on: false };
      else np = { on: true, playing: Boolean(st.playing), paused: Boolean(st.paused), id: `${t.url ?? ""}|${t.title}`, title: String(t.title ?? ""), artist: String(t.artist ?? ""), thumb: /^https:/.test(t.thumb ?? "") ? t.thumb : "", duration: t.duration || 0, live: Boolean(t.live || st.live), position: clockNow(), next: st.next?.[0]?.title ?? "", auto: Boolean(t.auto), volume: st.volume };
      const live = o.preview === "live";
      hint.hidden = !(live && !np.on);
      now.textContent = live ? (np.on ? `Previewing what's playing right now: ${np.title}${np.artist ? " by " + np.artist : ""}.` : "") : "Showing the demo reel: made-up songs so you can see the fades and the song swap.";
      if (live && frame.contentWindow) { try { frame.contentWindow.postMessage({ svc: "np", np }, location.origin); } catch { /* not loaded yet */ } }
    }
    let timer = 0;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { save(); frame.src = src(); paintUrl(); window.dispatchEvent(new Event("svc-np-changed")); }, 250); };
    function setOpt(key, value) {
      o[key] = value; save(); paintSegs();
      if (key === "preview") { frame.src = src(); pushNp(); } else if (key === "backdrop" || key === "view") sizeStage(); else refresh();
    }

    // ---- controls ----
    const segs = [];
    const paintSegs = () => { for (const { key, wrap } of segs) for (const b of wrap.querySelectorAll("button")) { const on = b.dataset.v === o[key]; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); } };
    const seg = (key, label, opts) => {
      const wrap = h("div", { class: "ovp-seg", role: "radiogroup", "aria-label": label }, ...opts.map(([v, text]) => h("button", { type: "button", role: "radio", "data-v": v, text, onclick: () => setOpt(key, v) })));
      segs.push({ key, wrap }); return h("div", { class: "ovp-seg-wrap" }, h("span", { class: "ovp-k", text: label }), wrap);
    };
    const field = (label, control) => h("div", { class: "ovp-field" }, h("label", { text: label }), control);
    const oSels = [];
    const sel = (key, opts) => { const s = h("select"); for (const [v, text] of opts) s.append(h("option", { value: v, text, selected: String(o[key]) === v })); s.addEventListener("change", () => { o[key] = s.value; refresh(); }); oSels.push([key, s]); return s; };
    const box = (key, label) => { const i = h("input", { type: "checkbox", checked: o[key] === 1 }); i.addEventListener("change", () => { o[key] = i.checked ? 1 : 0; refresh(); }); return h("label", { class: "ovp-check" }, i, " " + label); };
    const color = h("input", { type: "color", value: "#" + o.accent, "aria-label": "Accent color" });
    color.addEventListener("input", () => { o.accent = color.value.slice(1); refresh(); });
    const range = (key, min, max, step, fmt, label) => { const r = h("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(o[key]), "aria-label": label }); const out = h("span", { class: "ovp-val", text: fmt(o[key]) }); r.addEventListener("input", () => { o[key] = Number(r.value); out.textContent = fmt(o[key]); refresh(); }); return h("div", { class: "ovp-inline" }, r, out); };
    const num = (key, min, max, fallback, label) => { const i = h("input", { type: "number", min: String(min), max: String(max), value: String(o[key]), "aria-label": label }); i.addEventListener("change", () => { o[key] = Math.max(min, Math.min(max, Number(i.value) || fallback)); refresh(); }); return i; };
    const anchors = h("div", { class: "ovp-anchor", role: "radiogroup", "aria-label": "Where it sits" });
    for (const a of ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"]) { const b = h("button", { type: "button", class: o.anchor === a ? "on" : "", "aria-label": a, onclick: () => { o.anchor = a; for (const x of anchors.children) x.classList.toggle("on", x === b); refresh(); } }); anchors.append(b); }

    // ---- the link ----
    const url = h("input", { type: "password", readonly: true, class: "ovp-url", "aria-label": "Overlay link", autocomplete: "off", spellcheck: "false" });
    const copy = h("button", { class: "ovp-btn", type: "button", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(url.value); toast("Link copied. Paste it into your streaming app (OBS, Streamlabs, XSplit and so on) as a browser source.", "ok"); } catch { url.type = "text"; url.select(); toast("Press Ctrl+C to copy it."); } } });
    const reveal = h("button", { class: "ovp-mini", type: "button", text: "Show", onclick: () => { const on = url.type === "password"; url.type = on ? "text" : "password"; reveal.textContent = on ? "Hide" : "Show"; } });
    const make = h("button", { class: "ovp-btn", type: "button", text: "Create the link", onclick: () => call("create") });
    const reset = h("button", { class: "ovp-mini", type: "button", text: "Make a new link", title: "The old link stops working right away", onclick: () => { if (confirm("Make a new link? The old one stops working right away, so you'd need to paste the new one into your streaming app.")) call("reset"); } });
    const off = h("button", { class: "ovp-mini bad", type: "button", text: "Turn off", onclick: () => { if (confirm("Turn the overlay off? The link stops working.")) call("remove"); } });
    const linkBox = h("div", { class: "ovp-link" });
    const size = h("p", { class: "ovp-note" });
    function paintUrl() {
      const [w0, hh] = (SIZES[o.style] || SIZES.card).map(n => Math.round(n * o.scale)), w = o.w ? Math.round((o.w + 60) * o.scale) : w0;
      size.textContent = `In OBS, Streamlabs, XSplit, Meld, vMix or any streaming app: add a browser source, paste the link, set the width to ${w} and the height to ${hh} (or the size of your whole scene and pick where it sits above). In OBS, leave "Shutdown source when not visible" off for the smoothest fades.`;
      if (Looks.on()) size.textContent = "In OBS, Streamlabs, XSplit, Meld, vMix or any streaming app: add a browser source, paste the link, and make it the size of your whole scene (like 1920 by 1080), so any look you pick later fits. Choose where the card sits above.";
      if (streamify ? S.sfy : S.token) { const l = `${S.base}?${params("link")}`; url.value = Looks.on() ? new URL(l).origin + Looks.short(l) : l; Looks.note(l); }
    }
    function drawLink(on) {
      if (streamify) {
        if (!on) { S.sfy = null; size.hidden = true; linkBox.replaceChildren(h("p", { class: "ovp-note", text: "Link the Streamify app to your account first. Your link shows up here as soon as it's connected." }), h("a", { class: "ovp-btn", href: "/streamify", text: "Set up Streamify" })); return; }
        size.hidden = false; paintUrl();
        linkBox.replaceChildren(h("div", { class: "ovp-row" }, url, reveal, copy, SvcObs.button("Add to OBS", "Now playing", () => { if (!S.sfy) return null; Looks.flush(); paintUrl(); return url.value; }, toast)), h("p", { class: "ovp-note", text: "Anyone with this link can see the song Streamify is playing, nothing else. It stays the same if you make a new app token, and stops working if you unlink the app." }));
        return;
      }
      if (!on) { S.token = null; size.hidden = true; linkBox.replaceChildren(h("p", { class: "ovp-note", text: "No link yet for this server. This link is yours alone: it's made for your account, so nobody else shares it and resetting it only affects you. Anyone who has it can see what's playing here, plus who's in the voice channel if you turn on Voice crew below." }), h("div", { class: "ovp-row" }, make)); return; }
      size.hidden = false; paintUrl();
      linkBox.replaceChildren(h("div", { class: "ovp-row" }, url, reveal, copy, SvcObs.button("Add to OBS", "Now playing", () => { if (!S.token) return null; Looks.flush(); paintUrl(); return url.value; }, toast)), h("div", { class: "ovp-row" }, reset, off), h("p", { class: "ovp-note", text: "Keep it private like a password. Make a new link any time and the old one stops working. It also stops working if you lose your streamer or moderator role." }));
    }
    async function load() {
      if (streamify) {
        S.loaded = true;
        try { const r = await api("/api/streamify"); S.sfy = r.overlayId || null; drawLink(Boolean(S.sfy)); if (o.preview === "live") frame.src = src(); pushNp(); }
        catch (e) { linkBox.replaceChildren(h("p", { class: "ovp-note", text: e.message })); }
        return;
      }
      const g = getGuild(); S.guild = g; S.loaded = true;
      try { const r = await api("/api/music/overlay?guild=" + encodeURIComponent(g)); if (g !== S.guild) return; S.token = r.token; S.base = r.base || S.base; drawLink(r.on); }
      catch (e) { linkBox.replaceChildren(h("p", { class: "ovp-note", text: e.message })); }
    }
    async function call(action) {
      try { const r = await api("/api/music/overlay", { guild_id: getGuild(), action }); S.token = r.token; drawLink(r.on); window.dispatchEvent(new Event("svc-bot-link")); toast(action === "remove" ? "Overlay turned off." : action === "reset" ? "New link made. The old one no longer works." : "Link created.", "ok"); }
      catch (e) { toast(e.message, "error"); }
    }

    // every look running side by side on the demo reel; clicking one picks it
    const lookSel = sel("style", LOOKS);
    const gallery = h("div", { class: "ovp-gallery", hidden: true });
    const openGallery = h("button", { class: "ovp-mini", type: "button", text: "Browse all looks", onclick: () => {
      gallery.hidden = !gallery.hidden; openGallery.textContent = gallery.hidden ? "Browse all looks" : "Hide the looks";
      if (gallery.hidden || gallery.childElementCount) return;
      for (const [v, name] of LOOKS) {
        const p = new URLSearchParams(params("demo")); p.set("style", v); p.set("anchor", "mc"); p.delete("scale"); p.delete("w");
        const tile = h("button", { type: "button", class: "ovp-tile" + (o.style === v ? " on" : ""), "aria-label": name, onclick: () => { o.style = v; lookSel.value = v; for (const t of gallery.children) t.classList.toggle("on", t === tile); refresh(); } },
          h("iframe", { src: "/overlay?" + p.toString(), loading: "lazy", tabindex: "-1", title: name }), h("span", { text: name }));
        gallery.append(tile);
      }
    } });
    const options = h("div", { class: "ovp-grid" },
      field("Look", lookSel), field("Colors", sel("pal", PALS)), field("Visualizer shape", sel("vs", SHAPES)), field("Reaction to the music", sel("sens", FEEL)),
      field("Card width (0 = the look's own)", range("w", 0, 1200, 20, v => (v ? v + "px" : "auto"), "Card width")),
      field("Theme", sel("theme", [["dark", "Dark"], ["light", "Light"], ["glass", "Frosted glass"], ["clear", "Clear (no background)"]])),
      field("Accent color", color), field("Size", range("scale", 0.6, 2, 0.1, v => v + "×", "Size")),
      field("Card background opacity", range("bg", 0, 100, 5, v => v + "%", "Card background opacity")), field("Whole overlay opacity", range("opacity", 10, 100, 5, v => v + "%", "Whole overlay opacity")),
      field("Where it sits", anchors), field("When it shows", sel("mode", [["always", "Whenever music is playing"], ["popup", "Pop up for each new song"]])),
      field("Seconds to show each new song", num("hold", 3, 120, 10, "Seconds to show each new song")), field("Hide after pausing (seconds, 0 = stay)", num("pause", 0, 300, 0, "Seconds before it hides when paused")),
      box("art", "Cover art"), box("progress", "Progress bar"), box("viz", "Live visualizer"), box("label", "“Now playing” label"), box("src", "Where it's from"), box("next", "Up next"));

    const el = h("div", { class: "ovp" },
      h("p", { class: "ovp-note", text: streamify ? "The same now-playing card, fed by the Streamify app on your PC instead of the Discord bot. It fades in when a song starts, swaps with a shine when it changes, and fades out when the music stops. Pick a look, then paste your link into OBS." : "A compact now-playing card for your stream. It fades in when a song starts, swaps with a shine when it changes, and fades out when the music stops. The preview below shows what is playing right now. Pick a look, then paste your link into OBS." }),
      h("div", { class: "ovp-bar" }, seg("preview", "Preview", [["live", "What's playing now"], ["demo", "Demo reel"]]), seg("backdrop", "Behind it", [["checker", "Transparent"], ["game", "Game scene"], ["bright", "Bright"]]), seg("view", "View", [["close", "Close-up"], ["scene", "Full 1080p scene"]]),
        h("button", { class: "ovp-mini", type: "button", text: "↻ Replay", onclick: () => { frame.src = src() + "&r=" + Date.now(); } })),
      stage, now, h("div", { class: "ovp-row" }, openGallery), gallery, options, h("h3", { class: "ovp-h", text: streamify ? "Your own link" : "Your own link for this server" }), linkBox, size);
    paintSegs(); frame.src = src(); sizeStage();
    if (window.ResizeObserver) new ResizeObserver(sizeStage).observe(stage);
    frame.addEventListener("load", pushNp);
    window.addEventListener("message", e => { if (e.origin === location.origin && e.source === frame.contentWindow && e.data?.svc === "ready") pushNp(); });
    const feed = setInterval(() => { if (el.isConnected) pushNp(); }, 1000);
    window.addEventListener(Looks.EV, () => { if (el.isConnected && (S.sfy || S.token)) paintUrl(); });
    // a theme pack picked further down the page restyles this card too
    window.addEventListener("svc-theme", e => { if (!el.isConnected || Boolean(e.detail?.bot) === streamify) return; Object.assign(o, e.detail.ov); for (const [k, s2] of oSels) s2.value = String(o[k]); if (e.detail.ov.style) lookSel.value = o.style; refresh(); });

    return {
      el,
      /** Call after every refresh of the music data. */
      update() {
        if (streamify) { if (!S.loaded) load(); pushNp(); return; }
        const d = getData(); if (!d) return;
        el.hidden = !d.access?.canStream; if (el.hidden) return;
        syncClock(); pushNp();
        if (!S.loaded || S.guild !== getGuild()) load();
      },
      /** The studio hands over the visualizer levels it already receives. */
      viz(m) { if (o.preview === "live" && el.isConnected && el.offsetParent !== null) { try { frame.contentWindow.postMessage({ svc: "viz", m }, location.origin); } catch { /* not ready */ } } },
      reload() { S.loaded = false; if (streamify) { load(); return; } if (getData()?.access?.canStream) load(); },
      destroy() { clearInterval(feed); }
    };
  };
})();
