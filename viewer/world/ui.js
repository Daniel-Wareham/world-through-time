export const $ = (id) => document.getElementById(id);
export function el(tag, txt = '', cls = '') {
  const e = document.createElement(tag);
  e.textContent = txt;
  e.className = cls;
  return e;
}
const icons = {
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  settings: 'M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10M10 4h4v4h-4zM14 10h4v4h-4zM6 16h4v4H6z',
  info: 'M12 11v5m0-8v.1M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  close: 'M6 6l12 12M6 18 18 6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  fit: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  reset: 'M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6',
  drag: 'M7 9l5-5 5 5M7 15l5 5 5-5',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  top: 'M3 4h18v16H3zM3 12h18M12 4v16',
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  play: 'M7 5v14l12-7z',
  pause: 'M8 5v14M16 5v14',
};
export function icon(e, id) {
  const img = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(img.namespaceURI, 'path');
  img.setAttribute('viewBox', '0 0 24 24');
  img.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', icons[id]);
  if (id === 'play') path.setAttribute('fill', 'currentColor');
  if (id === 'pause') path.setAttribute('stroke-width', '4');
  img.append(path);
  e.querySelector('svg')?.remove();
  e.prepend(img);
}
export function setup() {
  for (const e of document.querySelectorAll('[data-icon]')) icon(e, e.dataset.icon);
  for (const b of document.querySelectorAll('[data-dismiss]'))
    b.onclick = () => b.closest('dialog').close();
}
