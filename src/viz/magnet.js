// MagNet: a coil's magnetic field, computed live with Biot-Savart in the plane through the coil's axis.
// Tap to drop Hall sensors; "sensors only" shows the sparse data a field-mapping network starts from.
// This is an illustration, not the project's model or results.
import { h, frame, seg, slider, fitCanvas } from './ui.js';

const R = 5; // coil radius, cm
const BOUNDS = { x: 16, y: 10 }; // half-extents of the view, cm
const COILS = {
  loop: { label: 'Single loop', xs: [0] },
  helm: { label: 'Helmholtz pair', xs: [-R / 2, R / 2] },
  sol: { label: 'Solenoid', xs: Array.from({ length: 8 }, (_, i) => -6 + (12 * i) / 7) },
};
const GW = 160, GH = 100, SEG = 72;
const MU = 1e-7; // mu0 / 4pi, T m / A

// B (tesla) at (X, Y, 0) cm from loops of radius R at axial positions xs, current I
function field(X, Y, xs, I) {
  let bx = 0, by = 0;
  const px = X / 100, py = Y / 100, r = R / 100, dphi = (2 * Math.PI) / SEG;
  for (const x0 of xs) {
    const lx = x0 / 100;
    for (let k = 0; k < SEG; k++) {
      const p = (k + 0.5) * dphi, c = Math.cos(p), s = Math.sin(p);
      // wire point (lx, r c, r s); dl = (0, -r s, r c) dphi; rvec = P - wire
      const rx = px - lx, ry = py - r * c, rz = -r * s;
      const d2 = rx * rx + ry * ry + rz * rz, inv = 1 / (d2 * Math.sqrt(d2));
      const dly = -r * s * dphi, dlz = r * c * dphi;
      // dl x rvec (dlx = 0)
      bx += (dly * rz - dlz * ry) * inv;
      by += (dlz * rx) * inv;
    }
  }
  return [MU * I * bx, MU * I * by];
}
// closed form on the axis, summed over loops
const onAxis = (X, xs, I) => xs.reduce((s, x0) => s + (4 * Math.PI * MU * I * (R / 100) ** 2) / (2 * ((R / 100) ** 2 + ((X - x0) / 100) ** 2) ** 1.5), 0);

