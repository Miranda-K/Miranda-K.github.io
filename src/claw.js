// A ceiling-hung claw arm writes a name in neon on the glass of the screen, then roams a table of projects.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { openPanel, closePanel } from './panel.js';
import './lightbox.js';

const NAME = 'Miranda Kong';
const FONT = '"Mrs Saint Delafield"';
const UI_FONT = '"Instrument Sans", system-ui, sans-serif'; // any text drawn on prop screens
const C = { bg: '#141117', floor: '#151218', pink: '#cc4187', soft: '#d98fb2', core: '#ffe6f2', violet: '#6f6680', gold: '#e8dccb' };

// ---------- renderer ----------
const canvas = document.getElementById('arm');
const stage = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // bloom is costly; 1.5x still looks crisp
// prefers-reduced-motion: finished name, still arm, render only when something changes
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => rmq.matches;
let dirty = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.background = new THREE.Color(C.bg);
scene.fog = new THREE.Fog(C.bg, 3.4, 7.5);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;
const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 60);
const CAM = { pos: new THREE.Vector3(0, 1.62, 3.15), target: new THREE.Vector3(0, 0.7, 0.0) };
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.85));
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight('#d9d4ff', '#1a0d14', 0.5));
const key = new THREE.DirectionalLight('#f3eeff', 1.8);
key.position.set(-1.4, 3.2, 1.8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 10 });
key.shadow.bias = -0.0003;
key.shadow.radius = 4;
scene.add(key);
const rimA = new THREE.DirectionalLight(C.pink, 2.4);
rimA.position.set(2.2, 1.4, -2);
const rimB = new THREE.DirectionalLight(C.violet, 1.8);
rimB.position.set(-2.4, 1.0, -1.2);
const warm = new THREE.PointLight(C.gold, 0.9, 3, 2);
warm.position.set(1.1, 0.7, 0.7);
scene.add(rimA, rimB, warm);

// ---------- materials + helpers ----------
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...o });
const glow = (i = 2.2, color = C.pink) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: i, roughness: 0.4 });
const gloss = M('#111014', { roughness: 0.22, metalness: 0.35 });
const glossB = M('#1d1a22', { roughness: 0.3, metalness: 0.45 });
const steel = M('#5d5864', { roughness: 0.3, metalness: 1 });
const brass = M('#b8893a', { roughness: 0.32, metalness: 1 });
const neon = glow(1.7);
const neonSoft = glow(1.3, C.soft);
const neonViolet = glow(1.8, C.violet);
const neonGold = glow(1.6, C.gold);
function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const ZAX = new THREE.Vector3(0, 0, 1);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function between(m, a, b) {
  const d = V().subVectors(b, a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  m.scale.set(1, d.length(), 1);
}
function gearGeo(r, teeth, depth, thick, hole = r * 0.35) {
  const s = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = i % 4 === 0 || i % 4 === 3 ? r - depth : r;
    const p = [Math.cos(a) * rr, Math.sin(a) * rr];
    if (i === 0) s.moveTo(...p); else s.lineTo(...p);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  // spokes as extra holes
  if (r > 0.05) {
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * Math.PI * 2;
      const hp = new THREE.Path();
      const ri = hole + 0.012;
      const ro = r - depth - 0.012;
      hp.moveTo(Math.cos(a0 + 0.18) * ri, Math.sin(a0 + 0.18) * ri);
      hp.lineTo(Math.cos(a0 + 0.18) * ro, Math.sin(a0 + 0.18) * ro);
      hp.absarc(0, 0, ro, a0 + 0.18, a0 + 1.0, false);
      hp.lineTo(Math.cos(a0 + 1.0) * ri, Math.sin(a0 + 1.0) * ri);
      hp.absarc(0, 0, ri, a0 + 1.0, a0 + 0.18, true);
      s.holes.push(hp);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 24 });
  g.translate(0, 0, -thick / 2);
  return g;
}
// orient an object so its local Z is `axis`, then spin it by `ang` about that axis
const _q = new THREE.Quaternion();
function onAxis(obj, axis, ang = 0) {
  obj.quaternion.setFromUnitVectors(ZAX, axis);
  obj.quaternion.premultiply(_q.setFromAxisAngle(axis, ang));
}

// ---------- floor, table ----------
const gridTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = C.pink;
  g.globalAlpha = 0.5;
  g.lineWidth = 2;
  g.strokeRect(0, 0, 256, 256);
  g.globalAlpha = 0.16;
  g.lineWidth = 1;
  for (let i = 64; i < 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(52, 52);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), M(C.floor, { roughness: 0.3, metalness: 0.6, emissive: '#fff', emissiveMap: gridTex, emissiveIntensity: 0.5 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.081;
floor.receiveShadow = true;
scene.add(floor);
const TABLE = { rx: 2.25, rz: 1.3 };
const PS = 1.45; // prop scale
const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.01, 0.08, 140), M('#1c1527', { roughness: 0.25, metalness: 0.55 }));
tableTop.scale.set(TABLE.rx, 1, TABLE.rz);
tableTop.position.y = -0.04;
tableTop.receiveShadow = true;
scene.add(tableTop);
for (const [y, mat, r] of [[0.0, neon, 0.006], [-0.075, neonSoft, 0.003]]) {
  const e = new THREE.Mesh(new THREE.TorusGeometry(1, r / TABLE.rz, 8, 200), mat);
  e.rotation.x = Math.PI / 2;
  e.scale.set(TABLE.rx + 0.005, TABLE.rz + 0.005, 1);
  e.position.y = y;
  scene.add(e);
}

