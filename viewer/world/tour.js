import { $, el, icon } from './ui.js';

const seen = 'world-through-time-tour';

export function setupTour(hasScene, autoStart) {
  const dialog = $('tour');
  const card = $('tourCard');
  const spot = $('tourSpot');
  const next = $('tourNext');
  const steps = [
    hasScene
      ? [
          '#stage',
          'See time in 3D',
          'Each colour marks a country or empire. Height shows time. Drag to rotate, then pinch or scroll to zoom.',
        ]
      : [
          '#inspector',
          'Explore the map',
          'Each colour follows a country or empire. Open the map and select a territory to see its history.',
        ],
    [
      'footer',
      'Choose a year',
      'Drag the timeline or press Play to watch borders change. Select the date to jump straight to a year like 44 BC.',
    ],
    hasScene && [
      '#modes',
      'See the whole history',
      'Choose Full history to see all years at once. Switch back to Slice to cut the model at your chosen year.',
    ],
    [
      '#panels [data-panel="search"], .search',
      'Find an empire',
      'Search for Rome. Choose Isolate to see it alone, or Compare to add a neighbour like Carthage.',
    ],
  ].filter(Boolean);
  let index;
  const marks = steps.map(() => el('i'));
  $('tourSteps').replaceChildren(...marks);

  // Match the visible control, including after a phone rotates or switches layouts.
  function position() {
    if (!dialog.open) return;
    const target = [...document.querySelectorAll(steps[index][0])].find((e) => e.offsetWidth);
    if (!target) return;
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = target.getBoundingClientRect();
    const w = dialog.clientWidth,
      h = dialog.clientHeight;
    const left = Math.max(4, r.left - 4),
      top = Math.max(4, r.top - 4);
    const right = Math.min(w - 4, r.right + 4),
      bottom = Math.min(h - 4, r.bottom + 4);
    Object.assign(spot.style, {
      left: left + 'px',
      top: top + 'px',
      right: w - right + 'px',
      bottom: h - bottom + 'px',
    });
    const cw = card.offsetWidth,
      ch = card.offsetHeight;
    let x = (left + right - cw) / 2,
      y = (top + bottom - ch) / 2;
    const gap = 16;
    if (right + cw + gap + 10 <= w) x = right + gap;
    else if (left >= cw + gap + 10) x = left - cw - gap;
    else if (h - bottom > top) y = bottom + gap;
    else y = top - ch - gap;
    card.style.left = Math.max(10, Math.min(x, w - cw - 10)) + 'px';
    card.style.top = Math.max(10, Math.min(y, h - ch - 10)) + 'px';
  }

  function show(i) {
    index = i;
    const last = index === steps.length - 1;
    $('tourStep').textContent = 'Quick tour · ' + (i + 1) + ' of ' + steps.length;
    marks.forEach((mark, n) => mark.classList.toggle('filled', n <= i));
    $('tourTitle').textContent = steps[i][1];
    $('tourText').textContent = steps[i][2];
    $('tourBack').hidden = i === 0;
    $('tourSkip').hidden = last;
    next.querySelector('span').textContent = last ? 'Finish' : 'Next';
    icon(next, last ? 'map' : 'right');
    if (!dialog.open) dialog.showModal();
    card.scrollTop = 0;
    position();
    next.focus({ preventScroll: true });
  }
  const resize = new ResizeObserver(position);
  resize.observe(card);
  resize.observe($('atlas'));
  window.addEventListener('resize', position);
  $('tourBack').onclick = () => show(index - 1);
  next.onclick = () => (index === steps.length - 1 ? dialog.close() : show(index + 1));
  dialog.onkeydown = (event) => {
    if (event.key === 'ArrowLeft' && index > 0) show(index - 1);
    if (event.key === 'ArrowRight' && index < steps.length - 1) show(index + 1);
  };
  $('tourStart').onclick = () => {
    $('about').close();
    show(0);
  };
  dialog.onclose = () => {
    try {
      sessionStorage.setItem(seen, '1');
    } catch {} // Storage can be unavailable for local files.
  };
  try {
    if (sessionStorage.getItem(seen)) return;
  } catch {}
  if (autoStart) show(0);
}
