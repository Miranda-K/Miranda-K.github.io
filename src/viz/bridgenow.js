// BridgeNow: sensor data flowing through the bridge, and the CO2 rule closing the loop with downlink RPC.
// The room is simulated; the thresholds (on above 1000 ppm, off below 800 ppm) are the project's.
import { h, frame, seg, slider, loop, fitCanvas, reduced, clamp, lerp } from './ui.js';

const ON = 1000, OFF = 800, LO = 400, HI = 1400;
const NODES = [
  ['LoRaWAN sensors', 'air quality'],
  ['MQTT bridge', 'Python'],
  ['ThingsBoard', 'live dashboards'],
  ['Thermostats', 'downlink RPC'],
];

export default function mount(el) {
  const body = frame(el, {
    title: 'Interactive · closing the CO₂ loop',
    hint: 'Drag the CO₂ level or let the room run',
    foot: 'Simulated room, time sped up. The rule is the real one: ventilate above 1000 ppm, restore below 800 ppm.',
  });
  body.classList.add('one');
  const stage = h('div', { class: 'viz-stage', style: 'min-height:380px' });
  const canvas = h('canvas', { class: 'scroll', 'aria-label': 'Data flow from sensors to thermostats, and a CO₂ chart with the ventilation thresholds' });
  stage.append(canvas);
  body.append(stage);

  let tick = { wake() {} };
  let co2 = 620, vent = false, mode = 'sim', sensors = 6, W = 0, H = 0;
  const hist = new Array(240).fill(null), ventHist = new Array(240).fill(false);
  const packets = [], rpcs = [];
  const badge = h('span', { class: 'viz-badge' }, h('i'), h('span'));
  const level = slider({ label: 'Room CO₂', min: LO, max: HI, step: 10, value: co2, fmt: (v) => `${v} ppm`,
    onInput: (v) => { co2 = v; mode = 'drag'; modes.set('drag'); tick.wake(); } });
  const modes = seg([['sim', 'Simulate a room'], ['drag', 'Drag it myself']], mode, (v) => { mode = v; tick.wake(); }, 'Mode');
  const count = h('output', { text: '', style: 'font-size:13px;color:var(--dim)' });
  const setCount = (n) => { sensors = clamp(n, 1, 12); count.textContent = `${sensors} sensors${sensors > 5 ? ' (old limit: 5)' : ''}`; tick.wake(); };
  const minus = h('button', { type: 'button', class: 'viz-btn', text: '−', 'aria-label': 'Remove a sensor', onclick: () => setCount(sensors - 1) });
  const plus = h('button', { type: 'button', class: 'viz-btn', text: '+', 'aria-label': 'Add a sensor', onclick: () => setCount(sensors + 1) });
  setCount(sensors);
  el.insertBefore(h('div', { class: 'viz-ctrl' }, modes, level, h('span', { class: 'viz-seg', style: 'align-items:center' }, minus, plus, count), badge), el.querySelector('.viz-foot'));
  const setVent = (v) => {
    if (v === vent) return;
    vent = v;
    badge.classList.toggle('on', v);
    badge.lastChild.textContent = v ? 'Ventilating' : 'Normal';
    rpcs.push({ t: 0, on: v });
  };
  badge.lastChild.textContent = 'Normal';

  const ctx = canvas.getContext('2d');
  fitCanvas(canvas, (w, hh) => { W = w; H = hh; tick.wake(); });

  // node layout: a row on wide screens, a 2 x 2 snake on phones
  function layout() {
    const wide = W >= 560, top = 14;
    if (wide) {
      const bw = (W - 32 - 3 * 34) / 4, bh = 54;
      return { wide, bh, flowH: top + bh + 26, boxes: NODES.map((_, i) => ({ x: 16 + i * (bw + 34), y: top, w: bw, h: bh })) };
    }
    const bw = (W - 32 - 24) / 2, bh = 50;
    const pos = [[0, 0], [1, 0], [1, 1], [0, 1]];
    return { wide, bh, flowH: top + 2 * bh + 30 + 24, boxes: pos.map(([c, r]) => ({ x: 16 + c * (bw + 24), y: top + r * (bh + 30), w: bw, h: bh })) };
  }
  const edge = (L, i) => { // from box i to box i+1, edge points
    const a = L.boxes[i], b = L.boxes[i + 1];
    if (Math.abs(a.y - b.y) < 1) { const dir = b.x > a.x ? 1 : -1; return [[dir > 0 ? a.x + a.w : a.x, a.y + a.h / 2], [dir > 0 ? b.x : b.x + b.w, b.y + b.h / 2]]; }
    return [[a.x + a.w / 2, a.y + a.h], [b.x + b.w / 2, b.y]];
  };

  let spawn = 0, time = 0, sample = 0;
  function update(dt) {
    time += dt;
    if (mode === 'sim') {
      // occupied room: CO2 climbs until the vents open, then falls
      const rate = vent ? -95 : 55;
      co2 = clamp(co2 + rate * dt + (Math.random() - 0.5) * 6, LO + 20, HI - 20);
      level.set(Math.round(co2 / 10) * 10);
    }
    if (co2 > ON) setVent(true);
    else if (co2 < OFF) setVent(false);
    spawn -= dt;
    if (spawn <= 0) { spawn = 4 / sensors; packets.push({ t: 0, s: Math.floor(Math.random() * sensors) }); }
    for (const p of packets) p.t += dt * 0.9;
    for (const r of rpcs) r.t += dt * 0.7;
    while (packets.length && packets[0].t > 2) packets.shift();
    while (rpcs.length && rpcs[0].t > 1) rpcs.shift();
    sample -= dt;
    if (sample <= 0) { sample = 0.1; hist.push(co2); ventHist.push(vent); hist.shift(); ventHist.shift(); } // 24 s of history
  }

  function box(b, title, sub, active) {
    ctx.fillStyle = active ? 'rgba(204,65,135,.14)' : '#1e1a23';
    ctx.strokeStyle = active ? 'rgba(204,65,135,.8)' : 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eeeaf0'; ctx.font = '600 13px "Instrument Sans", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(title, b.x + 10, b.y + 21);
    ctx.fillStyle = '#9a94a0'; ctx.font = '400 11px "Instrument Sans", sans-serif';
    ctx.fillText(sub, b.x + 10, b.y + 38);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const L = layout();
    // edges
    for (let i = 0; i < 3; i++) {
      const [[x1, y1], [x2, y2]] = edge(L, i);
      ctx.strokeStyle = i === 2 ? 'rgba(240,170,90,.55)' : 'rgba(255,255,255,.22)';
      ctx.setLineDash(i === 2 ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.fillStyle = i === 2 ? 'rgba(240,170,90,.8)' : 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 7 * Math.cos(ang - 0.4), y2 - 7 * Math.sin(ang - 0.4)); ctx.lineTo(x2 - 7 * Math.cos(ang + 0.4), y2 - 7 * Math.sin(ang + 0.4)); ctx.fill();
    }
    NODES.forEach(([t, s], i) => box(L.boxes[i], t, i === 3 ? (vent ? 'mode: ventilate' : 'mode: normal') : s, i === 3 && vent));
    // sensor dots inside the first box
    const b0 = L.boxes[0];
    for (let i = 0; i < sensors; i++) {
      ctx.fillStyle = i < 5 ? '#d98fb2' : '#f3d3ad';
      ctx.beginPath(); ctx.arc(b0.x + b0.w - 10 - (i % 6) * 8, b0.y + b0.h - 18 + Math.floor(i / 6) * 8, 2.6, 0, 7); ctx.fill();
    }
    // uplink packets: sensors -> bridge -> ThingsBoard
    for (const p of packets) {
      const seg = Math.min(1, Math.floor(p.t)), f = p.t - seg;
      const [[x1, y1], [x2, y2]] = edge(L, seg);
      ctx.fillStyle = '#cc4187';
      ctx.beginPath(); ctx.arc(lerp(x1, x2, f), lerp(y1, y2, f), 3.2, 0, 7); ctx.fill();
    }
    for (const r of rpcs) {
      const [[x1, y1], [x2, y2]] = edge(L, 2);
      ctx.fillStyle = '#f0aa5a';
      ctx.beginPath(); ctx.arc(lerp(x1, x2, r.t), lerp(y1, y2, r.t), 4.5, 0, 7); ctx.fill();
      ctx.font = '600 11px "Instrument Sans", sans-serif'; ctx.textAlign = 'center';
      const b3 = L.boxes[3];
      ctx.fillText(r.on ? 'RPC: ventilate' : 'RPC: restore', (x1 + x2) / 2, b3.y + b3.h + 15);
    }
    // chart
    const cx = 52, cy = L.flowH + 14, cw = W - cx - 16, ch = H - cy - 28;
    const yv = (v) => cy + ch - ((v - LO) / (HI - LO)) * ch;
    // shade where the vents were on
    ctx.fillStyle = 'rgba(204,65,135,.10)';
    let from = -1;
    const step = cw / (hist.length - 1);
    ventHist.forEach((on, i) => {
      if (on && from < 0) from = i;
      if ((!on || i === hist.length - 1) && from >= 0) { ctx.fillRect(cx + from * step, cy, (i - from) * step, ch); from = -1; }
    });
    ctx.font = '400 11px "Instrument Sans", sans-serif'; ctx.textAlign = 'right';
    for (const v of [400, 800, 1000, 1400]) {
      ctx.fillStyle = v === ON || v === OFF ? '#eeeaf0' : '#9a94a0';
      ctx.fillText(v, cx - 8, yv(v) + 4);
      ctx.strokeStyle = v === ON ? 'rgba(204,65,135,.75)' : v === OFF ? 'rgba(143,214,170,.65)' : 'rgba(255,255,255,.08)';
      ctx.setLineDash(v === ON || v === OFF ? [5, 4] : []);
      ctx.beginPath(); ctx.moveTo(cx, yv(v)); ctx.lineTo(cx + cw, yv(v)); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(217,143,178,.95)';
    ctx.fillText('vent on above 1000', cx + 6, yv(ON) - 6);
    ctx.fillStyle = 'rgba(143,214,170,.95)';
    ctx.fillText('restore below 800', cx + 6, yv(OFF) + 15);
    ctx.strokeStyle = '#eeeaf0'; ctx.lineWidth = 1.6; ctx.beginPath();
    let started = false;
    hist.forEach((v, i) => { if (v == null) return; const x = cx + i * step, y = yv(v); started ? ctx.lineTo(x, y) : (ctx.moveTo(x, y), started = true); });
    ctx.stroke(); ctx.lineWidth = 1;
    const last = hist[hist.length - 1];
    ctx.fillStyle = vent ? '#cc4187' : '#eeeaf0'; ctx.beginPath(); ctx.arc(cx + cw, yv(last), 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#9a94a0'; ctx.textAlign = 'left'; ctx.fillText('CO₂ (ppm), last 24 s', cx, H - 8);
    if (L.wide) { ctx.textAlign = 'right'; ctx.fillText('between 800 and 1000 it keeps its last state', cx + cw, H - 8); }
  }

  tick = loop(el, (dt) => {
    update(reduced ? dt * 0.5 : dt);
    if (W) draw();
    return true;
  });
  document.fonts?.ready.then(() => tick.wake());
}