// ---------- the glass "screen" the name is written on ----------
const PANE = { w: 1.5, h: 0.46, c: V(0, 1.12, 0.5) };
const paneN = V().subVectors(CAM.pos, PANE.c).normalize(); // faces the camera
const paneR = V().crossVectors(UP, paneN).normalize();
const paneU = V().crossVectors(paneN, paneR).normalize();
// phones get a bigger name, lifted clear of the table (k = scale, up = shift along the glass)
const PV = { k: 1, up: 0 };
const paneAt = (lx, ly, dz = 0) => PANE.c.clone().addScaledVector(paneR, lx * PV.k).addScaledVector(paneU, ly * PV.k + PV.up).addScaledVector(paneN, dz);
const IW = 2048;
const IH = Math.round(IW * PANE.h / PANE.w);
const mk = () => { const c = document.createElement('canvas'); c.width = IW; c.height = IH; return [c, c.getContext('2d')]; };
const [inkC, ink] = mk();
const [glowC, gg] = mk();
const [coreC, cg] = mk();
const [frameC, fg] = mk();
(() => {
  fg.strokeStyle = 'rgba(255,140,192,.55)';
  fg.lineWidth = 3;
  const k = 40;
  for (const [x, y, sx, sy] of [[6, 6, 1, 1], [IW - 6, 6, -1, 1], [6, IH - 6, 1, -1], [IW - 6, IH - 6, -1, -1]]) {
    fg.beginPath(); fg.moveTo(x, y + k * sy); fg.lineTo(x, y); fg.lineTo(x + k * sx, y); fg.stroke();
  }
})();
const inkTex = new THREE.CanvasTexture(inkC);
inkTex.colorSpace = THREE.SRGBColorSpace;
const pane = new THREE.Mesh(new THREE.PlaneGeometry(PANE.w, PANE.h), new THREE.MeshBasicMaterial({ map: inkTex, color: new THREE.Color(1.6, 1.6, 1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
pane.position.copy(PANE.c);
pane.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(paneR, paneU, paneN));
pane.renderOrder = 10;
scene.add(pane);
let frameAlpha = 0;
function composite() {
  ink.clearRect(0, 0, IW, IH);
  ink.globalAlpha = frameAlpha;
  ink.drawImage(frameC, 0, 0);
  ink.globalAlpha = 1;
  ink.drawImage(glowC, 0, 0);
  ink.drawImage(coreC, 0, 0);
  inkTex.needsUpdate = true;
  dirty = true;
}
function clearPane() { gg.clearRect(0, 0, IW, IH); cg.clearRect(0, 0, IW, IH); composite(); }
const toPx = (lx, ly) => [(lx / PANE.w + 0.5) * IW, (0.5 - ly / PANE.h) * IH];
function drawInk(a, b) {
  const [ax, ay] = toPx(a.x, a.y);
  const [bx, by] = toPx(b.x, b.y);
  for (const [g, color, w] of [[gg, 'rgba(204,65,135,.9)', 16], [cg, C.core, 4.5]]) {
    g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  composite();
}
clearPane();

// ---------- the arm, hung from the ceiling ----------
const S = V(-0.72, 1.4, -0.78); // shoulder, hung from the upper left
const L1 = 1.36;
const L2 = 1.28;
const HS = 1.35; // claw scale
const TOOL = 0.24 * HS; // wrist centre to laser aperture
// fixed column + flange
const column = mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.4, 40), gloss);
column.position.set(S.x, S.y + 0.26 + 1.2, S.z); column.scale.set(1.3, 1, 1.3);
scene.add(column);
for (let i = 0; i < 3; i++) {
  const s = mesh(new THREE.BoxGeometry(0.006, 2.4, 0.006), i === 1 ? neonViolet : neon, false);
  const a = (i / 3) * Math.PI * 2 + 0.6;
  s.position.set(S.x + Math.sin(a) * 0.077, S.y + 0.26 + 1.2, S.z + Math.cos(a) * 0.077);
  scene.add(s);
}
const flange = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 48), steel);
flange.position.set(S.x, S.y + 0.27, S.z);
scene.add(flange);
const ringGear = mesh(gearGeo(0.17, 48, 0.012, 0.025, 0.13), brass);
ringGear.rotation.x = Math.PI / 2;
ringGear.position.set(S.x, S.y + 0.24, S.z);
scene.add(ringGear);
// turret: rotates with J1
const turret = new THREE.Group();
turret.position.copy(S);
scene.add(turret);
const tBody = mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.14, 48), glossB);
tBody.position.y = 0.17;
const tBand = mesh(new THREE.CylinderGeometry(0.1305, 0.1305, 0.006, 48), neon, false);
tBand.position.y = 0.2;
const motorJ1 = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 24), gloss);
motorJ1.position.set(-0.17, 0.21, -0.02);
const pinionJ1 = mesh(gearGeo(0.04, 12, 0.01, 0.022, 0.01), steel);
pinionJ1.rotation.x = Math.PI / 2;
pinionJ1.position.set(-0.17, 0.24, -0.02);
const motorRing = mesh(new THREE.TorusGeometry(0.046, 0.003, 8, 32), neonViolet, false);
motorRing.rotation.x = Math.PI / 2;
motorRing.position.set(-0.17, 0.16, -0.02);
turret.add(tBody, tBand, motorJ1, pinionJ1, motorRing);
for (const s of [-1, 1]) {
  const cheek = mesh(new THREE.BoxGeometry(0.025, 0.24, 0.16), glossB);
  cheek.position.set(0.1 * s, 0.03, 0);
  const strip = mesh(new THREE.BoxGeometry(0.004, 0.18, 0.005), neon, false);
  strip.position.set(0.114 * s, 0.04, 0.07);
  turret.add(cheek, strip);
  for (const [y, z] of [[0.12, 0.05], [0.12, -0.05], [-0.06, 0.05], [-0.06, -0.05]]) {
    const bolt = mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 6), steel, false);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(0.114 * s, y, z);
    turret.add(bolt);
  }
}
// piston bracket on the turret (behind the shoulder)
const bracketLocal = V(0, 0.14, -0.2);
const bracket = mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), glossB);
bracket.position.copy(bracketLocal);
turret.add(bracket);

// links (unit length along Y, stretched each frame)
function makeLink(r, accent) {
  const g = new THREE.Group();
  const s = new THREE.Group();
  g.add(s);
  s.add(mesh(new THREE.CylinderGeometry(r, r, 1, 36), gloss));
  for (const k of [-1, 1]) {
    const plate = mesh(new THREE.BoxGeometry(0.008, 0.82, r * 1.7), glossB);
    plate.position.x = k * (r + 0.008);
    s.add(plate);
    const holeRow = mesh(new THREE.BoxGeometry(0.002, 0.6, 0.006), accent, false);
    holeRow.position.set(k * (r + 0.013), 0, 0);
    s.add(holeRow);
  }
  const spine = mesh(new THREE.BoxGeometry(0.006, 0.84, 0.006), accent, false);
  spine.position.z = r + 0.002;
  s.add(spine);
  scene.add(g);
  return { g, s };
}
const upper = makeLink(0.042, neon);
const fore = makeLink(0.034, neonViolet);
const _basis = new THREE.Matrix4();
function placeLink(L, a, b, axis) {
  const dir = V().subVectors(b, a);
  const len = dir.length();
  dir.normalize();
  const z = V().crossVectors(axis, dir).normalize();
  _basis.makeBasis(axis, dir, z);
  L.g.quaternion.setFromRotationMatrix(_basis);
  L.g.position.copy(a).add(b).multiplyScalar(0.5);
  L.s.scale.set(1, len, 1);
  return z;
}
// joints: housing + big gear + pinion + motor can
function makeJoint(R, w) {
  const j = {
    housing: mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, w, 40), steel),
    gear: mesh(gearGeo(R, 30, 0.009, 0.014), brass),
    pinion: mesh(gearGeo(R * 0.38, 12, 0.008, 0.014, 0.006), steel),
    motor: mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.45, 0.07, 28), gloss),
    ring: mesh(new THREE.TorusGeometry(R * 0.62, 0.0035, 8, 40), neon, false),
    ring2: mesh(new THREE.TorusGeometry(R * 0.62, 0.0035, 8, 40), neon, false),
    R, w,
  };
  scene.add(j.housing, j.gear, j.pinion, j.motor, j.ring, j.ring2);
  return j;
}
const JS = makeJoint(0.1, 0.17);
const JE = makeJoint(0.078, 0.13);
const JW = makeJoint(0.055, 0.1);
function placeJoint(j, p, axis, ang, along) {
  j.housing.position.copy(p);
  j.housing.quaternion.setFromUnitVectors(UP, axis);
  const side = p.clone().addScaledVector(axis, j.w / 2 + 0.012);
  j.gear.position.copy(side);
  onAxis(j.gear, axis, ang);
  const pr = j.R * 0.38;
  j.pinion.position.copy(side).addScaledVector(along, j.R + pr - 0.009);
  onAxis(j.pinion, axis, -ang * (j.R / pr) + 0.13);
  j.motor.position.copy(j.pinion.position).addScaledVector(axis, 0.045);
  j.motor.quaternion.setFromUnitVectors(UP, axis);
  j.ring.position.copy(p).addScaledVector(axis, -j.w / 2 - 0.001);
  onAxis(j.ring, axis);
  j.ring2.position.copy(p).addScaledVector(axis, j.w / 2 + 0.022);
  onAxis(j.ring2, axis);
  j.ring2.scale.setScalar(0.45);
}
// hydraulic pistons
function makePiston(rb, rr, lb) {
  const p = { body: mesh(new THREE.CylinderGeometry(rb, rb, 1, 20), gloss), rod: mesh(new THREE.CylinderGeometry(rr, rr, 1, 14), steel), band: mesh(new THREE.CylinderGeometry(rb + 0.002, rb + 0.002, 0.008, 20), neonSoft, false), lb };
  scene.add(p.body, p.rod, p.band);
  return p;
}
function placePiston(p, a, b) {
  const d = V().subVectors(b, a);
  const len = d.length();
  d.normalize();
  const bl = Math.min(p.lb, len * 0.7);
  between(p.body, a, a.clone().addScaledVector(d, bl));
  between(p.rod, a.clone().addScaledVector(d, bl * 0.6), b);
  p.band.position.copy(a).addScaledVector(d, bl - 0.01);
  p.band.quaternion.setFromUnitVectors(UP, d);
}
const P1 = makePiston(0.022, 0.011, 0.34);
const P2 = makePiston(0.017, 0.009, 0.26);

