// Pink desk robot arm: writes a name with a pen (inverse kinematics), then follows the cursor.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const NAME = 'Miranda Kong';
const C = {
  bg: '#f7dfe3',
  table: '#f4ebdf',
  tableEdge: '#e6d6c3',
  paper: '#fffaf3',
  rose: '#e7849b',
  blush: '#f4b8c4',
  cream: '#fbf1e4',
  cherry: '#9d1c36',
  ink: '#3b1d2b',
  chrome: '#e9e4e6',
};

const canvas = document.getElementById('arm');
const stage = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(C.bg);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
const CAM = { pos: new THREE.Vector3(0.05, 1.55, 1.9), target: new THREE.Vector3(0, 0.12, -0.12) };

// lights
scene.add(new THREE.HemisphereLight('#fff4f6', '#e7b9c2', 1.1));
const key = new THREE.DirectionalLight('#fff1e8', 2.4);
key.position.set(-1.6, 2.8, 1.4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 8 });
key.shadow.bias = -0.0003;
key.shadow.radius = 4;
scene.add(key);
const rim = new THREE.DirectionalLight('#ffd6e0', 1.0);
rim.position.set(2, 1.5, -2);
scene.add(rim);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...o });
const enamel = M(C.rose, { roughness: 0.32 });
const enamelLight = M(C.blush, { roughness: 0.35 });
const cream = M(C.cream, { roughness: 0.5 });
const chrome = M(C.chrome, { roughness: 0.18, metalness: 1 });
const cherry = M(C.cherry, { roughness: 0.3 });
const dark = M('#2c2027', { roughness: 0.5 });
function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const UP = new THREE.Vector3(0, 1, 0);
function between(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  m.scale.set(1, d.length(), 1);
}

// ---------- table + paper ----------
const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.08, 96), M(C.table, { roughness: 0.7 }));
tableTop.position.y = -0.04;
tableTop.receiveShadow = true;
tableTop.scale.z = 0.62;
scene.add(tableTop);
const edge = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.025, 12, 120), M(C.tableEdge, { roughness: 0.5 }));
edge.rotation.x = Math.PI / 2;
edge.scale.y = 0.62;
edge.position.y = -0.005;
scene.add(edge);

const PAPER = { w: 1.04, d: 0.34, z: 0.14 };
const inkCanvas = document.createElement('canvas');
inkCanvas.width = 2048;
inkCanvas.height = Math.round(2048 * (PAPER.d / PAPER.w));
const ink = inkCanvas.getContext('2d');
function clearPaper() {
  ink.fillStyle = C.paper;
  ink.fillRect(0, 0, inkCanvas.width, inkCanvas.height);
  ink.strokeStyle = 'rgba(231,132,155,.35)';
  ink.lineWidth = 2;
  for (let y = 70; y < inkCanvas.height; y += 70) {
    ink.beginPath();
    ink.moveTo(0, y);
    ink.lineTo(inkCanvas.width, y);
    ink.stroke();
  }
  ink.strokeStyle = 'rgba(157,28,54,.35)';
  ink.beginPath();
  ink.moveTo(150, 0);
  ink.lineTo(150, inkCanvas.height);
  ink.stroke();
  inkTex.needsUpdate = true;
}
const inkTex = new THREE.CanvasTexture(inkCanvas);
inkTex.colorSpace = THREE.SRGBColorSpace;
inkTex.anisotropy = 8;
const paper = new THREE.Mesh(new THREE.PlaneGeometry(PAPER.w, PAPER.d), new THREE.MeshStandardMaterial({ map: inkTex, roughness: 0.9 }));
paper.rotation.x = -Math.PI / 2;
paper.rotation.z = 0.02;
paper.position.set(0, 0.002, PAPER.z);
paper.receiveShadow = true;
scene.add(paper);
clearPaper();
// world (x,z) on paper -> ink canvas px
const paperInv = new THREE.Matrix4();
function toInk(p) {
  paper.updateMatrixWorld();
  paperInv.copy(paper.matrixWorld).invert();
  const l = p.clone().applyMatrix4(paperInv);
  return [(l.x / PAPER.w + 0.5) * inkCanvas.width, (0.5 - l.y / PAPER.d) * inkCanvas.height];
}

// ---------- the arm ----------
const BASE = new THREE.Vector3(0, 0, -0.36);
const SH = 0.27; // shoulder height
const L1 = 0.42;
const L2 = 0.4;
const TOOL = 0.17; // wrist to pen tip

