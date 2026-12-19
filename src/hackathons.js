// Fills the Hackathons list from data/hackathons.json (images live in img/).
// Fields still marked TODO are skipped, and an entry whose summary is TODO is hidden until it's filled in.
const DIR = 'img/';
const filled = (v) => typeof v === 'string' && v.trim() !== '' && !/^\s*TODO/i.test(v);

function el(tag, props = {}, kids = []) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  n.append(...kids);
  return n;
}

function entry(h) {
  const item = el('div', { className: 'hack-item' });
  if (filled(h.name)) item.append(el('h4', { textContent: h.name }));
  if (filled(h.event)) item.append(el('p', { className: 'kicker', textContent: h.event }));
  if (filled(h.result)) item.append(el('p', { className: 'hack-result', textContent: h.result }));
  const sum = el('p', { textContent: `${h.summary} ` });
  if (filled(h.link) && /^https?:\/\//.test(h.link)) {
    sum.append(el('a', { href: h.link, target: '_blank', rel: 'noopener', textContent: 'Code ↗' }));
  }
  item.append(sum);
  const imgs = (h.images || []).filter(filled);
  if (imgs.length) {
    const g = el('div', { className: 'gallery' });
    imgs.forEach((f, i) => {
      const src = DIR + f;
      const img = el('img', { src, alt: `${h.name}, photo ${i + 1}`, loading: 'lazy', decoding: 'async' });
      g.append(el('figure', {}, [el('a', { className: 'zoom', href: src }, [img])]));
    });
    item.append(g);
  }
  return item;
}

export const hackathonsReady = (async () => {
  const list = document.getElementById('hack-list');
  if (!list) return;
  try {
    const res = await fetch('data/hackathons.json');
    const data = await res.json();
    list.replaceChildren(...data.filter((h) => filled(h.summary)).map(entry));
  } catch (e) {
    list.replaceChildren(el('p', { textContent: 'Could not load the hackathon list.' }));
  }
})();
