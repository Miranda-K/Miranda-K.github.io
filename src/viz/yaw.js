// Yaw stack: the real SOLIDWORKS parts (models/yaw-stack.bin, built by models/yaw/build_stack.py),
// pulled apart with a slider; tap a part to read what it does. Below: thread engagement and resonance margin.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { h, frame, slider, seg, loop, reduced, lerp } from './ui.js';

const GAP = 34; // mm between layers when fully exploded
const PARTS = {
  plate: { name: 'Yaw stopping plate', color: 0xcc4187, level: 1, tag: 'My part · new in V3',
    text: 'New 25 mm 6061-T6 aluminum plate, about 100 mm across. Removing the pillow block spacer cut the number of bolted interfaces.' },
  m8: { name: 'M8 class 12.9 socket head screws', color: 0x2f2c35, metal: 1, level: 4.7, tag: '4 × · threadlocker',
    text: 'Thread engagement raised from about 8 mm in V2 to about 20 mm (2.5 × d), so the threads reach full preload instead of stripping.' },
  dowels: { name: 'Dowel pins', color: 0xdcd7e1, metal: 1, level: 1.8, tag: '2 × 6 mm · new in V3',
    text: 'In H7 reamed, match-drilled holes. They carry the shear and locate the stack.' },
  gear: { name: 'Worm gear', color: 0xb59c70, metal: 1, level: 2.5, tag: 'Reused from V2',
    text: 'Part of the 100:1 self-locking worm drive, driven by a 24 V BLDC motor.' },
  bearing: { name: 'igus slew bearing', color: 0x8c8996, level: 0, tag: 'Reused from V2',
    text: 'V3 had to keep the same motor, worm, gear and bearing, fit inside the new nacelle cover and stay cheap.' },
  bedplate: { name: 'Bedplate connector plate', color: 0x6f6a79, level: 3.4, tag: 'Top of the stack',
    text: 'In V2, vibration at about 500 rpm loosened the bolts between the bedplate, worm gear and slew bearing.' },
  corner: { name: 'Corner socket head screws', color: 0x2f2c35, metal: 1, level: 4.7, tag: '4 ×',
    text: 'At the corners of the bedplate connector plate.' },
  m4: { name: 'Countersunk M4 × 35 mm screws', color: 0x2f2c35, metal: 1, level: -1.2, tag: '4 ×',
    text: 'Come up from below, through the bearing.' },
};
const OVERVIEW = {
  name: 'V3 yaw stack', tag: 'Tap a part',
  text: 'Before manufacturing, SOLIDWORKS Interference Detection caught three clashes: a screw that would jam the bearing, dowels running into the bedplate, and a gear hub clash.',
};

async function loadParts() {
  const buf = await (await fetch('models/yaw-stack.bin')).arrayBuffer();
  const jl = new DataView(buf).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl)));
  const pos = new Int16Array(buf, 4 + jl, meta.posBytes / 2);
  const idx = new Uint16Array(buf, 4 + jl + meta.posBytes);
  return meta.parts.map((p) => {
    const [vo, vn] = p.v, [io, n] = p.i;
    const f = new Float32Array(vn * 3);
    for (let i = 0; i < vn * 3; i++) f[i] = p.min[i % 3] + (pos[vo * 3 + i] + 32768) * p.scale[i % 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(f, 3));
    g.setIndex(new THREE.BufferAttribute(idx.slice(io, io + n), 1));
    return { id: p.id, geometry: toCreasedNormals(g, Math.PI / 5), offsets: p.offsets };
  });
}

