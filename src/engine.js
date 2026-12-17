// A tiny "technical drawing" renderer: every mesh becomes a flat fill in the paper colour,
// crisp visible edges, dashed hidden edges, and a screen-space silhouette for curved parts.
// One WebGL canvas sits fixed behind the page and draws each .view element in its own scissor box.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const palette = {
  paper: new THREE.Color(),
  ink: new THREE.Color(),
  accent: new THREE.Color(),
};
export function readPalette() {
  const cs = getComputedStyle(document.body);
  palette.paper.set(cs.getPropertyValue('--paper').trim());
  palette.ink.set(cs.getPropertyValue('--ink').trim());
  palette.accent.set(cs.getPropertyValue('--accent').trim());
  M.fill.color.copy(palette.paper);
  M.inkFill.color.copy(palette.ink);
  M.line.color.copy(palette.ink);
  M.hidden.color.copy(palette.ink);
  M.accent.color.copy(palette.accent);
  M.accentHidden.color.copy(palette.accent);
  M.sil.uniforms.color.value.copy(palette.ink);
  M.silAccent.uniforms.color.value.copy(palette.accent);
}

const silVert = `
  uniform vec2 resolution; uniform float thickness;
  void main() {
    vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vec4 cn = projectionMatrix * vec4(n, 0.0);
    vec2 d = cn.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(0.0);
    c.xy += d * thickness * 2.0 / resolution * c.w;
    gl_Position = c;
  }`;
const silFrag = `uniform vec3 color; uniform float opacity; void main() { gl_FragColor = vec4(color, opacity); }`;
const makeSil = () => new THREE.ShaderMaterial({
  uniforms: { resolution: { value: new THREE.Vector2(1, 1) }, thickness: { value: 1.3 }, color: { value: new THREE.Color() }, opacity: { value: 1 } },
  vertexShader: silVert,
  fragmentShader: silFrag,
  side: THREE.BackSide,
  transparent: true,
});

export const M = {
  fill: new THREE.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }),
  inkFill: new THREE.MeshBasicMaterial({}),
  line: new LineMaterial({ linewidth: 1.25, transparent: true }),
  hidden: new LineMaterial({ linewidth: 0.9, dashed: true, dashSize: 0.035, gapSize: 0.03, transparent: true, opacity: 0.28, depthWrite: false, depthFunc: THREE.GreaterDepth }),
  accent: new LineMaterial({ linewidth: 1.7, transparent: true }),
  accentHidden: new LineMaterial({ linewidth: 1.1, dashed: true, dashSize: 0.035, gapSize: 0.03, transparent: true, opacity: 0.5, depthWrite: false, depthFunc: THREE.GreaterDepth }),
  sil: makeSil(),
  silAccent: makeSil(),
};
M.silAccent.uniforms.thickness.value = 1.8;
const lineMats = [M.line, M.hidden, M.accent, M.accentHidden];

// Turn every mesh under `root` into drawing primitives.
// mesh.userData: { ink: true } fills solid ink (eyes), { noEdges }, { noSil }, { accent } colours a part amber.
export function blueprintify(root, { hidden = true, threshold = 28 } = {}) {
  const items = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.bp) return;
    items.push(o);
  });
  const prims = [];
  for (const mesh of items) {
    const accent = isAccent(mesh);
    mesh.material = mesh.userData.ink ? M.inkFill : M.fill;
    if (!mesh.userData.noEdges) {
      const eg = new THREE.EdgesGeometry(mesh.geometry, mesh.userData.threshold ?? threshold);
      const lg = new LineSegmentsGeometry().fromEdgesGeometry(eg);
      const total = lg.instanceCount;
      const vis = new LineSegments2(lg, accent ? M.accent : M.line);
      vis.userData.bp = true;
      mesh.add(vis);
      const p = { geo: lg, total, vis, mesh };
      if (hidden && !mesh.userData.noHidden) {
        const hid = new LineSegments2(lg, accent ? M.accentHidden : M.hidden);
        hid.computeLineDistances();
        hid.userData.bp = true;
        hid.renderOrder = 2;
        mesh.add(hid);
        p.hid = hid;
      }
      prims.push(p);
    }
    const t = mesh.geometry.type;
    if (!mesh.userData.noSil && t !== 'BoxGeometry' && t !== 'PlaneGeometry' && t !== 'CircleGeometry' && t !== 'RingGeometry') {
      const sil = new THREE.Mesh(mesh.geometry, accent ? M.silAccent : M.sil);
      sil.userData.bp = true;
      mesh.add(sil);
    }
  }
  return prims;
}
function isAccent(o) {
  for (let p = o; p; p = p.parent) if (p.userData.accent) return true;
  return false;
}

