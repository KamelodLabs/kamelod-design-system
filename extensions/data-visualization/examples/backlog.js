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
    const window = rows.slice(-Number(control.value));
    rows.forEach(row => row.hidden = !window.includes(row));
    plot.replaceChildren();
    let segment = [], missing = 0, cleared;
    function closeArea() {
      if (!segment.length) return;
      const first = segment[0][0], last = segment.at(-1)[0];
      mark('polygon', {points: `${first},115 ${segment.join(' ')} ${last},115`, fill: 'currentColor', 'fill-opacity': .16});
      mark('polyline', {points: segment.join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2});
      segment.forEach(([cx, cy]) => mark('circle', {cx, cy, r: 4, fill: 'currentColor'}));
      segment = [];
    }
    window.forEach((row, i) => {
      const x = 44 + 342 * i / (window.length - 1), time = row.cells[0].textContent;
      mark('text', {x, y: 139, 'text-anchor': 'middle', fill: 'currentColor'}, time);
      const value = Number(row.cells[1].textContent);
      if (!Number.isFinite(value)) { missing++; closeArea(); return; }
      segment.push([x, 115 - value * 10]);
      if (value === 0) cleared = time;
    });
    closeArea();
    document.querySelector('#backlog-summary').textContent = `${window.length - missing} readings; ${missing} missing. ${cleared ? `Backlog cleared at ${cleared}.` : 'No recorded zero.'}`;
  }
  control.addEventListener('change', draw);
  draw();
})();
