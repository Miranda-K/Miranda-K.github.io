// Parking brake mount: a simplified model drawn from the CAD screenshots (not the real part file).
// Step through the fix and watch which motions are still free.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { h, frame, seg, loop, reduced, lerp } from './ui.js';

const STEPS = {
  orig: {
    label: 'Original clamp', slide: true, spin: true,
    title: 'Original: clamped to one bar',
    text: 'The lever mount clamped to a single chassis bar and was slipping along it, putting slack into the cable. The brake barely held the required 10% of the car’s weight.',
  },
  rib: {
    label: '+ Seat rib', slide: false, spin: true,
    title: 'New printed bottom mount',
    text: 'A drop-in 3D-printed bottom mount, with no permanent changes to the chassis or body. Its seat rib acts as a hard stop, so the mount can’t translate.',
  },
  bolts: {
    label: '+ Two bolts', slide: false, spin: false,
    title: 'All 6 DOF constrained',
    text: 'Two bolts sandwich the pillar to stop rotation. The original lever and top block are reused with parts the team already had.',
  },
};

// A block with a half-round notch for the bar: profile in (z, y), extruded along x.
// notchTop: the notch is cut into the top edge (bottom half); otherwise into the bottom edge (top block).
function saddle(w, y0, y1, r, depth, notchTop) {
  const s = new THREE.Shape();
  if (notchTop) {
    s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w, y1); s.lineTo(r, y1);
    s.absarc(0, y1, r, 0, Math.PI, true); s.lineTo(-w, y1);
  } else {
    s.moveTo(-w, y0); s.lineTo(-r, y0); s.absarc(0, y0, r, Math.PI, 0, true);
    s.lineTo(w, y0); s.lineTo(w, y1); s.lineTo(-w, y1);
  }
  return extrude(s, depth);
}
function extrude(shape, depth, x0 = -depth / 2) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 24 });
  g.rotateY(Math.PI / 2); // shape x -> world -z, extrusion -> world x
  g.translate(x0, 0, 0);
  return g;
}

