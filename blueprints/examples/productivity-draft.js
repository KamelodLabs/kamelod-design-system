(() => {
  const byId = id => document.getElementById(id);
  const title = byId('workshop-title');
  const saved = byId('workshop-saved');
  const status = byId('workshop-status');
  const history = byId('workshop-history');
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let revision = 1;
  function flash(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }
  title.addEventListener('input', () => {
    status.textContent = title.value.trim() === saved.textContent ? 'Matches saved draft.' : 'Changes have not been saved.';
    flash(status);
  });
  byId('workshop-draft').addEventListener('submit', event => {
    event.preventDefault();
    const next = title.value.trim();
    if (!next) {
      status.textContent = 'Enter a title with visible text.';
      title.focus();
    } else if (next !== saved.textContent) {
      saved.textContent = next;
      byId('workshop-version').textContent = ++revision;
      const item = document.createElement('li');
      item.textContent = `Revision ${revision} · ${next}`;
      item.classList.add('kdl-receipt-in');
      history.append(item);
      status.textContent = `Revision ${revision} saved in this example.`;
      flash(saved);
      flash(byId('workshop-version'));
      flash(status);
    } else status.textContent = 'No changes to save.';
  });
})();
