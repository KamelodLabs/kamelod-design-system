(() => {
  const rows = [...document.querySelectorAll('[data-project]')];
  const records = new Map(rows.map(row => [row.dataset.project, {name: row.textContent.split(' · ')[0], state: 'Active', revision: 1}]));
  const scope = document.getElementById('archive-scope');
  const description = document.getElementById('scope-review');
  const status = document.getElementById('approval-status');
  const controls = Object.fromEntries([...document.querySelectorAll('[data-step]')].map(el => [el.dataset.step, el]));
  let proposal, approval, execution;

  function render(message, enabled, focus) {
    for (const row of rows) {
      const {name, state} = records.get(row.dataset.project);
      row.textContent = `${name} · ${state}`;
    }
    scope.disabled = Boolean(execution);
    status.textContent = message;
    for (const [step, button] of Object.entries(controls)) button.disabled = !enabled.includes(step);
    if (focus) controls[focus].focus();
  }
  const read = () => structuredClone(records);
  const matches = snapshot => [...snapshot].every(([id, record]) => {
    const current = records.get(id);
    return current?.revision === record.revision && current.state === record.state;
  });
  function propose(focus) {
    approval = null;
    const before = read();
    const ids = [...before.keys()].filter(id => (scope.value === 'all' || id === 'north-pier') && before.get(id).state === 'Active');
    proposal = {scope: scope.value, ids, before};
    description.textContent = ids.length ? `${ids.map(id => before.get(id).name).join(', ')}: Active → Archived.` : 'No eligible active projects in this scope.';
    render('Proposed. No records changed.', ids.length ? ['approve', 'decline'] : ['restart'], focus && ids.length ? 'approve' : null);
  }
  function requireReview(message, focus) {
    proposal = approval = null;
    description.textContent = 'Review the selected scope to prepare a new proposal.';
    render(message, ['restart'], focus);
  }
  function current(snapshot) {
    return snapshot && snapshot === proposal && snapshot.scope === scope.value && matches(snapshot.before);
  }
  scope.onchange = () => { if (!execution) requireReview('Scope changed. Previous approval does not apply.'); };
  controls.restart.onclick = () => { if (!execution) propose(true); };
  controls.approve.onclick = () => {
    if (execution || !current(proposal) || !proposal.ids.length) return;
    approval = proposal;
    render('Approved. No records changed. Execute to apply this scope.', ['execute', 'decline'], 'execute');
  };
  controls.decline.onclick = () => {
    if (!execution) requireReview('Declined. No records changed.', 'restart');
  };
  controls.execute.onclick = () => {
    if (execution) return;
    if (!current(approval)) return requireReview('Approval is out of date. Review the current scope.', 'restart');
    const {before, ids} = approval;
    const expected = structuredClone(before);
    for (const id of ids) {
      const record = before.get(id);
      expected.set(id, {...record, state: 'Archived', revision: record.revision + 1});
      const current = records.get(id);
      records.set(id, {...current, state: 'Archived', revision: current.revision + 1});
    }
    execution = {before, ids, expected};
    approval = proposal = null;
    render(`Executed. ${ids.length} archived locally; verification pending.`, ['verify', 'restore'], 'verify');
  };
  controls.verify.onclick = () => {
    if (!execution) return;
    const verified = matches(execution.expected);
    render(verified ? `Verified. ${execution.ids.length} expected archive records match the readback; other records are unchanged.` :
      'Readback did not match the approved changes. No verification was recorded.', verified ? ['restore'] : ['verify', 'restore'], 'restore');
  };
  controls.restore.onclick = () => {
    if (!execution) return;
    if (!matches(execution.expected)) {
      render('Cannot safely restore because the records have changed. Reload the local fixture to start over.', ['verify', 'restore'], 'verify');
      return;
    }
    for (const id of execution.ids) {
      records.set(id, {...execution.before.get(id), revision: records.get(id).revision + 1});
    }
    execution = null;
    requireReview('Restored. The archived projects are active again. Review a new proposal to continue.', 'restart');
  };
  document.getElementById('archive-controls').hidden = false;
  propose(false);
})();