const base = new THREE.Group();
base.position.copy(BASE);
scene.add(base);
const foot = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 64), enamel);
foot.position.y = 0.025;
base.add(foot);
const ring = mesh(new THREE.TorusGeometry(0.175, 0.012, 16, 64), chrome);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.052;
base.add(ring);
const badgeTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = C.cream;
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = C.cherry;
  g.lineWidth = 6;
  g.strokeRect(8, 8, 240, 112);
  g.fillStyle = C.cherry;
  g.font = 'italic 700 64px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('MK', 128, 86);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// turret (rotates with J1)
const turret = new THREE.Group();
turret.position.y = 0.055;
base.add(turret);
const drum = mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.1, 64), cream);
drum.position.y = 0.05;
turret.add(drum);
const badge = mesh(new THREE.PlaneGeometry(0.08, 0.04), new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 }), false);
badge.position.set(0, 0.05, 0.123);
badge.rotation.x = -0.1;
turret.add(badge);
for (const s of [-1, 1]) {
  const cheek = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.12), enamel);
  cheek.geometry.translate(0, 0.09, 0);
  cheek.position.set(0.07 * s, 0.1, 0);
  turret.add(cheek);
}

// links + joints, placed each frame from IK points
const linkGeo = new THREE.CylinderGeometry(1, 1, 1, 40);
const upper = mesh(linkGeo, enamel);
const fore = mesh(linkGeo, enamelLight);
scene.add(upper, fore);
const jointGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
const shoulderJ = mesh(jointGeo, chrome);
const elbowJ = mesh(jointGeo, chrome);
const wristJ = mesh(jointGeo, chrome);
const capGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
const caps = [mesh(capGeo, cherry), mesh(capGeo, cherry), mesh(capGeo, cherry)];
scene.add(shoulderJ, elbowJ, wristJ, ...caps);
// little cable that drapes along the arm
const cableMat = M(C.cherry, { roughness: 0.6 });
let cable = null;

// gripper + pen
const hand = new THREE.Group();
scene.add(hand);
const palm = mesh(new THREE.BoxGeometry(0.07, 0.045, 0.05), cream);
palm.position.y = -0.03;
hand.add(palm);
for (const s of [-1, 1]) {
  const f = mesh(new THREE.BoxGeometry(0.012, 0.06, 0.03), chrome);
  f.position.set(0.022 * s, -0.08, 0);
  hand.add(f);
}
const pen = new THREE.Group();
hand.add(pen);
const barrel = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 24), cherry);
barrel.position.y = -0.055;
const nib = mesh(new THREE.ConeGeometry(0.011, 0.03, 24), chrome);
nib.rotation.x = Math.PI;
nib.position.y = -0.155;
const clip = mesh(new THREE.BoxGeometry(0.004, 0.06, 0.006), chrome);
clip.position.set(0, 0.0, 0.013);
pen.add(barrel, nib, clip);

