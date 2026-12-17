// Black + pink high-tech desk robot arm: laser-etches a name (inverse kinematics), then tracks the cursor.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const NAME = 'Miranda Kong';
const C = {
  bg: '#1b1326',
  floor: '#1a1326',
  plate: '#121016',
  black: '#111014',
  gun: '#3a3640',
  pink: '#ff2f8e',
  soft: '#ff8cc0',
  core: '#ffe3f0',
};

const canvas = document.getElementById('arm');
const stage = canvas.parentElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(C.bg, 2.4, 4.6);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
const CAM = { pos: new THREE.Vector3(0.05, 1.55, 1.9), target: new THREE.Vector3(0, 0.12, -0.12) };

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.5, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// lights: cool key, pink rims
scene.add(new THREE.HemisphereLight('#d9d4ff', '#1a0d14', 0.45));
const key = new THREE.DirectionalLight('#f3eeff', 1.9);
key.position.set(-1.6, 2.8, 1.4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 8 });
key.shadow.bias = -0.0003;
key.shadow.radius = 4;
scene.add(key);
const rimA = new THREE.DirectionalLight(C.pink, 2.6);
rimA.position.set(2.2, 1.2, -2);
const rimB = new THREE.DirectionalLight('#8a5cff', 1.8);
rimB.position.set(-2.4, 0.8, -1.2);
const warm = new THREE.PointLight('#ffc93c', 1.6, 3, 2);
warm.position.set(1.1, 0.7, 0.6);
scene.add(rimA, rimB, warm);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...o });
const glow = (i = 2.2, color = C.pink) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: i, roughness: 0.4 });
const gloss = M(C.black, { roughness: 0.22, metalness: 0.35 });
const glossB = M('#1b191f', { roughness: 0.28, metalness: 0.35 });
const enamel = gloss;
const cream = M('#1c1a20', { roughness: 0.45, metalness: 0.5 });
const chrome = M('#5d5864', { roughness: 0.3, metalness: 1 });
const neon = glow(2.4);
const neonSoft = glow(1.3, C.soft);
function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
const UP = new THREE.Vector3(0, 1, 0);
const ZAX = new THREE.Vector3(0, 0, 1);
function between(m, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  m.scale.set(1, d.length(), 1);
}

// ---------- floor grid + stage ----------
const gridTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ff2f8e';
  g.globalAlpha = 0.55;
  g.lineWidth = 2;
  g.strokeRect(0, 0, 256, 256);
  g.globalAlpha = 0.18;
  g.lineWidth = 1;
  for (let i = 64; i < 256; i += 64) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(24, 24);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), M(C.floor, { roughness: 0.3, metalness: 0.6, emissive: '#ffffff', emissiveMap: gridTex, emissiveIntensity: 0.55 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.081;
floor.receiveShadow = true;
scene.add(floor);
const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.62, 0.08, 120), M('#1c1527', { roughness: 0.25, metalness: 0.55 }));
tableTop.position.y = -0.04;
tableTop.receiveShadow = true;
tableTop.scale.z = 0.62;
scene.add(tableTop);
const edge = new THREE.Mesh(new THREE.TorusGeometry(1.61, 0.006, 8, 160), neon);
edge.rotation.x = Math.PI / 2;
edge.scale.y = 0.62;
edge.position.y = 0.0;
scene.add(edge);
const edge2 = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.003, 6, 160), neonSoft);
edge2.rotation.x = Math.PI / 2;
edge2.scale.y = 0.62;
edge2.position.y = -0.075;
scene.add(edge2);