export default async function mount(el) {
  const body = frame(el, {
    title: 'Interactive · V3 yaw stack',
    hint: 'Drag to turn · slider to explode · tap a part',
    foot: 'Model: my SOLIDWORKS assembly, exported as STL and simplified for the web.',
  });
  const stage = h('div', { class: 'viz-stage' });
  const canvas = h('canvas', { 'aria-label': '3D model of the yaw stack' });
  stage.append(canvas);
  const title = h('h5'), tag = h('span', { class: 'viz-pill' }), text = h('p');
  const list = h('div', { class: 'viz-parts', role: 'group', 'aria-label': 'Parts' });
  const side = h('div', { class: 'viz-side' }, tag, title, text, list);
  body.append(stage, side);

  let target = 0.7, t = reduced ? 0.7 : 0; // opens by easing apart
  let tick = { wake() {} };
  const explode = slider({ label: 'Explode', min: 0, max: 100, value: 70, fmt: (v) => `${v}%`,
    onInput: (v) => { target = v / 100; tick.wake(); } });
  el.insertBefore(h('div', { class: 'viz-ctrl' }, explode), el.querySelector('.viz-foot'));
  el.insertBefore(lowerRow(), el.querySelector('.viz-foot'));

  // ---- scene
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(3.1, 2.4, 3.6);
  scene.add(new THREE.HemisphereLight(0xf4eef8, 0x231b2b, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 2.5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcc4187, 1.1); rim.position.set(-3, 1.5, -3); scene.add(rim);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 2.6; controls.maxDistance = 8;
  controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.9;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  controls.addEventListener('change', () => tick.wake());

  const root = new THREE.Group(); root.scale.setScalar(0.01); scene.add(root);
  const groups = {}, mats = {};
  for (const [id, p] of Object.entries(PARTS)) {
    mats[id] = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.metal ? 0.38 : 0.55, metalness: p.metal ? 0.55 : 0.15, transparent: true });
    groups[id] = new THREE.Group(); groups[id].userData.id = id; root.add(groups[id]);
  }
  for (const part of await loadParts()) {
    for (const o of part.offsets) {
      const m = new THREE.Mesh(part.geometry, mats[part.id]);
      m.position.fromArray(o); m.userData.id = part.id;
      groups[part.id].add(m);
    }
  }

  // ---- selection
  let selected = null;
  const buttons = {};
  for (const [id, p] of Object.entries(PARTS)) {
    const sw = h('i'); sw.style.background = `#${p.color.toString(16).padStart(6, '0')}`;
    if (p.metal && p.color < 0x404040) sw.style.boxShadow = 'inset 0 0 0 1px rgba(255,255,255,.35)';
    buttons[id] = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => select(selected === id ? null : id) }, sw, p.name);
    list.append(buttons[id]);
  }
  function select(id) {
    selected = id;
    const info = id ? PARTS[id] : OVERVIEW;
    title.textContent = info.name; tag.textContent = info.tag; text.textContent = info.text;
    for (const [k, m] of Object.entries(mats)) {
      const on = !id || k === id;
      m.opacity = on ? 1 : 0.16; m.depthWrite = on;
      m.emissive.setHex(id && k === id ? (k === 'plate' ? 0x3a0a22 : 0x2a1020) : 0);
      buttons[k].setAttribute('aria-pressed', String(k === id));
    }
    tick.wake();
  }
  select(null);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(root.children, true).filter((x) => x.object.material.opacity > 0.5 || !selected);
    return hits[0]?.object.userData.id ?? null;
  };
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const id = pick(e);
    select(id && id !== selected ? id : null);
  });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') canvas.style.cursor = pick(e) ? 'pointer' : ''; });

  // ---- size + loop
  new ResizeObserver(() => {
    const w = stage.clientWidth, hh = stage.clientHeight;
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    camera.fov = w / hh < 1 ? 42 : 32;
    camera.updateProjectionMatrix(); tick.wake();
  }).observe(stage);

  tick = loop(el, (dt) => {
    const moving = Math.abs(target - t) > 0.0005;
    t = moving ? lerp(t, target, 1 - Math.exp(-dt * 6)) : target;
    for (const [id, g] of Object.entries(groups)) g.position.y = PARTS[id].level * GAP * t;
    controls.target.set(0, lerp(0.52, 1.25, t), 0);
    const changed = controls.update();
    renderer.render(scene, camera);
    return moving || changed || controls.autoRotate;
  });
}