// ---------- props: yarn ball + hook, film camera, tiny turbine ----------
function yarnBall() {
  const g = new THREE.Group();
  const ballMat = M('#f2a7b8', { roughness: 0.95 });
  const ball = mesh(new THREE.SphereGeometry(0.06, 32, 24), ballMat);
  g.add(ball);
  const strandMat = M('#e58fa3', { roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const t = mesh(new THREE.TorusGeometry(0.061, 0.0035, 6, 48), strandMat);
    t.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    g.add(t);
  }
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, -0.03, 0.02), new THREE.Vector3(0.12, -0.055, 0.06), new THREE.Vector3(0.2, -0.058, 0.02), new THREE.Vector3(0.26, -0.058, 0.09)]);
  g.add(mesh(new THREE.TubeGeometry(tail, 40, 0.0035, 6), strandMat));
  const hook = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 10), M('#c9a227', { metalness: 0.8, roughness: 0.3 }));
  hook.rotation.z = Math.PI / 2 - 0.3;
  hook.position.set(0.02, -0.05, 0.09);
  g.add(hook);
  g.position.set(-0.78, 0.06, 0.02);
  return g;
}
function filmCamera() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.16, 0.09, 0.06), M('#2c2027', { roughness: 0.6 }));
  body.position.y = 0.045;
  const topPlate = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.06), chrome);
  topPlate.position.y = 0.1;
  const lens = mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.05, 32), chrome);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0.02, 0.045, 0.05);
  const glass = mesh(new THREE.CircleGeometry(0.022, 32), M('#3a5a7a', { metalness: 0.6, roughness: 0.05 }));
  glass.position.set(0.02, 0.045, 0.0755);
  const knob = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 16), chrome);
  knob.position.set(-0.05, 0.115, 0);
  g.add(body, topPlate, lens, glass, knob);
  g.position.set(0.8, 0, -0.02);
  g.rotation.y = -0.6;
  return g;
}
function turbine() {
  const g = new THREE.Group();
  const w = M('#fffaf6', { roughness: 0.35 });
  const b = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 32), enamel);
  b.position.y = 0.01;
  const tower = mesh(new THREE.CylinderGeometry(0.008, 0.013, 0.42, 16), w);
  tower.position.y = 0.23;
  const nac = mesh(new THREE.CapsuleGeometry(0.016, 0.05, 6, 12), w);
  nac.rotation.x = Math.PI / 2;
  nac.position.set(0, 0.44, -0.01);
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.44, 0.03);
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Group();
    h.rotation.z = (i / 3) * Math.PI * 2;
    const blade = mesh(new THREE.BoxGeometry(0.018, 0.15, 0.004), w);
    blade.position.y = 0.075;
    h.add(blade);
    rotor.add(h);
  }
  g.add(b, tower, nac, rotor);
  g.position.set(-0.62, 0, -0.42);
  g.userData.rotor = rotor;
  return g;
}
const yarn = yarnBall();
const cam = filmCamera();
const mini = turbine();
scene.add(yarn, cam, mini);
const mug = new THREE.Group();
const mugBody = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 32), M(C.cream, { roughness: 0.3 }));
mugBody.position.y = 0.05;
const mugBand = mesh(new THREE.CylinderGeometry(0.0455, 0.0455, 0.02, 32), enamel);
mugBand.position.y = 0.07;
const handle = mesh(new THREE.TorusGeometry(0.028, 0.008, 10, 24), M(C.cream, { roughness: 0.3 }));
handle.position.set(0.05, 0.05, 0);
mug.add(mugBody, mugBand, handle);
mug.position.set(0.66, 0, -0.42);
scene.add(mug);

// ---------- IK ----------
const state = { yaw: 0, j2: 0, j3: 0, j4: 0 };
const P = { S: new THREE.Vector3(), E: new THREE.Vector3(), W: new THREE.Vector3(), T: new THREE.Vector3() };
function solve(target) {
  const dx = target.x - BASE.x;
  const dz = target.z - BASE.z;
  const yaw = Math.atan2(dx, dz);
  const u = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const r = Math.hypot(dx, dz);
  const sy = BASE.y + 0.055 + SH;
  const wr = r;
  const wy = target.y + TOOL;
  let d = Math.hypot(wr, wy - sy);
  const maxD = L1 + L2 - 0.002;
  const minD = Math.abs(L1 - L2) + 0.05;
  const k = d > maxD ? maxD / d : d < minD ? minD / d : 1;
  const wr2 = wr * k;
  const wy2 = sy + (wy - sy) * k;
  d = Math.hypot(wr2, wy2 - sy);
  const a = Math.atan2(wy2 - sy, wr2);
  const b = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e = a + b; // elbow up
  const er = L1 * Math.cos(e);
  const ey = sy + L1 * Math.sin(e);
  const at = (rr, yy, out) => out.set(BASE.x + u.x * rr, yy, BASE.z + u.z * rr);
  at(0, sy, P.S);
  at(er, ey, P.E);
  at(wr2, wy2, P.W);
  P.T.copy(P.W).add(new THREE.Vector3(0, -TOOL, 0));
  state.yaw = yaw;
  state.j2 = e;
  const fa = Math.atan2(wy2 - ey, wr2 - er);
  state.j3 = fa - e;
  state.j4 = -Math.PI / 2 - fa;
  return u;
}
function pose(u) {
  turret.rotation.y = state.yaw;
  between(upper, P.S, P.E);
  upper.scale.x = upper.scale.z = 0.034;
  between(fore, P.E, P.W);
  fore.scale.x = fore.scale.z = 0.027;
  const axis = new THREE.Vector3(u.z, 0, -u.x); // joint axis: horizontal, across the arm
  const q = new THREE.Quaternion().setFromUnitVectors(UP, axis);
  [[shoulderJ, P.S, 0.058, 0.12], [elbowJ, P.E, 0.046, 0.1], [wristJ, P.W, 0.036, 0.08]].forEach(([j, p, r, w], i) => {
    j.position.copy(p);
    j.quaternion.copy(q);
    j.scale.set(r, w, r);
    caps[i].position.copy(p).addScaledVector(axis, w / 2 + 0.002);
    caps[i].quaternion.copy(q);
    caps[i].scale.set(r * 0.55, 0.006, r * 0.55);
  });
  hand.position.copy(P.W);
  hand.rotation.set(0, state.yaw, 0);
  // drape a cable from the turret to the elbow
  const mid = P.S.clone().lerp(P.E, 0.5).add(new THREE.Vector3(0, -0.03, 0)).addScaledVector(axis, -0.05);
  const pts = [P.S.clone().addScaledVector(axis, -0.07).add(new THREE.Vector3(0, -0.12, 0)), mid, P.E.clone().addScaledVector(axis, -0.05)];
  if (cable) {
    cable.geometry.dispose();
    scene.remove(cable);
  }
  cable = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.006, 6), cableMat);
  scene.add(cable);
}