// ---------- etching plate ----------
const PAPER = { w: 1.04, d: 0.34, z: 0.14 };
const IW = 2048;
const IH = Math.round(IW * (PAPER.d / PAPER.w));
const inkCanvas = document.createElement('canvas');
inkCanvas.width = IW;
inkCanvas.height = IH;
const ink = inkCanvas.getContext('2d');
const trail = document.createElement('canvas');
trail.width = IW;
trail.height = IH;
const tg = trail.getContext('2d');
const coreLayer = document.createElement('canvas');
coreLayer.width = IW;
coreLayer.height = IH;
const cg = coreLayer.getContext('2d');
const plateBg = (() => {
  const c = document.createElement('canvas');
  c.width = IW;
  c.height = IH;
  const g = c.getContext('2d');
  g.fillStyle = '#060508';
  g.fillRect(0, 0, IW, IH);
  g.strokeStyle = 'rgba(255,47,142,.16)';
  g.lineWidth = 1.5;
  for (let x = 0; x <= IW; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, IH); g.stroke(); }
  for (let y = 0; y <= IH; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(IW, y); g.stroke(); }
  g.strokeStyle = 'rgba(255,47,142,.7)';
  g.lineWidth = 4;
  const k = 46;
  for (const [x, y, sx, sy] of [[10, 10, 1, 1], [IW - 10, 10, -1, 1], [10, IH - 10, 1, -1], [IW - 10, IH - 10, -1, -1]]) {
    g.beginPath(); g.moveTo(x, y + k * sy); g.lineTo(x, y); g.lineTo(x + k * sx, y); g.stroke();
  }
  g.fillStyle = 'rgba(255,140,192,.55)';
  g.font = '500 26px "Space Mono", monospace';
  g.fillText('PLATE 01 // LASER ETCH // 405nm', 34, IH - 30);
  g.textAlign = 'right';
  g.fillText('MK-ARM', IW - 34, IH - 30);
  return c;
})();
function composite() {
  ink.drawImage(plateBg, 0, 0);
  ink.drawImage(trail, 0, 0);
  ink.drawImage(coreLayer, 0, 0);
  inkTex.needsUpdate = true;
}
function clearPaper() {
  tg.clearRect(0, 0, IW, IH);
  cg.clearRect(0, 0, IW, IH);
  composite();
}
const inkTex = new THREE.CanvasTexture(inkCanvas);
inkTex.colorSpace = THREE.SRGBColorSpace;
inkTex.anisotropy = 8;
const paper = new THREE.Mesh(new THREE.PlaneGeometry(PAPER.w, PAPER.d), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: inkTex, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.2 }));
paper.rotation.x = -Math.PI / 2;
paper.rotation.z = 0.02;
paper.position.set(0, 0.006, PAPER.z);
paper.receiveShadow = true;
scene.add(paper);
const plateBase = mesh(new THREE.BoxGeometry(PAPER.w + 0.03, 0.008, PAPER.d + 0.03), M('#1a181e', { roughness: 0.3, metalness: 0.7 }), false);
plateBase.position.set(0, 0.0015, PAPER.z);
plateBase.rotation.y = -0.02;
scene.add(plateBase);
clearPaper();
// world (x,z) on paper -> ink canvas px
const paperInv = new THREE.Matrix4();
function toInk(p) {
  paper.updateMatrixWorld();
  paperInv.copy(paper.matrixWorld).invert();
  const l = p.clone().applyMatrix4(paperInv);
  return [(l.x / PAPER.w + 0.5) * IW, (0.5 - l.y / PAPER.d) * IH];
}

// ---------- the arm ----------
const BASE = new THREE.Vector3(0, 0, -0.36);
const SH = 0.27; // shoulder height
const L1 = 0.42;
const L2 = 0.4;
const TOOL = 0.17; // wrist to laser aperture
const HOVER = 0.035; // aperture height above the plate while etching

const base = new THREE.Group();
base.position.copy(BASE);
scene.add(base);
const foot = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.05, 64), glossB);
foot.position.y = 0.025;
base.add(foot);
const ring = mesh(new THREE.TorusGeometry(0.176, 0.005, 12, 96), neon);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.052;
base.add(ring);
const ring2 = mesh(new THREE.TorusGeometry(0.19, 0.003, 8, 96), neonSoft);
ring2.rotation.x = Math.PI / 2;
ring2.position.y = 0.004;
base.add(ring2);
const badgeTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = C.pink;
  g.lineWidth = 4;
  g.strokeRect(10, 10, 236, 108);
  g.fillStyle = C.pink;
  g.font = '800 58px "Syne", sans-serif';
  g.textAlign = 'center';
  g.fillText('MK', 128, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// turret (rotates with J1)
const turret = new THREE.Group();
turret.position.y = 0.055;
base.add(turret);
const drum = mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.1, 64), gloss);
drum.position.y = 0.05;
turret.add(drum);
const drumBand = mesh(new THREE.CylinderGeometry(0.1235, 0.1235, 0.006, 64), neon, false);
drumBand.position.y = 0.012;
turret.add(drumBand);
const badge = mesh(new THREE.PlaneGeometry(0.08, 0.04), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: badgeTex, emissiveIntensity: 1.4 }), false);
badge.position.set(0, 0.055, 0.123);
badge.rotation.x = -0.1;
turret.add(badge);
for (const s of [-1, 1]) {
  const cheek = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.12), glossB);
  cheek.geometry.translate(0, 0.09, 0);
  cheek.position.set(0.07 * s, 0.1, 0);
  turret.add(cheek);
  const strip = mesh(new THREE.BoxGeometry(0.004, 0.13, 0.006), neon, false);
  strip.position.set(0.086 * s, 0.17, 0.045);
  turret.add(strip);
}