// the claw (local -Y points along the tool direction)
const hand = new THREE.Group();
hand.scale.setScalar(HS);
scene.add(hand);
const flangeH = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.025, 36), steel);
flangeH.position.y = -0.03;
const handGear = mesh(gearGeo(0.058, 24, 0.008, 0.012), brass);
handGear.rotation.x = Math.PI / 2;
handGear.position.y = -0.048;
const palm = mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.05, 6), gloss);
palm.position.y = -0.08;
const palmRing = mesh(new THREE.TorusGeometry(0.058, 0.003, 8, 36), neon, false);
palmRing.rotation.x = Math.PI / 2;
palmRing.position.y = -0.105;
const emitter = mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.13, 20), steel);
emitter.position.y = -0.17;
const aperture = mesh(new THREE.SphereGeometry(0.006, 12, 8), glow(5));
aperture.position.y = -0.24;
hand.add(flangeH, handGear, palm, palmRing, emitter, aperture);
const fingers = [];
for (let i = 0; i < 3; i++) {
  const root = new THREE.Group();
  root.rotation.y = (i / 3) * Math.PI * 2;
  hand.add(root);
  const pivot = new THREE.Group();
  pivot.position.set(0, -0.1, 0.05);
  root.add(pivot);
  const seg1 = mesh(new THREE.BoxGeometry(0.018, 0.075, 0.012), glossB);
  seg1.position.y = -0.037;
  const knuckle = new THREE.Group();
  knuckle.position.y = -0.075;
  const kj = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.022, 12), steel);
  kj.rotation.z = Math.PI / 2;
  const seg2 = mesh(new THREE.BoxGeometry(0.014, 0.065, 0.01), glossB);
  seg2.position.y = -0.032;
  const tip = mesh(new THREE.BoxGeometry(0.0145, 0.014, 0.0105), neon, false);
  tip.position.y = -0.062;
  knuckle.add(kj, seg2, tip);
  pivot.add(seg1, knuckle);
  fingers.push({ pivot, knuckle });
}
function setClaw(open) {
  for (const f of fingers) {
    f.pivot.rotation.x = 0.25 + open * 0.55;
    f.knuckle.rotation.x = -0.55 - open * 0.25;
  }
}
// cable bundle
const wires = [
  { mat: glow(0.9), r: 0.0065, off: 0.05 },
  { mat: glow(0.7, C.violet), r: 0.006, off: 0.07 },
  { mat: gloss, r: 0.011, off: 0.06 },
  { mat: steel, r: 0.005, off: 0.085 },
].map((w) => ({ ...w, m: null }));

