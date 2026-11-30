(() => {
  const byId = id => document.getElementById(id);
  const create = byId('create'), edit = byId('edit');
  const title = byId('title-input'), revision = byId('revision');
  const review = byId('check-result');
  const submit = byId('submit-proposal'), reviewTitle = byId('proposal-review');
  const receipt = byId('proposal-receipt'), queue = byId('proposal-queue');
  const submissions = new Map();
  let saved = '', previous = '';
  let version = 0, editBase = 0, checked;
  const cancelCreate = byId('cancel-create'), deskRevise = byId('desk-revise');
  const conflict = byId('edit-conflict'), reviewLatest = byId('review-latest');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');
  function flash(node) {
    if (!node || reduce.matches || forced.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }
  function animateReceipt(node) {
    if (!node || reduce.matches || forced.matches) return;
    node.classList.remove('kdl-receipt-in');
    void node.offsetWidth;
    node.classList.add('kdl-receipt-in');
  }
  function warnOnExit(event) {
    event.preventDefault();
    event.returnValue = true;
  }
  function syncGuard() {
    if (saved && (revision.value !== saved || editBase !== version)) window.addEventListener('beforeunload', warnOnExit);
    else window.removeEventListener('beforeunload', warnOnExit);
  }

  function valid(field, result) {
    if (field.value.trim().length >= 3 && field.value.trim().length <= 80) return true;
    field.setAttribute('aria-invalid', 'true');
    result.textContent = 'Use 3 to 80 characters for the workshop title. Your input is still here.';
    field.focus();
    return false;
  }
  function persist(value) {
    if (saved !== value.trim()) {
      previous = saved;
      version++;
    }
    saved = value.trim();
    byId('saved').textContent = saved;
    review.textContent = '';
    invalidateReview();
    byId('previous-title').textContent = previous || 'No previous title';
  }
  function save(value) {
    persist(value);
    editBase = version;
    revision.value = saved;
    revision.removeAttribute('aria-invalid');
    conflict.hidden = true;
    syncGuard();
  }
  function showConflict(message, moveFocus = false) {
    byId('conflict-saved').textContent = `Revision ${version} · ${saved}`;
    byId('conflict-draft').textContent = revision.value || 'No title entered';
    reviewLatest.disabled = editBase === version;
    conflict.hidden = false;
    byId('edit-result').textContent = message;
    if (moveFocus) byId('conflict-heading').focus();
  }
  function invalidateReview() {
    checked = undefined;
    submit.disabled = true;
    reviewTitle.textContent = 'Check a saved revision to continue.';
    receipt.textContent = '';
    receipt.classList.remove('kdl-receipt-in');
  }
  create.querySelector('button').disabled = false;
  cancelCreate.hidden = false;
  cancelCreate.addEventListener('click', () => {
    if (saved) return;
    create.reset();
    title.removeAttribute('aria-invalid');
    byId('create-result').textContent = 'Creation canceled. No draft created.';
    title.focus();
    cancelCreate.disabled = true;
  });
  create.addEventListener('submit', event => {
    event.preventDefault();
    if (saved || !valid(title, byId('create-result'))) return;
    save(title.value);
    title.disabled = create.querySelector('button').disabled = true;
    cancelCreate.disabled = true;
    deskRevise.disabled = false;
    byId('desk-revision-control').hidden = false;
    for (const control of edit.elements) control.disabled = false;
    byId('check').disabled = false;
    byId('create-result').textContent = 'Draft created on this page.';
    byId('edit-result').textContent = 'Ready to edit.';
    revision.focus();
    // A successful creation hands focus to Edit; put feedback at that destination.
    flash(byId('edit-result'));
  });
  title.addEventListener('input', () => {
    cancelCreate.disabled = !title.value;
    title.removeAttribute('aria-invalid');
    byId('create-result').textContent = '';
  });
  revision.addEventListener('input', () => {
    syncGuard();
    invalidateReview();
    revision.removeAttribute('aria-invalid');
    if (!conflict.hidden) byId('conflict-draft').textContent = revision.value || 'No title entered';
    byId('edit-result').textContent = editBase !== version ? 'Your editor is based on an earlier revision.' :
      revision.value === saved ? 'No changes.' : 'Unsaved revision.';
    if (review.textContent) review.textContent = 'Title edited. Check again after saving or restoring.';
  });
  edit.addEventListener('submit', event => {
    event.preventDefault();
    if (!saved) return;
    if (editBase !== version) {
      showConflict('The desk saved a newer revision. Your draft was kept and nothing was overwritten.', true);
      return;
    }
    if (!valid(revision, byId('edit-result'))) return;
    save(revision.value);
    byId('edit-result').textContent = 'Revision saved on this page.';
    flash(byId('edit-result'));
  });
  byId('restore').addEventListener('click', () => {
    save(saved);
    byId('edit-result').textContent = 'Saved title restored.';
    revision.focus();
  });
  deskRevise.addEventListener('click', () => {
    if (!saved) return;
    const next = version + 1;
    const update = `Desk schedule · revision ${next}`;
    // Even if the user chose the example title, the desk has saved a distinct revision.
    persist(saved === update ? `${update} (updated)` : update);
    syncGuard();
    showConflict('The desk saved a new revision. Your draft is still in the editor.');
  });
  reviewLatest.addEventListener('click', () => {
    if (conflict.hidden || editBase === version) return;
    editBase = version;
    syncGuard();
    revision.focus();
    reviewLatest.disabled = true;
    byId('edit-result').textContent = `Reviewed revision ${version}. Save your draft explicitly to replace it.`;
  });
  byId('check').addEventListener('click', () => {
    if (editBase !== version) {
      showConflict('Review or restore the latest revision before checking your proposal.', true);
    } else if (revision.value !== saved) {
      review.textContent = 'Save or restore the revision before checking.';
      revision.focus();
    } else if (valid(revision, byId('edit-result'))) {
      checked = { version, title: saved };
      review.textContent = `Local check passed for “${saved}”: the saved title meets the length requirement. It has not been submitted by this check.`;
      flash(review);
      reviewTitle.textContent = `Ready for local review: revision ${version}, “${saved}”.`;
      submit.disabled = false;
      submit.focus();
    }
  });
  byId('proposal-submit').addEventListener('submit', event => {
    event.preventDefault();
    if (!checked || checked.version !== version || editBase !== version || checked.title !== saved || revision.value !== saved) {
      invalidateReview();
      receipt.textContent = 'Nothing submitted. Save and check the current revision first.';
      return;
    }
    if (!submissions.has(version)) {
      const id = `WP-${String(submissions.size + 1).padStart(2, '0')}`;
      submissions.set(version, { id, version, title: checked.title });
    }
    const entry = submissions.get(version);
    if (!entry || entry.title !== saved) {
      receipt.textContent = 'Could not verify the local queue. Your saved draft is still available.';
      return;
    }
    queue.replaceChildren(...Array.from(submissions.values(), proposal => {
      const item = document.createElement('li');
      item.textContent = `${proposal.id} · Revision ${proposal.version} · ${proposal.title}`;
      item.classList.add('kdl-receipt-in');
      return item;
    }));
    byId('proposal-queue-empty').hidden = true;
    receipt.textContent = `Verified in the local review queue: ${entry.id} · Revision ${entry.version} · ${entry.title}.`;
    receipt.focus();
    animateReceipt(receipt);
  });
  byId('proposal-intake').hidden = false;
})();