// links + joints, placed each frame from IK points
const linkGeo = new THREE.CylinderGeometry(1, 1, 1, 40);
const upper = mesh(linkGeo, gloss);
const fore = mesh(linkGeo, gloss);
scene.add(upper, fore);
// glowing seams running along each link
const seamGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const seams = [mesh(seamGeo, neon, false), mesh(seamGeo, neon, false)];
scene.add(...seams);
const jointGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
const shoulderJ = mesh(jointGeo, chrome);
const elbowJ = mesh(jointGeo, chrome);
const wristJ = mesh(jointGeo, chrome);
const capGeo = new THREE.CylinderGeometry(1, 1, 1, 48);
const caps = [mesh(capGeo, gloss), mesh(capGeo, gloss), mesh(capGeo, gloss)];
const capRingGeo = new THREE.TorusGeometry(1, 0.08, 8, 48);
const capRings = [mesh(capRingGeo, neon, false), mesh(capRingGeo, neon, false), mesh(capRingGeo, neon, false)];
scene.add(shoulderJ, elbowJ, wristJ, ...caps, ...capRings);
const cableMat = glow(1.1, '#c21a68');
let cable = null;

// laser head
const hand = new THREE.Group();
scene.add(hand);
const palm = mesh(new THREE.BoxGeometry(0.07, 0.045, 0.05), glossB);
palm.position.y = -0.03;
hand.add(palm);
for (const s of [-1, 1]) {
  const f = mesh(new THREE.BoxGeometry(0.012, 0.06, 0.03), chrome);
  f.position.set(0.022 * s, -0.08, 0);
  hand.add(f);
}
const pen = new THREE.Group();
hand.add(pen);
const barrel = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.15, 24), gloss);
barrel.position.y = -0.07;
const fins = [0, 1, 2].map((i) => {
  const f = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.004, 24), chrome);
  f.position.y = -0.06 - i * 0.012;
  return f;
});
const nozzle = mesh(new THREE.ConeGeometry(0.014, 0.025, 24), chrome);
nozzle.rotation.x = Math.PI;
nozzle.position.y = -0.157;
const aperture = mesh(new THREE.SphereGeometry(0.004, 12, 8), glow(4));
aperture.position.y = -TOOL;
pen.add(barrel, ...fins, nozzle, aperture);
// beam + hot spot (shown only while etching)
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 1, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.soft).multiplyScalar(3), toneMapped: false }));
const spot = new THREE.Mesh(new THREE.SphereGeometry(0.007, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.core).multiplyScalar(4), toneMapped: false }));
const spotLight = new THREE.PointLight(C.pink, 0, 0.5, 2);
scene.add(beam, spot, spotLight);
beam.visible = spot.visible = false;

