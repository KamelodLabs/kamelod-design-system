(() => {
  const rows = [
    { name: 'North Pier', route: 'Coastal', shift: 'AM', time: '08:20', count: 36, expected: 42, lag: 12 },
    { name: 'East Intake', route: 'Inland', shift: 'AM', time: '10:45', count: 23, expected: 31, lag: 28 },
    { name: 'Birch Cove', route: 'Coastal', shift: 'PM', time: '13:10', count: null, expected: 18, lag: null },
    { name: 'Upper Weir', route: 'Inland', shift: 'PM', time: '14:35', count: null, expected: 15, lag: null, unavailable: true },
    { name: 'Rock Shelf', route: 'Coastal', shift: 'PM', time: '15:55', count: 0, expected: 5, lag: 6 }
  ];
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  const count = row => row.count ?? 'Not reported';
  const sum = (items, key) => items.reduce((total, row) => total + (row[key] ?? 0), 0);
  const observe = items => items.filter(row => row.count !== null);
  const pick = (key, value) => rows.filter(row => value === '*' || row[key] === value);
  const node = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
  const list = (id, items, render) => $(id).replaceChildren(...items.map(item => node('li', render(item))));
  const table = (id, values) => $(id).replaceChildren(...values.map(([label, ...cells]) => {
    const row = node('tr', '');
    const heading = node('th', label);
    heading.scope = 'row';
    row.append(heading, ...cells.map(cell => node('td', cell)));
    return row;
  }));
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const flash = node => {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  };
  const bind = (id, draw, event = 'change') => {
    const control = $(id);
    control.addEventListener(event, () => draw(control));
    draw(control);
  };

  bind('metric-shift', control => {
    const subset = observe(pick('shift', control.value));
    const expected = sum(subset, 'expected');
    text('metric', `${sum(subset, 'count')} / ${expected} samples`);
    flash($('metric'));
  });
  $('comparison').replaceChildren(...rows.map(row => {
    const item = node('li', '');
    item.append(node('span', `${row.name}: ${count(row)}`));
    if (row.count !== null) {
      const meter = node('meter', '');
      meter.max = 48;
      meter.value = row.count;
      meter.setAttribute('aria-label', `${row.name} observed samples of 48`);
      item.append(meter, node('output', `${row.count} / 48 samples`));
    } else {
      item.append(node('small', 'Not reported; no bar.'));
    }
    return item;
  }));
  bind('series-window', c => {
    const selected = pick('shift', c.value);
    $('time-series').replaceChildren(...selected.map(row => {
      const item = node('li', '');
      const gap = row.count === null;
      item.className = gap ? 'gap' : 'point';
      const dot = node('span', '');
      dot.className = 'dot';
      dot.setAttribute('aria-hidden', 'true');
      item.append(dot, node('span', `${row.time} UTC · ${row.name} · ${count(row)}${gap ? ' · gap in the recorded window' : ''}`));
      return item;
    }));
  });
  table('lag-bands', [...[0, 10, 20].map(min => [`${min}–${min + 9} min`, rows.filter(row => row.lag !== null && row.lag >= min && row.lag < min + 10).length]),
    ['Unreported lag', rows.filter(row => row.lag === null).length]]);
  bind('paired-only', c => {
    const source = c.checked ? rows.filter(row => row.count !== null && row.lag !== null) : rows;
    table('paired', source.map(row => [row.name, count(row), row.lag ?? 'Not reported']));
    const excluded = rows.length - source.length;
    text('paired-excluded', c.checked
      ? `${excluded} incomplete pair${excluded === 1 ? '' : 's'} excluded.`
      : 'All rows shown; incomplete pairs are labeled.');
    flash($('paired-excluded'));
  });
  bind('segment', c => {
    const subset = pick('route', c.value);
    text('segment-count', `${subset.length} of ${rows.length} stations`);
    list('segment-rows', subset, row => `${row.name} · ${row.route}`);
    flash($('segment-count'));
  });
  bind('drill-route', c => $('drill-stations').replaceChildren(...pick('route', c.value).map(row => {
    const details = node('details', '');
    details.append(node('summary', row.name), node('p', `${row.route} route · ${row.time} UTC · ${count(row)} samples observed`));
    return details;
  })));
  bind('lag-limit', c => {
    if (!c.validity.valid || c.value === '') return list('threshold-list', ['Enter a limit from 0 to 60.'], String);
    list('threshold-list', rows, row => `${row.name} · ${row.lag === null ? 'No lag reported' : `${row.lag} min · ${row.lag >= c.valueAsNumber ? 'at or above limit' : 'below limit'}`}`);
  }, 'input');
  const observed = observe(rows);
  const queued = sum(observed, 'expected') - sum(observed, 'count');
  const excluded = rows.filter(row => row.count === null).map(row => row.name);
  text('backlog-observed', `${queued} samples`);
  text('backlog-excluded', excluded.length
    ? `Excludes ${excluded.length} unreported station${excluded.length === 1 ? '' : 's'}: ${excluded.join(', ')}.`
    : 'All stations reported an observed count.');
  bind('extra-slots', c => {
    text('backlog-modeled', c.validity.valid && c.value !== '' ? `${Math.max(0, queued - c.valueAsNumber)} samples` : 'Enter 0 to 12 slots.');
    flash($('backlog-modeled'));
  }, 'input');
  const quality = row => row.unavailable ? 'unavailable' : row.count === null ? 'missing' : row.count === 0 ? 'zero' : row.time < '11:00' ? 'stale' : 'current';
  bind('quality-filter', c => {
    list('quality-rows', rows.filter(row => c.value === '*' || quality(row) === c.value), row => `${row.name} · ${quality(row)} · ${row.time} UTC`);
    flash($('quality-rows'));
  });
  text('insight-claim', `${sum(observed, 'count')} samples across ${observed.length} reporting stations`);
  list('insight-inputs', observed, row => `${row.name}: ${row.count} samples`);
  $('csv-preview').addEventListener('change', () => {
    $('csv-result').value = '';
    text('csv-status', 'Preview cleared. Review the current route and permission.');
  });
  $('csv-preview').addEventListener('submit', event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const route = fields.get('route');
    if (!fields.has('local')) return;
    const source = pick('route', route);
    $('csv-result').value = ['route,station,observed_utc,samples,snapshot_utc',
      ...source.map(row => `${route},${row.name},${row.time},${row.count ?? ''},4 May 17:00`)].join('\n');
    text('csv-status', `Local preview ready: ${source.length} ${route} rows. Unreported counts are blank.`);
  });
})();
