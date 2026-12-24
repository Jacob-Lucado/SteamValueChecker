// The pool table in 3D (Three.js). Everything is built in code: the felt, rails, pockets, balls and cue,
// with procedurally drawn textures, so there are no models to download or license.
// The game itself still works in table units (1000 x 500, ball radius 11.5); this file only draws it.
import * as T from "./three-0.187-full.js";
import { makeCamera, detail } from "./gfx.js";

const L = 1000, W = 500, R = 11.5;
const CUSH = 15, RAIL = 52, RAIL_H = 19;
const POCKETS = [[0, 0, 30], [L / 2, -4, 24], [L, 0, 30], [0, W, 30], [L / 2, W + 4, 24], [L, W, 30]];
const BALL = { 1: "#f5c400", 2: "#1f4fd1", 3: "#d8261c", 4: "#5b2a86", 5: "#f07b18", 6: "#0f7b3e", 7: "#7a1f1f", 8: "#111111" };
const ballColor = n => BALL[n > 8 ? n - 8 : n] ?? "#ddd";
const wx = x => x - L / 2, wz = y => y - W / 2; // table units -> world

// Where each pocket's opening sits in world units, and how wide it is.
const HOLES = POCKETS.map(([px, py, pr]) => ({ x: wx(px) + Math.sign(wx(px)) * (Math.abs(wx(px)) > 1 ? 6 : 0), z: wz(py) + Math.sign(wz(py)) * 6, r: pr * 0.95, side: px === L / 2, py }));
// Outlines traced from the table's middle outward (every shape here is star-shaped seen from there):
// the felt bed is the playing area with the pockets bitten out; the rails' inner edge is the playing area plus the pockets.
function rayRect(dx, dz, hx, hz) { return Math.min(dx ? hx / Math.abs(dx) : Infinity, dz ? hz / Math.abs(dz) : Infinity); }
function rayCircle(dx, dz, c) { const b = dx * c.x + dz * c.z, q = b * b - (c.x * c.x + c.z * c.z - c.r * c.r); if (q < 0) return null; const s = Math.sqrt(q); return [b - s, b + s]; }
function outline(hx, hz, mode, steps = 1440) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let d = rayRect(dx, dz, hx, hz);
    for (const c of HOLES) { const hit = rayCircle(dx, dz, c); if (!hit || hit[1] <= 0) continue; if (mode === "bite" && hit[0] < d) d = Math.max(0, hit[0]); if (mode === "grow" && hit[0] <= d + 0.5) d = Math.max(d, hit[1]); }
    pts.push(new T.Vector2(dx * d, -dz * d)); // shape y = -world z (the meshes are laid flat with rotation.x = -90 degrees)
  }
  return pts;
}
const rectPts = (hx, hz) => [new T.Vector2(-hx, -hz), new T.Vector2(hx, -hz), new T.Vector2(hx, hz), new T.Vector2(-hx, hz)];
function scaleUv(geo, sx, sy, ox = 0, oy = 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + ox) * sx, (uv.getY(i) + oy) * sy); uv.needsUpdate = true; return geo; }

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
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 16 / 9, 10, 6000);
  let viewMode = "3d";

  const shot = makeCamera(renderer, scene, camera, { ao: { reach: 16, power: 1.5 }, glow: 0.14, edge: 0.9 }); { const g = shot.grade; g.expo.value = 1.4; g.sat.value = 1.1; g.lift.value.set(0.006, 0.002, 0.014); g.gain.value.set(1.02, 1, 0.98); }
  // what the balls reflect: a dark room with a long lamp over the table and a few neon signs on the walls
  { const rs = new T.Scene(), glow = (w, hh, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, hh), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); rs.add(m); }; rs.add(new T.Mesh(new T.BoxGeometry(60, 30, 50), new T.MeshBasicMaterial({ color: 0x0d0a12, side: T.BackSide })));
    for (const x of [-7, 0, 7]) glow(5, 2.4, x, 13, 0, "#ffe6bd", 14); glow(9, 2, -20, 5, -22, "#ff3f9f", 5); glow(9, 2, 18, 6, -22, "#38c8ff", 5); glow(3, 7, -29, 4, 6, "#7a5cff", 4); glow(3, 7, 29, 4, 2, "#ffb347", 3); glow(16, 5, 0, 6, 24, "#2a3560", 2); const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(rs, 0.015).texture; scene.environmentIntensity = 0.7; pm.dispose(); }
  // ---- light: one warm lamp over the table, soft fill around ----
  scene.add(new T.HemisphereLight(0xaebcff, 0x1a1208, 0.18));
  const lamp = new T.SpotLight(0xffe9c8, 4.2, 0, Math.PI / 3.1, 0.55, 0);
  lamp.position.set(0, 820, 60); lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 1.5; lamp.shadow.radius = 5; lamp.shadow.camera.near = 300; lamp.shadow.camera.far = 1400;
  scene.add(lamp, lamp.target);
  const fill = new T.DirectionalLight(0x9f8bff, 0.5); fill.position.set(-600, 500, 700); scene.add(fill);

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
  const feltMat = detail(new T.MeshPhysicalMaterial({ map: felt, roughness: 0.95, metalness: 0, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new T.Color(0x9fd0e8), envMapIntensity: 0.4 }), { scale: 0.7, bump: 0.35, tint: 0.09 });
  const bedGeo = scaleUv(new T.ExtrudeGeometry(new T.Shape(outline(L / 2 + CUSH, W / 2 + CUSH, "bite")), { depth: 0.01, bevelEnabled: false }), 1 / (L + CUSH * 2), 1 / (W + CUSH * 2), L / 2 + CUSH, W / 2 + CUSH);
  const bed = new T.Mesh(bedGeo, feltMat);
  bed.rotation.x = -Math.PI / 2; bed.receiveShadow = true; scene.add(bed);

  // ---- cushions (felt-covered rubber with a sloped nose) ----
  const cushionMat = detail(new T.MeshStandardMaterial({ color: 0x0f6f92, roughness: 0.92, envMapIntensity: 0.4 }), { scale: 0.7, bump: 0.35, tint: 0.09 });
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
  let woodMat = new T.MeshPhysicalMaterial({ map: woodTex(), roughness: 0.42, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const railGroup = new T.Group(); scene.add(railGroup);
  const OUT = CUSH + RAIL;
  // the rails are one wooden frame whose inner edge opens out into each pocket
  const frameShape = new T.Shape(rectPts(L / 2 + OUT, W / 2 + OUT)); frameShape.holes.push(new T.Shape(outline(L / 2 + CUSH, W / 2 + CUSH, "grow")));
  const frameGeo = scaleUv(new T.ExtrudeGeometry(frameShape, { depth: RAIL_H, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2, curveSegments: 48 }), 1 / 360, 1 / 60);
  const railFrame = new T.Mesh(frameGeo, woodMat); railFrame.rotation.x = -Math.PI / 2; railFrame.position.y = -1.2; railFrame.castShadow = true; railFrame.receiveShadow = true; railGroup.add(railFrame);
  // the body under the felt, with a shaft under every pocket
  const apronShape = new T.Shape(rectPts(L / 2 + OUT - 3, W / 2 + OUT - 3));
  for (const c of HOLES) apronShape.holes.push(new T.Shape().absarc(c.x, -c.z, c.r + 0.5, 0, Math.PI * 2, true));
  const apron = new T.Mesh(new T.ExtrudeGeometry(apronShape, { depth: 70, bevelEnabled: false, curveSegments: 40 }), new T.MeshStandardMaterial({ color: 0x24130a, roughness: 0.6 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -71.5; apron.receiveShadow = true; scene.add(apron); // top sits just under the felt
  const pearl = new T.MeshStandardMaterial({ color: 0xf3ead2, roughness: 0.25, metalness: 0.2 });
  const diamond = (x, z) => { const m = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 1, 20), pearl); m.position.set(x, RAIL_H + 0.3, z); railGroup.add(m); };
  for (let i = 1; i < 8; i++) if (i !== 4) { diamond(wx(L * i / 8), -(W / 2 + CUSH + RAIL / 2)); diamond(wx(L * i / 8), W / 2 + CUSH + RAIL / 2); }
  for (let i = 1; i < 4; i++) { diamond(-(L / 2 + CUSH + RAIL / 2), wz(W * i / 4)); diamond(L / 2 + CUSH + RAIL / 2, wz(W * i / 4)); }
  const hole = new T.MeshBasicMaterial({ color: 0x030303 });
  const leather = new T.MeshStandardMaterial({ color: 0x1b120c, roughness: 0.55 });
  const chrome = new T.MeshStandardMaterial({ color: 0xd8dde3, roughness: 0.18, metalness: 0.95 });
  // a leather liner you can see down into: a tapered open shaft, darker toward the bottom, with a floor
  // The liner is lit brown leather at the lip, shading into the dark, so you read it as a hole and not a black lid.
  const linerTex = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#8a5f3b"); gr.addColorStop(0.18, "#5a3b23"); gr.addColorStop(0.55, "#24160d"); gr.addColorStop(1, "#0b0705"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#00000055"; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } // leather panels
    g.setLineDash([5, 5]); g.strokeStyle = "#d9b48455"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 10); g.lineTo(w, 10); g.stroke(); g.setLineDash([]); // the stitching under the lip
  });
  const linerMat = new T.MeshStandardMaterial({ map: linerTex, roughness: 0.75, side: T.DoubleSide });
  // the bottom of the pocket: a woven net you can see through to the dark
  const netTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#0a0705"; g.fillRect(0, 0, w, h); g.strokeStyle = "#7a5636"; g.lineWidth = 3;
    for (let i = -h; i < w + h; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + h, 0); g.stroke(); }
    const v = g.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.5); v.addColorStop(0, "#00000000"); v.addColorStop(1, "#000000b0"); g.fillStyle = v; g.fillRect(0, 0, w, h);
  });
  const netMat = new T.MeshStandardMaterial({ map: netTex, roughness: 0.9 });
  for (const c of HOLES) {
    // the shaft narrows as it goes down, so from above you see its walls as a lit funnel, then the net at the bottom
    const liner = new T.Mesh(new T.CylinderGeometry(c.r, c.r * 0.58, 50, 48, 1, true), linerMat);
    liner.position.set(c.x, -25, c.z); liner.receiveShadow = true; scene.add(liner);
    const floor = new T.Mesh(new T.CircleGeometry(c.r * 0.58, 40), netMat); floor.rotation.x = -Math.PI / 2; floor.position.set(c.x, -49.5, c.z); floor.receiveShadow = true; scene.add(floor);
    // the leather facing and the chrome only run around the outside of the opening, never over the felt
    const arc = c.side ? Math.PI : Math.PI * 1.5;
    // center the arc on the side facing away from the table. A torus arc runs from local angle 0 to arc; laid flat
    // (rotation.x = -90 degrees, z turned first) local angle t lands at world angle -(t + turn), so this centers it outward.
    const turn = -Math.atan2(c.z, c.x) - arc / 2;
    const rim = new T.Mesh(new T.TorusGeometry(c.r + 1.5, 3.2, 12, 48, arc), leather); rim.rotation.x = -Math.PI / 2; rim.rotation.z = turn; rim.position.set(c.x, RAIL_H + 0.2, c.z); rim.castShadow = true; scene.add(rim);
    const cap = new T.Mesh(new T.TorusGeometry(c.r * 1.18 + 1.5, 2.2, 10, 48, arc), chrome);
    cap.rotation.x = -Math.PI / 2; cap.rotation.z = turn; cap.position.set(c.x, RAIL_H + 1.2, c.z); scene.add(cap);
  }

  // ---- the room the table stands in: a boarded floor and a rug, fading into the dark ----
  { const boards = canvasTex(1024, 1024, (g, w, hh) => { for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const v = Math.random(), px = (x + (y % 2) * 0.5) * w / 2, py = y * hh / 8; g.fillStyle = `hsl(${22 + v * 8} ${42 + v * 10}% ${13 + v * 7}%)`; g.fillRect(px, py, w / 2, hh / 8); g.save(); g.beginPath(); g.rect(px, py, w / 2, hh / 8); g.clip(); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${Math.random() < 0.6 ? "0,0,0" : "255,190,120"},${0.05 + Math.random() * 0.12})`; g.lineWidth = 0.6 + Math.random() * 2; const yy = py + Math.random() * hh / 8, a = Math.random() * 6; g.beginPath(); for (let q = 0; q <= w / 2; q += 16) g.lineTo(px + q, yy + Math.sin(q * 0.012 + a) * 5); g.stroke(); } g.restore(); g.strokeStyle = "#0008"; g.lineWidth = 3; g.strokeRect(px, py, w / 2, hh / 8); } }, [7, 7]);
    const fl = new T.Mesh(new T.PlaneGeometry(5200, 5200), new T.MeshPhysicalMaterial({ map: boards, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -330; fl.receiveShadow = true; scene.add(fl);
    const rug = new T.Mesh(new T.PlaneGeometry(1700, 1150), detail(new T.MeshStandardMaterial({ roughness: 1, map: canvasTex(1024, 692, (g, w, hh) => { g.fillStyle = "#4a1420"; g.fillRect(0, 0, w, hh); for (const [i, c, l] of [[18, "#d9a441", 5], [34, "#1c3a4a", 14], [52, "#d9a441", 3], [74, "#7a2434", 10]]) { g.strokeStyle = c; g.lineWidth = l; g.strokeRect(i, i, w - i * 2, hh - i * 2); } g.fillStyle = "#d9a44155"; for (let y = 110; y < hh - 90; y += 52) for (let x = 110 + (y / 52 % 2) * 30; x < w - 90; x += 60) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 12, y); g.lineTo(x, y + 14); g.lineTo(x - 12, y); g.fill(); } }) }), { scale: 0.18, bump: 1.4, tint: 0.3 })); rug.rotation.x = -Math.PI / 2; rug.position.y = -326; rug.receiveShadow = true; scene.add(rug);
    const legM = new T.MeshPhysicalMaterial({ color: 0x2a150b, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.15 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const lg = new T.Mesh(new T.LatheGeometry([[0, 0], [26, 0], [30, 14], [22, 30], [30, 60], [36, 130], [28, 190], [34, 240], [40, 262]].map(([x, y]) => new T.Vector2(x, y)), 36), legM); lg.position.set(sx * (L / 2 - 20), -328, sz * (W / 2 - 10)); lg.castShadow = lg.receiveShadow = true; scene.add(lg); } }

  // ---- balls ----
  const geo = new T.SphereGeometry(R, 48, 32);
  const balls = new Map();
  function ballMesh(n) {
    let b = balls.get(n);
    if (b) return b;
    const mat = new T.MeshPhysicalMaterial({ map: ballTex(n), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0, envMapIntensity: 1.3 });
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
    // a pocketed ball rolls over the lip, then falls down the shaft; the edge of the hole hides it as it goes
    for (const s of state.sinking ?? []) {
      const d = s.d ?? s.k, h = HOLES.reduce((b, c) => (Math.hypot(wx(s.x) - c.x, wz(s.y) - c.z) < Math.hypot(wx(s.x) - b.x, wz(s.y) - b.z) ? c : b));
      // while it falls it also drifts to the middle of the shaft, so it never clips the liner
      placeBall(s.n, s.x + (h.x + L / 2 - s.x) * d, s.y + (h.z + W / 2 - s.y) * d, { drop: d * (50 - R * 2) }); seen.add(s.n);
    }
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
    shot.draw({ focus: camera.position.length(), spread: 0, time: performance.now() / 1000 % 10, light: matchMedia("(pointer: coarse)").matches });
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
  function destroy() { ro.disconnect(); shot.destroy(); renderer.dispose(); }
  onReady();
  return { render, pick, setView, get view() { return viewMode; }, destroy };
}
