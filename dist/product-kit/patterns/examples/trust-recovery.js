(() => {
  const byId = id => document.getElementById(id);
  const saved = byId('saved-draft'), field = byId('draft-title'), form = byId('draft-edit');
  const status = byId('archive-status'), feedback = byId('draft-feedback');
  const review = byId('archive-review'), prepare = byId('prepare-archive'), restore = byId('restore-draft');
  const allow = byId('allow-title'), preview = byId('reviewer-preview');
  const consentStatus = byId('consent-status'), access = byId('reviewer-access-result');
  const read = byId('read-reviewer-title');
  const consentKey = `kdl.kp-012.saved-title.v1:${location.pathname}`;
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let activeConsent = false;
  let draft = {title: saved.textContent, location: 'Working collection'};
  let snapshot = null;

  function flash(node) {
    if (!node || quiet.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }

  function readChoice() {
    try { return sessionStorage.getItem(consentKey); }
    catch { return null; }
  }

  function recordChoice(choice) {
    try {
      sessionStorage.setItem(consentKey, choice);
      return sessionStorage.getItem(consentKey) === choice;
    } catch { return false; }
  }

  function mayRead() {
    if (activeConsent && readChoice() !== 'allow-saved-title') {
      activeConsent = false;
      allow.checked = false;
      consentStatus.textContent = 'Consent could not be verified. Reviewer access is off.';
    }
    return activeConsent && draft.location === 'Working collection';
  }

  function render() {
    const archived = draft.location === 'Archive';
    saved.textContent = draft.title;
    byId('draft-location').textContent = draft.location;
    flash(saved);
    flash(byId('draft-location'));
    restore.hidden = !archived;
    prepare.hidden = archived;
    for (const control of form.elements) control.disabled = archived;
    const permitted = mayRead();
    access.textContent = '';
    preview.textContent = archived ? 'Reviewer preview: No working draft.' : permitted ?
      `Reviewer preview: ${draft.title} (saved title only).` : 'Reviewer preview: Private.';
    flash(preview);
  }
  function endReview(message, focus) {
    snapshot = null;
    byId('archive-diff').textContent = '';
    if (focus) focus.focus();
    review.hidden = true;
    status.textContent = message;
    flash(status);
  }
  function invalidate() {
    if (snapshot) endReview('Draft changed. Review it again before archiving.', review.contains(document.activeElement) ? prepare : null);
  }
  prepare.onclick = () => {
    if (draft.location !== 'Working collection') return;
    if (field.value.trim() !== draft.title) {
      status.textContent = 'Save or restore the edited title before reviewing.';
      field.focus();
      return;
    }
    snapshot = {draft, title: field.value, after: 'Archive'};
    byId('archive-diff').textContent = `“${draft.title}”: ${draft.location} → ${snapshot.after}`;
    status.textContent = 'Review ready. The draft has not moved.';
    review.hidden = false;
    byId('confirm-archive').focus();
  };
  byId('confirm-archive').onclick = () => {
    if (!snapshot || draft !== snapshot.draft || field.value !== snapshot.title) {
      endReview('Review is out of date. The draft has not moved.', prepare);
      return;
    }
    draft = {...draft, location: snapshot.after};
    render();
    endReview('Draft archived. Restore it to return it to the working collection.', restore);
    feedback.textContent = 'Restore the archived draft to edit its title.';
  };
  byId('cancel-archive').onclick = () => endReview('Review canceled. The draft has not moved.', prepare);
  restore.onclick = () => {
    if (draft.location !== 'Archive') return;
    draft = {...draft, location: 'Working collection'};
    prepare.hidden = false;
    prepare.focus();
    render();
    status.textContent = 'Draft restored to the working collection.';
    feedback.textContent = '';
  };
  field.oninput = () => {
    field.removeAttribute('aria-invalid');
    feedback.textContent = 'Edits are not saved.';
    invalidate();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (draft.location !== 'Working collection') return;
    const title = field.value.trim();
    if (title.length < 3 || title.length > 64) {
      field.setAttribute('aria-invalid', 'true');
      feedback.textContent = 'Use 3 to 64 characters and check again. Your edit is still here.';
      flash(feedback);
      field.focus();
      return;
    }
    invalidate();
    field.removeAttribute('aria-invalid');
    draft = {...draft, title};
    field.value = title;
    render();
    feedback.textContent = `Title checked and saved: “${draft.title}”.`;
    flash(feedback);
  };
  byId('restore-title').onclick = () => {
    invalidate();
    field.value = draft.title;
    field.removeAttribute('aria-invalid');
    feedback.textContent = 'Last saved title restored. No archive action was taken.';
    field.focus();
  };
  allow.onchange = () => {
    const requested = allow.checked;
    activeConsent = false;
    const recorded = recordChoice(requested ? 'allow-saved-title' : 'deny');
    if (requested) {
      activeConsent = recorded;
      consentStatus.textContent = recorded ? 'Consent recorded for the saved title on this page.' :
        'Consent could not be recorded. Reviewer access is off.';
    } else {
      consentStatus.textContent = recorded ? 'Consent revoked and recorded. Reviewer access is off.' :
        'Access is off. Revocation could not be recorded; reload still starts private.';
    }
    allow.checked = activeConsent;
    render();
    flash(consentStatus);
  };
  read.onclick = () => {
    render();
    const permitted = mayRead();
    access.textContent = permitted ? `Reviewer readback: ${draft.title} (saved title only).` :
      draft.location === 'Archive' ? 'Access denied: no working draft.' : 'Access denied: no active consent.';
    if (permitted) consentStatus.textContent = access.textContent;
    flash(access);
  };
  addEventListener('storage', event => {
    if (event.key === consentKey || event.key === null) render();
  });
  const priorChoice = readChoice();
  allow.checked = false;
  consentStatus.textContent = priorChoice === 'allow-saved-title' ? 'Previous choice: allow. Access is off until you reapply it on this page.' :
    priorChoice === 'deny' ? 'Previous choice: denied. Reviewer access is off.' : 'Reviewer access is off by default.';
  for (const id of ['archive-actions', 'draft-edit', 'consent-control', 'read-reviewer-title']) byId(id).hidden = false;
  render();
})();