// ---------- props: one per project ----------
const props = [];
function addProp(g, pos, name, desc, rot = 0) {
  g.scale.setScalar(PS);
  g.position.copy(pos);
  g.rotation.y = rot;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.13 * PS, 0.136 * PS, 64), glow(1.2, C.soft));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(pos.x, 0.002, pos.z);
  scene.add(pad);
  props.push({ g, pos: pos.clone(), name, desc, pad, top: (g.userData.top ?? 0.12) * PS, rot, held: false, k: 1 });
}
function solarCar() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, 0); shape.quadraticCurveTo(-0.13, 0.03, -0.06, 0.035); shape.lineTo(0.1, 0.03); shape.quadraticCurveTo(0.15, 0.02, 0.15, 0); shape.lineTo(-0.13, 0);
  const body = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3 }), glossB);
  body.position.set(0, 0.03, -0.06);
  const solar = mesh(new THREE.BoxGeometry(0.2, 0.004, 0.115), M('#160a2a', { roughness: 0.15, metalness: 0.6, emissive: C.violet, emissiveIntensity: 0.35 }));
  solar.position.set(0.01, 0.068, 0);
  const canopy = mesh(new THREE.SphereGeometry(0.026, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M('#2a1030', { roughness: 0.05, metalness: 0.4, emissive: C.pink, emissiveIntensity: 0.2 }));
  canopy.position.set(-0.03, 0.068, 0.03);
  g.add(body, solar, canopy);
  for (const [x, z] of [[-0.09, 0.055], [-0.09, -0.055], [0.11, 0]]) {
    const w = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 20), gloss);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.022, z);
    const hub = mesh(new THREE.TorusGeometry(0.022, 0.002, 6, 24), neon, false);
    hub.position.set(x, 0.022, z + Math.sign(z || 1) * 0.008);
    g.add(w, hub);
  }
  g.userData.top = 0.09;
  return g;
}
function turbine() {
  const g = new THREE.Group();
  const w = glossB;
  const b = mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.02, 32), gloss);
  b.position.y = 0.01;
  const tower = mesh(new THREE.CylinderGeometry(0.007, 0.012, 0.36, 16), w);
  tower.position.y = 0.2;
  const yaw = mesh(gearGeo(0.02, 14, 0.004, 0.008, 0.008), brass);
  yaw.rotation.x = Math.PI / 2;
  yaw.position.y = 0.375;
  const nac = mesh(new THREE.CapsuleGeometry(0.014, 0.045, 6, 12), w);
  nac.rotation.x = Math.PI / 2;
  nac.position.set(0, 0.39, -0.008);
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.39, 0.026);
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Group();
    h.rotation.z = (i / 3) * Math.PI * 2;
    const blade = mesh(new THREE.BoxGeometry(0.016, 0.13, 0.004), w);
    blade.position.y = 0.065;
    const tip = mesh(new THREE.BoxGeometry(0.0165, 0.018, 0.0045), neon, false);
    tip.position.y = 0.122;
    h.add(blade, tip);
    rotor.add(h);
  }
  g.add(b, tower, yaw, nac, rotor);
  g.userData.rotor = rotor;
  g.userData.top = 0.42;
  return g;
}
function wakeUpArm() {
  // modelled on the real build: acrylic base, printed 112T turntable, black printed lower tower,
  // MDF side plates, VEX brain on top, aluminium channel boom with chain drive, carriage + blue nudger
  const g = new THREE.Group();
  const acrylic = new THREE.MeshPhysicalMaterial({ color: '#dfe8ff', roughness: 0.05, metalness: 0, transmission: 0.85, thickness: 0.01, transparent: true, opacity: 0.55 });
  const grey = M('#9a9aa2', { roughness: 0.55 });
  const mdf = M('#9b6f45', { roughness: 0.8 });
  const alu = M('#c9ccd3', { roughness: 0.3, metalness: 0.9 });
  const vexBlue = M('#2f6bd8', { roughness: 0.45 });
  const chainM = M('#2b2b30', { roughness: 0.5, metalness: 0.6 });
  const plate = mesh(new THREE.BoxGeometry(0.2, 0.008, 0.15), acrylic);
  plate.position.set(0.02, 0.004, 0);
  const tt = mesh(gearGeo(0.05, 40, 0.004, 0.012, 0.02), grey);
  tt.rotation.x = Math.PI / 2;
  tt.position.y = 0.015;
  g.add(plate, tt);
  const top = new THREE.Group(); // yaws on the turntable
  top.position.y = 0.021;
  const lower = mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.07, 6), M('#151417', { roughness: 0.6 }));
  lower.position.y = 0.035;
  top.add(lower);
  for (const s of [-1, 1]) {
    const side = mesh(new THREE.BoxGeometry(0.045, 0.16, 0.005), mdf);
    side.position.set(0, 0.13, 0.017 * s);
    top.add(side);
  }
  const brain = mesh(new THREE.BoxGeometry(0.05, 0.022, 0.04), grey);
  brain.position.set(-0.005, 0.222, 0);
  const scr = mesh(new THREE.PlaneGeometry(0.03, 0.014), glow(0.9, '#7fb6ff'), false);
  scr.rotation.x = -Math.PI / 2;
  scr.position.set(-0.005, 0.2335, 0);
  const elbowGear = mesh(gearGeo(0.022, 24, 0.003, 0.006, 0.004), vexBlue);
  elbowGear.position.set(0.0, 0.19, 0.022);
  top.add(brain, scr, elbowGear);
  // boom: aluminium channel out to the front, with the chain loop above it
  const boom = mesh(new THREE.BoxGeometry(0.24, 0.012, 0.012), alu);
  boom.position.set(0.1, 0.19, 0);
  const tail = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.012), alu);
  tail.position.set(-0.04, 0.19, 0);
  top.add(boom, tail);
  for (const y of [0.208, 0.214]) {
    const ch = mesh(new THREE.BoxGeometry(0.23, 0.0025, 0.004), chainM, false);
    ch.position.set(0.105, y, 0);
    top.add(ch);
  }
  const sprocketPlate = mesh(new THREE.BoxGeometry(0.012, 0.04, 0.01), grey);
  sprocketPlate.position.set(0.225, 0.205, 0);
  top.add(sprocketPlate);
  // carriage + nudger slide along the boom
  const car = new THREE.Group();
  car.position.set(0.15, 0.19, 0);
  const cbody = mesh(new THREE.BoxGeometry(0.04, 0.032, 0.03), grey);
  const motor = mesh(new THREE.BoxGeometry(0.03, 0.018, 0.022), M('#b9b9c0', { roughness: 0.5 }));
  motor.position.y = -0.026;
  const nudger = mesh(new THREE.BoxGeometry(0.008, 0.05, 0.008), vexBlue);
  nudger.position.set(0.012, -0.055, 0.01);
  const foot = mesh(new THREE.BoxGeometry(0.03, 0.008, 0.008), vexBlue);
  foot.position.set(0.024, -0.078, 0.01);
  const bumper = mesh(new THREE.SphereGeometry(0.006, 10, 8), glow(1.6, C.soft), false);
  bumper.position.set(0.04, -0.078, 0.01);
  car.add(cbody, motor, nudger, foot, bumper);
  top.add(car);
  // distance sensor on a bracket at the side of the tower
  const sBracket = mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), grey);
  sBracket.position.set(0.03, 0.09, 0.026);
  const sensor = mesh(new THREE.BoxGeometry(0.014, 0.014, 0.01), grey);
  sensor.position.set(0.058, 0.09, 0.026);
  const eye = mesh(new THREE.SphereGeometry(0.0035, 10, 8), glow(4, C.gold), false);
  eye.position.set(0.066, 0.09, 0.026);
  top.add(sBracket, sensor, eye);
  g.add(top);
  g.userData.spin = top;
  g.userData.carriage = car;
  g.userData.top = 0.25;
  return g;
}
function bridgeNow() {
  const g = new THREE.Group();
  const box = mesh(new THREE.BoxGeometry(0.11, 0.075, 0.05), M('#8e8798', { roughness: 0.35, metalness: 0.2 }));
  box.position.y = 0.0375;
  const scr = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    const draw = () => {
      x.fillStyle = '#0b0710'; x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#9ff0c0'; x.font = `600 38px ${UI_FONT}`; x.fillText('CO₂', 18, 54);
      x.strokeStyle = '#cc4187'; x.lineWidth = 5; x.beginPath();
      for (let i = 0; i < 12; i++) x.lineTo(18 + i * 19, 100 - Math.sin(i * 0.8) * 14 - i * 1.5);
      x.stroke();
    };
    draw();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    // redraw once the web font has arrived (the first draw may use the fallback)
    document.fonts?.ready.then(() => document.fonts.load(`600 38px ${UI_FONT}`)).then(() => { draw(); t.needsUpdate = true; dirty = true; }).catch(() => {});
    return t;
  })();
  const screen = mesh(new THREE.PlaneGeometry(0.075, 0.04), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: scr, emissiveIntensity: 0.9 }), false);
  screen.position.set(0, 0.042, 0.0255);
  const ant = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 8), gloss);
  ant.position.set(0.042, 0.115, -0.01);
  const led = mesh(new THREE.SphereGeometry(0.005, 10, 8), glow(4, '#9ff0c0'), false);
  led.position.set(0.042, 0.158, -0.01);
  g.add(box, screen, ant, led);
  g.userData.led = led;
  g.userData.top = 0.17;
  return g;
}
function magnet() {
  const g = new THREE.Group();
  const core = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 20), steel);
  core.rotation.z = Math.PI / 2;
  core.position.y = 0.05;
  g.add(core);
  const coil = new THREE.Curve();
  coil.getPoint = (t) => V(-0.045 + t * 0.09, 0.05 + Math.sin(t * 60) * 0.026, Math.cos(t * 60) * 0.026);
  g.add(mesh(new THREE.TubeGeometry(coil, 400, 0.0032, 6), brass));
  const loops = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const k = 1 + i * 0.5;
    const curve = new THREE.EllipseCurve(0, 0, 0.07 * k, 0.04 * k, 0, Math.PI * 2);
    const pts = curve.getPoints(80).map((p) => V(p.x, p.y + 0.04 * k * 0.0, 0));
    for (const side of [1, -1]) {
      const line = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p.x, p.y * side + (side > 0 ? 0.04 * k : -0.04 * k) + 0.05, 0)), true), 120, 0.0016, 4, true), i % 2 ? neonViolet : neonSoft, false);
      loops.add(line);
    }
  }
  loops.children.forEach((l, i) => { if (i % 2) l.visible = false; });
  g.add(loops);
  g.userData.loops = loops;
  g.userData.top = 0.16;
  return g;
}
function yarnBall() {
  const g = new THREE.Group();
  const ball = mesh(new THREE.SphereGeometry(0.055, 32, 24), M('#3a1729', { roughness: 0.85 }));
  ball.position.y = 0.055;
  g.add(ball);
  for (let i = 0; i < 9; i++) {
    const t = mesh(new THREE.TorusGeometry(0.057, 0.0026, 6, 48), i % 3 ? M('#d43b80', { roughness: 0.8 }) : neonSoft);
    t.position.y = 0.055;
    t.rotation.set(i * 1.3, i * 0.7, i * 2.1);
    g.add(t);
  }
  const hook = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.15, 10), steel);
  hook.rotation.z = Math.PI / 2 - 0.3;
  hook.position.set(0.03, 0.006, 0.07);
  g.add(hook);
  g.userData.top = 0.13;
  return g;
}
function filmCamera() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.14, 0.08, 0.055), gloss);
  body.position.y = 0.04;
  const topPlate = mesh(new THREE.BoxGeometry(0.14, 0.018, 0.055), steel);
  topPlate.position.y = 0.089;
  const lens = mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.045, 32), steel);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0.015, 0.04, 0.048);
  const glass = mesh(new THREE.CircleGeometry(0.02, 32), M('#1a0a14', { metalness: 0.6, roughness: 0.05, emissive: C.pink, emissiveIntensity: 0.3 }));
  glass.position.set(0.015, 0.04, 0.0712);
  const rec = mesh(new THREE.SphereGeometry(0.0035, 10, 8), glow(5), false);
  rec.position.set(-0.05, 0.07, 0.028);
  g.add(body, topPlate, lens, glass, rec);
  g.userData.top = 0.12;
  return g;
}
function vexRobot() {
  // VEX High Stakes-style robot: C-channel drivetrain, intake ramp, mobile-goal clamp holding a goal with rings
  const g = new THREE.Group();
  const alu = M('#c9ccd3', { roughness: 0.35, metalness: 0.85 });
  const red = M('#d6333a', { roughness: 0.5 });
  const blue = M('#2d64d6', { roughness: 0.5 });
  const lexan = new THREE.MeshPhysicalMaterial({ color: '#dfe8ff', roughness: 0.08, transmission: 0.8, thickness: 0.004, transparent: true, opacity: 0.5 });
  for (const s of [-1, 1]) {
    const rail = mesh(new THREE.BoxGeometry(0.15, 0.022, 0.01), alu);
    rail.position.set(0, 0.03, 0.05 * s);
    g.add(rail);
    for (const x of [-0.055, 0, 0.055]) {
      const w = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20), M('#1b1a1f', { roughness: 0.7 }));
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.018, 0.064 * s);
      g.add(w);
    }
  }
  for (const x of [-0.06, 0.06]) {
    const brace = mesh(new THREE.BoxGeometry(0.01, 0.012, 0.1), alu);
    brace.position.set(x, 0.045, 0);
    g.add(brace);
  }
  const brain = mesh(new THREE.BoxGeometry(0.04, 0.012, 0.03), M('#6f6f78', { roughness: 0.5 }));
  brain.position.set(-0.02, 0.058, 0);
  const scr = mesh(new THREE.PlaneGeometry(0.028, 0.018), glow(0.9, '#7fb6ff'), false);
  scr.rotation.x = -Math.PI / 2;
  scr.position.set(-0.02, 0.0645, 0);
  g.add(brain, scr);
  // intake ramp at the front with a tread
  const ramp = mesh(new THREE.BoxGeometry(0.09, 0.004, 0.05), lexan);
  ramp.position.set(0.085, 0.06, 0);
  ramp.rotation.z = 0.7;
  const tread = mesh(new THREE.BoxGeometry(0.09, 0.006, 0.03), M('#2a2a30', { roughness: 0.6 }));
  tread.position.set(0.087, 0.066, 0);
  tread.rotation.z = 0.7;
  g.add(ramp, tread);
  // clamp + mobile goal at the back
  const clamp = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.06), alu);
  clamp.position.set(-0.082, 0.05, 0);
  const piston = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 10), M('#e6e6ea', { metalness: 0.7, roughness: 0.3 }));
  piston.rotation.z = Math.PI / 2;
  piston.position.set(-0.06, 0.065, 0);
  g.add(clamp, piston);
  const goal = new THREE.Group();
  goal.position.set(-0.13, 0, 0);
  const base = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 6), M('#f2c230', { roughness: 0.45 }));
  base.position.y = 0.006;
  const post = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.09, 10), M('#f2c230', { roughness: 0.45 }));
  post.position.y = 0.055;
  goal.add(base, post);
  [red, blue, red].forEach((m, i) => {
    const ring = mesh(new THREE.TorusGeometry(0.018, 0.0065, 10, 28), m);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02 + i * 0.014;
    goal.add(ring);
  });
  g.add(goal);
  g.userData.top = 0.11;
  return g;
}
function hackLaptop() {
  // Hackathons: open laptop with a glowing map screen, sticker-covered lid, and a small runner-up trophy
  const g = new THREE.Group();
  const shell = M('#2b2733', { roughness: 0.3, metalness: 0.6 });
  const base = mesh(new THREE.BoxGeometry(0.16, 0.008, 0.11), shell);
  base.position.set(0, 0.004, 0.02);
  const keys = mesh(new THREE.PlaneGeometry(0.13, 0.05), M('#141218', { roughness: 0.6 }), false);
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.0085, 0.005);
  const pad = mesh(new THREE.PlaneGeometry(0.045, 0.028), glow(0.35, C.violet), false);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.0085, 0.055);
  g.add(base, keys, pad);
  const lid = new THREE.Group();
  lid.position.set(0, 0.008, -0.035);
  lid.rotation.x = -0.32;
  const back = mesh(new THREE.BoxGeometry(0.16, 0.1, 0.006), shell);
  back.position.set(0, 0.05, -0.003);
  // screen: canvas texture with a green-space heatmap + UI chrome
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const x = cv.getContext('2d');
  x.fillStyle = '#16141a'; x.fillRect(0, 0, 256, 160);
  x.fillStyle = '#3a3641'; for (let i = 0; i < 5; i++) x.fillRect(8, 14 + i * 22, 52, 14);
  const gr = x.createRadialGradient(160, 86, 4, 160, 86, 60);
  gr.addColorStop(0, 'rgba(204,65,135,.85)'); gr.addColorStop(0.5, 'rgba(204,65,135,.25)'); gr.addColorStop(1, 'rgba(204,65,135,0)');
  x.fillStyle = gr; x.fillRect(70, 14, 178, 138);
  x.strokeStyle = '#8d8994'; x.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(80 + i * 28, 18); x.lineTo(100 + i * 24, 150); x.stroke(); }
  x.beginPath(); x.moveTo(74, 60); x.lineTo(246, 52); x.moveTo(74, 110); x.lineTo(246, 120); x.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = mesh(new THREE.PlaneGeometry(0.148, 0.09), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.1 }), false);
  screen.position.set(0, 0.05, 0.0005);
  lid.add(back, screen);
  // stickers on the lid's back
  [[-0.045, 0.07, C.pink], [0.04, 0.03, C.gold], [0.05, 0.075, C.violet], [-0.03, 0.025, '#5ec8ff']].forEach(([sx, sy, c]) => {
    const st = mesh(new THREE.CircleGeometry(0.012, 20), glow(0.7, c), false);
    st.rotation.y = Math.PI;
    st.position.set(sx, sy, -0.0065);
    lid.add(st);
  });
  g.add(lid);
  // small trophy beside it
  const tro = new THREE.Group();
  tro.position.set(0.11, 0, 0.04);
  const tb = mesh(new THREE.BoxGeometry(0.03, 0.01, 0.018), M('#222028', { roughness: 0.4 }));
  tb.position.y = 0.005;
  const plaque = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 28), M('#2a5bd6', { roughness: 0.25, metalness: 0.3, emissive: '#2a5bd6', emissiveIntensity: 0.4 }));
  plaque.rotation.x = Math.PI / 2;
  plaque.position.y = 0.045;
  const stem = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.004), M('#2a5bd6', { roughness: 0.25 }));
  stem.position.y = 0.022;
  const star = mesh(new THREE.TorusGeometry(0.018, 0.0016, 6, 32), neonGold, false);
  star.position.y = 0.045;
  tro.add(tb, plaque, stem, star);
  g.add(tro);
  g.userData.top = 0.1;
  return g;
}
const mini = turbine();
const wake = wakeUpArm();
const bn = bridgeNow();
const mag = magnet();
// id matches data-prop on the page content; wide = laptop layout, narrow = phone layout (x, z)
const PROPS = [
  ['brake', solarCar(), [-1.55, 0.2], [-0.52, 0.05], 'Parking brake mount', 'Midnight Sun solar car · MSXVI', 0.5],
  ['yaw', mini, [-0.98, -0.42], [-0.46, -0.62], 'Yaw stack redesign', 'WATurbine · structural', 0.2],
  ['wake', wake, [-0.7, 0.5], [-0.34, 0.52], 'Wake-Up Arm', 'Silent alarm · MTE 100 / 121', 0.3],
  ['bridgenow', bn, [0.7, 0.5], [0.34, 0.52], 'BridgeNow', 'CO₂ automation · CMI Tech', -0.3],
  ['magnet', mag, [0.98, -0.42], [0.46, -0.62], 'MagNet', 'Physics-informed field mapping', -0.4],
  ['robotics', vexRobot(), [-0.12, -0.58], [0, -0.66], 'Competitive Robotics', 'VEX 16868C · FLL to VEX Worlds', 0.35],
  ['hackathons', hackLaptop(), [0.18, 0.04], [0, 0.06], 'Hackathons', 'NASA Space Apps · YC Waterloo · WiE · Bluehacks', 0.15],
  ['about', yarnBall(), [1.55, 0.2], [0.52, 0.05], 'About me', 'Crochet, skiing, vintage, sustainability', 0],
  ['contact', filmCamera(), [0, 0.72], [0, 0.95], 'Contact', 'Say hi', -0.1],
];
for (const [id, g, wide, , name, desc, rot] of PROPS) {
  addProp(g, V(wide[0], 0, wide[1]), name, desc, rot);
  props[props.length - 1].id = id;
}
// ---------- one restrained palette for the table objects (the arm, claw and neon name are left alone) ----------
const PAD_ON = new THREE.Color(C.pink), PAD_OFF = new THREE.Color('#8b7f93');
(function mute() {
  const tones = [new THREE.Color('#26232b'), new THREE.Color('#4a4652'), new THREE.Color('#8d8994'), new THREE.Color('#c4c1c9')];
  const cache = new Map();
  for (const p of props) {
    p.g.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = o.material;
      if (cache.has(m)) { o.material = cache.get(m); return; }
      let n;
      if (m.emissiveMap) { n = m.clone(); n.emissive = new THREE.Color('#e9e4ee'); n.emissiveIntensity = 0.55; }
      else if (m.emissive && m.emissiveIntensity > 0.05 && m.color && m.color.getHex() === 0) {
        n = m.clone(); n.emissive = new THREE.Color(C.pink); n.emissiveIntensity = Math.min(m.emissiveIntensity, 0.9);
      } else if (m.transmission) { n = m; }
      else if (m.color) {
        n = m.clone();
        const hsl = {}; m.color.getHSL(hsl);
        const i = Math.min(3, Math.floor(hsl.l * 4.2));
        n.color.copy(tones[i]);
        n.metalness = i >= 2 ? 0.75 : 0.35; n.roughness = i >= 2 ? 0.32 : 0.45;
        if (n.emissive) { n.emissive.set('#000'); n.emissiveIntensity = 0; }
      } else n = m;
      cache.set(m, n); o.material = n;
    });
    if (p.pad) p.pad.material.emissive.set('#8b7f93');
  }
})();
// wide x positions are the 16:9 spread; narrower windows pull them in so the outer ones stay on screen
function layoutProps(narrow, aspect = 16 / 9) {
  const k = Math.min(1, aspect / (16 / 9));
  PROPS.forEach(([, , wide, nar], i) => {
    const p = props[i];
    const [x, z] = narrow ? nar : [wide[0] * k, wide[1]];
    p.pos.set(x, 0, z);
    p.pad.position.set(x, 0.002, z);
    if (!p.held) p.g.position.copy(p.pos);
  });
}

