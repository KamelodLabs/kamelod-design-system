(() => {
  const byId = id => document.getElementById(id);
  const period = byId('desk-period'), dialog = byId('desk-followup');
  const exceptions = byId('desk-exceptions'), log = byId('desk-task-log');
  const records = [...byId('desk-evidence').tBodies[0].rows];
  const queue = new Map();
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let active;
  const text = (id, value) => { byId(id).textContent = value; };
  const node = (tag, label) => Object.assign(document.createElement(tag), { textContent: label });
  function flash(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }

  function draw() {
    const visible = records.filter(row => row.dataset.shift === period.value);
    const missing = visible.filter(row => row.dataset.reading === '');
    records.forEach(row => { row.hidden = !visible.includes(row); });
    text('desk-readings', `${visible.length - missing.length} of ${visible.length}`);
    flash(byId('desk-readings'));
    exceptions.replaceChildren(...(missing.length ? missing.map(row => {
      const item = node('li', '');
      item.classList.add('kdl-receipt-in');
      const station = row.cells[0].textContent;
      const trigger = node('button', `Inspect ${station}`);
      trigger.type = 'button';
      trigger.setAttribute('aria-haspopup', 'dialog');
      const label = node('small', queue.has(row.dataset.exception) ? 'Reading still missing · Request queued' : 'Reading missing');
      trigger.addEventListener('click', () => {
        active = { row, station, label };
        text('desk-task-title', `${station} · missing reading`);
        text('desk-task-evidence', `${row.cells[1].textContent} · ${row.cells[2].textContent}`);
        text('desk-task-owner', row.dataset.owner);
        text('desk-task-record', queue.has(row.dataset.exception) ? 'Read queued request' : 'Queue log request');
        dialog.showModal();
      });
      item.append(trigger, label);
      return item;
    }) : [node('li', 'No missing morning readings.')]));
  }

  period.addEventListener('change', () => {
    active = undefined;
    if (dialog.open) dialog.close('cancel');
    draw();
  });
  dialog.addEventListener('cancel', () => { active = undefined; });
  dialog.querySelector('form').addEventListener('submit', event => {
    const selection = active;
    active = undefined;
    if (!selection || event.submitter?.value !== 'record') return;
    const { row, station, label } = selection;
    if (row.hidden || row.dataset.reading !== '') return;
    const key = row.dataset.exception;
    if (!queue.has(key)) queue.set(key, { id: `RL-${queue.size + 1}`, station, owner: row.dataset.owner });
    const entry = queue.get(key);
    log.replaceChildren(...Array.from(queue.values(), task => {
      const item = node('li', `${task.id} · ${task.station} · ${task.owner}`);
      item.classList.add('kdl-receipt-in');
      return item;
    }));
    byId('desk-task-empty').hidden = true;
    label.textContent = 'Reading still missing · Request queued';
    text('desk-task-status', `${entry.id}: ${entry.station} log request recorded locally. Reading still missing.`);
    flash(byId('desk-task-status'));
  });
  ['desk-period-control', 'desk-exception-panel', 'desk-task-panel'].forEach(id => { byId(id).hidden = false; });
  draw();
})();
