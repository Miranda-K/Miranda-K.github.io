// The things that get drawn. Geometry only: the engine turns it into line art.
import * as THREE from 'three';

const G = THREE;
const mesh = (geo, ud = {}) => {
  const m = new G.Mesh(geo);
  Object.assign(m.userData, ud);
  return m;
};
const box = (w, h, d, x = 0, y = 0, z = 0, ud) => {
  const m = mesh(new G.BoxGeometry(w, h, d), ud);
  m.position.set(x, y, z);
  return m;
};
const cyl = (rt, rb, h, seg = 32, ud) => mesh(new G.CylinderGeometry(rt, rb, h, seg), { threshold: 40, ...ud });
const sphere = (r, ws = 28, hs = 18, ud) => mesh(new G.SphereGeometry(r, ws, hs), { noEdges: true, ...ud });
const UP = new G.Vector3(0, 1, 0);
function limb(r, a, b, ud) {
  const m = mesh(new G.CylinderGeometry(r, r, 1, 18), { threshold: 60, ...ud });
  placeLimb(m, a, b);
  return m;
}
export function placeLimb(m, a, b) {
  const dir = new G.Vector3().subVectors(b, a);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length(), 1);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
}
// rectangular-section ring (bearing races, gear blanks)
function ring(rIn, rOut, h, seg = 64) {
  const pts = [new G.Vector2(rIn, -h / 2), new G.Vector2(rOut, -h / 2), new G.Vector2(rOut, h / 2), new G.Vector2(rIn, h / 2), new G.Vector2(rIn, -h / 2)];
  return mesh(new G.LatheGeometry(pts, seg), { threshold: 40 });
}
function gear(rIn, rOut, h, teeth, toothH = 0.05) {
  const g = new G.Group();
  g.add(ring(rIn, rOut, h, Math.max(48, teeth * 2)));
  const tw = ((2 * Math.PI * rOut) / teeth) * 0.5;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = box(toothH, h, tw, Math.cos(a) * (rOut + toothH / 2 - 0.002), 0, Math.sin(a) * (rOut + toothH / 2 - 0.002));
    t.rotation.y = -a;
    g.add(t);
  }
  return g;
}
function part(name, children, explode, ud = {}) {
  const g = new G.Group();
  g.name = name;
  children.forEach((c) => g.add(c));
  g.userData.explode = explode ? new G.Vector3(...explode) : null;
  Object.assign(g.userData, ud);
  return g;
}
function anchor(parent, name, x, y, z) {
  const a = new G.Object3D();
  a.name = name;
  a.position.set(x, y, z);
  parent.add(a);
  return a;
}
function finish(root, extra = {}) {
  const parts = {};
  const anchors = {};
  root.traverse((o) => {
    if (o.userData.explode !== undefined && o.name) {
      parts[o.name] = o;
      o.userData.base = o.position.clone();
    }
    if (o.isObject3D && !o.isMesh && !o.isGroup && o.name) anchors[o.name] = o;
  });
  return {
    root,
    parts,
    anchors,
    setAssembly(a) {
      const e = 1 - a;
      for (const p of Object.values(parts)) {
        if (!p.userData.explode) continue;
        p.position.copy(p.userData.base).addScaledVector(p.userData.explode, e);
      }
    },
    ...extra,
  };
}

