// Side panel that shows a copy of one content block from the page (a project write-up, About, Contact, Experience).
const panel = document.getElementById('panel');
const body = panel.querySelector('.panel-body');
const closeBtn = panel.querySelector('.panel-close');
let onClose = null;
let returnFocus = null;
let openId = null;

export const isOpen = () => openId !== null;

function source(id) {
  return document.querySelector(`[data-prop="${id}"], [data-panel="${id}"]`);
}

export function openPanel(id, closed) {
  const src = source(id);
  if (!src) return false;
  if (openId) finish(false);
  const copy = src.cloneNode(true);
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  const title = copy.querySelector('h3');
  if (title) title.id = 'panel-title';
  body.replaceChildren(copy);
  body.scrollTop = 0;
  onClose = closed;
  openId = id;
  returnFocus = document.activeElement;
  panel.hidden = false;
  requestAnimationFrame(() => panel.classList.add('open'));
  closeBtn.focus({ preventScroll: true });
  return true;
}

function finish(restoreFocus) {
  const cb = onClose;
  onClose = null;
  openId = null;
  panel.classList.remove('open');
  setTimeout(() => { if (!openId) panel.hidden = true; }, 450);
  if (restoreFocus && returnFocus?.focus) returnFocus.focus({ preventScroll: true });
  cb?.();
}

export function closePanel() { if (openId) finish(true); }

closeBtn.addEventListener('click', closePanel);
// Esc inside the image viewer closes only the viewer
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openId && !document.querySelector('dialog.lightbox[open]')) closePanel(); });