// ---------- IK ----------
const state = { yaw: 0, j2: 0, j3: 0, j4: 0 };
const P = { E: V(), W: V(), T: V() };
const toolDir = V(0, -1, 0);
function solve(tip) {
  const W = tip.clone().addScaledVector(toolDir, -TOOL);
  let dx = W.x - S.x;
  let dz = W.z - S.z;
  let r = Math.hypot(dx, dz);
  if (r < 0.28) { const k = 0.28 / Math.max(r, 1e-4); dx *= k; dz *= k; r = 0.28; if (Math.hypot(dx, dz) < 1e-3) dz = 0.28; }
  const yaw = Math.atan2(dx, dz);
  const u = V(Math.sin(yaw), 0, Math.cos(yaw));
  const h = W.y - S.y;
  let d = Math.hypot(r, h);
  const maxD = L1 + L2 - 0.003;
  const k = d > maxD ? maxD / d : 1;
  const r2 = r * k;
  const h2 = h * k;
  d = Math.hypot(r2, h2);
  const a = Math.atan2(h2, r2);
  const b = Math.acos(THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e = a + b; // elbow rides high, like a crane knuckle
  P.E.set(S.x + u.x * L1 * Math.cos(e), S.y + L1 * Math.sin(e), S.z + u.z * L1 * Math.cos(e));
  P.W.set(S.x + u.x * r2, S.y + h2, S.z + u.z * r2);
  P.T.copy(P.W).addScaledVector(toolDir, TOOL);
  const fa = Math.atan2(h2 - L1 * Math.sin(e), r2 - L1 * Math.cos(e));
  state.yaw = yaw;
  state.j2 = e;
  state.j3 = fa - e;
  state.j4 = Math.atan2(toolDir.y, toolDir.x * u.x + toolDir.z * u.z) - fa;
  return u;
}
const axisOf = (u) => V(u.z, 0, -u.x);
let gearSpin = 0;
function pose(u, dt) {
  turret.rotation.y = state.yaw;
  ringGear.rotation.z = 0;
  pinionJ1.rotation.z = -state.yaw * 4;
  const ax = axisOf(u);
  const zU = placeLink(upper, S, P.E, ax);
  placeLink(fore, P.E, P.W, ax);
  const dirU = V().subVectors(P.E, S).normalize();
  const dirF = V().subVectors(P.W, P.E).normalize();
  placeJoint(JS, S, ax, state.j2, dirU.clone().negate().add(V(0, 0.6, 0)).normalize());
  placeJoint(JE, P.E, ax, state.j3, dirF.clone().negate());
  placeJoint(JW, P.W, ax, state.j4, dirF.clone().negate());
  // pistons: turret bracket -> upper link, upper -> forearm
  const br = turret.localToWorld(bracketLocal.clone());
  placePiston(P1, br, S.clone().lerp(P.E, 0.42).addScaledVector(zU, -0.05));
  placePiston(P2, S.clone().lerp(P.E, 0.72).addScaledVector(zU, 0.05), P.E.clone().lerp(P.W, 0.3).addScaledVector(V().crossVectors(ax, dirF), 0.045));
  // the claw
  hand.position.copy(P.W);
  hand.quaternion.setFromUnitVectors(DOWN, toolDir);
  gearSpin += dt * 0.6;
  handGear.rotation.z = gearSpin;
  // cables: down the column, across the turret, sagging along each link
  const up = V(0, 1, 0);
  wires.forEach((w, i) => {
    const o = w.off * (i % 2 ? 1 : -1);
    const side = ax.clone().multiplyScalar(o * 0.6);
    const pts = [
      V(S.x - 0.09 + i * 0.012, S.y + 1.6, S.z - 0.08),
      V(S.x - 0.09 + i * 0.012, S.y + 0.4, S.z - 0.08),
      S.clone().add(V(0, 0.2, 0)).addScaledVector(u, -0.12).add(side),
      S.clone().addScaledVector(zU, -0.08).add(side),
      S.clone().lerp(P.E, 0.5).addScaledVector(zU, -0.09 - 0.012 * i).add(side).addScaledVector(up, -0.03),
      P.E.clone().addScaledVector(zU, -0.06).add(side),
      P.E.clone().lerp(P.W, 0.5).addScaledVector(V().crossVectors(ax, dirF), -0.07 - 0.01 * i).add(side),
      P.W.clone().add(side).addScaledVector(toolDir, -0.03),
    ];
    if (w.m) { w.m.geometry.dispose(); scene.remove(w.m); }
    w.m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, w.r, 6), w.mat);
    scene.add(w.m);
  });
}

