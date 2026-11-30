(() => {
  const byId = id => document.getElementById(id);
  const key = 'kdl-b03-shift-ledger-v1';
  const rows = [...document.querySelectorAll('#ledger tbody tr')];
  const initial = Object.fromEntries(rows.map(row => [row.dataset.work, {
    owner: row.cells[1].textContent, revision: Number(row.cells[2].textContent), transfer: null
  }]));
  const work = byId('work'), incoming = byId('incoming'), editor = byId('handoff');
  const review = byId('transfer-review'), status = byId('handoff-status'), receipt = byId('receipt');
  const context = new URLSearchParams(location.search);
  const origin = Object.hasOwn(initial, context.get('station')) ? context.get('station') : null;
  const drafts = new Map();
  let pending = null;
  if (origin) {
    work.value = origin;
    const back = byId('station-return');
    const target = new URL(back.href);
    target.hash = '';
    for (const param of ['station', 'q', 'route', 'y', 'listY']) {
      if (context.has(param)) target.searchParams.set(param, context.get(param));
    }
    target.searchParams.set('return', '1');
    back.href = target;
    back.textContent = `Return to station brief · ${origin}`;
    back.hidden = false;
    byId('station-find').closest('p').hidden = true;
  }

  function ledger() {
    const saved = sessionStorage.getItem(key);
    return saved === null ? structuredClone(initial) : JSON.parse(saved);
  }
  function store(records) { sessionStorage.setItem(key, JSON.stringify(records)); }
  function verified(record) {
    return record?.transfer && record.owner === record.transfer.after && record.revision === record.transfer.revision;
  }
  function render(records) {
    for (const row of rows) {
      const record = records[row.dataset.work];
      row.cells[1].textContent = record.owner;
      row.cells[2].textContent = record.revision;
    }
    const id = work.value, record = records[id];
    editor.hidden = Boolean(record.transfer);
    const hasReceipt = verified(record);
    receipt.hidden = !hasReceipt;
    byId('receipt-body').textContent = hasReceipt ?
      `${id} · revision ${record.revision} · ${record.transfer.before} → ${record.owner}` : '';
  }
  function invalidate(message) {
    if (review.contains(document.activeElement)) byId('start').focus();
    pending = null;
    review.hidden = true;
    byId('transfer-diff').textContent = '';
    status.textContent = message;
  }
  function attempt(action) {
    try { action(ledger()); }
    catch {
      invalidate('The local ledger could not be read or saved. No transfer was verified. Try again in this tab.');
    }
  }

  work.onchange = () => attempt(records => {
    const id = work.value;
    incoming.value = drafts.get(id) || '';
    incoming.removeAttribute('aria-invalid');
    invalidate(verified(records[id]) ? 'This work item already has a verified transfer.' : 'Work item selected.');
    render(records);
  });
  incoming.oninput = () => {
    drafts.set(work.value, incoming.value);
    incoming.removeAttribute('aria-invalid');
    if (pending) invalidate('Incoming owner changed. Review again before permitting.');
  };
  editor.onsubmit = event => {
    event.preventDefault();
    attempt(records => {
      const id = work.value, record = records[id], after = incoming.value.trim();
      if (record.transfer) {
        invalidate('A transfer is already recorded for this work item.');
        render(records);
        (receipt.hidden ? work : byId('receipt-heading')).focus();
        return;
      }
      if (!after || after.length > 64 || after === record.owner) {
        invalidate('Enter a different shift owner, up to 64 characters. Your input is retained.');
        incoming.setAttribute('aria-invalid', 'true');
        incoming.focus();
        return;
      }
      incoming.removeAttribute('aria-invalid');
      pending = {id, before: record.owner, revision: record.revision, after};
      byId('transfer-diff').textContent = `${id} · revision ${record.revision} · ${record.owner} → ${after}`;
      status.textContent = 'Review ready. No owner change has been recorded.';
      review.hidden = false;
      byId('permit').focus();
    });
  };
  byId('deny').onclick = () => invalidate('Transfer denied. The assignment is unchanged. You can review the retained input again.');
  byId('desk-edit').onclick = () => attempt(records => {
    const record = records[work.value];
    if (record.transfer) return;
    record.revision += 1;
    store(records);
    render(ledger());
    status.textContent = `Desk check recorded at revision ${record.revision}. The owner is unchanged.`;
  });
  byId('permit').onclick = () => attempt(records => {
    const change = pending;
    if (!change) return;
    const {id, before, after, revision} = change;
    const current = records[id];
    if (current.transfer || id !== work.value || after !== incoming.value.trim() ||
        current.owner !== before || current.revision !== revision) {
      invalidate('This review is out of date. Review the current revision and retry; your input is retained.');
      render(records);
      if (editor.hidden) (receipt.hidden ? work : byId('receipt-heading')).focus();
      return;
    }
    records[id] = {owner: after, revision: revision + 1, transfer: {before, after, revision: revision + 1}};
    store(records);
    const readback = ledger(), committed = readback[id];
    const confirmed = verified(committed) && committed.owner === after && committed.revision === revision + 1 &&
      committed.transfer.before === before;
    invalidate(confirmed ? `Transferred · ${id}. The ledger confirms ${committed.owner} at revision ${committed.revision}.` :
      'The transfer could not be verified. Review the ledger before retrying.');
    render(readback);
    if (confirmed) byId('receipt-heading').focus();
    else if (editor.hidden) work.focus();
  });
  attempt(records => {
    render(records);
    byId('workbench').hidden = false;
  });
})();