export default function mount(el) {
  const body = frame(el, {
    title: 'Interactive · coil field + Hall sensors',
    hint: 'Tap the field to place sensors',
    foot: 'Illustration only: computed in your browser with Biot-Savart for a 5 cm coil. Not the project’s data or results.',
  });
  body.classList.add('one');
  const stage = h('div', { class: 'viz-stage', style: 'min-height:0;aspect-ratio:1.6' });
  const canvas = h('canvas', { 'aria-label': 'Magnetic field of the coil, with placed Hall sensors' });
  stage.append(canvas);

  let coil = 'loop', view = 'field', I = 5, W = 0, H = 0;
  let sensors = [{ x: 3, y: 0 }, { x: -7, y: 6 }, { x: 9, y: -4 }];
  const readout = h('div', { class: 'viz-dof', style: 'grid-template-columns:1fr' });
  const check = h('p', { style: 'font-size:13px' });
  const coils = seg(Object.entries(COILS).map(([k, v]) => [k, v.label]), coil, (v) => { coil = v; compute(); }, 'Coil');
  const views = seg([['field', 'Show field'], ['sparse', 'Sensors only']], view, (v) => { view = v; draw(); }, 'View');
  const amps = slider({ label: 'Current', min: 1, max: 10, value: I, fmt: (v) => `${v} A`, onInput: (v) => { I = v; compute(); } });
  const clear = h('button', { type: 'button', class: 'viz-btn', style: 'align-self:flex-start', text: 'Clear sensors', onclick: () => { sensors = []; draw(); } });
  body.append(stage, h('div', { class: 'viz-side cols' },
    h('div', { class: 'viz-col' }, coils, views, amps,
      h('p', { text: 'A Hall sensor only reads the field at one point. MagNet’s network learns the whole map from sparse readings like these, using the physics as a constraint.' })),
    h('div', { class: 'viz-col' }, readout, check, clear)));

  // ---- field grid
  let grid = null, img = null, maxLog = 1;
  const off = document.createElement('canvas'); off.width = GW; off.height = GH;
  const octx = off.getContext('2d');
  const gx = (i) => -BOUNDS.x + (2 * BOUNDS.x * (i + 0.5)) / GW;
  const gy = (j) => BOUNDS.y - (2 * BOUNDS.y * (j + 0.5)) / GH;
  function compute() {
    const xs = COILS[coil].xs;
    grid = new Float32Array(GW * GH * 2);
    let lo = Infinity, hi = -Infinity;
    const mags = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const [bx, by] = field(gx(i), gy(j), xs, I);
      grid[(j * GW + i) * 2] = bx; grid[(j * GW + i) * 2 + 1] = by;
      const m = Math.log10(Math.hypot(bx, by) + 1e-12);
      mags[j * GW + i] = m; if (m < lo) lo = m; if (m > hi) hi = m;
    }
    hi = Math.min(hi, lo + 3.2); maxLog = hi;
    img = octx.createImageData(GW, GH);
    const stops = [[23, 20, 27], [58, 30, 72], [140, 45, 105], [204, 65, 135], [243, 211, 173]];
    for (let k = 0; k < GW * GH; k++) {
      const t = Math.max(0, Math.min(1, (mags[k] - lo) / (hi - lo))) ** 1.1 * (stops.length - 1);
      const a = Math.floor(Math.min(t, stops.length - 1.001)), f = t - a, c0 = stops[a], c1 = stops[a + 1];
      img.data.set([c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f, 255], k * 4);
    }
    octx.putImageData(img, 0, 0);
    lines = traceLines(xs);
    draw();
  }

  const sample = (x, y) => { // bilinear B from the grid
    const fi = ((x + BOUNDS.x) / (2 * BOUNDS.x)) * GW - 0.5, fj = ((BOUNDS.y - y) / (2 * BOUNDS.y)) * GH - 0.5;
    const i = Math.max(0, Math.min(GW - 2, Math.floor(fi))), j = Math.max(0, Math.min(GH - 2, Math.floor(fj)));
    const u = Math.max(0, Math.min(1, fi - i)), v = Math.max(0, Math.min(1, fj - j));
    const at = (a, b, c) => grid[((j + b) * GW + i + a) * 2 + c];
    const mix = (c) => (at(0, 0, c) * (1 - u) + at(1, 0, c) * u) * (1 - v) + (at(0, 1, c) * (1 - u) + at(1, 1, c) * u) * v;
    return [mix(0), mix(1)];
  };
  let lines = [];
  function traceLines(xs) {
    const out = [], seeds = [];
    const x0 = xs.reduce((a, b) => a + b, 0) / xs.length;
    for (let k = -4; k <= 4; k++) seeds.push([x0, (k / 4.6) * R]);
    for (const [sx, sy] of seeds) {
      const pts = [[sx, sy]];
      for (const dir of [1, -1]) {
        let x = sx, y = sy;
        const path = [];
        for (let n = 0; n < 900; n++) {
          const step = (p, q) => { const [bx, by] = sample(p, q); const m = Math.hypot(bx, by) || 1; return [bx / m, by / m]; };
          const [ax, ay] = step(x, y), [bx2, by2] = step(x + ax * 0.08 * dir, y + ay * 0.08 * dir);
          x += (ax + bx2) * 0.08 * dir; y += (ay + by2) * 0.08 * dir;
          if (Math.abs(x) > BOUNDS.x || Math.abs(y) > BOUNDS.y) break;
          if (xs.some((c) => Math.hypot(x - c, Math.abs(y) - R) < 0.35)) break;
          path.push([x, y]);
          if (n > 30 && Math.hypot(x - sx, y - sy) < 0.12) break; // closed the loop
        }
        if (dir > 0) pts.push(...path); else pts.unshift(...path.reverse());
      }
      out.push(pts);
    }
    return out;
  }

  // ---- drawing
  const ctx = canvas.getContext('2d');
  const toPx = (x, y) => [((x + BOUNDS.x) / (2 * BOUNDS.x)) * W, ((BOUNDS.y - y) / (2 * BOUNDS.y)) * H];
  fitCanvas(canvas, (w, hh) => { W = w; H = hh; draw(); });
  function draw() {
    if (!W || !grid) return;
    const xs = COILS[coil].xs;
    ctx.clearRect(0, 0, W, H);
    if (view === 'field') {
      ctx.imageSmoothingEnabled = true; ctx.drawImage(off, 0, 0, W, H);
      ctx.strokeStyle = 'rgba(238,234,240,.32)'; ctx.lineWidth = 1;
      for (const pts of lines) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => { const [px, py] = toPx(x, y); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#141117'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      for (let x = -BOUNDS.x + 2; x < BOUNDS.x; x += 2) for (let y = -BOUNDS.y + 2; y < BOUNDS.y; y += 2) { const [px, py] = toPx(x, y); ctx.fillRect(px, py, 1.5, 1.5); }
    }
    // axis + conductors
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]);
    const rr = Math.max(4, (W / (2 * BOUNDS.x)) * 0.45);
    for (const x0 of xs) for (const sgn of [1, -1]) {
      const [px, py] = toPx(x0, sgn * R);
      ctx.fillStyle = '#2b2631'; ctx.strokeStyle = '#eeeaf0';
      ctx.beginPath(); ctx.arc(px, py, rr, 0, 7); ctx.fill(); ctx.stroke();
      if (sgn > 0) { ctx.fillStyle = '#eeeaf0'; ctx.beginPath(); ctx.arc(px, py, rr * 0.3, 0, 7); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(px - rr * 0.55, py - rr * 0.55); ctx.lineTo(px + rr * 0.55, py + rr * 0.55); ctx.moveTo(px + rr * 0.55, py - rr * 0.55); ctx.lineTo(px - rr * 0.55, py + rr * 0.55); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(238,234,240,.7)'; ctx.font = '500 11px "Instrument Sans", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('coil axis', 8, H / 2 - 6);
    // sensors
    readout.replaceChildren();
    sensors.forEach((s, n) => {
      const [bx, by] = field(s.x, s.y, xs, I), m = Math.hypot(bx, by);
      const [px, py] = toPx(s.x, s.y), L = 16;
      ctx.strokeStyle = '#f3d3ad'; ctx.fillStyle = '#f3d3ad'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (bx / m) * L, py - (by / m) * L); ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = '#17141b'; ctx.strokeStyle = '#f3d3ad';
      ctx.beginPath(); ctx.rect(px - 5, py - 5, 10, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#eeeaf0'; ctx.font = '600 11px "Instrument Sans", sans-serif';
      ctx.textAlign = px > W - 70 ? 'right' : 'left';
      ctx.fillText(`${n + 1}`, px + (px > W - 70 ? -9 : 9), py - 7);
      readout.append(h('div', {}, h('b', { text: `Sensor ${n + 1}: ${(bx * 1e6).toFixed(1)} µT along the axis` }), `|B| ${(m * 1e6).toFixed(1)} µT at (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) cm`));
    });
    const axial = sensors.findIndex((s) => Math.abs(s.y) < 1e-6);
    if (axial >= 0) {
      const s = sensors[axial], num = field(s.x, 0, xs, I)[0], ana = onAxis(s.x, xs, I);
      check.innerHTML = `<b>Check, sensor ${axial + 1} on the axis:</b> Biot-Savart ${(num * 1e6).toFixed(2)} µT vs closed form ${(ana * 1e6).toFixed(2)} µT.`;
    } else check.textContent = 'Tip: tap right on the dashed axis to compare against the closed-form result.';
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 * BOUNDS.x - BOUNDS.x;
    let y = BOUNDS.y - ((e.clientY - r.top) / r.height) * 2 * BOUNDS.y;
    if (Math.abs(y) < 0.6) y = 0; // snap to the axis
    if (COILS[coil].xs.some((c) => Math.hypot(x - c, Math.abs(y) - R) < 0.8)) return;
    sensors.push({ x, y });
    if (sensors.length > 6) sensors.shift();
    draw();
  });

  // heavy-ish: let the page settle first
  (window.requestIdleCallback || setTimeout)(() => compute());
}