// ---------- the name as laser strokes ----------
async function nameStrokes() {
  try { await document.fonts.load(`160px ${FONT}`); } catch (e) { /* fallback */ }
  const W = 1200;
  const H = 380;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
  let size = 230;
  const set = () => { g.font = `400 ${size}px ${FONT}, cursive`; };
  set();
  while (g.measureText(NAME).width > W - 80 && size > 40) { size -= 4; set(); }
  g.fillText(NAME, W / 2, H / 2 + 10);
  // thicken thin hairlines a touch so thinning keeps them connected
  g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeText(NAME, W / 2, H / 2 + 10);
  const data = g.getImageData(0, 0, W, H).data;
  const img = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) img[i] = data[i * 4] > 100 ? 1 : 0;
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
    let x = sx; let y = sy; let pdx = 0; let pdy = 0;
    for (;;) {
      let best = null; let bestScore = -9;
      for (const [dx, dy] of N8) {
        const nx = x + dx; const ny = y + dy;
        if (!at(nx, ny) || seen[ny * W + nx]) continue;
        const score = dx * pdx + dy * pdy - (Math.abs(dx) + Math.abs(dy) === 2 ? 0.1 : 0);
        if (score > bestScore) { bestScore = score; best = [dx, dy]; }
      }
      if (!best) break;
      x += best[0]; y += best[1]; pdx = best[0]; pdy = best[1];
      seen[y * W + x] = 1;
      s.push([x, y]);
    }
    return s;
  };
  for (const pass of [1, 2]) for (const [x, y] of pts) {
    if (seen[y * W + x]) continue;
    if (pass === 1 && deg(x, y) !== 1) continue;
    const s = walk(x, y);
    if (s.length > 8) strokes.push(s);
  }
  strokes.forEach((s) => { if (s[0][0] > s[s.length - 1][0] + 30) s.reverse(); });
  strokes.sort((a, b) => Math.min(a[0][0], a[a.length - 1][0]) - Math.min(b[0][0], b[b.length - 1][0]));
  const sc = (PANE.w * 0.92) / W;
  return strokes.map((s) => {
    const out = [];
    for (let i = 0; i < s.length; i += 2) out.push(new THREE.Vector2((s[i][0] - W / 2) * sc, -(s[i][1] - H / 2) * sc));
    return out;
  });
}

