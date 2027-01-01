import { $ } from './ui.js';

// Share the same year inputs, timeline and selection across orientation changes.
export function phonePanels() {
  const phone = matchMedia('(max-width: 760px), (max-width: 1000px) and (max-height: 500px)');
  const aside = $('inspector');
  const buttons = [...$('panels').querySelectorAll('button')];
  const details = buttons.find((b) => b.dataset.panel === 'details');
  let inComparison = false;
  const camera = $('camera');
  const viewport = window.visualViewport;
  function show(panel) {
    if (!phone.matches) return;
    aside.dataset.panel = panel;
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.panel === panel);
    if (panel !== 'search') $('search').blur();
    if (panel === 'details') $('selection').scrollTop = 0;
  }
  for (const b of buttons) {
    b.onclick = () => {
      show(b.dataset.panel);
      if (b.dataset.panel === 'search') $('search').focus({ preventScroll: true });
    };
  }
  camera.onclick = () =>
    camera.setAttribute('aria-expanded', camera.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('pointerdown', (e) => {
    if (phone.matches && !e.target.closest('#camera,#tools'))
      camera.setAttribute('aria-expanded', 'false');
  });
  // Keep results above the software keyboard without restricting page zoom.
  function keyboard() {
    const open =
      phone.matches && viewport && viewport.scale === 1 && innerHeight - viewport.height > 110;
    const atlas = $('atlas');
    if (!open) {
      delete atlas.dataset.keyboard;
      return;
    }
    // A tap blurs the input before the result's click. Keep the list in place
    // until the viewport expands, so that tap still reaches the same result.
    if (['search', 'year', 'factor'].includes(document.activeElement.id))
      atlas.dataset.keyboard = document.activeElement.id;
    atlas.style.setProperty('--visible', viewport.height + 'px');
  }
  function layout() {
    const year = $('yearControls');
    if (phone.matches) {
      $('playback').after(year);
      show(inComparison ? 'search' : $('selection').hidden ? 'map' : 'details');
    } else {
      aside.prepend(year);
    }
    keyboard();
  }
  phone.addEventListener('change', layout);
  viewport?.addEventListener('resize', keyboard);
  layout();
  return {
    show,
    update(selected, comparing) {
      details.hidden = !selected;
      if (inComparison !== comparing) {
        inComparison = comparing;
        $('cancelCompare').hidden = !comparing;
        show(comparing ? 'search' : selected ? 'details' : 'map');
        if (comparing) $('search').focus({ preventScroll: phone.matches });
      }
      if (!selected && aside.dataset.panel === 'details') show('map');
    },
  };
}