// ---------- props: yarn ball + hook, film camera, tiny turbine (now hologram-ish) ----------
function yarnBall() {
  const g = new THREE.Group();
  const ball = mesh(new THREE.SphereGeometry(0.058, 32, 24), M('#3a1729', { roughness: 0.85 }));
  g.add(ball);
  for (let i = 0; i < 9; i++) {
    const t = mesh(new THREE.TorusGeometry(0.06, 0.0028, 6, 48), i % 3 ? M('#d43b80', { roughness: 0.8 }) : neonSoft);
    t.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    g.add(t);
  }
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, -0.03, 0.02), new THREE.Vector3(0.12, -0.055, 0.06), new THREE.Vector3(0.2, -0.058, 0.02), new THREE.Vector3(0.26, -0.058, 0.09)]);
  g.add(mesh(new THREE.TubeGeometry(tail, 40, 0.003, 6), neonSoft));
  const hook = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 10), chrome);
  hook.rotation.z = Math.PI / 2 - 0.3;
  hook.position.set(0.02, -0.05, 0.09);
  g.add(hook);
  g.position.set(-0.78, 0.06, 0.02);
  return g;
}
function filmCamera() {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(0.16, 0.09, 0.06), gloss);
  body.position.y = 0.045;
  const topPlate = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.06), chrome);
  topPlate.position.y = 0.1;
  const lens = mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.05, 32), chrome);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0.02, 0.045, 0.05);
  const glass = mesh(new THREE.CircleGeometry(0.022, 32), M('#1a0a14', { metalness: 0.6, roughness: 0.05, emissive: C.pink, emissiveIntensity: 0.25 }));
  glass.position.set(0.02, 0.045, 0.0755);
  const lensRing = mesh(new THREE.TorusGeometry(0.031, 0.002, 8, 40), neon, false);
  lensRing.position.set(0.02, 0.045, 0.076);
  const knob = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 16), chrome);
  knob.position.set(-0.05, 0.115, 0);
  const rec = mesh(new THREE.SphereGeometry(0.004, 10, 8), glow(5), false);
  rec.position.set(-0.06, 0.08, 0.031);
  g.add(body, topPlate, lens, glass, lensRing, knob, rec);
  g.position.set(0.8, 0, -0.02);
  g.rotation.y = -0.6;
  return g;
}
function turbine() {
  const g = new THREE.Group();
  const w = M('#1b191f', { roughness: 0.3, metalness: 0.5 });
  const b = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 32), gloss);
  b.position.y = 0.01;
  const bRing = mesh(new THREE.TorusGeometry(0.055, 0.002, 8, 48), neon, false);
  bRing.rotation.x = Math.PI / 2;
  bRing.position.y = 0.02;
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
    const tip = mesh(new THREE.BoxGeometry(0.0185, 0.02, 0.0045), neon, false);
    tip.position.y = 0.14;
    h.add(blade, tip);
    rotor.add(h);
  }
  g.add(b, bRing, tower, nac, rotor);
  g.position.set(-0.62, 0, -0.42);
  g.userData.rotor = rotor;
  return g;
}
const yarn = yarnBall();
const cam = filmCamera();
const mini = turbine();
scene.add(yarn, cam, mini);
const mug = new THREE.Group();
const mugBody = mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 32), gloss);
mugBody.position.y = 0.05;
const mugBand = mesh(new THREE.CylinderGeometry(0.0455, 0.0455, 0.006, 32), neon, false);
mugBand.position.y = 0.075;
const handle = mesh(new THREE.TorusGeometry(0.028, 0.008, 10, 24), gloss);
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
    caps[i].scale.set(r * 0.72, 0.006, r * 0.72);
    capRings[i].position.copy(caps[i].position).addScaledVector(axis, 0.004);
    capRings[i].quaternion.setFromUnitVectors(ZAX, axis);
    capRings[i].scale.setScalar(r * 0.5);
  });
  [[P.S, P.E, 0.034], [P.E, P.W, 0.027]].forEach(([a, b, rad], i) => {
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    const n = new THREE.Vector3().crossVectors(axis, dir).normalize().multiplyScalar(-rad * 0.98);
    between(seams[i], a.clone().add(n).addScaledVector(dir, 0.05), b.clone().add(n).addScaledVector(dir, -0.05));
    seams[i].scale.x = seams[i].scale.z = 0.0022;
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
  try { await document.fonts.load('150px "Sacramento"'); } catch (e) { /* fall back to cursive */ }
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
  g.font = `400 ${size}px "Sacramento", cursive`;
  while (g.measureText(NAME).width > W - 60 && size > 40) g.font = `400 ${(size -= 4)}px "Sacramento", cursive`;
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
  const lift = 0.085;
  strokes.forEach((s) => {
    const first = s[0].clone();
    moves.push({ p: first.clone().setY(lift), down: false });
    moves.push({ p: first.clone().setY(HOVER), down: false });
    s.forEach((p) => moves.push({ p: p.clone().setY(HOVER), down: true }));
    moves.push({ p: s[s.length - 1].clone().setY(lift), down: false });
  });
  moves.push({ p: new THREE.Vector3(0.1, 0.18, -0.02), down: false });
  plan = { moves, i: 0 };
  mode = 'writing';
  setMode('ETCHING');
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
    setMode('TRACKING');
    document.body.classList.add('written');
  }
}
let lasing = false;
function drawInk(a, b) {
  lasing = true;
  const [ax, ay] = toInk(a);
  const [bx, by] = toInk(b);
  for (const [g, color, w] of [[tg, '#c8146a', 18], [cg, C.core, 5]]) {
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
  }
  composite();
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
const readout = { j1: document.getElementById('j1'), j2: document.getElementById('j2'), j3: document.getElementById('j3'), j4: document.getElementById('j4'), tcp: document.getElementById('tcp') };
const modeEl = document.getElementById('mode');
function setMode(m) { if (modeEl) modeEl.textContent = m; }
document.getElementById('again')?.addEventListener('click', () => write());
const deg = (r) => `${(r * 180 / Math.PI).toFixed(1).padStart(6, ' ')}°`;

// ---------- loop ----------
function resize() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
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
      if (readout.tcp) readout.tcp.textContent = [P.T.x, P.T.y, P.T.z].map((v) => Math.round(v * 1000)).join(' ');
    }
  }
  // laser beam while etching
  const on = mode === 'writing' && lasing;
  lasing = false;
  beam.visible = spot.visible = on;
  spotLight.intensity = on ? 0.6 + Math.random() * 0.4 : 0;
  if (on) {
    const hitP = new THREE.Vector3(P.T.x, 0.007, P.T.z);
    between(beam, hitP, P.T);
    beam.scale.x = beam.scale.z = 1;
    spot.position.copy(hitP);
    spot.scale.setScalar(0.8 + Math.random() * 0.5);
    spotLight.position.copy(hitP).y += 0.02;
  }
  composer.render();
}
tick();
document.body.classList.add('ready');
setTimeout(write, 700);