// ---------------- Midnight Sun brake mount ----------------
export function buildBrake() {
  const root = new G.Group();
  // chassis bar (horizontal tube) and seat rib
  const bar = cyl(0.12, 0.12, 2.6, 40);
  bar.rotation.z = Math.PI / 2;
  root.add(part('bar', [bar], null));
  const rib = new G.Group();
  rib.add(box(0.07, 1.0, 0.9, 0.62, -0.55, 0));
  const ribTop = cyl(0.13, 0.13, 0.07, 32);
  ribTop.rotation.z = Math.PI / 2;
  ribTop.position.set(0.62, 0, 0);
  rib.add(ribTop);
  root.add(part('rib', [rib], null));
  // bottom mount (the new printed part)
  const mount = new G.Group();
  mount.add(box(0.95, 0.14, 0.42, 0.12, -0.2, 0));
  mount.add(box(0.12, 0.42, 0.42, 0.53, -0.41, 0)); // tab that bears on the rib
  const saddle = mesh(new G.CylinderGeometry(0.15, 0.15, 0.95, 40, 1, true, Math.PI / 2, Math.PI), { threshold: 40 });
  saddle.rotation.z = Math.PI / 2;
  saddle.position.set(0.12, 0, 0);
  mount.add(saddle);
  root.add(part('mount', [mount], [0, -0.9, 0.2], { accent: true }));
  // original top block (reused)
  const top = new G.Group();
  top.add(box(0.75, 0.16, 0.42, 0.02, 0.2, 0));
  root.add(part('top', [top], [0, 0.7, 0]));
  // lever (reused)
  const lever = new G.Group();
  const arm = box(0.07, 0.9, 0.07, 0, 0.45, 0);
  lever.add(arm);
  const grip = cyl(0.06, 0.06, 0.22, 24);
  grip.position.y = 0.95;
  lever.add(grip);
  lever.position.set(-0.15, 0.28, 0);
  lever.rotation.z = 0.5;
  const leverPart = part('lever', [lever], [-0.2, 1.1, 0]);
  root.add(leverPart);
  // bolts sandwiching the pillar
  const bolts = new G.Group();
  for (const z of [-0.27, 0.27]) {
    const shank = cyl(0.025, 0.025, 0.62, 16);
    shank.position.set(0.12, -0.03, z);
    const headB = cyl(0.05, 0.05, 0.05, 6, { threshold: 20 });
    headB.position.set(0.12, 0.31, z);
    const nut = cyl(0.05, 0.05, 0.05, 6, { threshold: 20 });
    nut.position.set(0.12, -0.34, z);
    bolts.add(shank, headB, nut);
  }
  root.add(part('bolts', [bolts], [0, 1.4, 0]));
  // cable
  const curve = new G.CatmullRomCurve3([new G.Vector3(-0.42, 0.62, 0), new G.Vector3(-0.9, 0.3, 0.1), new G.Vector3(-1.3, -0.4, 0.2)]);
  const cable = mesh(new G.TubeGeometry(curve, 30, 0.015, 8), { noEdges: true });
  leverPart.add(cable);
  const m = finish(root);
  anchor(m.parts.mount, 'mount', 0.2, -0.27, 0.21);
  anchor(m.parts.rib, 'rib', 0.62, -0.85, 0.45);
  anchor(m.parts.lever, 'lever', -0.48, 0.75, 0.04);
  anchor(m.parts.bolts, 'bolts', 0.12, 0.34, 0.27);
  anchor(m.parts.bar, 'bar', -1.1, 0.1, 0.1);
  return Object.assign(finish(root), { options: { hidden: true } });
}

// ---------------- WATurbine yaw stack ----------------
export function buildYaw() {
  const root = new G.Group();
  const flange = new G.Group();
  const tower = cyl(0.32, 0.36, 0.5, 48);
  tower.position.y = -0.35;
  flange.add(tower, Object.assign(ring(0.1, 0.62, 0.08, 64), {}));
  root.add(part('tower', [flange], null));
  const bearing = new G.Group();
  const outer = ring(0.46, 0.6, 0.14, 64);
  const inner = ring(0.3, 0.44, 0.14, 64);
  bearing.add(outer, inner);
  bearing.position.y = 0.12;
  root.add(part('bearing', [bearing], [0, 0.35, 0]));
  const wg = gear(0.3, 0.52, 0.07, 44, 0.05);
  wg.position.y = 0.26;
  root.add(part('gear', [wg], [0, 0.75, 0]));
  const bed = new G.Group();
  bed.add(box(1.7, 0.08, 0.9, 0.25, 0.35, 0));
  bed.position.y = 0;
  root.add(part('bedplate', [bed], [0, 1.15, 0]));
  // widened pillow block
  const pb = new G.Group();
  pb.add(box(0.7, 0.24, 0.62, 0.55, 0.51, 0));
  const bore = mesh(new G.CylinderGeometry(0.15, 0.15, 0.64, 40, 1, true), { threshold: 40 });
  bore.rotation.x = Math.PI / 2;
  bore.position.set(0.55, 0.62, 0);
  pb.add(bore);
  root.add(part('pillow', [pb], [0, 1.65, 0], { accent: true }));
  // yaw stop plate
  const stop = box(0.12, 0.26, 0.42, -0.52, 0.22, 0.3);
  root.add(part('stop', [stop], [-0.5, 1.15, 0.2], { accent: true }));
  // dowel pins (carry the shear)
  const pins = new G.Group();
  for (const a of [0.4, 2.0, 3.5, 5.1]) {
    const p = cyl(0.025, 0.025, 0.5, 20);
    p.position.set(Math.cos(a) * 0.38, 0.2, Math.sin(a) * 0.38);
    pins.add(p);
  }
  root.add(part('pins', [pins], [0, 2.3, 0], { accent: true }));
  // clamp bolts
  const bolts = new G.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const sh = cyl(0.018, 0.018, 0.62, 12);
    sh.position.set(Math.cos(a) * 0.53, 0.2, Math.sin(a) * 0.53);
    const hd = cyl(0.04, 0.04, 0.04, 6, { threshold: 20 });
    hd.position.set(Math.cos(a) * 0.53, 0.52, Math.sin(a) * 0.53);
    bolts.add(sh, hd);
  }
  root.add(part('bolts', [bolts], [0, 2.9, 0]));
  const m = finish(root);
  anchor(m.parts.pins, 'pins', Math.cos(2.0) * 0.38, 0.46, Math.sin(2.0) * 0.38);
  anchor(m.parts.bolts, 'bolts', Math.cos(0.2 + Math.PI / 4 * 1) * 0.53, 0.54, Math.sin(0.2 + Math.PI / 4) * 0.53);
  anchor(m.parts.pillow, 'pillow', 0.85, 0.62, 0.31);
  anchor(m.parts.stop, 'stop', -0.58, 0.3, 0.51);
  anchor(m.parts.gear, 'gear', -0.38, 0.26, 0.38);
  anchor(m.parts.bearing, 'bearing', 0.42, 0.12, 0.42);
  return Object.assign(finish(root), { options: { hidden: true, threshold: 30 } });
}

