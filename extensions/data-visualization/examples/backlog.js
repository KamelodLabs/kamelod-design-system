(() => {
  const rows = [...document.querySelectorAll('#backlog tbody tr')];
  const control = document.querySelector('#window-size');
  const plot = document.querySelector('#observations');
  function mark(name, attributes, text = '') {
    const node = document.createElementNS(plot.namespaceURI, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    node.textContent = text;
    plot.append(node);
  }
  function draw() {
    const [start, end] = control.value.split(':').map(Number);
    const selected = rows.slice(start, end);
    rows.forEach(row => row.hidden = !selected.includes(row));
    plot.replaceChildren();
    let observed = 0, blank = 0, missing = 0;
    const zeros = [];
    selected.forEach((row, i) => {
      const x = selected.length > 1 ? 44 + 342 * i / (selected.length - 1) : 215;
      const time = row.cells[0].textContent;
      mark('text', {x, y: 139, 'text-anchor': 'middle', fill: 'currentColor'}, time);
      const reading = row.cells[1].textContent.trim();
      if (!reading || reading === 'Blank entry') { blank++; return; }
      const value = Number(reading);
      if (!Number.isFinite(value)) { missing++; return; }
      observed++;
      if (value === 0) zeros.push(time);
      mark('circle', {cx: x, cy: 115 - value * 10, r: 5, fill: 'currentColor'});
    });
    document.querySelector('#backlog-summary').textContent =
      `${observed} recorded · ${blank} blank · ${missing} missing. ` +
      (zeros.length ? `Zero pending at ${zeros.join(', ')}.` : observed ? 'No recorded zero.' : 'No numeric observations in this window.');
  }
  control.addEventListener('change', draw);
  draw();
  document.querySelector('#backlog-window').hidden = false;
  document.querySelector('#backlog-plot').removeAttribute('hidden');
})();