// Swap a part's lines to the accent colour while a note is hovered.
export function setHighlight(part, on) {
  part.traverse((o) => {
    if (!o.isLineSegments2 && !(o.material && o.material.isLineMaterial)) return;
    if (o.userData.baseMat === undefined) o.userData.baseMat = o.material;
    const base = o.userData.baseMat;
    if (!on) o.material = base;
    else o.material = base.dashed ? M.accentHidden : M.accent;
  });
}

// ---------- renderer + views ----------
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const views = [];
  const resize = () => renderer.setSize(innerWidth, innerHeight, false);
  addEventListener('resize', resize);
  resize();
  const clock = new THREE.Clock();

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const H = innerHeight;
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      v.rect = r;
      const onScreen = r.bottom > 0 && r.top < H && r.width > 0;
      v.update?.(t, dt, onScreen);
      if (!onScreen) continue;
      const w = r.width;
      const h = r.height;
      if (v.w !== w || v.h !== h) {
        v.w = w;
        v.h = h;
        v.fit();
      }
      renderer.setViewport(r.left, H - r.bottom, w, h);
      renderer.setScissor(r.left, H - r.bottom, w, h);
      for (const m of lineMats) m.resolution.set(w, h);
      M.sil.uniforms.resolution.value.set(w, h);
      M.silAccent.uniforms.resolution.value.set(w, h);
      const reveal = v.reveal ?? 1;
      for (const p of v.prims) p.geo.instanceCount = Math.ceil(p.total * reveal);
      M.sil.uniforms.opacity.value = Math.min(1, Math.max(0, reveal * 1.4 - 0.4));
      M.silAccent.uniforms.opacity.value = M.sil.uniforms.opacity.value;
      renderer.render(v.scene, v.camera);
      v.afterRender?.(t, dt);
    }
  }
  return { renderer, views, start: frame };
}

// An orthographic, isometric-ish view of one model inside an element.
export class View {
  constructor(el, model, { zoom = 1, elevation = 0.62, azimuth = Math.PI / 4, target } = {}) {
    this.el = el;
    this.model = model;
    this.scene = new THREE.Scene();
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.pivot.add(model.root);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    this.zoom = zoom;
    this.elevation = elevation;
    this.azimuth = azimuth;
    const box = new THREE.Box3().setFromObject(model.root);
    this.center = target || box.getCenter(new THREE.Vector3());
    this.radius = box.getBoundingSphere(new THREE.Sphere()).radius;
    this.prims = blueprintify(model.root, model.options);
    this.reveal = 0;
    this.spin = { yaw: 0, pitch: 0, vel: 0, dragging: false };
    this.placeCamera();
    this.bindDrag();
  }
  placeCamera() {
    const d = this.radius * 4;
    const e = this.elevation;
    const a = this.azimuth;
    this.camera.position.set(this.center.x + d * Math.cos(e) * Math.sin(a), this.center.y + d * Math.sin(e), this.center.z + d * Math.cos(e) * Math.cos(a));
    this.camera.lookAt(this.center);
    this.camera.near = 0.01;
    this.camera.far = d * 3;
  }
  fit() {
    const aspect = this.w / this.h;
    const s = (this.radius * 1.12) / this.zoom;
    const hh = aspect >= 1 ? s : s / Math.max(aspect, 0.85);
    this.camera.left = -hh * aspect;
    this.camera.right = hh * aspect;
    this.camera.top = hh;
    this.camera.bottom = -hh;
    this.camera.updateProjectionMatrix();
  }
  bindDrag() {
    const el = this.el;
    let last = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && e.isPrimary === false) return;
      last = [e.clientX, e.clientY];
      this.spin.dragging = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (!last) return;
      const dx = e.clientX - last[0];
      const dy = e.clientY - last[1];
      last = [e.clientX, e.clientY];
      this.spin.yaw += dx * 0.01;
      this.spin.vel = dx * 0.01;
      this.spin.pitch = THREE.MathUtils.clamp(this.spin.pitch + dy * 0.004, -0.35, 0.45);
    });
    const up = () => {
      last = null;
      this.spin.dragging = false;
      el.classList.remove('dragging');
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  applySpin(dt, autoSpeed = 0) {
    if (!this.spin.dragging) {
      this.spin.yaw += this.spin.vel;
      this.spin.vel *= Math.pow(0.04, dt);
      this.spin.yaw += autoSpeed * dt;
    }
    this.pivot.position.copy(this.center);
    this.pivot.rotation.set(this.spin.pitch, this.spin.yaw, 0, 'XYZ');
    this.model.root.position.copy(this.center).negate();
  }
  project(obj, out = new THREE.Vector3()) {
    obj.getWorldPosition(out);
    out.project(this.camera);
    return { x: (out.x * 0.5 + 0.5) * this.w, y: (-out.y * 0.5 + 0.5) * this.h };
  }
}