export default function mount(el) {
  const body = frame(el, {
    title: 'Interactive · locking all 6 DOF',
    hint: 'Step through the fix · drag to turn',
    foot: 'Simplified model drawn from my CAD screenshots, not to scale.',
  });
  const stage = h('div', { class: 'viz-stage' });
  const canvas = h('canvas', { 'aria-label': 'Model of the parking brake mount on the chassis bar' });
  const labels = h('div', { class: 'viz-labels' });
  stage.append(canvas, labels);
  const title = h('h5'), text = h('p');
  const dof = h('div', { class: 'viz-dof' });
  const cells = {
    slide: h('div'), spin: h('div'), rest: h('div', { class: 'lock' }, h('b', { text: 'Other 4 DOF' }), 'Held by the clamp on the bar'),
  };
  dof.append(cells.slide, cells.spin, cells.rest);
  let step = 'orig';
  const steps = seg(Object.entries(STEPS).map(([k, v]) => [k, v.label]), step, (v) => setStep(v), 'Steps of the fix');
  body.append(stage, h('div', { class: 'viz-side' }, steps, title, text, dof));

  // ---- scene
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  camera.position.set(-30, 4, 34);
  scene.add(new THREE.HemisphereLight(0xf4eef8, 0x231b2b, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(8, 14, 10); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcc4187, 0.9); rim.position.set(-10, 3, -8); scene.add(rim);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = false;
  controls.target.set(0, -5.2, -2.5);
  controls.addEventListener('change', () => tick.wake());

  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  const printed = M(0xcc4187, { roughness: 0.72 });
  const reused = M(0x8c8996, { roughness: 0.5, metalness: 0.3 });
  const steel = M(0x2f2c35, { roughness: 0.35, metalness: 0.6 });
  const chassis = M(0x47424f, { roughness: 0.55, metalness: 0.3 });
  const tube = M(0x6f6a79, { roughness: 0.35, metalness: 0.5 });

  // fixed chassis: the bar and the pillar
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 30, 40), tube);
  bar.rotation.z = Math.PI / 2; scene.add(bar);
  const pillarShape = new THREE.Shape();
  // shape x maps to world -z, so the pillar (behind the foot, z -9.5..-0.6) is drawn at +x here
  pillarShape.moveTo(9.5, -19); pillarShape.lineTo(0.6, -19); pillarShape.lineTo(0.6, -15);
  pillarShape.quadraticCurveTo(1.2, -10.6, 5, -10.6); pillarShape.lineTo(9.5, -10.6);
  const pillar = new THREE.Mesh(extrude(pillarShape, 0.6, 2.7), chassis);
  scene.add(pillar);

  // the part that moves when it isn't constrained
  const rig = new THREE.Group(); scene.add(rig);
  const top = new THREE.Mesh(saddle(2.6, 0.14, 3.1, 1.62, 5.2, false), reused);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5.5, 0.8), reused);
  lever.geometry.translate(0, 2.75, 0); lever.position.set(0, 3.1, 0.8); lever.rotation.x = -0.6;
  const holeMat = M(0x141117);
  for (const x of [-1.5, 1.5]) for (const z of [-1.9, 1.9]) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 16), holeMat);
    hole.position.set(x, 3.2, z); top.add(hole);
  }
  rig.add(top, lever);

  // original bottom half (step 1) vs the new printed mount (steps 2-3)
  const oldHalf = new THREE.Mesh(saddle(2.6, -2.6, -0.14, 1.62, 5.2, true), reused);
  const fresh = new THREE.Group();
  const lowSaddle = new THREE.Mesh(saddle(2.6, -3.2, -0.14, 1.62, 5.2, true), printed);
  const leg = new THREE.Shape();
  leg.moveTo(2.6, -3.2); leg.lineTo(-2.6, -3.2); leg.lineTo(-4.4, -13.6); leg.lineTo(6.2, -13.6);
  leg.lineTo(6.6, -12.9); leg.lineTo(6.6, -10.9); leg.lineTo(2.3, -10.9); leg.lineTo(2.6, -3.2);
  const legMesh = new THREE.Mesh(extrude(leg, 1.6, 1.0), printed);
  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 4.2), printed);
  rib.position.set(3.05, -10.6, -4.45);
  fresh.add(lowSaddle, legMesh, rib);
  const bolts = new THREE.Group();
  for (const z of [-5.5, -3.4]) {
    const b = new THREE.Group();
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.6, 16), steel); shank.rotation.z = Math.PI / 2; shank.position.x = 2.1;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 6), steel); head.rotation.z = Math.PI / 2; head.position.x = 0.75;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.45, 6), steel); nut.rotation.z = Math.PI / 2; nut.position.x = 3.55;
    b.add(shank, head, nut); b.position.set(0, -12.25, z);
    bolts.add(b);
  }
  fresh.add(bolts);
  rig.add(oldHalf, fresh);

  // "still free" arrows, in amber
  const amber = new THREE.MeshBasicMaterial({ color: 0xf0aa5a, transparent: true });
  const slideArrow = new THREE.Group();
  for (const s of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3, 8), amber); shaft.rotation.z = Math.PI / 2; shaft.position.x = s * 5.2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 16), amber); tip.rotation.z = -s * Math.PI / 2; tip.position.x = s * 7.1;
    slideArrow.add(shaft, tip);
  }
  slideArrow.position.set(0, 4.6, 0);
  const spinArrow = new THREE.Group();
  const a = Math.PI * 1.1, R = 2.6;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 8, 48, a), amber);
  arc.rotation.y = Math.PI / 2; // ring around the bar's axis
  const spinTip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 16), amber);
  spinTip.position.set(0, R * Math.sin(a), -R * Math.cos(a));
  spinTip.rotation.x = a; // point along the arc's tangent
  spinArrow.add(arc, spinTip); spinArrow.position.x = -7;
  scene.add(slideArrow, spinArrow);

  // html labels pinned to points on the model
  const pins = [
    { text: 'Seat rib', at: () => rib.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.6, 1.2)), show: () => step !== 'orig' },
    { text: 'Two bolts', at: () => bolts.children[1].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(-1.5, -2.2, -2.5)), show: () => step === 'bolts' },
    { text: 'Pillar', at: () => new THREE.Vector3(3.3, -18.2, -1.2), show: () => true },
    { text: 'Top block (reused)', at: () => top.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 3.4, -2.6)), show: () => true },
  ].map((p) => ({ ...p, el: labels.appendChild(h('span', { text: p.text })) }));

  let fade = { old: 1, fresh: 0, bolts: 0 }, time = 0, slideAmt = 1, spinAmt = 1, slideArr = 1, spinArr = 1;
  function setStep(v) {
    step = v;
    const s = STEPS[v];
    title.textContent = s.title; text.textContent = s.text;
    cells.slide.className = s.slide ? 'free' : 'lock';
    cells.slide.replaceChildren(h('b', { text: 'Slide along the bar' }), s.slide ? 'Free' : 'Stopped by the seat rib');
    cells.spin.className = s.spin ? 'free' : 'lock';
    cells.spin.replaceChildren(h('b', { text: 'Spin about the bar' }), s.spin ? 'Free' : 'Stopped by the two bolts');
    steps.set(v);
    tick.wake();
  }

  new ResizeObserver(() => {
    const w = stage.clientWidth, hh = stage.clientHeight;
    renderer.setSize(w, hh, false); camera.aspect = w / hh;
    camera.fov = w / hh < 1.1 ? 44 : 34;
    camera.updateProjectionMatrix(); tick.wake();
  }).observe(stage);

  const v3 = new THREE.Vector3();
  let tick = { wake() {} };
  tick = loop(el, (dt) => {
    const s = STEPS[step], k = reduced ? 1 : 1 - Math.exp(-dt * 5);
    time += dt;
    const goal = { old: step === 'orig' ? 1 : 0, fresh: step === 'orig' ? 0 : 1, bolts: step === 'bolts' ? 1 : 0 };
    let moving = false;
    for (const key in fade) { fade[key] = lerp(fade[key], goal[key], k); if (Math.abs(fade[key] - goal[key]) > 0.002) moving = true; else fade[key] = goal[key]; }
    oldHalf.visible = fade.old > 0.02; oldHalf.scale.setScalar(Math.max(0.001, fade.old));
    fresh.visible = fade.fresh > 0.02; fresh.position.y = (1 - fade.fresh) * -6;
    bolts.visible = fade.bolts > 0.02; bolts.position.x = (1 - fade.bolts) * -5;
    slideAmt = lerp(slideAmt, s.slide ? 1 : 0, k); spinAmt = lerp(spinAmt, s.spin ? 1 : 0, k);
    slideArr = lerp(slideArr, s.slide ? 1 : 0, k); spinArr = lerp(spinArr, s.spin ? 1 : 0, k);
    const wig = reduced ? 0 : 1;
    rig.position.x = wig * slideAmt * Math.sin(time * 1.7) * 0.9;
    rig.rotation.x = wig * spinAmt * Math.sin(time * 1.15) * 0.16;
    slideArrow.visible = slideArr > 0.03; slideArrow.scale.setScalar(Math.max(0.001, slideArr));
    spinArrow.visible = spinArr > 0.03; spinArrow.scale.setScalar(Math.max(0.001, spinArr));
    slideArrow.position.x = rig.position.x;
    const changed = controls.update();
    renderer.render(scene, camera);
    const W = stage.clientWidth, H = stage.clientHeight;
    for (const p of pins) {
      const on = p.show();
      p.el.classList.toggle('on', on);
      if (!on) continue;
      v3.copy(p.at()).project(camera);
      p.el.style.transform = `translate(${((v3.x + 1) / 2) * W}px, ${((1 - v3.y) / 2) * H}px) translate(-50%, -50%)`;
    }
    return moving || changed || (!reduced && (s.slide || s.spin)) || slideAmt > 0.002 || spinAmt > 0.002;
  });
  setStep(step);
}