// ---- thread engagement + resonance margin
function lowerRow() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };

  // Thread engagement, drawn to scale against the screw diameter (3.2 px per mm).
  const k = 3.2, d = 8 * k, cx = 90, topY = 70, holeY = 30;
  const sec = svg('svg', { viewBox: '0 0 300 170', role: 'img' });
  sec.append(
    svg('rect', { x: 20, y: holeY, width: 140, height: topY - holeY, fill: '#3a3542' }),
    svg('rect', { x: cx - d / 2 - 2, y: holeY, width: d + 4, height: topY - holeY, fill: '#17141b' }),
    svg('rect', { x: 20, y: topY, width: 140, height: 90, fill: '#4a2a3d' }),
    svg('rect', { x: cx - 6.5 * k, y: holeY - 8 * k, width: 13 * k, height: 8 * k, rx: 2, fill: '#2f2c35', stroke: '#6c6672' }),
    svg('rect', { x: cx - d / 2, y: holeY, width: d, height: topY - holeY, fill: '#2f2c35', stroke: '#6c6672' }),
  );
  const thread = svg('g', { class: 'thread' });
  const L = 20 * k;
  thread.append(svg('rect', { x: cx - d / 2 - 3, y: topY, width: d + 6, height: L, fill: 'rgba(204,65,135,.35)' }),
    svg('rect', { x: cx - d / 2, y: topY, width: d, height: L, fill: '#2f2c35', stroke: '#6c6672' }));
  for (let y = 4; y < L; y += 4) thread.append(svg('line', { x1: cx - d / 2, x2: cx + d / 2, y1: topY + y, y2: topY + y - 3, stroke: '#cc4187', 'stroke-width': 1 }));
  sec.append(thread);
  const dim = svg('g', { class: 'thread' });
  dim.append(svg('line', { x1: 172, x2: 172, y1: topY, y2: topY + L, stroke: '#d98fb2' }),
    svg('line', { x1: 166, x2: 178, y1: topY, y2: topY, stroke: '#d98fb2' }),
    svg('line', { x1: 166, x2: 178, y1: topY + L, y2: topY + L, stroke: '#d98fb2' }));
  sec.append(dim);
  const lab = svg('text', { x: 184, y: topY + 14, fill: '#eeeaf0', 'font-size': 13, 'font-weight': 600 });
  const lab2 = svg('text', { x: 184, y: topY + 32, fill: '#9a94a0', 'font-size': 11 });
  sec.append(lab, lab2,
    Object.assign(svg('text', { x: 170, y: 20, fill: '#9a94a0', 'font-size': 11 }), { textContent: 'M8, to scale' }),
    Object.assign(svg('text', { x: 26, y: 154, fill: '#d98fb2', 'font-size': 11 }), { textContent: 'aluminum' }));
  const why = h('p');
  const set = (v) => {
    const len = v === 'v2' ? 8 : 20;
    for (const g of sec.querySelectorAll('.thread')) g.style.transform = `scaleY(${len / 20})`;
    lab.textContent = v === 'v2' ? '≈ 8 mm' : '≈ 20 mm';
    lab2.textContent = v === 'v2' ? '1 × d' : '2.5 × d';
    lab.setAttribute('y', topY + Math.max(14, len * k / 2));
    lab2.setAttribute('y', topY + Math.max(14, len * k / 2) + 16);
    why.textContent = v === 'v2'
      ? 'V2: a hand calc showed the M8 bolts were tapped only about 8 mm into aluminum, so the threads would strip before reaching full preload.'
      : 'V3: about 20 mm of thread with 4 × M8 class 12.9 socket head screws and threadlocker.';
  };
  const toggle = seg([['v2', 'V2'], ['v3', 'V3']], 'v3', set, 'Yaw version');
  set('v3');

  // Resonance margin: 3P line vs the first-mode band.
  const W = 300, x0 = 20, x1 = 285, fx = (f) => x0 + (f / 200) * (x1 - x0);
  const chart = svg('svg', { viewBox: `0 0 ${W} 120`, role: 'img', 'aria-label': 'First mode 67 to 184 Hz against the 3P excitation frequency' });
  chart.append(
    svg('rect', { x: fx(67), y: 22, width: fx(184) - fx(67), height: 52, fill: 'rgba(204,65,135,.18)', stroke: 'rgba(204,65,135,.6)' }),
    Object.assign(svg('text', { x: (fx(67) + fx(184)) / 2, y: 44, fill: '#eeeaf0', 'font-size': 12, 'font-weight': 600, 'text-anchor': 'middle' }), { textContent: 'first mode' }),
    Object.assign(svg('text', { x: (fx(67) + fx(184)) / 2, y: 60, fill: '#d98fb2', 'font-size': 11, 'text-anchor': 'middle' }), { textContent: '67 to 184 Hz' }),
    svg('line', { x1: x0, x2: x1, y1: 82, y2: 82, stroke: 'rgba(255,255,255,.25)' }),
  );
  for (let f = 0; f <= 200; f += 50) {
    chart.append(svg('line', { x1: fx(f), x2: fx(f), y1: 82, y2: 86, stroke: 'rgba(255,255,255,.35)' }),
      Object.assign(svg('text', { x: fx(f), y: 100, fill: '#9a94a0', 'font-size': 10, 'text-anchor': 'middle' }), { textContent: f === 200 ? '200 Hz' : f }));
  }
  const pLine = svg('line', { y1: 14, y2: 82, stroke: '#f3d3ad', 'stroke-width': 2 });
  const pText = svg('text', { y: 12, fill: '#f3d3ad', 'font-size': 11, 'font-weight': 600 });
  chart.append(pLine, pText);
  const setRpm = (rpm) => {
    const f = (3 * rpm) / 60, x = fx(f);
    pLine.setAttribute('x1', x); pLine.setAttribute('x2', x);
    pText.setAttribute('x', x + 5); pText.textContent = `3P · ${f.toFixed(1)} Hz`;
  };
  setRpm(500);
  const rpm = slider({ label: 'Rotor speed', min: 100, max: 500, step: 10, value: 500, fmt: (v) => `${v} rpm`, onInput: setRpm });

  return h('div', { class: 'viz-duo' },
    h('div', {}, h('h6', { text: 'Thread engagement' }), toggle, sec, why),
    h('div', {}, h('h6', { text: 'Resonance margin' }), chart, rpm,
      h('p', { text: 'Frequency studies with a 30 kg remote mass for the nacelle and rotor put the joint’s first mode at 67 to 184 Hz, at least 2.4× above the rotor’s 3P excitation (25 Hz at 500 rpm).' })));
}
