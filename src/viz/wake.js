// Wake-Up Arm: a top-down simulation of the alarm sequence and its safety checks.
// Geometry and currents are illustrative; the steps and rules come from the project.
import { h, frame, loop, fitCanvas, reduced, clamp, lerp } from './ui.js';

const STEPS = ['Scan the bed: −90° to +90°, 5° steps', 'Turn to the closest target', 'Extend the carriage',
  'Tilt down', 'Nudge until the bumper confirms', 'Win the game on the brain screen', 'Home in a safe order'];
const ARM = 26, TRAVEL = 18, HEAD_R = 8, RANGE = 70; // cm-ish; the carriage has 18 cm of travel
const JAM = 1.0; // A

export default function mount(el) {
  const body = frame(el, {
    title: 'Interactive · wake-up sequence',
    hint: 'Run the alarm · tap the bed to move the sleeper',
    foot: 'Simulation for illustration: the layout and motor currents are made up; the steps and safety rules are the project’s.',
  });
  const stage = h('div', { class: 'viz-stage' });
  const canvas = h('canvas', { 'aria-label': 'Top-down view of the arm scanning the bed', class: 'scroll' });
  stage.append(canvas);
  const run = h('button', { type: 'button', class: 'viz-btn primary', text: 'Run alarm' });
  const jam = h('button', { type: 'button', class: 'viz-btn', text: 'Jam it' });
  const push = h('button', { type: 'button', class: 'viz-btn', text: 'Push it' });
  const sleeper = h('button', { type: 'button', class: 'viz-btn', text: 'Remove sleeper', 'aria-pressed': 'false' });
  const status = h('p', { class: 'viz-status', 'aria-live': 'polite' });
  const list = h('ol', { class: 'viz-steps' }, STEPS.map((s) => h('li', { text: s })));
  const amps = h('canvas', { class: 'scroll', style: 'position:relative;height:64px', 'aria-hidden': 'true' });
  body.append(stage, h('div', { class: 'viz-side' },
    h('div', { class: 'viz-seg' }, run, jam, push, sleeper), status, list,
    h('div', {}, h('p', { style: 'font-size:12px;color:var(--dim);margin:0 0 4px', text: 'Motor current (simulated) · over 1 A = jam' }), amps)));

  // ---- state
  const head = { x: 18, y: 42, on: true };
  const arm = { ang: 0, ext: 0, tilt: 0, nudge: 0, saved: 0 };
  let phase = 'idle', pt = 0, step = -1, readings = [], scanIdx = 0, target = null, contact = 0, current = 0.08;
  const trace = new Array(140).fill(0.08);
  let game = 0, pushV = 0, jamOn = false, W = 0, H = 0, view = { s: 1, ox: 0, oy: 0 };

  const say = (html) => { status.innerHTML = html; };
  const setStep = (i) => {
    step = i;
    [...list.children].forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', i >= 0 && k < i); });
  };
  const go = (p) => { phase = p; pt = 0; tick.wake(); };
  say('Waiting for the alarm.');
  setStep(-1);

  run.onclick = () => { if (phase !== 'idle') return; readings = []; scanIdx = 0; target = null; contact = 0; setStep(0); say('Scanning the bed…'); go('scan'); };
  jam.onclick = () => {
    if (!['turn', 'extend', 'tilt', 'nudge'].includes(phase)) { say('A jam can only happen while a motor is moving. Run the alarm first.'); return; }
    jamOn = true;
  };
  push.onclick = () => { pushV = (Math.random() < 0.5 ? -1 : 1) * 28; if (phase === 'idle') go('pushed'); else tick.wake(); say(phase === 'idle' || phase === 'pushed' ? 'Pushed! The gyro brings it back to its saved angle.' : status.innerHTML); };
  sleeper.onclick = () => {
    head.on = !head.on;
    sleeper.textContent = head.on ? 'Remove sleeper' : 'Add sleeper';
    sleeper.setAttribute('aria-pressed', String(!head.on));
    tick.wake();
  };
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const wx = (e.clientX - r.left - view.ox) / view.s, wy = (view.oy - (e.clientY - r.top)) / view.s;
    if (wy < 14) return;
    const d = clamp(Math.hypot(wx, wy), ARM + HEAD_R + 3, ARM + TRAVEL + HEAD_R - 1);
    const a = clamp(Math.atan2(wx, wy), -1.45, 1.45);
    head.x = Math.sin(a) * d; head.y = Math.cos(a) * d; head.on = true;
    sleeper.textContent = 'Remove sleeper'; sleeper.setAttribute('aria-pressed', 'false');
    tick.wake();
  });

  // ray from the base at angle a (deg, 0 = straight at the bed) to the sleeper's head
  function read(a) {
    if (!head.on) return null;
    const r = (a * Math.PI) / 180, dx = Math.sin(r), dy = Math.cos(r);
    const b = dx * head.x + dy * head.y, c = head.x ** 2 + head.y ** 2 - HEAD_R ** 2, disc = b * b - c;
    if (disc < 0 || b < 0) return null;
    const t = b - Math.sqrt(disc);
    return t < RANGE ? t : null;
  }

  const SPEED = reduced ? 3 : 1;
  function update(dt) {
    dt *= SPEED;
    pt += dt;
    let load = 0.08; // amps at rest
    if (pushV || phase === 'pushed') {
      arm.ang += pushV * dt * 4; pushV *= Math.exp(-dt * 10); if (Math.abs(pushV) < 0.5) pushV = 0;
      if (!pushV) arm.ang = lerp(arm.ang, arm.saved, 1 - Math.exp(-dt * 3)); // gyro: back to the saved angle
      load = 0.3;
      if (phase === 'pushed' && !pushV && Math.abs(arm.ang - arm.saved) < 0.2) { arm.ang = arm.saved; go('idle'); say('Back at its saved angle.'); }
    }
    switch (phase) {
      case 'scan': {
        const want = Math.min(37, Math.floor(pt / 0.07));
        while (scanIdx < want) { const a = -90 + scanIdx * 5; readings.push({ a, d: read(a) }); scanIdx++; }
        arm.ang = arm.saved = -90 + Math.min(36, scanIdx) * 5;
        load = 0.22;
        if (scanIdx >= 37 && pt > 37 * 0.07 + 0.3) {
          const hits = readings.filter((r) => r.d != null);
          if (!hits.length) { say('<b>No head found.</b> Rescanning… (add the sleeper, or tap the bed)'); readings = []; scanIdx = 0; go('scan'); break; }
          target = hits.reduce((m, r) => (r.d < m.d ? r : m));
          setStep(1); say(`Closest reading at ${target.a}°. Turning…`); go('turn');
        }
        break;
      }
      case 'turn': {
        arm.ang = lerp(arm.ang, target.a, 1 - Math.exp(-dt * 4)); arm.saved = target.a; load = 0.45;
        if (Math.abs(arm.ang - target.a) < 0.3) { arm.ang = target.a; setStep(2); say('Extending the carriage…'); go('extend'); }
        break;
      }
      case 'extend': {
        const goal = clamp(target.d - (ARM - 0) + 1, 0, TRAVEL);
        arm.ext = Math.min(goal, arm.ext + dt * 9); load = 0.55;
        if (arm.ext >= goal - 0.01) { setStep(3); say('Tilting down…'); go('tilt'); }
        break;
      }
      case 'tilt': {
        arm.tilt = Math.min(1, arm.tilt + dt * 1.2); load = 0.5;
        if (arm.tilt >= 1) { setStep(4); say('Nudging…'); go('nudge'); }
        break;
      }
      case 'nudge': {
        arm.nudge = Math.max(0, Math.sin(pt * 9)) * 2.2; load = 0.4 + arm.nudge * 0.12;
        if (pt > 2.2) { contact = 1; arm.nudge = 0; setStep(5); say('<b>Bumper confirmed contact.</b> Win the game to stop it.'); go('game'); }
        break;
      }
      case 'game': {
        game = pt; load = 0.1;
        if (pt > 3.2) { setStep(6); say('You won. Homing in a safe order…'); go('home'); }
        break;
      }
      case 'home': case 'retract': {
        load = 0.4;
        if (arm.tilt > 0) arm.tilt = Math.max(0, arm.tilt - dt * 1.4);
        else if (arm.ext > 0) arm.ext = Math.max(0, arm.ext - dt * 12);
        else { arm.ang = lerp(arm.ang, 0, 1 - Math.exp(-dt * 4)); if (Math.abs(arm.ang) < 0.3) { arm.ang = arm.saved = 0; setStep(-1); go('idle'); say(phase === 'retract' ? 'Retracted after the jam and back home.' : 'Home. Waiting for the next alarm.'); readings = []; contact = 0; } }
        break;
      }
      case 'stopped': {
        load = 0;
        if (pt > 1) { go('retract'); say('<b>Jam:</b> stopped, now retracting.'); }
        break;
      }
    }
    if (jamOn) {
      current = lerp(current, 1.35, 1 - Math.exp(-dt * 5));
      if (current > JAM) { jamOn = false; setStep(-1); say('<b>Current over 1 A: jam.</b> Stopping.'); go('stopped'); }
    } else current = lerp(current, load + (Math.random() - 0.5) * 0.04 * (load > 0.1 ? 1 : 0.2), 1 - Math.exp(-dt * 8));
    trace.push(current); trace.shift();
    contact = Math.max(0, contact - dt * 0.4);
    return phase !== 'idle' || pushV || jamOn || current > 0.12;
  }

  // ---- drawing
  const ctx = canvas.getContext('2d'), actx = amps.getContext('2d');
  let AW = 0, AH = 0;
  fitCanvas(canvas, (w, hh) => {
    W = w; H = hh;
    const s = Math.min(w / 168, hh / 112);
    view = { s, ox: w / 2, oy: hh - 14 * s - (hh - 112 * s) / 2 };
    tick.wake();
  });
  fitCanvas(amps, (w, hh) => { AW = w; AH = hh; tick.wake(); });
  const P = (x, y) => [view.ox + x * view.s, view.oy - y * view.s];

  function draw() {
    const s = view.s;
    ctx.clearRect(0, 0, W, H);
    // bed + pillow
    ctx.fillStyle = '#1e1a23'; ctx.strokeStyle = 'rgba(255,255,255,.1)';
    let [x, y] = P(-78, 96); ctx.beginPath(); ctx.roundRect(x, y, 156 * s, 82 * s, 6 * s); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#25202b'; [x, y] = P(-60, 88); ctx.beginPath(); ctx.roundRect(x, y, 120 * s, 18 * s, 6 * s); ctx.fill();
    ctx.fillStyle = 'rgba(154,148,160,.7)'; ctx.font = `500 ${Math.max(10, 3.4 * s)}px "Instrument Sans", sans-serif`;
    ctx.textAlign = 'left'; ctx.fillText('bed', P(-74, 0)[0], P(0, 90)[1]);
    // reach band
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.setLineDash([3, 5]);
    for (const r of [ARM, ARM + TRAVEL]) { ctx.beginPath(); ctx.arc(view.ox, view.oy, r * s, Math.PI, 0); ctx.stroke(); }
    ctx.setLineDash([]);
    // sleeper
    if (head.on) {
      const [hx, hy] = P(head.x, head.y);
      ctx.fillStyle = '#8c8996'; ctx.beginPath(); ctx.arc(hx, hy, HEAD_R * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#6f6a79';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + sx * 5.5 * s, hy - 5.5 * s, 3 * s, 0, 7); ctx.fill(); }
      if (contact > 0) { ctx.strokeStyle = `rgba(143,214,170,${contact})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, (HEAD_R + 3 + (1 - contact) * 8) * s, 0, 7); ctx.stroke(); ctx.lineWidth = 1; }
    }
    // scan readings
    for (const r of readings) {
      const a = (r.a * Math.PI) / 180, d = r.d ?? RANGE;
      const [ex, ey] = P(Math.sin(a) * d, Math.cos(a) * d);
      ctx.strokeStyle = r.d != null ? 'rgba(204,65,135,.45)' : 'rgba(255,255,255,.06)';
      ctx.beginPath(); ctx.moveTo(view.ox, view.oy); ctx.lineTo(ex, ey); ctx.stroke();
      if (r.d != null) { ctx.fillStyle = target === r ? '#fff' : '#cc4187'; ctx.beginPath(); ctx.arc(ex, ey, target === r ? 3.5 : 2.2, 0, 7); ctx.fill(); }
    }
    // arm: turntable, tower beam, carriage, nudger
    const a = (arm.ang * Math.PI) / 180, ux = Math.sin(a), uy = Math.cos(a);
    const tipD = ARM + arm.ext + arm.nudge;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6f6a79'; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.moveTo(view.ox, view.oy); ctx.lineTo(...P(ux * (ARM - 4), uy * (ARM - 4))); ctx.stroke();
    ctx.strokeStyle = '#cc4187'; ctx.lineWidth = 3.2 * s;
    ctx.beginPath(); ctx.moveTo(...P(ux * 6, uy * 6)); ctx.lineTo(...P(ux * tipD, uy * tipD)); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.lineWidth = 1;
    const [tx, ty] = P(ux * tipD, uy * tipD);
    ctx.fillStyle = arm.tilt > 0.5 ? '#f3d3ad' : '#eeeaf0';
    ctx.beginPath(); ctx.arc(tx, ty, (2.6 - arm.tilt * 0.9) * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#2d2834'; ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.beginPath(); ctx.arc(view.ox, view.oy, 8 * s, 0, 7); ctx.fill(); ctx.stroke();
    // sensor sweep cone
    if (phase === 'scan') {
      ctx.fillStyle = 'rgba(217,143,178,.12)'; ctx.beginPath(); ctx.moveTo(view.ox, view.oy);
      ctx.arc(view.ox, view.oy, RANGE * s, -Math.PI / 2 + a - 0.05, -Math.PI / 2 + a + 0.05); ctx.fill();
    }
    // brain screen game
    if (phase === 'game') drawGame(game);
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(154,148,160,.9)';
    ctx.fillText(`${Math.round(arm.ang)}°`, view.ox, view.oy + 12 * s > H - 4 ? H - 4 : view.oy + 12 * s);
  }

  function drawGame(t) {
    const bw = Math.min(150, W * 0.34), bh = bw * 0.6, bx = 12, by = 12;
    ctx.fillStyle = '#0d0b10'; ctx.strokeStyle = 'rgba(204,65,135,.7)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.fill(); ctx.stroke();
    const lanes = 4, lh = (bh - 16) / lanes;
    for (let i = 0; i < lanes; i++) {
      const ly = by + 8 + i * lh;
      ctx.fillStyle = i % 2 ? '#1c1922' : '#221e28'; ctx.fillRect(bx + 4, ly, bw - 8, lh);
      for (let c = 0; c < 2; c++) {
        const cx = bx + 4 + (((t * (30 + i * 14) * (i % 2 ? 1 : -1) + c * bw * 0.55) % (bw - 20)) + (bw - 20)) % (bw - 20);
        ctx.fillStyle = '#d98fb2'; ctx.fillRect(cx, ly + lh * 0.2, 14, lh * 0.6);
      }
    }
    const won = t > 2.6, py = won ? by + 4 : by + bh - 10 - Math.min(1, t / 2.6) * (bh - 18);
    ctx.fillStyle = '#f3d3ad'; ctx.fillRect(bx + bw / 2 - 4, py, 8, 8);
    ctx.fillStyle = '#eeeaf0'; ctx.font = '500 10px "Instrument Sans", sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(won ? 'You win: alarm off' : 'brain screen: cross the road', bx + 4, by + bh + 13);
  }

  function drawAmps() {
    actx.clearRect(0, 0, AW, AH);
    const yv = (v) => AH - 4 - (v / 1.5) * (AH - 8);
    actx.strokeStyle = 'rgba(240,170,90,.6)'; actx.setLineDash([4, 4]);
    actx.beginPath(); actx.moveTo(0, yv(JAM)); actx.lineTo(AW, yv(JAM)); actx.stroke(); actx.setLineDash([]);
    actx.fillStyle = 'rgba(240,170,90,.8)'; actx.font = '500 10px "Instrument Sans", sans-serif'; actx.fillText('1 A', 2, yv(JAM) - 3);
    actx.strokeStyle = current > JAM ? '#f0aa5a' : '#cc4187'; actx.lineWidth = 1.5;
    actx.beginPath();
    trace.forEach((v, i) => { const x = (i / (trace.length - 1)) * AW; i ? actx.lineTo(x, yv(v)) : actx.moveTo(x, yv(v)); });
    actx.stroke(); actx.lineWidth = 1;
  }

  let tick = { wake() {} };
  tick = loop(el, (dt) => {
    const more = update(dt);
    if (W) draw();
    if (AW) drawAmps();
    return more;
  });
  document.fonts?.ready.then(() => tick.wake());
}
