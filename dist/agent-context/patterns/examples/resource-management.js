(() => {
  const fixture = document.getElementById('kp-007');
  const find = selector => fixture.querySelector(selector);
  const all = selector => [...fixture.querySelectorAll(selector)];
  const filter = find('#brief-filter');
  const shortlist = find('#brief-shortlist');
  const status = find('#brief-action-status');
  const scopes = new Set([...filter.options].map(option => option.value));
  const links = new Map(all('[data-record-link]').map(link => [link.hash, link]));
  const records = new Map(all('[data-record]').map(record => [`#${record.id}`, record]));
  const pinned = new Set();
  const web = ['http:', 'https:'].includes(location.protocol);
  let activeHash;
  let renderedUrl;
  let renderedScope;

  function state() {
    return history.state?.collection ?? {};
  }

  function route(hash, scope, position, replace = false) {
    const url = new URL(location.href);
    url.hash = hash;
    if (web) {
      if (scope === 'all') url.searchParams.delete('collection');
      else url.searchParams.set('collection', scope);
    }
    history[replace ? 'replaceState' : 'pushState']({ ...history.state, collection: { scope, position } }, '', url);
  }

  function render() {
    const query = new URL(location.href).searchParams.get('collection');
    const scope = web ? query : state().scope;
    filter.value = scopes.has(scope) ? scope : 'all';
    activeHash = records.has(location.hash) ? location.hash : '';
    let count = 0;
    for (const [hash, link] of links) {
      const row = link.closest('[data-scope]');
      row.hidden = filter.value !== 'all' && row.dataset.scope !== filter.value;
      if (!row.hidden) count++;
      if (hash === activeHash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
      link.querySelector('[data-selected]').hidden = hash !== activeHash;
      records.get(hash).hidden = hash !== activeHash;
    }
    find('#brief-count').textContent = `${count} of ${links.size} briefs`;
    find('#brief-prompt').hidden = Boolean(activeHash);
    find('#brief-outside-filter').hidden = !activeHash || visible(links.get(activeHash));
    renderedUrl = location.href;
    renderedScope = filter.value;
  }

  function visible(link) {
    return link && !link.closest('[data-scope]').hidden;
  }

  function showDetail() {
    records.get(activeHash)?.querySelector('h3').focus();
  }

  function restore(position, link) {
    if (visible(link)) {
      link.focus({ preventScroll: true });
      if (position?.link === link.id) {
        window.scrollBy({ top: link.getBoundingClientRect().top - position.offset, behavior: 'instant' });
      }
      const rect = link.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > innerHeight) link.scrollIntoView({ block: 'nearest' });
    } else filter.focus();
  }

  function unmodified(event) {
    return event.button === 0 && !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
  }

  for (const [hash, link] of links) {
    link.addEventListener('click', event => {
      if (!unmodified(event)) return;
      event.preventDefault();
      if (hash !== activeHash) {
        const position = { link: link.id, offset: link.getBoundingClientRect().top };
        if (!activeHash) route(location.hash, filter.value, position, true);
        route(hash, filter.value, position);
        render();
      }
      showDetail();
    });
    const record = records.get(hash);
    const title = record.querySelector('h3').textContent;
    const button = record.querySelector('[data-shortlist]');
    button.addEventListener('click', () => {
      const add = !pinned.has(hash);
      if (add) pinned.add(hash);
      else pinned.delete(hash);
      button.setAttribute('aria-pressed', String(pinned.has(hash)));
      button.textContent = `${pinned.has(hash) ? 'Unpin' : 'Pin'} ${title} ${pinned.has(hash) ? 'from' : 'to'} shortlist`;
      shortlist.replaceChildren(...Array.from(pinned, id => {
        const item = document.createElement('li');
        item.textContent = records.get(id).querySelector('h3').textContent;
        item.classList.add('kdl-receipt-in');
        return item;
      }));
      find('#brief-shortlist-empty').hidden = Boolean(shortlist.children.length);
      status.textContent = `${title} ${add ? 'pinned to' : 'removed from'} the local shortlist.`;
    });
    record.querySelector('[data-return]').addEventListener('click', event => {
      if (!unmodified(event)) return;
      event.preventDefault();
      const position = state().position;
      route('#kp-007', filter.value, position ?? { link: link.id });
      render();
      restore(position, link);
    });
  }

  filter.addEventListener('change', () => {
    route(activeHash || '#kp-007', filter.value, undefined, true);
    render();
  });

  function navigate() {
    if (renderedUrl === location.href && renderedScope === (state().scope ?? filter.value)) return;
    const previous = activeHash;
    const hadDetailFocus = records.get(previous)?.contains(document.activeElement);
    render();
    const destination = renderedUrl;
    const position = state().position;
    const shouldReturn = previous && (hadDetailFocus || ['', '#kp-007'].includes(location.hash));
    // Wait for the browser's own fragment scroll and focus restoration to settle.
    requestAnimationFrame(() => {
      if (location.href !== destination) return;
      if (activeHash) showDetail();
      else if (shouldReturn) restore(position, links.get(previous));
    });
  }
  addEventListener('popstate', navigate);
  addEventListener('hashchange', navigate);
  all('[data-enhance], [data-shortlist]').forEach(element => { element.hidden = false; });
  render();
  if (activeHash) {
    const initialHash = activeHash;
    addEventListener('load', () => requestAnimationFrame(() => {
      if (location.hash === initialHash && !fixture.contains(document.activeElement)) showDetail();
    }), { once: true });
  }
})();
