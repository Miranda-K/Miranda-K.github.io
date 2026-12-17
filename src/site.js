import * as THREE from 'three';
import { createStage, View, readPalette, setHighlight } from './engine.js';
import { buildMe, buildBrake, buildYaw, buildArm } from './models.js';

const canvas = document.getElementById('gl');
let stage;
try {
  stage = createStage(canvas);
} catch (e) {
  document.body.classList.add('no-webgl');
  throw e;
}
readPalette();

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- balloons: numbered callouts with a leader to a 3D anchor ----------
function setupBalloons(view, sheet) {
  const layer = sheet.querySelector('.balloons');
  const svg = layer.querySelector('svg');
  const notes = [...sheet.querySelectorAll('.notes li[data-anchor]')];
  const items = notes.map((li, i) => {
    const b = document.createElement('button');
    b.className = 'balloon';
    b.type = 'button';
    b.textContent = i + 1;
    b.setAttribute('aria-label', li.textContent.trim());
    layer.appendChild(b);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.appendChild(line);
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', 2.6);
    svg.appendChild(dot);
    const a = view.model.anchors[li.dataset.anchor];
    const partName = li.dataset.part;
    const part = partName ? view.model.parts[partName] : null;
    const on = () => {
      li.classList.add('on');
      b.classList.add('on');
      if (part) setHighlight(part, true);
    };
    const off = () => {
      li.classList.remove('on');
      b.classList.remove('on');
      if (part) setHighlight(part, false);
    };
    [li, b].forEach((el) => {
      el.addEventListener('pointerenter', on);
      el.addEventListener('pointerleave', off);
      el.addEventListener('focus', on);
      el.addEventListener('blur', off);
    });
    li.tabIndex = 0;
    return { b, line, dot, a, li, dist: Number(li.dataset.dist || 58), dir: li.dataset.dir };
  });
  const tmp = new THREE.Vector3();
  const centerObj = new THREE.Object3D();
  view.scene.add(centerObj);
  centerObj.position.copy(view.center);
  return (visibleK) => {
    if (!view.w) return;
    const c = view.project(centerObj, tmp);
    for (const it of items) {
      if (!it.a) continue;
      const p = view.project(it.a, tmp);
      let dx = p.x - c.x;
      let dy = p.y - c.y;
      if (it.dir) [dx, dy] = it.dir.split(',').map(Number);
      const len = Math.hypot(dx, dy) || 1;
      let bx = p.x + (dx / len) * it.dist;
      let by = p.y + (dy / len) * it.dist;
      bx = Math.min(view.w - 18, Math.max(18, bx));
      by = Math.min(view.h - 18, Math.max(18, by));
      it.b.style.transform = `translate(${bx}px, ${by}px)`;
      it.b.style.opacity = visibleK;
      const ex = bx - (dx / len) * 13;
      const ey = by - (dy / len) * 13;
      it.line.setAttribute('d', `M${p.x},${p.y} L${ex},${ey}`);
      it.line.style.opacity = visibleK;
      it.dot.setAttribute('cx', p.x);
      it.dot.setAttribute('cy', p.y);
      it.dot.style.opacity = visibleK;
    }
  };
}

// ---------- sheet 1: me ----------
{
  const sheet = document.getElementById('me');
  const el = sheet.querySelector('.view');
  const model = buildMe();
  const view = new View(el, model, { zoom: 1.22, elevation: 0.18, azimuth: 0.35 });
  stage.views.push(view);
  const balloons = setupBalloons(view, sheet);
  const born = performance.now();
  el.addEventListener('pointerenter', () => { model.wave.want = 1; });
  el.addEventListener('pointerleave', () => { model.wave.want = 0; });
  el.addEventListener('click', () => {
    model.wave.want = 1;
    clearTimeout(el._w);
    el._w = setTimeout(() => { model.wave.want = 0; }, 1800);
  });
  view.update = (t, dt, onScreen) => {
    if (!onScreen) return;
    const k = clamp01((performance.now() - born) / 2600);
    view.reveal = reduced ? 1 : ease(k);
    model.pose(t, dt);
    // turntable: slow spin that drifts back toward facing you
    if (!view.spin.dragging) {
      const target = Math.round(view.spin.yaw / (Math.PI * 2)) * Math.PI * 2;
      view.spin.yaw += (target - view.spin.yaw) * Math.min(1, dt * 0.25) + (reduced ? 0 : Math.sin(t * 0.35) * 0.0025);
    }
    view.applySpin(dt);
  };
  view.afterRender = () => balloons(clamp01((view.reveal - 0.6) * 3));
}

