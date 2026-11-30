(() => {
  const panel = document.querySelector('.ridge-panel');
  const stage = panel.querySelector('.ridge-stage');
  const svg = stage.querySelector('svg');
  const settings = panel.querySelector('.ridge-settings');
  const motionNote = panel.querySelector('#ridge-motion-note');
  const toggle = panel.querySelector('[data-ambience-toggle]');
  const staticView = panel.querySelector('[data-static]');
  const readout = panel.querySelector('[role="status"]');
  const clearButtons = [...panel.querySelectorAll('[data-clear]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');
  const initial = () => ({ ambience: 'still', left: 'veiled', right: 'veiled' });
  let state = initial();
  let gesture = null;

  function mode() {
    if (reduced.matches) return 'reduced';
    if (staticView.checked) return 'static';
    if (forced.matches || !svg?.isConnected) return 'unavailable';
    return 'available';
  }

  function write(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function render() {
    const viewMode = mode();
    Object.assign(panel.dataset, state);
    panel.toggleAttribute('data-static-view', viewMode !== 'available');
    const playing = state.ambience === 'playing';
    write(toggle, playing ? 'Pause ambience' : state.ambience === 'paused' ? 'Resume ambience' : 'Start ambience');
    toggle.setAttribute('aria-disabled', String(viewMode !== 'available'));
    clearButtons.forEach(button => button.setAttribute('aria-disabled', String(state[button.dataset.clear] === 'clear')));
    write(motionNote, {
      reduced: 'Your system requests reduced motion. Ambience stays off.',
      static: 'Turn off Static view to make ambience available.',
      unavailable: 'Ambience needs the illustrated view. Pane controls still work.',
      available: 'Ambience pauses when the viewer leaves the screen or the tab is hidden.',
    }[viewMode]);
    const ambience = viewMode === 'reduced' || viewMode === 'static' ? 'Static view.' : {
      still: 'Ambience off.', playing: 'Ambience playing.', paused: 'Ambience paused.',
    }[state.ambience];
    write(readout, `${ambience} Left pane: ${state.left}. Right pane: ${state.right}.`);
    for (const side of ['left', 'right']) {
      write(document.getElementById(`ridge-${side}-readback`), state[side] === 'clear' ? 'Clear' : 'Veiled');
    }
  }

  function clearPane(side) {
    if (state[side] === 'clear') return;
    state = { ...state, [side]: 'clear' };
    render();
  }

  function stopWhenHidden() {
    gesture = null;
    if (state.ambience !== 'playing') return;
    state = { ...state, ambience: 'paused' };
    render();
  }

  function syncMotionPreference() {
    if (mode() !== 'available') state = { ...state, ambience: 'still' };
    render();
  }

  toggle.addEventListener('click', () => {
    if (mode() !== 'available') return;
    if (state.ambience !== 'playing') {
      const { top, bottom } = stage.getBoundingClientRect();
      if (document.hidden || bottom <= 0 || top >= innerHeight) {
        write(motionNote, `Bring the viewer into view to ${state.ambience === 'paused' ? 'resume' : 'start'} ambience.`);
        return;
      }
    }
    state = { ...state, ambience: state.ambience === 'playing' ? 'paused' : 'playing' };
    render();
  });
  panel.querySelector('[data-reset]').addEventListener('click', () => {
    gesture = null;
    state = initial();
    render();
  });
  staticView.addEventListener('change', syncMotionPreference);
  reduced.addEventListener('change', syncMotionPreference);
  forced.addEventListener('change', syncMotionPreference);
  clearButtons.forEach(button => button.addEventListener('click', () => clearPane(button.dataset.clear)));

  new IntersectionObserver(entries => {
    if (!entries.at(-1).isIntersecting) stopWhenHidden();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopWhenHidden(); });
  window.addEventListener('pagehide', stopWhenHidden);

  if (svg && 'PointerEvent' in window) {
    panel.querySelector('.ridge-gesture').hidden = false;
    // Observe only; no pointer capture or preventDefault. A native pan/pinch cancels the swipe.
    document.addEventListener('pointerdown', event => {
      if (gesture || !event.isPrimary) { gesture = null; return; }
      const pane = event.target.closest('[data-pane]');
      if (event.button !== 0 || !svg.contains(pane)) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, side: pane.dataset.pane };
    });
    document.addEventListener('pointermove', event => {
      if (gesture?.id === event.pointerId && Math.abs(event.clientY - gesture.y) > 22) gesture = null;
    });
    document.addEventListener('pointerup', event => {
      if (gesture?.id !== event.pointerId) return;
      const { x, y, side } = gesture;
      gesture = null;
      if (Math.abs(event.clientX - x) >= 24 && Math.abs(event.clientY - y) <= 22) clearPane(side);
    });
    document.addEventListener('pointercancel', () => { gesture = null; });
    window.addEventListener('blur', () => { gesture = null; });
  }

  render();
  settings.hidden = false;
  document.querySelector('.page-header .controls').hidden = false;
})();