// ---------- behaviour ----------
const tip = V(0.3, 0.6, 0.2);
const goal = tip.clone();
const goalDir = V(0, -1, 0);
let mode = 'boot';
let plan = null;
const SPEED = 0.85;
const local = V(); // pen position in pane coords (x, y, depth)
let lasing = false;
let clawOpen = 1;
async function write() {
  clearPane();
  mode = 'boot';
  const strokes = await nameStrokes();
  const moves = [];
  strokes.forEach((s) => {
    moves.push({ p: V(s[0].x, s[0].y, -0.07), down: false });
    moves.push({ p: V(s[0].x, s[0].y, 0), down: false });
    s.forEach((q) => moves.push({ p: V(q.x, q.y, 0), down: true }));
    const e = s[s.length - 1];
    moves.push({ p: V(e.x, e.y, -0.07), down: false });
  });
  // approach: start a little back from the glass at the first point
  const f = moves[0].p;
  local.set(f.x - 0.2, f.y + 0.15, -0.25);
  plan = { moves, i: 0, approach: 1 };
  mode = 'writing';
  document.body.classList.remove('written');
}
function stepWriting(dt) {
  // ease the tool to face the glass first
  let budget = SPEED * dt;
  while (budget > 0 && plan.i < plan.moves.length) {
    const m = plan.moves[plan.i];
    const d = local.distanceTo(m.p);
    const sp = m.down ? 1 : 2.2;
    if (d <= budget * sp) {
      budget -= d / sp;
      const from = local.clone();
      local.copy(m.p);
      if (m.down) { drawInk(from, local); lasing = true; }
      plan.i++;
    } else {
      const from = local.clone();
      local.addScaledVector(m.p.clone().sub(local).normalize(), budget * sp);
      if (m.down) { drawInk(from, local); lasing = true; }
      budget = 0;
    }
  }
  goal.copy(paneAt(local.x, local.y, local.z));
  goalDir.copy(paneN);
  if (plan.i >= plan.moves.length) {
    mode = 'roam';
    document.body.classList.add('written');
  }
}

function finishWriting() {
  if (mode !== 'writing' || !plan) return;
  for (; plan.i < plan.moves.length; plan.i++) {
    const m = plan.moves[plan.i];
    if (m.down) drawInk(local, m.p);
    local.copy(m.p);
  }
  mode = 'roam';
  document.body.classList.add('written');
}

// ---------- pointer ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane(UP, 0);
const hit = V();
let pointerIn = false;
let narrow = false;
function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}
const propMeshes = [];
props.forEach((p) => p.g.traverse((o) => { if (o.isMesh) { o.userData.prop = p; propMeshes.push(o); } }));
// the project under the pointer: the object itself, or else the nearest pad on the table
function propUnderPointer() {
  ray.setFromCamera(ndc, camera);
  const direct = ray.intersectObjects(propMeshes, false)[0];
  if (direct && !direct.object.userData.prop.held) return { p: direct.object.userData.prop, aim: null };
  if (!ray.ray.intersectPlane(plane, hit)) return { p: null, aim: null };
  let best = narrow ? 0.32 : 0.28;
  let p = null;
  for (const q of props) {
    if (q.held) continue;
    const d = Math.hypot(q.pos.x - hit.x, q.pos.z - hit.z);
    if (d < best) { best = d; p = q; }
  }
  return { p, aim: hit.clone() };
}
stage.addEventListener('pointermove', (e) => { setNdc(e); pointerIn = e.pointerType !== 'touch'; });
stage.addEventListener('pointerleave', () => { pointerIn = false; });
stage.addEventListener('click', (e) => {
  if (e.target.closest('a, button')) return;
  setNdc(e);
  const { p } = propUnderPointer();
  if (p) openProp(p.id);
  else if (held) closePanel();
});

// ---------- picking up a project ----------
// phases: reach (move above it) -> close (grip) -> lift (carry toward the camera, panel open) -> back (carry home) -> release
let held = null;
// where a held object hangs: its bottom just above the top edge of the bottom sheet (right side on laptops, centre on phones)
const SHEET_TOP = { wide: 0.58, narrow: 0.4 }; // fraction of the screen height, matches .panel height in home.css
const liftPlane = new THREE.Plane(V(0, 0, 1), -0.5);
function liftPoint(p, out) {
  const top = narrow ? SHEET_TOP.narrow : SHEET_TOP.wide;
  ray.setFromCamera(new THREE.Vector2(narrow ? 0 : 0.6, 1 - 2 * (top - 0.07)), camera);
  if (!ray.ray.intersectPlane(liftPlane, out)) out.set(0.6, 0.7, 0.5);
  return out.add(V(0, gripY(p), 0));
}
const liftAt = V();
// held objects are scaled toward a common height as they come toward the camera (small ones grow, tall ones shrink)
const holdScale = (p) => THREE.MathUtils.clamp(0.32 / p.top, 0.55, 1.5);
const gripY = (p) => p.top * (p.k ?? 1) + 0.015;
const TAU = Math.PI * 2;
function snapHome(p) {
  p.held = false;
  p.g.position.copy(p.pos);
  p.g.rotation.y = p.rot;
  p.k = 1;
  p.g.scale.setScalar(PS);
}
function grab(p) {
  if (held && held.p === p) { if (held.phase === 'back' || held.phase === 'release') held.phase = 'lift'; return; }
  if (held) snapHome(held.p);
  held = { p, phase: 'reach', t: 0 };
}
function letGo(p) { if (held && held.p === p) held.phase = p.held ? 'back' : 'release'; }
// About scrolls to the section under the hero; Contact and Experience are their own pages
const PAGES = { contact: 'contact.html', experience: 'experience.html' };
function openProp(id) {
  if (PAGES[id]) { location.href = PAGES[id]; return true; }
  if (id === 'about') { closePanel(); document.getElementById('about')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' }); return true; }
  const p = props.find((q) => q.id === id);
  if (!p) return openPanel(id);
  finishWriting();
  if (reduced()) return openPanel(id); // no pick-up animation
  if (!openPanel(id, () => letGo(p))) return false;
  grab(p);
  return true;
}
function stepHeld(dt, t) {
  const h = held;
  const p = h.p;
  h.t += dt;
  const home = V(p.pos.x, gripY(p), p.pos.z);
  if (h.phase === 'reach') {
    goal.copy(home);
    if (tip.distanceTo(home) < 0.012) { h.phase = 'close'; h.t = 0; }
  } else if (h.phase === 'close') {
    goal.copy(home);
    if (h.t > 0.3) { h.phase = 'lift'; h.t = 0; p.held = true; }
  } else if (h.phase === 'lift') {
    goal.copy(liftPoint(p, liftAt)).add(V(0, Math.sin(t * 1.4) * 0.012, 0));
    p.g.rotation.y += dt * 0.5;
    p.k += (holdScale(p) - p.k) * Math.min(1, dt * 2);
  } else if (h.phase === 'back') {
    p.k += (1 - p.k) * Math.min(1, dt * 4);
    goal.copy(home);
    const target = p.rot + Math.round((p.g.rotation.y - p.rot) / TAU) * TAU;
    p.g.rotation.y += (target - p.g.rotation.y) * Math.min(1, dt * 5);
    if (tip.distanceTo(home) < 0.01) { snapHome(p); h.phase = 'release'; h.t = 0; }
  } else if (h.phase === 'release') {
    goal.copy(home).add(V(0, Math.min(h.t, 0.4) * 0.3, 0));
    if (h.t > 0.45) held = null;
  }
  goalDir.set(0, -1, 0);
}
// a held object hangs from the claw tip
function carry() {
  if (!held?.p.held) return;
  const p = held.p;
  p.g.scale.setScalar(PS * p.k);
  p.g.position.set(tip.x, tip.y - gripY(p), tip.z);
}

// ---------- nav: links work without JS (they jump to the plain sections); with JS they drive the scene ----------
let flash = 0; // seconds left of the "here are the projects" pad pulse
function toHero(then) {
  const go = () => { if (stage.getBoundingClientRect().top > -4) then(); else requestAnimationFrame(go); };
  if (stage.getBoundingClientRect().top < -4) {
    scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
  }
  go();
}
const NAV = {
  '#projects': () => { closePanel(); finishWriting(); flash = 2.4; },
};
stage.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  const fn = a && NAV[a.getAttribute('href')];
  if (!fn) return;
  e.preventDefault();
  toHero(fn);
});

