/* Local, disposable specimen state. No network or product runtime. */
(() => {
  const byId = id => document.getElementById(id);
  const form = (id, handle) => byId(id)?.addEventListener('submit', event => {
    event.preventDefault();
    handle(new FormData(event.currentTarget));
  });
  const say = (id, text) => { byId(id).textContent = text; };
  const append = (id, text) => {
    const row = document.createElement('li');
    row.textContent = text;
    byId(id).append(row);
  };
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  function flash(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }
  function receipt(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-receipt-in');
    void node.offsetWidth;
    node.classList.add('kdl-receipt-in');
  }

  byId('guide-bookmark')?.addEventListener('click', event => {
    const button = event.currentTarget;
    const saved = button.getAttribute('aria-pressed') === 'false';
    button.setAttribute('aria-pressed', String(saved));
    say('guide-result', saved ? 'Reading list: North Pier, first stop.' : 'Reading list empty.');
    flash(byId('guide-result'));
  });
  byId('guide-search')?.addEventListener('input', event => {
    const term = event.target.value.trim().toLowerCase();
    const stops = [...document.querySelectorAll('#guide-stops li')];
    stops.forEach(stop => { stop.hidden = !stop.textContent.toLowerCase().includes(term); });
    const visible = stops.filter(stop => !stop.hidden).length;
    say('guide-count', visible ? `${visible} guide stop${visible === 1 ? '' : 's'}.` : 'No guide stops match. Clear the search.');
  });
  byId('reader-mode')?.addEventListener('change', event => {
    const reader = event.target.checked;
    byId('editing-note').hidden = reader;
    say('reader-state', reader ? 'Reader mode on. Editing notes are hidden.' : 'Reader mode off.');
    flash(byId('reader-state'));
  });
  byId('guide-digest')?.addEventListener('change', event => {
    say('guide-digest-state', event.target.value === 'Off' ? 'Digest off.' : `${event.target.value} digest selected. Nothing is sent.`);
    flash(byId('guide-digest-state'));
  });
  const sourceCount = () => [...byId('assemble-brief').querySelectorAll('input[type=checkbox]:checked')].length;
  const showSourceCount = () => {
    const count = sourceCount();
    say('source-count', `${count} source${count === 1 ? '' : 's'} selected.`);
    flash(byId('source-count'));
  };
  byId('assemble-brief')?.addEventListener('change', () => {
    say('source-draft', 'Source selection changed. Assemble a new draft.');
    byId('source-lines').replaceChildren();
    byId('source-receipt').textContent = '';
    showSourceCount();
  });
  form('assemble-brief', fields => {
    const sources = fields.getAll('source');
    const lines = byId('source-lines');
    lines.replaceChildren(...sources.map(source => {
      const item = document.createElement('li');
      item.textContent = source;
      item.classList.add('kdl-receipt-in');
      return item;
    }));
    say('source-draft', sources.length ? `Draft from ${sources.length} local excerpts. ${sources.join(' ')}` : 'No draft: select at least one permitted excerpt.');
    say('source-receipt', sources.length ? `Local draft assembled from ${sources.length} excerpt${sources.length === 1 ? '' : 's'}. Nothing approved or published.` : 'No draft assembled.');
    flash(byId('source-draft'));
    flash(byId('source-receipt'));
    showSourceCount();
  });
  if (byId('assemble-brief')) showSourceCount();
  function drawSurvey() {
    const scope = byId('survey-route').value;
    const rows = [...byId('survey-rows').rows];
    rows.forEach(row => { row.hidden = scope !== '*' && row.dataset.route !== scope; });
    const selected = rows.filter(row => !row.hidden);
    const total = selected.reduce((sum, row) => sum + Number(row.dataset.count ?? 0), 0);
    const missing = selected.filter(row => !row.hasAttribute('data-count')).length;
    say('survey-count', String(total));
    say('survey-stations', String(selected.length));
    say('survey-total', `${total} observed`);
    say('survey-gaps', `${missing} of ${selected.length} selected stations missing.`);
    flash(byId('survey-total'));
    flash(byId('survey-gaps'));
  }
  byId('survey-route')?.addEventListener('change', drawSurvey);
  if (byId('survey-route')) drawSurvey();

  byId('supply-query')?.addEventListener('input', event => {
    const query = event.target.value.trim().toLowerCase();
    const items = [...document.querySelectorAll('[data-supply]')];
    items.forEach(item => { item.hidden = !item.dataset.supply.toLowerCase().includes(query); });
    const visible = items.filter(item => !item.hidden).length;
    byId('supply-empty').hidden = visible > 0;
    say('supply-count', visible ? `${visible} suppl${visible === 1 ? 'y' : 'ies'} match.` : 'No supplies match.');
  });
  const cart = byId('supply-cart');
  cart?.addEventListener('input', () => say('cart-review', 'Cart changed. Review the new selection.'));
  form('supply-cart', fields => {
    const products = { notebook: ['Graph notebook', 850], envelopes: ['Sample envelopes', 425] };
    const [label, cents] = products[fields.get('supply')];
    const quantity = Number(fields.get('quantity'));
    const line = byId('cart-lines');
    line.replaceChildren();
    const item = document.createElement('li');
    item.textContent = `${quantity} × ${label} · ${dollars.format(cents * quantity / 100)}`;
    item.classList.add('kdl-receipt-in');
    line.append(item);
    say('cart-review', `${quantity} × ${label} · ${dollars.format(cents * quantity / 100)}. Nothing purchased.`);
    flash(byId('cart-review'));
  });

  byId('edition-title')?.addEventListener('input', () => say('edition-status', 'Unsaved headline. The preview still shows the saved draft.'));
  form('edition-editor', fields => {
    const title = fields.get('headline').trim();
    if (!title) {
      say('edition-status', 'Enter a headline with at least one visible character.');
      byId('edition-title').focus();
      return;
    }
    say('edition-preview', title);
    say('edition-status', 'Draft preview updated. Issue 17 is unchanged.');
    say('edition-receipt', `Local preview receipt: “${title}” saved for the draft only. Published issue 17 is unchanged.`);
    flash(byId('edition-preview'));
    flash(byId('edition-receipt'));
  });

  byId('validate-build')?.addEventListener('click', () => {
    const passed = byId('build-preset').value === 'sample';
    const message = passed
      ? 'Passed: bundled field-notes.json selected.' : 'Failed: input path missing. Choose Bundled sample to retry.';
    byId('build-log').querySelector('[data-empty]')?.remove();
    const item = document.createElement('li');
    item.textContent = message;
    item.classList.add('kdl-receipt-in');
    byId('build-log').append(item);
    const attempts = byId('build-log').children.length;
    say('build-count', `${attempts} validation attempt${attempts === 1 ? '' : 's'} · ${passed ? 'last passed' : 'last failed'}.`);
  });

  const confirm = byId('expense-confirm');
  form('expense-review', () => {
    if (byId('receipt-label').textContent === 'Field supplies') {
      say('expense-status', 'R-71 already has the Field supplies label.');
      return;
    }
    say('expense-diff', 'Unsorted → Field supplies. Amount remains $18.25.');
    confirm.returnValue = 'cancel';
    confirm.showModal();
  });
  confirm?.addEventListener('close', () => {
    const apply = confirm.returnValue === 'apply' && byId('expense-permission').checked;
    if (apply) {
      say('receipt-label', 'Field supplies');
      receipt(byId('receipt-label'));
    }
    say('expense-status', apply ? 'Local label applied to R-71. Amount and balance unchanged.' : 'Receipt unchanged.');
    flash(byId('expense-status'));
  });

  let movement;
  const displayMovement = () => {
    if (!movement) return;
    const [kind, minutes] = movement;
    const name = byId('movement-consent').checked ? `${kind} · ` : '';
    say('movement-result', `${name}${minutes} min · sample record`);
    flash(byId('movement-result'));
  };
  byId('movement-consent')?.addEventListener('change', displayMovement);
  form('movement-entry', fields => {
    movement = [fields.get('kind'), fields.get('minutes')];
    displayMovement();
    const item = document.createElement('li');
    item.textContent = `${fields.get('kind')} · ${fields.get('minutes')} min`;
    item.classList.add('kdl-receipt-in');
    byId('movement-log').append(item);
  });

  form('tide-answer', fields => {
    if (fields.get('time') === '12:31') {
      byId('tide-progress').value = 1;
      say('tide-count', '1 of 1');
      say('tide-feedback', 'Correct. 12:31 is the high-tide row.');
      flash(byId('tide-progress'));
      flash(byId('tide-count'));
    } else {
      say('tide-feedback', '06:14 is low tide. Find the other row and try again.');
    }
    flash(byId('tide-feedback'));
  });

  let route;
  const run = byId('run-route');
  byId('route-test')?.addEventListener('change', () => {
    route = undefined;
    if (document.activeElement === run) byId('route-test').querySelector('select').focus();
    run.hidden = true;
    say('route-proposed', 'Report changed. Review its route again.');
  });
  form('route-test', fields => {
    route = fields.get('report') === 'sampling' ? 'Sampling desk' : 'no match';
    say('route-proposed', `Proposed route: ${route}. A dry test writes nothing.`);
    run.hidden = false;
  });
  run?.addEventListener('click', () => {
    byId('route-log').querySelector('[data-empty]')?.remove();
    const item = document.createElement('li');
    item.textContent = route === 'no match'
      ? 'Held: no desk matched. Select Sampling discrepancy to try a routable input.'
      : `Matched ${route}; no integration contacted.`;
    item.classList.add('kdl-receipt-in');
    byId('route-log').append(item);
    const count = byId('route-log').children.length;
    say('route-count', `${count} dry test${count === 1 ? '' : 's'} recorded. Nothing was sent.`);
    byId('route-test').querySelector('button').focus();
    run.hidden = true;
  });
})();
