(() => {
  const byId = id => document.getElementById(id);
  const query = byId('station-query'), route = byId('route');
  const briefs = [...byId('stations').querySelectorAll('details')];
  const makeIndex = () => new Map(briefs.map(brief => [brief.id, {
    route: brief.dataset.route, text: brief.querySelector('summary').textContent.toLowerCase(),
  }]));
  let index = makeIndex();
  const retry = byId('station-retry'), scenario = byId('station-scenario');
  const positions = new Map();
  const url = new URL(location.href);
  const context = url.searchParams;
  // B03 launches the handoff journey. Standalone (including packaged) search has no B03 link.
  const expected = new URL('../../blueprints/examples/enterprise-operations.html', url);
  const referrer = document.referrer && new URL(document.referrer);
  const handoff = referrer?.origin === expected.origin && referrer.pathname === expected.pathname;
  byId('station-filters').hidden = false;
  query.value = (context.get('q') || '').slice(0, 64);
  if ([...route.options].some(option => option.value === context.get('route'))) route.value = context.get('route');

  function remember(selected) {
    context.set('q', query.value);
    context.set('route', route.value);
    if (selected) context.set('station', selected.id);
    else context.delete('station');
    context.delete('return');
    context.delete('y');
    context.delete('listY');
    history.replaceState(null, '', url);
  }

  function filter() {
    const term = query.value.trim().toLowerCase();
    for (const brief of briefs) {
      const entry = index?.get(brief.id);
      const matches = entry && (route.value === 'all' || entry.route === route.value) && entry.text.includes(term);
      if (!matches) {
        if (brief.contains(document.activeElement)) query.focus();
        brief.open = false;
      }
      brief.hidden = !matches;
    }
    const count = briefs.filter(brief => !brief.hidden).length;
    byId('route-count').textContent = !index ? 'Local station index unavailable. Your filters are unchanged. Retry to reload the example index.' :
      count ? `${count} station brief${count === 1 ? '' : 's'} available.` :
      'No matching station briefs. Change the filters or reset them.';
  }

  function close(brief) {
    brief.open = false;
    brief.querySelector('summary').focus({preventScroll: true});
    if (positions.has(brief)) window.scrollTo({top: positions.get(brief), behavior: 'instant'});
    remember(null);
  }

  for (const brief of briefs) {
    const summary = brief.querySelector('summary'), panel = brief.querySelector('.station-brief');
    const back = brief.querySelector('[data-close-brief]');
    back.hidden = false;
    back.onclick = () => close(brief);
    brief.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !brief.open) return;
      event.stopPropagation();
      close(brief);
    });
    summary.onclick = event => {
      event.preventDefault();
      if (!index || brief.hidden) return;
      if (brief.open) return close(brief);
      positions.set(brief, scrollY);
      briefs.filter(other => other !== brief).forEach(other => { other.open = false; });
      brief.open = true;
      remember(brief);
      brief.setAttribute('data-user-open', '');
    };
    if (handoff) {
      const next = document.createElement('a');
      next.textContent = 'Prepare shift handoff';
      function destination() {
        const target = new URL(expected);
        target.search = new URLSearchParams({station: brief.id, route: route.value, q: query.value,
          y: Math.round(scrollY), listY: Math.round(positions.get(brief) ?? scrollY)});
        next.href = target;
      }
      destination();
      next.addEventListener('focus', destination);
      next.addEventListener('pointerdown', destination);
      next.addEventListener('click', destination);
      panel.insertBefore(next, back);
    }
  }

  function update() {
    filter();
    remember(briefs.find(brief => brief.open));
  }
  route.onchange = query.oninput = update;
  scenario.hidden = false;
  byId('fail-station-index').onclick = () => {
    index = null;
    retry.hidden = false;
    retry.focus();
    scenario.hidden = true;
    update();
  };
  retry.onclick = () => {
    index = makeIndex();
    update();
    query.focus();
    retry.hidden = true;
    scenario.hidden = false;
  };
  byId('reset-stations').onclick = () => {
    query.value = '';
    route.value = 'all';
    update();
    query.focus();
  };
  filter();
  const selected = briefs.find(brief => brief.id === context.get('station') && !brief.hidden);
  if (selected) selected.open = true;
  if (context.has('return')) {
    if (selected) {
      const restored = Number(context.get('listY'));
      if (Number.isFinite(restored)) positions.set(selected, restored);
      (selected.querySelector('a') || selected.querySelector('summary')).focus({preventScroll: true});
    } else query.focus({preventScroll: true});
    const top = Number(context.get('y'));
    if (context.has('y') && Number.isFinite(top)) scrollTo({top, behavior: 'instant'});
    remember(selected);
  }
})();
