// The pool table in 3D (Three.js). Everything is built in code: the felt, rails, pockets, balls and cue,
// with procedurally drawn textures, so there are no models to download or license.
// The game itself still works in table units (1000 x 500, ball radius 11.5); this file only draws it.
import * as T from "./three-0.187.js";

const L = 1000, W = 500, R = 11.5;
const CUSH = 15, RAIL = 52, RAIL_H = 19;
const POCKETS = [[0, 0, 30], [L / 2, -4, 24], [L, 0, 30], [0, W, 30], [L / 2, W + 4, 24], [L, W, 30]];
const BALL = { 1: "#f5c400", 2: "#1f4fd1", 3: "#d8261c", 4: "#5b2a86", 5: "#f07b18", 6: "#0f7b3e", 7: "#7a1f1f", 8: "#111111" };
const ballColor = n => BALL[n > 8 ? n - 8 : n] ?? "#ddd";
const wx = x => x - L / 2, wz = y => y - W / 2; // table units -> world

function canvasTex(w, h, draw, repeat = null) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  t.userData.canvas = c;
  return t;
}
function woodTex(base = "#6b3d1d", dark = "#3b200d") {
  return canvasTex(1024, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const y = Math.random() * h, amp = 2 + Math.random() * 6, f = 0.004 + Math.random() * 0.01, ph = Math.random() * 6;
      g.strokeStyle = Math.random() < 0.6 ? dark + "55" : "#ffffff14"; g.lineWidth = 0.6 + Math.random() * 2.2;
      g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp); g.stroke();
    }
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, "#ffffff22"); sh.addColorStop(0.5, "#00000000"); sh.addColorStop(1, "#0000003a");
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
  }, [3, 1]);
}
function ballTex(n) {
  return canvasTex(512, 256, (g, w, h) => {
    const col = ballColor(n), white = "#f7f4ea";
    g.fillStyle = n === 0 ? white : n > 8 ? white : col; g.fillRect(0, 0, w, h);
    if (n > 8) { g.fillStyle = col; g.fillRect(0, h * 0.27, w, h * 0.46); }
    if (n > 0) for (const u of [0.25, 0.75]) {
      // a number on each side, in its white circle
      g.fillStyle = white; g.beginPath(); g.arc(w * u, h / 2, 37, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#111"; g.font = `800 ${n > 9 ? 40 : 46}px Inter, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(n), w * u, h / 2 + 2);
    }
    if (n === 0) { g.fillStyle = "#d9363e"; for (const u of [0.1, 0.6]) { g.beginPath(); g.arc(w * u, h / 2, 6, 0, Math.PI * 2); g.fill(); } } // the cue ball's red dots
  });
}

export function createPool3D(canvas, { onReady = () => {} } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 16 / 9, 10, 6000);
  let viewMode = "3d";

  // ---- light: one warm lamp over the table, soft fill around ----
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x1a1208, 0.55));
  const lamp = new T.SpotLight(0xfff1dc, 2.2, 0, Math.PI / 3.1, 0.55, 0);
  lamp.position.set(0, 820, 60); lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 1.5; lamp.shadow.radius = 5; lamp.shadow.camera.near = 300; lamp.shadow.camera.far = 1400;
  scene.add(lamp, lamp.target);
  const fill = new T.DirectionalLight(0xb8c8ff, 0.35); fill.position.set(-600, 500, 700); scene.add(fill);

  // ---- felt ----
  let feltColor = null, logo = null;
  const felt = canvasTex(2048, 1024, () => {});
  function paintFelt(cl) {
    const c = felt.userData.canvas, g = c.getContext("2d"), w = c.width, h = c.height;
    const grd = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * 0.62); grd.addColorStop(0, cl.a); grd.addColorStop(1, cl.b);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // the weave
    const img = g.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = (Math.random() - 0.5) * 14; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = "#ffffff26"; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.25, 0); g.lineTo(w * 0.25, h); g.stroke(); // head string
    g.fillStyle = "#ffffff55"; for (const [x, y] of [[0.74, 0.5], [0.25, 0.5]]) { g.beginPath(); g.arc(w * x, h * y, 5, 0, Math.PI * 2); g.fill(); } // spots
    if (logo?.complete && logo.naturalWidth) { const s = h * 0.72, lw = s * logo.naturalWidth / logo.naturalHeight; g.globalAlpha = 0.12; g.drawImage(logo, w / 2 - lw / 2, h / 2 - s / 2, lw, s); g.globalAlpha = 1; }
    felt.needsUpdate = true;
  }
  logo = new Image(); logo.onload = () => feltColor && paintFelt(feltColor); logo.src = "creator.png";
  const feltMat = new T.MeshStandardMaterial({ map: felt, roughness: 0.95, metalness: 0 });
  const bed = new T.Mesh(new T.PlaneGeometry(L + CUSH * 2, W + CUSH * 2), feltMat);
  bed.rotation.x = -Math.PI / 2; bed.receiveShadow = true; scene.add(bed);

  // ---- cushions (felt-covered rubber with a sloped nose) ----
  const cushionMat = new T.MeshStandardMaterial({ color: 0x0f6f92, roughness: 0.9 });
  const cushion = (len, angleY, x, z) => {
    const s = new T.Shape(); // cross-section: outer bottom, outer top, nose
    s.moveTo(0, 0); s.lineTo(0, 17); s.lineTo(-CUSH, 15); s.lineTo(-CUSH, 9); s.lineTo(-CUSH + 4, 0); s.lineTo(0, 0);
    const geo = new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len / 2);
    const m = new T.Mesh(geo, cushionMat); m.rotation.y = angleY; m.position.set(x, 0, z); m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  };
  const gapC = 30, gapS = 26;
  for (const sx of [-1, 1]) {
    const segLen = L / 2 - gapC - gapS;
    for (const zSign of [-1, 1]) cushion(segLen, zSign < 0 ? Math.PI / 2 : -Math.PI / 2, sx * (gapS + segLen / 2), zSign * (W / 2 + CUSH));
  }
  for (const sx of [-1, 1]) cushion(W - 2 * gapC, sx < 0 ? 0 : Math.PI, sx * (L / 2 + CUSH), 0);

  // ---- rails and apron (wood), diamonds, pockets ----
  let woodMat = new T.MeshStandardMaterial({ map: woodTex(), roughness: 0.45, metalness: 0.05 });
  const railGroup = new T.Group(); scene.add(railGroup);
  const OUT = CUSH + RAIL;
  const rail = (w, d, x, z) => { const m = new T.Mesh(new T.BoxGeometry(w, RAIL_H, d), woodMat); m.position.set(x, RAIL_H / 2, z); m.castShadow = true; m.receiveShadow = true; railGroup.add(m); };
  rail(L + OUT * 2, RAIL, 0, -(W / 2 + CUSH + RAIL / 2)); rail(L + OUT * 2, RAIL, 0, W / 2 + CUSH + RAIL / 2);
  rail(RAIL, W + CUSH * 2, -(L / 2 + CUSH + RAIL / 2), 0); rail(RAIL, W + CUSH * 2, L / 2 + CUSH + RAIL / 2, 0);
  const apron = new T.Mesh(new T.BoxGeometry(L + OUT * 2 - 6, 70, W + OUT * 2 - 6), new T.MeshStandardMaterial({ color: 0x24130a, roughness: 0.6 }));
  apron.position.y = -36.5; // just under the felt, never at the same height apron.receiveShadow = true; scene.add(apron);
  const pearl = new T.MeshStandardMaterial({ color: 0xf3ead2, roughness: 0.25, metalness: 0.2 });
  const diamond = (x, z) => { const m = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 1, 20), pearl); m.position.set(x, RAIL_H + 0.3, z); railGroup.add(m); };
  for (let i = 1; i < 8; i++) if (i !== 4) { diamond(wx(L * i / 8), -(W / 2 + CUSH + RAIL / 2)); diamond(wx(L * i / 8), W / 2 + CUSH + RAIL / 2); }
  for (let i = 1; i < 4; i++) { diamond(-(L / 2 + CUSH + RAIL / 2), wz(W * i / 4)); diamond(L / 2 + CUSH + RAIL / 2, wz(W * i / 4)); }
  const hole = new T.MeshBasicMaterial({ color: 0x030303 });
  const leather = new T.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.55 });
  const chrome = new T.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.18, metalness: 0.95 });
  for (const [px, py, pr] of POCKETS) {
    const cx = wx(px) + Math.sign(wx(px)) * (Math.abs(wx(px)) > 1 ? 6 : 0), cz = wz(py) + Math.sign(wz(py)) * 6;
    const disc = new T.Mesh(new T.CircleGeometry(pr * 0.95, 40), hole); disc.rotation.x = -Math.PI / 2; disc.position.set(cx, 0.25, cz); scene.add(disc);
    const top = new T.Mesh(new T.CircleGeometry(pr * 0.95, 40), hole); top.rotation.x = -Math.PI / 2; top.position.set(cx, RAIL_H + 0.35, cz); scene.add(top);
    const rim = new T.Mesh(new T.TorusGeometry(pr * 0.98, 3.6, 12, 40), leather); rim.rotation.x = -Math.PI / 2; rim.position.set(cx, RAIL_H + 0.4, cz); rim.castShadow = true; scene.add(rim);
    // corner caps are chrome, side pockets get a chrome lip
    const cap = new T.Mesh(new T.TorusGeometry(pr * 1.12, 2.2, 10, 40, Math.PI * (px === L / 2 ? 1 : 1.5)), chrome);
    cap.rotation.x = -Math.PI / 2; cap.rotation.z = px === L / 2 ? (py < W / 2 ? 0 : Math.PI) : Math.atan2(-(cz), -(cx)) + Math.PI * 0.25 + Math.PI;
    cap.position.set(cx, RAIL_H + 1.2, cz); scene.add(cap);
  }

  // ---- balls ----
  const geo = new T.SphereGeometry(R, 48, 32);
  const balls = new Map();
  function ballMesh(n) {
    let b = balls.get(n);
    if (b) return b;
    const mat = new T.MeshPhysicalMaterial({ map: ballTex(n), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, metalness: 0 });
    const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    // the number faces up to start, with a little random turn
    m.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
    m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.random() * Math.PI * 2));
    m.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), (Math.random() - 0.5) * 0.6));
    scene.add(m);
    b = { mesh: m, x: null, y: null };
    balls.set(n, b);
    return b;
  }
  const tmpAxis = new T.Vector3(), tmpQ = new T.Quaternion();
  function placeBall(n, x, y, { scale = 1, drop = 0 } = {}) {
    const b = ballMesh(n);
    if (b.x !== null) {
      const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
      if (d > 0.001 && d < 80) { tmpAxis.set(dy, 0, -dx).normalize(); b.mesh.quaternion.premultiply(tmpQ.setFromAxisAngle(tmpAxis, d / R)); } // roll
    }
    b.x = x; b.y = y;
    b.mesh.visible = true; b.mesh.scale.setScalar(scale);
    b.mesh.position.set(wx(x), R * scale - drop, wz(y));
  }

  // ---- cue stick ----
  const stick = new T.Group();
  const seg = (rTop, rBot, len, mat, at) => { const m = new T.Mesh(new T.CylinderGeometry(rTop, rBot, len, 24), mat); m.rotation.z = Math.PI / 2; m.position.x = -(at + len / 2); m.castShadow = true; stick.add(m); };
  seg(2.4, 2.4, 2, new T.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.8 }), 0);       // tip
  seg(2.5, 2.6, 9, new T.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.35 }), 2);       // ferrule
  seg(2.6, 4.2, 300, new T.MeshStandardMaterial({ map: woodTex("#e7cf9f", "#b98d52"), roughness: 0.4 }), 11); // maple shaft
  seg(4.2, 5.4, 110, new T.MeshStandardMaterial({ map: woodTex("#3a1c0c", "#160a03"), roughness: 0.35 }), 311); // butt
  seg(5.4, 5.6, 70, new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.7 }), 421);     // wrap
  scene.add(stick); stick.visible = false;

  // ---- aiming guide ----
  const guideMat = new T.LineDashedMaterial({ color: 0xffffff, dashSize: 8, gapSize: 7, transparent: true, opacity: 0.85 });
  const guide = new T.Line(new T.BufferGeometry(), guideMat); scene.add(guide);
  const ghost = new T.Mesh(new T.RingGeometry(R - 1.4, R, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: T.DoubleSide }));
  ghost.rotation.x = -Math.PI / 2; scene.add(ghost);
  const objMat = new T.LineBasicMaterial({ color: 0x3ddc97 });
  const objLine = new T.Line(new T.BufferGeometry(), objMat); scene.add(objLine);
  const line = (l, pts) => { l.geometry.dispose(); l.geometry = new T.BufferGeometry().setFromPoints(pts.map(([x, y, h]) => new T.Vector3(wx(x), h ?? 1.2, wz(y)))); if (l.computeLineDistances) l.computeLineDistances(); };

  // ---- camera ----
  function frame() {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 450;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (viewMode === "top") {
      camera.fov = 28; const need = Math.max((W + OUT * 2) / 2 / Math.tan(T.MathUtils.degToRad(camera.fov / 2)), (L + OUT * 2) / 2 / Math.tan(T.MathUtils.degToRad(camera.fov / 2)) / camera.aspect);
      camera.position.set(0, need * 1.04, 0.01); camera.lookAt(0, 0, 0);
    } else {
      camera.fov = 30; const fit = (L + OUT * 2) / 2 / Math.tan(T.MathUtils.degToRad(camera.fov / 2)) / camera.aspect;
      const dist = Math.max(fit * 1.16, 1000);
      const tilt = T.MathUtils.degToRad(36); // from straight down
      camera.position.set(0, Math.cos(tilt) * dist, Math.sin(tilt) * dist); camera.lookAt(0, -10, 18);
    }
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(frame); ro.observe(canvas); frame();

  // ---- the frame-by-frame update ----
  let lastCloth = null;
  function render(state) {
    if (state.cloth && state.cloth !== lastCloth) {
      lastCloth = state.cloth; feltColor = state.cloth; paintFelt(state.cloth);
      cushionMat.color.set(state.cloth.b);
      woodMat.map = woodTex(state.cloth.r1, state.cloth.r2); woodMat.needsUpdate = true;
    }
    const seen = new Set();
    for (const [n, x, y] of state.balls) { placeBall(n, x, y); seen.add(n); }
    for (const s of state.sinking ?? []) { placeBall(s.n, s.x, s.y, { scale: 1 - 0.25 * s.k, drop: s.k * R * 2.2 }); seen.add(s.n); }
    for (const [n, b] of balls) if (!seen.has(n)) { b.mesh.visible = false; b.x = null; }
    // cue stick and guide
    const s = state.stick;
    stick.visible = Boolean(s);
    if (s) {
      const back = R + 5 + s.pull * 75;
      stick.position.set(wx(s.x) - Math.cos(s.angle) * back, R + 2.5, wz(s.y) - Math.sin(s.angle) * back);
      stick.rotation.set(0, -s.angle, T.MathUtils.degToRad(-4));
    }
    const gd = state.guide;
    guide.visible = ghost.visible = Boolean(gd); objLine.visible = Boolean(gd?.obj);
    if (gd) {
      line(guide, [[gd.from[0], gd.from[1], R], [gd.to[0], gd.to[1], R]]);
      ghost.position.set(wx(gd.to[0]), 0.6, wz(gd.to[1]));
      if (gd.obj) { objMat.color.set(gd.good ? 0x3ddc97 : 0xf43f5e); line(objLine, [[gd.obj[0], gd.obj[1], R], [gd.obj[2], gd.obj[3], R]]); }
    }
    renderer.render(scene, camera);
  }

  /** Screen point -> table units, on the plane through the balls' centers. */
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), -R), hit = new T.Vector3(), ndc = new T.Vector2();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return [hit.x + L / 2, hit.z + W / 2];
  }
  function setView(mode) { viewMode = mode === "top" ? "top" : "3d"; frame(); }
  function destroy() { ro.disconnect(); renderer.dispose(); }
  onReady();
  return { render, pick, setView, get view() { return viewMode; }, destroy };
}
