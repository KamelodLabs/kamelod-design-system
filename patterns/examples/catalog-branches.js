(() => {
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  function flash(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }
  $('guide-access')?.addEventListener('submit', event => {
    event.preventDefault();
    const guest = new FormData(event.currentTarget).get('pass') === 'guest';
    const pass = $('guide-pass');
    $('guest-guide').hidden = !guest;
    if (guest) pass.removeAttribute('aria-invalid');
    else pass.setAttribute('aria-invalid', 'true');
    text('guide-access-state', guest ? 'Guest session: read-only guide open.' : 'Pass expired. Choose the guest pass for read-only access.');
    flash($('guide-access-state'));
    if (!guest) pass.focus();
  });
  const station = $('first-station');
  if (station) {
    const notes = new Map([...$('setup-observations').querySelectorAll('[data-station]')]
      .map(row => [row.dataset.station, row.textContent]));
    const key = `kdl.kp-002.checkpoint.v1:${location.pathname}`;
    const work = $('setup-work'), pause = $('setup-pause'), resume = $('setup-resume');
    const verify = $('setup-verify'), complete = $('setup-complete'), reviewed = $('setup-reviewed');
    let verified = false, checkpoint;

    try {
      const candidate = JSON.parse(sessionStorage.getItem(key));
      if (notes.has(candidate?.station) && typeof candidate.verified === 'boolean') {
        checkpoint = { station: candidate.station, reviewed: Boolean(candidate.reviewed), verified: Boolean(candidate.reviewed && candidate.verified) };
      }
    } catch { /* Unavailable or unrecognized checkpoints do not advance setup. */ }

    function draw() {
      const reading = notes.get(station.value);
      const step = reading && reviewed.checked ? (verified ? 2 : 1) : 0;
      text('first-reading', reading ?? 'No station selected.');
      flash($('first-reading'));
      $('setup-progress').value = step;
      text('setup-progress-label', `${step} of 2 steps`);
      reviewed.disabled = !reading;
      verify.disabled = !reading || !reviewed.checked;
      verify.hidden = step === 2;
      pause.disabled = !reading;
      complete.hidden = step !== 2;
    }
    function togglePaused(paused, moveFocus = true) {
      work.hidden = paused;
      resume.hidden = !paused;
      if (moveFocus) (paused ? resume : verified ? complete : reviewed.checked ? verify : reviewed).focus();
    }
    station.addEventListener('change', () => {
      verified = false;
      reviewed.checked = false;
      draw();
      text('setup-status', station.value ? 'Station selected. Review its posted observation before verifying.' : 'Choose a station to continue.');
      flash($('setup-status'));
    });
    reviewed.addEventListener('change', () => {
      if (!notes.has(station.value)) return;
      if (!reviewed.checked) verified = false;
      draw();
      text('setup-status', reviewed.checked ? 'Observation reviewed. Verify the posted reading when ready.' : 'Review the posted observation before verifying.');
      flash($('setup-status'));
    });
    verify.addEventListener('click', () => {
      if (!notes.has(station.value) || !reviewed.checked) {
        text('setup-status', 'Review the posted observation before verifying it.');
        reviewed.focus();
        return;
      }
      verified = true;
      draw();
      complete.focus();
      text('setup-status', 'Setup complete. The reviewed observation was read from the station record.');
      flash($('setup-status'));
    });
    pause.addEventListener('click', () => {
      if (!notes.has(station.value)) return;
      checkpoint = { station: station.value, reviewed: reviewed.checked, verified: reviewed.checked && verified };
      const snapshot = JSON.stringify(checkpoint);
      let saved = false;
      try {
        sessionStorage.setItem(key, snapshot);
        saved = sessionStorage.getItem(key) === snapshot;
      } catch { /* The in-memory checkpoint can still be resumed on this page. */ }
      togglePaused(true);
      text('setup-status', saved ? 'Setup paused. This reviewed checkpoint is available in this tab after reload.' : 'Setup paused. You can resume this checkpoint only on this page.');
      flash($('setup-status'));
      flash(setup-status);
    });
    resume.addEventListener('click', () => {
      if (!checkpoint) return;
      station.value = checkpoint.station;
      reviewed.checked = checkpoint.reviewed;
      verified = checkpoint.reviewed && checkpoint.verified;
      draw();
      togglePaused(false);
      text('setup-status', checkpoint.reviewed ? 'Saved setup restored with its reviewed observation.' : 'Saved setup restored. Review the observation before verifying.');
      flash($('setup-status'));
      flash(setup-status);
    });
    $('setup-meter').hidden = false;
    if (checkpoint) text('setup-status', 'A saved checkpoint is available. Resume to restore its station and progress.');
    togglePaused(Boolean(checkpoint), false);
    draw();
  }
  const settings = $('digest-preference');
  if (!settings) return;
  const select = settings.elements.time;
  const key = `kdl.kp-010.digest.v1:${location.pathname}`;
  function stored() {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
  const initial = stored();
  if (initial && [...select.options].some(option => option.value === initial)) {
    select.value = initial;
    text('digest-preview', initial);
    text('digest-saved', initial);
    text('digest-status', 'Saved digest setting restored from this tab. Nothing sent.');
  }
  settings.addEventListener('change', () => {
    text('digest-preview', select.value);
    flash($('digest-preview'));
  });
  settings.addEventListener('submit', event => {
    event.preventDefault();
    let saved = false;
    try {
      sessionStorage.setItem(key, select.value);
      saved = sessionStorage.getItem(key) === select.value;
    } catch { /* The page keeps the saved readback in memory. */ }
    text('digest-saved', select.value);
    flash($('digest-saved'));
    text('digest-status', saved
      ? 'Digest setting saved for this tab. Nothing sent.'
      : 'Digest setting saved for this page only; storage is unavailable. Nothing sent.');
  });
  $('reset-digest').addEventListener('click', () => {
    const value = stored() || $('digest-saved').textContent;
    if ([...select.options].some(option => option.value === value)) select.value = value;
    text('digest-preview', select.value);
    flash($('digest-preview'));
    text('digest-status', 'Preview restored to the saved setting.');
    select.focus();
  });
})();