// ---------- the name as pen strokes ----------
// Render the name in a script font, thin it to a 1px skeleton, then trace the skeleton into strokes.
async function nameStrokes() {
  try { await document.fonts.load('140px "Dancing Script"'); } catch (e) { /* fall back to cursive */ }
  const W = 900;
  const H = 260;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  let size = 150;
  g.font = `700 ${size}px "Dancing Script", cursive`;
  while (g.measureText(NAME).width > W - 60 && size > 40) g.font = `700 ${(size -= 4)}px "Dancing Script", cursive`;
  g.fillText(NAME, W / 2, H / 2 + 6);
  const data = g.getImageData(0, 0, W, H).data;
  const img = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) img[i] = data[i * 4] > 110 ? 1 : 0;
  // Zhang-Suen thinning
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : img[y * W + x]);
  let changed = true;
  while (changed) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      const kill = [];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!img[y * W + x]) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const B = p.reduce((s, v) => s + v, 0);
        if (B < 2 || B > 6) continue;
        let A = 0;
        for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) A++;
        if (A !== 1) continue;
        if (step === 0 && (p[0] * p[2] * p[4] || p[2] * p[4] * p[6])) continue;
        if (step === 1 && (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
        kill.push(y * W + x);
      }
      if (kill.length) changed = true;
      kill.forEach((i) => { img[i] = 0; });
    }
  }
  // trace
  const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const seen = new Uint8Array(W * H);
  const deg = (x, y) => N8.reduce((s, [dx, dy]) => s + at(x + dx, y + dy), 0);
  const pts = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img[y * W + x]) pts.push([x, y]);
  pts.sort((a, b) => a[0] - b[0]);
  const strokes = [];
  const walk = (sx, sy) => {
    const s = [[sx, sy]];
    seen[sy * W + sx] = 1;
    let x = sx;
    let y = sy;
    let pdx = 0;
    let pdy = 0;
    for (;;) {
      let best = null;
      let bestScore = -9;
      for (const [dx, dy] of N8) {
        const nx = x + dx;
        const ny = y + dy;
        if (!at(nx, ny) || seen[ny * W + nx]) continue;
        const score = dx * pdx + dy * pdy - (Math.abs(dx) + Math.abs(dy) === 2 ? 0.1 : 0);
        if (score > bestScore) { bestScore = score; best = [dx, dy]; }
      }
      if (!best) break;
      x += best[0];
      y += best[1];
      pdx = best[0];
      pdy = best[1];
      seen[y * W + x] = 1;
      s.push([x, y]);
    }
    return s;
  };
  // start at endpoints first (left to right), then any leftovers (loops)
  for (const pass of [1, 2]) {
    for (const [x, y] of pts) {
      if (seen[y * W + x]) continue;
      if (pass === 1 && deg(x, y) !== 1) continue;
      const s = walk(x, y);
      if (s.length > 6) strokes.push(s);
    }
  }
  // order strokes left to right by start, flipping any that start on their right end
  strokes.forEach((s) => { if (s[0][0] > s[s.length - 1][0] + 30) s.reverse(); });
  strokes.sort((a, b) => Math.min(a[0][0], a[a.length - 1][0]) - Math.min(b[0][0], b[b.length - 1][0]));
  // map to paper (world) with light smoothing
  paper.updateMatrixWorld();
  const scaleX = (PAPER.w * 0.86) / W;
  return strokes.map((s) => {
    const out = [];
    for (let i = 0; i < s.length; i += 2) {
      const [px, py] = s[i];
      const l = new THREE.Vector3((px - W / 2) * scaleX, -(py - H / 2) * scaleX, 0);
      out.push(l.applyMatrix4(paper.matrixWorld));
    }
    return out;
  });
}

