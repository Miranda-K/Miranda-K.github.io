// Bottom sheet that slides up with a short preview of one project (a copy of its hidden summary block on the page).
// The full write-up lives on projects.html; the sheet's "Open page" link jumps there.
const panel = document.getElementById('panel');
const body = panel.querySelector('.panel-body');
const closeBtn = panel.querySelector('.panel-close');
const scrim = document.getElementById('scrim');
let onClose = null;
let returnFocus = null;
let openId = null;

export const isOpen = () => openId !== null;

function source(id) {
  return document.querySelector(`.sheet-src [data-prop="${id}"]`);
}

export function openPanel(id, closed) {
  const src = source(id);
  if (!src) return false;
  if (openId) finish(false);
  const copy = src.cloneNode(true);
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  const title = copy.querySelector('h3');
  if (title) title.id = 'panel-title';
  body.replaceChildren(copy);
  body.scrollTop = 0;
  onClose = closed;
  openId = id;
  returnFocus = document.activeElement;
  panel.hidden = false;
  scrim?.classList.add('on');
  requestAnimationFrame(() => panel.classList.add('open'));
  closeBtn.focus({ preventScroll: true });
  return true;
}

function finish(restoreFocus) {
  const cb = onClose;
  onClose = null;
  openId = null;
  panel.classList.remove('open');
  scrim?.classList.remove('on');
  setTimeout(() => { if (!openId) panel.hidden = true; }, 450);
  if (restoreFocus && returnFocus?.focus) returnFocus.focus({ preventScroll: true });
  cb?.();
}

export function closePanel() { if (openId) finish(true); }

closeBtn.addEventListener('click', closePanel);
scrim?.addEventListener('click', closePanel);
addEventListener('keydown', (e) => {
  if (!openId) return;
  if (e.key === 'Escape' && !document.querySelector('dialog.lightbox[open]')) closePanel();
  // keep Tab inside the sheet while it is open
  if (e.key === 'Tab') {
    const f = [...panel.querySelectorAll('a[href], button')];
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
// swipe down to close on touch screens
let y0 = null;
panel.addEventListener('touchstart', (e) => { y0 = body.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
panel.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 70) closePanel(); y0 = null; });
