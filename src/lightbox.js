// Click a gallery image (an <a class="zoom"> around an <img> inside a <figure>) to see it larger with its caption.
// Without JS the link still opens the full image. Arrow keys / buttons step through the images of the same project.
const CSS = `
.lightbox{width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--lb-bg,rgba(20,17,23,.96));color:var(--lb-ink,#eeeaf0);font:400 13px/1.5 var(--lb-font,"Instrument Sans",system-ui,sans-serif)}
.lightbox::backdrop{background:rgba(8,6,10,.7)}
.lightbox[open]{display:grid;grid-template-rows:auto 1fr auto}
.lb-bar{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px}
.lb-count{letter-spacing:.12em;color:var(--lb-dim,#9a94a0)}
.lightbox button{font:500 13px var(--lb-font,"Instrument Sans",system-ui,sans-serif);letter-spacing:.01em;color:var(--lb-ink,#eeeaf0);background:#1b1820;border:1px solid rgba(255,255,255,.18);border-radius:3px;padding:8px 12px;cursor:pointer;transition:border-color .2s}
.lightbox button:hover{border-color:var(--lb-accent,#cc4187)}
.lb-stage{position:relative;display:flex;align-items:center;justify-content:center;min-height:0;padding:0 64px}
.lb-stage img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.lb-prev,.lb-next{position:absolute;top:50%;transform:translateY(-50%)}
.lb-prev{left:12px}.lb-next{right:12px}
.lb-tools{display:flex;gap:8px}
.lb-stage img.zoomable{cursor:zoom-in}
.lb-stage.full{display:block;overflow:auto;padding:0;-webkit-overflow-scrolling:touch}
.lb-stage.full img{max-width:none;max-height:none;margin:0 auto;cursor:zoom-out}
.lb-stage.full .lb-prev,.lb-stage.full .lb-next{display:none}
.lb-cap{margin:0;padding:14px 20px 22px;text-align:center;max-width:900px;justify-self:center}
@media(max-width:700px){.lb-stage{padding:0 8px;position:static}.lb-prev,.lb-next{position:fixed;top:auto;bottom:16px;transform:none}.lb-prev{left:16px}.lb-next{right:16px}.lb-cap{padding:12px 16px 80px}}
`;
let dlg;
let items = [];
let at = 0;
function build() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.setAttribute('aria-label', 'Image viewer');
  dlg.innerHTML = '<div class="lb-bar"><span class="lb-count"></span><span class="lb-tools"><button type="button" class="lb-zoom" hidden>Full size</button><button type="button" class="lb-close">Close <span aria-hidden="true">Esc</span></button></span></div>'
    + '<div class="lb-stage"><button type="button" class="lb-prev" aria-label="Previous image">←</button><img alt=""><button type="button" class="lb-next" aria-label="Next image">→</button></div>'
    + '<p class="lb-cap"></p>';
  document.body.append(dlg);
  dlg.querySelector('.lb-close').addEventListener('click', () => dlg.close());
  dlg.querySelector('.lb-prev').addEventListener('click', () => show(at - 1));
  dlg.querySelector('.lb-next').addEventListener('click', () => show(at + 1));
  const stage = dlg.querySelector('.lb-stage');
  const img = stage.querySelector('img');
  const zoomBtn = dlg.querySelector('.lb-zoom');
  zoomBtn.addEventListener('click', () => setFull(!stage.classList.contains('full')));
  img.addEventListener('click', (e) => { if (img.classList.contains('zoomable') || stage.classList.contains('full')) setFull(!stage.classList.contains('full'), e); });
  // offer full size only when the fitted image is smaller than the file itself
  img.addEventListener('load', checkZoom);
  dlg.addEventListener('click', (e) => { if (e.target === dlg || (e.target === stage && !stage.classList.contains('full'))) dlg.close(); });
  dlg.addEventListener('keydown', (e) => {
    if (stage.classList.contains('full') && e.key.startsWith('Arrow')) return; // arrows pan the full-size image
    if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === 'ArrowRight') show(at + 1);
  });
  dlg.addEventListener('close', () => { items[at]?.focus({ preventScroll: true }); });
}
function setZoomable(on) {
  const btn = dlg.querySelector('.lb-zoom');
  if (!on && document.activeElement === btn) dlg.querySelector('.lb-close').focus();
  dlg.querySelector('.lb-stage img').classList.toggle('zoomable', on);
  btn.hidden = !on;
}
function checkZoom() {
  requestAnimationFrame(() => {
    const img = dlg.querySelector('.lb-stage img');
    if (img.complete && img.naturalWidth) setZoomable(img.naturalWidth > img.clientWidth + 1 || img.naturalHeight > img.clientHeight + 1);
  });
}
// full size: show the image at its real pixel size and let the viewer scroll/pan, centred on the clicked point
function setFull(on, e) {
  const stage = dlg.querySelector('.lb-stage');
  const img = stage.querySelector('img');
  const r = img.getBoundingClientRect();
  const fx = e ? (e.clientX - r.left) / r.width : 0.5;
  const fy = e ? (e.clientY - r.top) / r.height : 0.5;
  stage.classList.toggle('full', on);
  dlg.querySelector('.lb-zoom').textContent = on ? 'Fit to screen' : 'Full size';
  if (on) {
    stage.scrollLeft = fx * img.offsetWidth - stage.clientWidth / 2;
    stage.scrollTop = fy * img.offsetHeight - stage.clientHeight / 2;
  }
}
function show(i) {
  if (dlg.querySelector('.lb-stage').classList.contains('full')) setFull(false);
  at = (i + items.length) % items.length;
  const a = items[at];
  const thumb = a.querySelector('img');
  const img = dlg.querySelector('.lb-stage img');
  setZoomable(false);
  img.src = a.href;
  checkZoom(); // covers a cached or unchanged src, where load may not fire again
  img.alt = thumb?.alt || '';
  dlg.querySelector('.lb-cap').textContent = a.closest('figure')?.querySelector('figcaption')?.textContent || '';
  dlg.querySelector('.lb-count').textContent = `${at + 1} / ${items.length}`;
  const many = items.length > 1;
  dlg.querySelector('.lb-prev').hidden = dlg.querySelector('.lb-next').hidden = !many;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a.zoom');
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (!dlg) build();
  const group = a.closest('article, section, .panel-body') || document;
  items = [...group.querySelectorAll('a.zoom')];
  show(items.indexOf(a));
  if (!dlg.open) dlg.showModal();
});