// ---------- behaviour ----------
const target = new THREE.Vector3(0, 0.16, 0.05);
const goal = target.clone();
let mode = 'idle'; // writing | follow
let plan = null;
const SPEED = 0.6; // m/s while writing
async function write() {
  clearPaper();
  const strokes = await nameStrokes();
  // flatten into a list of moves; pen lifts between strokes
  const moves = [];
  const lift = 0.035;
  strokes.forEach((s) => {
    const first = s[0].clone();
    moves.push({ p: first.clone().setY(lift), down: false });
    moves.push({ p: first.clone().setY(0.002), down: false });
    s.forEach((p) => moves.push({ p: p.clone().setY(0.002), down: true }));
    moves.push({ p: s[s.length - 1].clone().setY(lift), down: false });
  });
  moves.push({ p: new THREE.Vector3(0.1, 0.18, -0.02), down: false });
  plan = { moves, i: 0 };
  mode = 'writing';
  setMode('WRITING');
}
let lastInk = null;
function stepWriting(dt) {
  let budget = SPEED * dt;
  while (budget > 0 && plan.i < plan.moves.length) {
    const m = plan.moves[plan.i];
    const d = target.distanceTo(m.p);
    const speedScale = m.down ? 1 : 1.8;
    if (d <= budget * speedScale) {
      budget -= d / speedScale;
      const from = target.clone();
      target.copy(m.p);
      if (m.down) drawInk(from, target);
      else lastInk = null;
      plan.i++;
    } else {
      const from = target.clone();
      target.addScaledVector(m.p.clone().sub(target).normalize(), budget * speedScale);
      if (m.down) drawInk(from, target);
      budget = 0;
    }
  }
  if (plan.i >= plan.moves.length) {
    mode = 'follow';
    setMode('FOLLOW');
    document.body.classList.add('written');
  }
}
function drawInk(a, b) {
  const [ax, ay] = toInk(a);
  const [bx, by] = toInk(b);
  ink.strokeStyle = C.ink;
  ink.lineCap = 'round';
  ink.lineJoin = 'round';
  ink.lineWidth = 9;
  ink.beginPath();
  ink.moveTo(ax, ay);
  ink.lineTo(bx, by);
  ink.stroke();
  inkTex.needsUpdate = true;
}

// cursor follow
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.09);
const hit = new THREE.Vector3();
let pointerIn = false;
stage.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  pointerIn = true;
});
stage.addEventListener('pointerleave', () => { pointerIn = false; });

// ---------- teach pendant ----------
const readout = { j1: document.getElementById('j1'), j2: document.getElementById('j2'), j3: document.getElementById('j3'), j4: document.getElementById('j4') };
const modeEl = document.getElementById('mode');
function setMode(m) { if (modeEl) modeEl.textContent = m; }
document.getElementById('again')?.addEventListener('click', () => write());
const deg = (r) => `${(r * 180 / Math.PI).toFixed(1).padStart(6, ' ')}°`;

// ---------- loop ----------
function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const narrow = w / h < 1;
  camera.fov = narrow ? 44 : 30;
  camera.position.copy(CAM.pos).multiplyScalar(narrow ? 1.25 : 1);
  camera.lookAt(CAM.target);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let ui = 0;
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (mode === 'writing') stepWriting(dt);
  else if (mode === 'follow') {
    if (pointerIn) {
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, hit)) goal.copy(hit);
    } else {
      goal.set(Math.sin(t * 0.5) * 0.35, 0.14 + Math.sin(t * 0.9) * 0.04, 0.02 + Math.cos(t * 0.5) * 0.08);
    }
    // stay reachable and off the base
    const v = goal.clone().sub(BASE).setY(0);
    const r = v.length();
    if (r > 0.78) goal.copy(BASE).add(v.multiplyScalar(0.78 / r)).setY(goal.y);
    if (r < 0.2) goal.copy(BASE).add(v.multiplyScalar(0.2 / Math.max(r, 1e-3))).setY(goal.y);
    target.lerp(goal, Math.min(1, dt * 6));
  }
  const u = solve(target);
  pose(u);
  mini.userData.rotor.rotation.z += dt * 2.2;
  if ((ui += dt) > 0.08) {
    ui = 0;
    if (readout.j1) {
      readout.j1.textContent = deg(state.yaw);
      readout.j2.textContent = deg(state.j2);
      readout.j3.textContent = deg(state.j3);
      readout.j4.textContent = deg(state.j4);
    }
  }
  renderer.render(scene, camera);
}
tick();
document.body.classList.add('ready');
setTimeout(write, 700);
