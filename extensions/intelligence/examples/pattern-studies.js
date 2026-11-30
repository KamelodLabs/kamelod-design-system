(() => {
  const $ = id => document.getElementById(id);
  const on = (id, event, callback) => $(id).addEventListener(event, callback);
  const text = (id, value) => { $(id).textContent = value; };
  const element = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
  const list = (id, entries) => $(id).replaceChildren(...entries.map(entry => element('li', entry)));
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const flash = node => {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  };
  const receipt = node => {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-receipt-in');
    void node.offsetWidth;
    node.classList.add('kdl-receipt-in');
  };

  on('intent', 'submit', event => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const request = fields.get('prompt').trim();
    if (!request) event.currentTarget.elements.prompt.focus();
    text('intent-preview', request ? `For ${fields.get('audience')}: ${request}. Request preview only.` : 'Enter a request with visible text.');
    flash($('intent-preview'));
  });
  const context = () => {
    const sources = [...$('context').querySelectorAll('input:checked:not(:disabled)')].map(input => input.value);
    text('context-preview', sources.length ? `Included: ${sources.join(', ')}` : 'No attachments included.');
    flash($('context-preview'));
  };
  on('context', 'change', context);
  context();
  const fragments = ['North Pier: paper tag placed.', 'Gauge reading: absent from the shift log.'];
  let index = 0;
  on('next-fragment', 'click', () => {
    if (index === fragments.length) return;
    const row = element('li', fragments[index++]);
    // This is an explicit step through a two-row recording, not a live stream.
    if (!quiet.matches) row.classList.add('kdl-receipt-in');
    $('fragment-lines').append(row);
    text('fragment-count', `${index} of ${fragments.length} fragments read. ${index === fragments.length ? 'Complete fixture.' : 'Partial fixture.'}`);
    if (index === fragments.length) $('next-fragment').disabled = true;
  });
  on('artifact-text', 'input', event => {
    text('artifact-draft', event.target.value.trim() || 'Empty draft');
    text('artifact-status', 'Unsaved draft. Save locally to update the saved readout; the published edition stays unchanged.');
    flash($('artifact-draft'));
  });
  on('save-draft', 'click', () => {
    const draft = $('artifact-text').value.trim() || 'Empty draft';
    text('artifact-status', `Saved draft: ${draft}. Published edition 2 is unchanged.`);
    flash($('artifact-status'));
  });
  const previews = { 'As written': 'North Pier update. Gauge reading not recorded.', 'Crew-first summary': 'Incoming crew: check the tagged gauge.', 'Chronological notes': '08:42 · Paper tag placed; reading absent.' };
  const alternative = () => {
    text('alternative-preview', previews[$('alternatives').querySelector(':checked').value]);
    flash($('alternative-preview'));
  };
  on('alternatives', 'change', alternative);
  alternative();
  const revision = (use, from, to) => {
    text('wording', use ? 'Gauge reading was not recorded.' : 'Gauge failed.');
    flash($('wording'));
    $(to).disabled = false;
    $(to).focus();
    $(from).disabled = true;
  };
  on('apply-wording', 'click', () => revision(true, 'apply-wording', 'restore-wording'));
  on('restore-wording', 'click', () => revision(false, 'restore-wording', 'apply-wording'));
  const plan = () => {
    list('plan', ['Read the selected shift log.',
      ...($('plan-scope').value === 'both' ? ['Compare the fixture weather sheet with the log time.'] : []),
      'Prepare an internal draft. Hold publication for human review.']);
    flash($('plan'));
  };
  on('plan-scope', 'change', plan);
  plan();
  const receipts = { none: [['Status', 'No execution evidence']], received: [['Accepted', '14:05 UTC'], ['Storage', 'Not observed']], stored: [['Accepted', '14:05 UTC'], ['Stored', '14:06 UTC'], ['Ref.', 'BR-17']] };
  const drawReceipt = () => {
    $('receipt-state').replaceChildren(...receipts[$('receipt-select').value].flatMap(([key, value]) => [element('dt', key), element('dd', value)]));
    flash($('receipt-state'));
  };
  on('receipt-select', 'change', drawReceipt);
  drawReceipt();
  let copied = 0;
  const step = $('copy-step');
  const stop = $('copy-stop');
  const clear = $('copy-reset');
  const copy = paused => {
    list('local-copy', fragments.slice(0, copied));
    text('copy-state', paused ? 'Paused. First line retained.' : `${copied} of 2 lines copied.`);
    flash($('copy-state'));
    step.textContent = paused ? 'Resume and copy last line' : ['Copy first line', 'Copy last line', 'Copy complete'][copied];
    const blockStep = copied === 2;
    const blockStop = copied !== 1 || paused;
    if ((!copied && document.activeElement === clear) || (paused && document.activeElement === stop)) step.focus();
    clear.disabled = copied === 0;
    if (blockStep && document.activeElement === step) clear.focus();
    step.disabled = blockStep;
    stop.disabled = blockStop;
  };
  on('copy-step', 'click', () => { if (copied < 2) { copied++; copy(false); } });
  on('copy-stop', 'click', () => copy(true));
  on('copy-reset', 'click', () => { copied = 0; step.disabled = false; copy(false); });
})();
