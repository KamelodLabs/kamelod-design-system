(() => {
  const byId = id => document.getElementById(id);
  const create = byId('create'), edit = byId('edit');
  const title = byId('title-input'), revision = byId('revision');
  const review = byId('check-result');
  let saved = '';
  function warnOnExit(event) {
    event.preventDefault();
    event.returnValue = true;
  }
  function syncGuard() {
    if (saved && revision.value !== saved) window.addEventListener('beforeunload', warnOnExit);
    else window.removeEventListener('beforeunload', warnOnExit);
  }

  function valid(field, result) {
    if (field.value.trim()) return true;
    field.setAttribute('aria-invalid', 'true');
    result.textContent = 'Enter a workshop title before continuing.';
    field.focus();
    return false;
  }
  function save(value) {
    saved = value.trim();
    byId('saved').textContent = revision.value = saved;
    syncGuard();
    revision.removeAttribute('aria-invalid');
    review.textContent = '';
  }
  create.querySelector('button').disabled = false;
  create.addEventListener('submit', event => {
    event.preventDefault();
    if (saved || !valid(title, byId('create-result'))) return;
    save(title.value);
    title.disabled = create.querySelector('button').disabled = true;
    for (const control of edit.elements) control.disabled = false;
    byId('check').disabled = false;
    byId('create-result').textContent = 'Draft created on this page.';
    byId('edit-result').textContent = 'Ready to edit.';
    revision.focus();
  });
  title.addEventListener('input', () => {
    title.removeAttribute('aria-invalid');
    byId('create-result').textContent = '';
  });
  revision.addEventListener('input', () => {
    syncGuard();
    revision.removeAttribute('aria-invalid');
    byId('edit-result').textContent = revision.value === saved ? 'No changes.' : 'Unsaved revision.';
    review.textContent = '';
  });
  edit.addEventListener('submit', event => {
    event.preventDefault();
    if (!valid(revision, byId('edit-result'))) return;
    save(revision.value);
    byId('edit-result').textContent = 'Revision saved on this page.';
  });
  byId('restore').addEventListener('click', () => {
    save(saved);
    byId('edit-result').textContent = 'Saved title restored.';
    revision.focus();
  });
  byId('check').addEventListener('click', () => {
    if (revision.value !== saved) {
      review.textContent = 'Save or restore the revision before checking.';
      revision.focus();
    } else review.textContent = `Local check complete for “${saved}”. Nothing was sent.`;
  });
})();
