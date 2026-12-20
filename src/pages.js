// Projects, Experience and Contact pages: image viewer, plus the project index that follows your scroll.
import './lightbox.js';

const links = [...document.querySelectorAll('.pj-index a')];
if (links.length && 'IntersectionObserver' in window) {
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.removeAttribute('aria-current'));
      const a = byId.get(e.target.id);
      if (!a) continue;
      a.setAttribute('aria-current', 'true');
      // keep the active chip visible in the phone's scrolling row
      const row = a.parentElement;
      if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2 });
    }
  }, { rootMargin: '-35% 0px -60% 0px' });
  byId.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
}

// Interactive project graphics: each one (and three.js, for the 3D ones) is only fetched when it nears the screen.
const VIZ = {
  yaw: () => import('./viz/yaw.js'),
  brake: () => import('./viz/brake.js'),
  wake: () => import('./viz/wake.js'),
  bridgenow: () => import('./viz/bridgenow.js'),
  magnet: () => import('./viz/magnet.js'),
  robotics: () => import('./viz/robotics.js'),
};
const vizEls = document.querySelectorAll('.viz[data-viz]');
const start = (el) => VIZ[el.dataset.viz]?.().then((m) => m.default(el)).catch((err) => {
  console.error(err);
  el.querySelector('.viz-load')?.replaceChildren('This graphic could not load.');
});
if ('IntersectionObserver' in window) {
  const vio = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { vio.unobserve(e.target); start(e.target); }
  }, { rootMargin: '400px 0px' });
  vizEls.forEach((el) => vio.observe(el));
} else vizEls.forEach(start);