// ---------- project sheets: draw in, then assemble, as you scroll ----------
function projectSheet(id, build, opts = {}) {
  const sheet = document.getElementById(id);
  if (!sheet) return;
  const el = sheet.querySelector('.view');
  const model = build();
  const view = new View(el, model, opts);
  stage.views.push(view);
  const balloons = setupBalloons(view, sheet);
  const btn = sheet.querySelector('[data-explode]');
  let manual = null; // null = follow scroll, 0 = exploded, 1 = assembled
  let asm = 0;
  if (btn) {
    btn.addEventListener('click', () => {
      manual = asm > 0.5 ? 0 : 1;
      btn.textContent = manual ? 'EXPLODE ⇲' : 'ASSEMBLE ⇱';
    });
  }
  view.update = (t, dt, onScreen) => {
    if (!onScreen) return;
    const r = view.rect;
    const p = clamp01((innerHeight - r.top) / (innerHeight * 0.85));
    view.reveal = reduced ? 1 : ease(clamp01(p * 1.7));
    const want = manual ?? (reduced ? 1 : ease(clamp01((p - 0.45) / 0.5)));
    asm += (want - asm) * Math.min(1, dt * (manual === null ? 10 : 3.5));
    model.setAssembly(asm);
    model.animate?.(t, asm);
    if (btn && manual === null) btn.textContent = asm > 0.5 ? 'EXPLODE ⇲' : 'ASSEMBLE ⇱';
    view.applySpin(dt);
  };
  view.afterRender = () => balloons(clamp01((asm - 0.75) * 4));
}
projectSheet('brake', buildBrake, { zoom: 1.0, elevation: 0.5, azimuth: 0.6 });
projectSheet('yaw', buildYaw, { zoom: 1.05, elevation: 0.55, azimuth: 0.7 });
projectSheet('arm', buildArm, { zoom: 1.05, elevation: 0.5, azimuth: 0.9 });

// ---------- BridgeNow schematic: live CO2 loop ----------
{
  const ppmEl = document.getElementById('ppm');
  const ventEl = document.getElementById('vent');
  const fan = document.getElementById('fan');
  const spark = document.getElementById('spark');
  const hist = [];
  let ppm = 760;
  let vent = false;
  setInterval(() => {
    ppm += vent ? -20 - Math.random() * 10 : 8 + Math.random() * 12;
    if (ppm > 1000) vent = true;
    if (ppm < 800) vent = false;
    hist.push(ppm);
    if (hist.length > 50) hist.shift();
    if (ppmEl) ppmEl.textContent = Math.round(ppm);
    if (ventEl) ventEl.textContent = vent ? 'VENT ON' : 'VENT OFF';
    document.body.classList.toggle('venting', vent);
    if (spark) spark.setAttribute('points', hist.map((v, i) => `${i * 2},${40 - ((v - 700) / 400) * 40}`).join(' '));
  }, 300);
  if (fan && reduced) fan.style.animation = 'none';
}

// ---------- reveal-on-scroll for drawn SVGs and tables ----------
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) e.target.classList.add('in');
}, { threshold: 0.25 });
document.querySelectorAll('.draw, .sheet').forEach((el) => io.observe(el));

// ---------- paper toggle: blueprint <-> whiteprint ----------
const paperBtn = document.getElementById('paper');
if (paperBtn) {
  paperBtn.addEventListener('click', () => {
    document.body.classList.toggle('white');
    paperBtn.setAttribute('aria-pressed', document.body.classList.contains('white'));
    readPalette();
  });
}

stage.start();
document.body.classList.add('ready');