// ---------- HUD ----------
const $ = (id) => document.getElementById(id);
const tag = $('tag');
const subEl = document.querySelector('.sub');

function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  camera.aspect = w / h;
  narrow = w / h < 1;
  // phones: a closer, higher camera so the table fills the bottom half, and the name lifted above it
  camera.fov = narrow ? 60 : 38;
  PV.k = narrow ? 0.7 : 1;
  PV.up = narrow ? 0.4 : 0;
  pane.position.copy(paneAt(0, 0));
  pane.scale.setScalar(PV.k);
  if (narrow) { camera.position.set(0, 2.1, 2.4); camera.lookAt(0, 0.6, 0); } else { camera.position.copy(CAM.pos); camera.lookAt(CAM.target); }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  layoutProps(narrow, w / h);
  // tuck the subtitle under the glass
  const b = paneAt(0, -PANE.h / 2).project(camera);
  if (subEl) subEl.style.top = `${((1 - b.y) / 2) * h + 4}px`;
  dirty = true;
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
let hovered = null;
let lastHovered = null;
const lastTip = V(Infinity, 0, 0);
const lastDir = V();
const PARK = { wide: V(-1.55, 0.6, -0.35), narrow: V(-0.95, 0.65, -0.45) }; // where the arm rests when motion is reduced, clear of the name
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const still = reduced();
  hovered = null;
  if (still) {
    // still arm: no wandering, no reaching; hovering only lights the pad and shows the label
    if (pointerIn) hovered = propUnderPointer().p;
    goal.copy(narrow ? PARK.narrow : PARK.wide);
    goalDir.set(0, -1, 0);
    toolDir.copy(goalDir);
  } else if (mode === 'writing') {
    stepWriting(dt);
    // labels work while the name is being written; the arm just keeps writing
    if (pointerIn) hovered = propUnderPointer().p;
  }
  else if (held) stepHeld(dt, t);
  else if (mode === 'roam') {
    let aim = null;
    if (pointerIn) ({ p: hovered, aim } = propUnderPointer());
    if (hovered) goal.set(hovered.pos.x, hovered.top + 0.015, hovered.pos.z);
    else if (aim) {
      const nx = THREE.MathUtils.clamp(aim.x / TABLE.rx, -1, 1);
      const nz = THREE.MathUtils.clamp(aim.z / TABLE.rz, -1, 1);
      const n = Math.hypot(nx, nz);
      const s = n > 0.95 ? 0.95 / n : 1;
      goal.set(nx * s * TABLE.rx, 0.3, nz * s * TABLE.rz);
    } else goal.set(Math.sin(t * 0.35) * (narrow ? 0.6 : 1.1), 0.34 + Math.sin(t * 0.8) * 0.05, 0.3 + Math.cos(t * 0.35) * 0.35);
    goalDir.set(0, -1, 0);
  } else {
    goal.set(0.2, 0.9, 0.1);
    if (pointerIn) hovered = propUnderPointer().p;
  }
  // tool orientation eases between facing the glass and pointing down
  toolDir.lerp(goalDir, Math.min(1, dt * (mode === 'writing' ? 4 : 2.5))).normalize();
  if (mode === 'writing' || still) tip.copy(goal);
  else tip.lerp(goal, Math.min(1, dt * (held ? 3 : 4)));
  // IK + cable tubes only when the arm actually moved
  if (tip.distanceToSquared(lastTip) > 1e-10 || toolDir.distanceToSquared(lastDir) > 1e-10) {
    pose(solve(tip), dt);
    lastTip.copy(tip);
    lastDir.copy(toolDir);
    dirty = true;
  }
  carry();
  // claw: open while writing, closes over a hovered project or around a held one
  const gripping = held && held.phase !== 'reach' && held.phase !== 'release';
  const want = still ? 0.7 : mode === 'writing' ? 1 : gripping ? 0 : hovered || held ? 0.15 : 0.7;
  if (Math.abs(want - clawOpen) > 1e-3) dirty = true;
  clawOpen += (want - clawOpen) * Math.min(1, dt * 6);
  setClaw(clawOpen);
  // laser
  const on = lasing;
  lasing = false;
  beam.visible = spot.visible = on;
  spotLight.intensity = on ? 0.3 + Math.random() * 0.2 : 0;
  if (on) {
    spot.position.copy(P.T);
    spot.scale.setScalar(0.7 + Math.random() * 0.6);
    spotLight.position.copy(P.T).addScaledVector(paneN, -0.05);
  }
  // pads + props
  flash = Math.max(0, flash - dt);
  props.forEach((p, i) => {
    // reduced motion: a steady glow instead of a ripple
    const pulse = flash <= 0 ? 0.45 : still ? 1.6 : 0.45 + 1.6 * Math.max(0, Math.sin(flash * 8 - i * 0.7));
    const target = p === hovered || p === held?.p ? 2.2 : pulse;
    const d = target - p.pad.material.emissiveIntensity;
    if (Math.abs(d) > 1e-3) dirty = true;
    p.pad.material.emissiveIntensity += d * Math.min(1, dt * 8);
    // grey at rest, pink when hovered or carried
    p.pad.material.emissive.lerp(target > 1 ? PAD_ON : PAD_OFF, Math.min(1, dt * 8));
  });
  if (!still) {
    mini.userData.rotor.rotation.z += dt * 2.2;
    wake.userData.spin.rotation.y = Math.sin(t * 0.4) * 0.6;
    wake.userData.carriage.position.x = 0.12 + Math.sin(t * 0.9) * 0.06;
    bn.userData.led.visible = Math.sin(t * 5) > -0.3;
    mag.userData.loops.children.forEach((l, i) => { l.visible = ((i + Math.floor(t * 3)) % 2) === 0; });
  }
  if (still) frameAlpha = 1;
  frameAlpha = Math.min(1, frameAlpha + dt * 0.8);
  if (mode !== 'writing' && frameAlpha < 1) composite();
  if (hovered !== lastHovered || held || flash > 0 || mode === 'writing') dirty = true;
  lastHovered = hovered;
  // label
  if (tag) {
    if (hovered) {
      tag.querySelector('b').textContent = hovered.name;
      tag.querySelector('span').textContent = hovered.desc;
      // below the object, unless that runs off the bottom: then above it. Kept inside the screen sideways.
      const W = stage.clientWidth, H = stage.clientHeight, box = tag.firstElementChild;
      const px = (v) => { const q = v.project(camera); return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H]; };
      let [x, y] = px(V(hovered.pos.x, 0, hovered.pos.z + 0.2));
      const up = y + 12 + box.offsetHeight > H - 12;
      if (up) [x, y] = px(V(hovered.pos.x, hovered.top + 0.03, hovered.pos.z));
      tag.classList.toggle('up', up);
      const half = box.offsetWidth / 2 + 12;
      const dx = half * 2 < W ? THREE.MathUtils.clamp(x, half, W - half) - x : 0;
      box.style.transform = `translateX(calc(-50% + ${dx}px))`;
      tag.style.transform = `translate(${x}px, ${y}px)`;
      tag.classList.add('on');
      stage.style.cursor = 'pointer';
    } else { tag.classList.remove('on'); stage.style.cursor = ''; }
  }
  if (dirty || !still) composer.render();
  dirty = false;
}
// only run while the hero is on screen and the tab is visible
let heroVisible = true;
let running = false;
function loop() {
  if (!running) return;
  requestAnimationFrame(loop);
  tick();
}
function updateRunning() {
  const want = heroVisible && !document.hidden;
  if (want === running) return;
  running = want;
  if (running) { clock.getDelta(); dirty = true; requestAnimationFrame(loop); }
}
document.addEventListener('visibilitychange', updateRunning);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; updateRunning(); }).observe(stage);
}
// laser hot spot on the glass
const beam = new THREE.Object3D();
const spot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.core).multiplyScalar(2.5), toneMapped: false }));
const spotLight = new THREE.PointLight(C.pink, 0, 0.5, 2);
scene.add(spot, spotLight);
spot.visible = false;

updateRunning();
document.body.classList.add('ready');
if (reduced()) write().then(finishWriting);
else setTimeout(write, 900);
rmq.addEventListener?.('change', () => { if (reduced()) finishWriting(); dirty = true; });