// ---------------- Wake-Up Arm ----------------
export function buildArm() {
  const root = new G.Group();
  const basePlate = new G.Group();
  basePlate.add(box(1.1, 0.06, 1.1, 0, 0.03, 0));
  root.add(part('base', [basePlate], null));
  const big = gear(0.2, 0.38, 0.06, 56, 0.035);
  big.position.y = 0.1;
  const bigPart = part('turntable', [big], [0, 0.45, 0], { accent: true });
  root.add(bigPart);
  const pinion = new G.Group();
  const pg = gear(0.02, 0.06, 0.06, 12, 0.03);
  pg.position.set(0.47, 0.1, 0);
  const motor = box(0.16, 0.14, 0.14, 0.47, 0.17 + 0.03, 0);
  pinion.add(pg, motor);
  root.add(part('pinion', [pinion], [0.5, 0.2, 0]));
  const yaw = new G.Group();
  yaw.position.y = 0.13;
  root.add(part('yaw', [yaw], [0, 0.9, 0]));
  for (const s of [-1, 1]) yaw.add(box(0.05, 0.75, 0.24, 0.12 * s, 0.4, 0));
  const elbow = new G.Group();
  elbow.position.y = 0.68;
  yaw.add(elbow);
  const eg = gear(0.02, 0.12, 0.05, 48, 0.02);
  eg.rotation.z = Math.PI / 2;
  elbow.add(eg);
  const worm = mesh(new G.CylinderGeometry(0.035, 0.035, 0.14, 20), { threshold: 40 });
  worm.position.set(0, -0.16, 0);
  worm.rotation.x = Math.PI / 2;
  elbow.add(worm);
  const boom = new G.Group();
  boom.add(box(0.08, 0.06, 1.0, 0, 0, 0.3));
  boom.add(box(0.11, 0.11, 0.18, 0, 0, -0.3)); // counterweight
  elbow.add(boom);
  const carriage = new G.Group();
  carriage.add(box(0.16, 0.16, 0.16, 0, 0, 0));
  const nudger = sphere(0.05, 20, 14);
  nudger.position.set(0, -0.12, 0.02);
  carriage.add(nudger);
  carriage.position.z = 0.55;
  const carPart = part('carriage', [carriage], [0, 0.5, 0.5], { accent: true });
  boom.add(carPart);
  const m = finish(root);
  anchor(bigPart, 'turntable', 0.3, 0.13, 0.25);
  anchor(elbow, 'worm', 0, -0.16, 0.08);
  anchor(carriage, 'carriage', 0.08, 0.08, 0.08);
  anchor(boom, 'counter', 0, 0.06, -0.38);
  const model = finish(root);
  model.options = { hidden: true, threshold: 30 };
  model.animate = (t, a) => {
    const k = a * a;
    yaw.rotation.y = Math.sin(t * 0.5) * 0.9 * k;
    elbow.rotation.x = (0.25 + Math.sin(t * 0.8) * 0.15) * k;
    carriage.position.z = 0.55 + Math.sin(t * 1.1) * 0.1 * k;
    big.rotation.y = yaw.rotation.y;
  };
  return model;
}
