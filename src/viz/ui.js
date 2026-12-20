// Small helpers shared by the project graphics.
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) el.append(c);
  return el;
}

// The card every graphic lives in: a small title row, the body, and a footnote.
export function frame(el, { title, hint, foot }) {
  el.textContent = '';
  el.classList.add('live');
  const body = h('div', { class: 'viz-body' });
  el.append(
    h('div', { class: 'viz-head' }, h('b', { text: title }), hint && h('span', { text: hint })),
    body,
    foot && h('p', { class: 'viz-foot', text: foot }),
  );
  return body;
}

// Row of toggle buttons. options: [[value, label], ...]
export function seg(options, value, onChange, label) {
  const wrap = h('div', { class: 'viz-seg', role: 'group', 'aria-label': label });
  const btns = options.map(([v, text]) => h('button', {
    type: 'button', text, 'aria-pressed': String(v === value),
    onclick: () => { set(v); onChange(v); },
  }));
  function set(v) { btns.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); }
  wrap.append(...btns);
  wrap.set = set;
  return wrap;
}

export function slider({ label, min, max, step = 1, value, fmt = (v) => v, onInput }) {
  const out = h('output', { text: fmt(value) });
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  input.addEventListener('input', () => { const v = +input.value; out.textContent = fmt(v); onInput(v); });
  const el = h('label', { class: 'viz-range' }, h('span', { text: label }), input, out);
  el.input = input;
  el.set = (v) => { input.value = v; out.textContent = fmt(+input.value); };
  return el;
}

// requestAnimationFrame loop that only runs while the element is on screen and the tab is visible.
// fn(dt) is called every frame; return false to let the loop sleep until wake() is called.
export function loop(el, fn) {
  let on = false, seen = false, raf = 0, last = 0, asleep = false;
  const tick = (t) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    asleep = fn(dt) === false;
    if (asleep) last = 0;
    // only ever one frame queued (fn may call wake() itself, e.g. through a controls 'change' event)
    if (on && !asleep && !raf) raf = requestAnimationFrame(tick);
  };
  const run = () => {
    on = seen && !document.hidden;
    if (on && !raf && !asleep) { last = 0; raf = requestAnimationFrame(tick); }
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(el);
  document.addEventListener('visibilitychange', run);
  return { wake() { asleep = false; if (!raf) raf = requestAnimationFrame(tick); } };
}

// Canvas sized to its box at device pixel ratio (capped); calls onResize(w, h) in CSS pixels.
export function fitCanvas(canvas, onResize) {
  const ro = new ResizeObserver(() => {
    const r = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh) return;
    canvas.width = Math.round(w * r); canvas.height = Math.round(hh * r);
    canvas.getContext('2d').setTransform(r, 0, 0, r, 0, 0);
    onResize(w, hh);
  });
  ro.observe(canvas);
}

export const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
