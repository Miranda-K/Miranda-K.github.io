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

// ---------------- Miranda ----------------
export function buildMe() {
  const root = new G.Group();
  const body = part('body', [], null);
  root.add(body);
  // legs + shoes
  for (const s of [-1, 1]) {
    body.add(limb(0.075, new G.Vector3(0.095 * s, 0.74, 0), new G.Vector3(0.1 * s, 0.1, 0.01)));
    const shoe = mesh(new G.CapsuleGeometry(0.065, 0.12, 6, 14), { threshold: 70 });
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0.1 * s, 0.065, 0.05);
    body.add(shoe);
  }
  // hoodie
  const torso = mesh(new G.CapsuleGeometry(0.21, 0.28, 10, 24), { threshold: 70 });
  torso.position.y = 0.96;
  torso.scale.set(1, 1, 0.74);
  body.add(torso);
  body.add(box(0.24, 0.1, 0.03, 0, 0.86, 0.15)); // pocket
  const hood = mesh(new G.TorusGeometry(0.14, 0.055, 12, 32), { threshold: 70 });
  hood.position.set(0, 1.25, -0.06);
  hood.rotation.x = Math.PI / 2 + 0.35;
  body.add(hood);
  for (const s of [-1, 1]) body.add(limb(0.007, new G.Vector3(0.045 * s, 1.24, 0.13), new G.Vector3(0.05 * s, 1.08, 0.165), { noSil: true, noEdges: true }));
  // head
  const head = new G.Group();
  head.position.set(0, 1.38, 0.01);
  body.add(head);
  const skull = sphere(0.2, 40, 28);
  skull.position.y = 0.17;
  head.add(skull);
  const neck = cyl(0.05, 0.055, 0.14, 16);
  neck.position.y = -0.04;
  head.add(neck);
  // hair: a closed shell set back from the face, plus a drawn hairline with a side part
  const HC = new G.Vector3(0, 0.2, -0.04);
  const cap = sphere(0.218, 40, 28);
  cap.position.copy(HC);
  head.add(cap);
  const onSkull = (az, pol, r = 0.206) => new G.Vector3(r * Math.sin(pol) * Math.sin(az), 0.17 + r * Math.cos(pol), r * Math.sin(pol) * Math.cos(az));
  const hairline = [[-1.45, 1.42], [-1.15, 1.05], [-0.7, 0.8], [-0.2, 0.74], [0.3, 0.62], [0.42, 0.56], [0.55, 0.68], [0.85, 0.9], [1.15, 1.1], [1.45, 1.42]].map(([a, p]) => onSkull(a, p));
  head.add(mesh(new G.TubeGeometry(new G.CatmullRomCurve3(hairline), 48, 0.004, 6), { noEdges: true }));
  const jawLine = [[-1.3, 1.95], [-0.9, 2.3], [-0.4, 2.5], [0, 2.55], [0.4, 2.5], [0.9, 2.3], [1.3, 1.95]].map(([a, p]) => onSkull(a, p, 0.207));
  head.add(mesh(new G.TubeGeometry(new G.CatmullRomCurve3(jawLine), 32, 0.004, 6), { noEdges: true }));
  // a few strands so the hair reads as hair, not a helmet
  for (const phi of [-2.4, -1.7, -1.0, 1.0, 1.7, 2.4, Math.PI]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const th = 0.18 + (i / 12) * 1.25;
      const r = 0.222;
      pts.push(new G.Vector3(HC.x + r * Math.sin(th) * Math.sin(phi), HC.y + r * Math.cos(th), HC.z + r * Math.sin(th) * Math.cos(phi)));
    }
    const strand = mesh(new G.TubeGeometry(new G.CatmullRomCurve3(pts), 24, 0.0035, 5), { noEdges: true });
    strand.userData.thin = true;
    head.add(strand);
  }
  const partLine = [];
  for (let i = 0; i <= 10; i++) {
    const th = 0.05 + (i / 10) * 0.6;
    partLine.push(new G.Vector3(HC.x + 0.222 * Math.sin(th) * Math.sin(0.4), HC.y + 0.222 * Math.cos(th), HC.z + 0.222 * Math.sin(th) * Math.cos(0.4)));
  }
  head.add(mesh(new G.TubeGeometry(new G.CatmullRomCurve3(partLine), 16, 0.0035, 5), { noEdges: true }));
  const back = mesh(new G.CapsuleGeometry(0.165, 0.28, 10, 20), { threshold: 80 });
  back.position.set(0, 0.0, -0.1);
  back.scale.set(1.15, 1, 0.6);
  head.add(back);
  for (const s of [-1, 1]) {
    const side = mesh(new G.CapsuleGeometry(0.055, 0.26, 8, 12), { threshold: 80 });
    side.position.set(0.17 * s, 0.02, 0.025);
    side.rotation.z = 0.08 * s;
    head.add(side);
    const eye = sphere(0.028, 16, 12, { ink: true, noSil: true });
    eye.position.set(0.07 * s, 0.165, 0.185);
    eye.scale.z = 0.5;
    head.add(eye);
    const ear = sphere(0.035, 12, 10);
    ear.position.set(0.195 * s, 0.16, 0);
    head.add(ear);
  }
  const smile = mesh(new G.TorusGeometry(0.03, 0.006, 6, 20, Math.PI), { noEdges: true, ink: true, noSil: true });
  smile.position.set(0, 0.1, 0.193);
  smile.rotation.z = Math.PI;
  head.add(smile);
  anchor(head, 'head', 0.12, 0.36, 0.05);
  anchor(body, 'hoodie', 0.08, 1.05, 0.15);
  anchor(body, 'shoe', -0.1, 0.07, 0.16);

  // arms: left holds a wrench, right waves when you hover
  const arms = [-1, 1].map((s) => {
    const upper = limb(0.06, new G.Vector3(), new G.Vector3(0, 1, 0));
    const fore = limb(0.055, new G.Vector3(), new G.Vector3(0, 1, 0));
    const elbow = sphere(0.06, 16, 12, { noSil: false });
    const shoulder = sphere(0.07, 18, 12);
    const hand = sphere(0.05, 18, 12);
    body.add(upper, fore, elbow, shoulder, hand);
    return { s, upper, fore, elbow, shoulder, hand };
  });
  const wrench = new G.Group();
  wrench.add(box(0.03, 0.3, 0.012, 0, -0.12, 0));
  const jaw = mesh(new G.TorusGeometry(0.035, 0.014, 8, 20, Math.PI * 1.4), { threshold: 70 });
  jaw.position.y = -0.29;
  jaw.rotation.z = -Math.PI * 0.2;
  wrench.add(jaw);
  body.add(wrench);
  const wrenchTip = anchor(wrench, 'wrench', 0, -0.3, 0);
  const rightHandAnchor = anchor(body, 'hand', 0, 0, 0);

  const wave = { k: 0, want: 0 };
  const A = new G.Vector3();
  const B = new G.Vector3();
  const C = new G.Vector3();
  function pose(t, dt) {
    wave.k += (wave.want - wave.k) * Math.min(1, dt * 5);
    const breathe = Math.sin(t * 1.6) * 0.006;
    for (const arm of arms) {
      const { s } = arm;
      A.set(0.25 * s, 1.19 + breathe, 0);
      if (s > 0) {
        // right arm: hanging -> waving
        const w = wave.k;
        const sway = Math.sin(t * 9) * 0.12 * w;
        B.set(0.33 + 0.08 * w, 0.95 + 0.25 * w, 0.02 + 0.06 * w);
        C.set(0.34 + 0.06 * w + sway, 0.74 + 0.72 * w, 0.06 + 0.1 * w);
      } else {
        B.set(-0.33, 0.96, 0.03);
        C.set(-0.3, 0.78, 0.17);
      }
      C.y += breathe;
      placeLimb(arm.upper, A, B);
      placeLimb(arm.fore, B, C);
      arm.shoulder.position.copy(A);
      arm.elbow.position.copy(B);
      arm.hand.position.copy(C);
      if (s < 0) {
        wrench.position.copy(C);
        wrench.rotation.set(-0.9, 0, 0.15);
      } else rightHandAnchor.position.copy(C);
    }
    head.rotation.y = Math.sin(t * 0.5) * 0.08 + wave.k * 0.15;
    head.rotation.z = Math.sin(t * 0.7) * 0.03 - wave.k * 0.06;
  }
  pose(0, 1);
  const model = finish(root, { pose, wave });
  model.anchors.wrench = wrenchTip;
  model.anchors.hand = rightHandAnchor;
  model.options = { hidden: false };
  return model;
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
