(() => {
  const panel = document.querySelector('.beacon-panel');
  const form = panel.querySelector('form');
  const { power, antenna } = form.elements;
  const summary = form.querySelector('#beacon-summary');
  const detail = form.querySelector('#beacon-detail');
  let checked = null;

  function render(result) {
    panel.dataset.state = result?.state ?? 'stale';
    panel.toggleAttribute('data-power-blocked', result?.powerBlocked ?? false);
    panel.toggleAttribute('data-feed-blocked', result?.feedBlocked ?? false);
    summary.textContent = result?.summary ?? 'Settings changed';
    detail.textContent = result?.detail ?? 'Run the check again to verify the current settings.';
    document.getElementById('beacon-pack-readback').textContent = !result ? 'Not checked' : result.powerBlocked ? 'Blocked · depleted' : 'Passed · charged';
    document.getElementById('beacon-feed-readback').textContent = !result ? 'Not checked' : result.feedBlocked ? 'Blocked · disconnected' : 'Passed · seated';
  }

  function assess(pack, feed) {
    const powerBlocked = pack !== 'charged';
    const feedBlocked = feed !== 'seated';
    const fixes = [];
    if (powerBlocked) fixes.push('Power pack depleted. Set Power pack to Charged.');
    if (feedBlocked) fixes.push('Antenna feed disconnected. Set Antenna feed to Seated.');
    const count = `${2 - fixes.length} of 2 checks passed.`;
    return {
      pack, feed, powerBlocked, feedBlocked,
      state: fixes.length ? 'blocked' : 'ready',
      summary: `${fixes.length ? 'Not ready' : 'Ready'}: ${count}`,
      detail: fixes.length ? `${fixes.join(' ')} Then run the check again.`
        : 'The power pack is charged and the antenna feed is seated.',
    };
  }

  function invalidate() {
    if (!checked) return;
    checked = null;
    render(null);
    // Resolve the removed CSS effects even if another check arrives before the next paint.
    panel.getAnimations?.({ subtree: true });
  }

  form.addEventListener('input', invalidate);
  form.addEventListener('change', invalidate);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const pack = power.value;
    const feed = antenna.value;
    if (checked?.pack === pack && checked.feed === feed) return;
    checked = assess(pack, feed);
    render(checked);
  });

  form.querySelector('button').disabled = false;
  form.hidden = false;
  document.querySelector('.page-header .controls').hidden = false;
})();
