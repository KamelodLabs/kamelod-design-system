(() => {
  const root = document.documentElement;
  const q = (selector, scope = document) => scope.querySelector(selector);
  const qa = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const appearance = q('#appearance');
  const density = q('#density');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');

  function theme() {
    root.dataset.theme = appearance?.value === 'system'
      ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : (appearance?.value || 'light');
    root.dataset.density = density?.value || 'standard';
  }
  appearance?.addEventListener('change', theme);
  density?.addEventListener('change', theme);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  theme();

  function flash(node) {
    if (!node || reduce.matches || forced.matches) return;
    node.classList.remove('kdl-value-change');
    void node.offsetWidth;
    node.classList.add('kdl-value-change');
    node.addEventListener('animationend', () => node.classList.remove('kdl-value-change'), { once: true });
  }

  // Dialogs open from their real trigger; native focus management stays intact.
  qa('[data-open]').forEach(button => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.open);
      if (!dialog || dialog.open) return;
      dialog.returnValue = '';
      dialog.showModal();
    });
  });

  // Pagination changes a local view with real pressed/current state.
  qa('[data-page]').forEach(button => {
    button.addEventListener('click', () => {
      qa('[data-page]').forEach(other => other.removeAttribute('aria-current'));
      button.setAttribute('aria-current', 'page');
      q('[data-page-output]', button.closest('.sample')).textContent =
        button.dataset.page === '1' ? 'Page 1: Atlas' : 'Page 2: Origin';
    });
  });

  // Bench pagination swaps local panels with real current state.
  qa('[data-bench-page]').forEach(button => {
    button.addEventListener('click', () => {
      const scope = button.closest('.bench');
      qa('[data-bench-page]', scope).forEach(other => other.removeAttribute('aria-current'));
      button.setAttribute('aria-current', 'page');
      qa('[data-bench-page-panel]', scope).forEach(panel => {
        panel.hidden = panel.id !== button.dataset.benchPage;
      });
    });
  });

  // Tabs: selection, roving tabindex and panel visibility are immediate.
  qa('[data-tabs]').forEach(group => {
    const tabs = qa('[role=tab]', group);
    function activate(index, moveFocus = true) {
      tabs.forEach((tab, position) => {
        tab.setAttribute('aria-selected', String(position === index));
        tab.tabIndex = position === index ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = position !== index;
      });
      if (moveFocus) tabs[index].focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index, false));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next !== undefined) { event.preventDefault(); activate(next); }
      });
    });
  });

  // Fit the authored panel in the visual viewport without moving the invoker.
  function placeAnchored(panel, invoker) {
    const rect = invoker.getBoundingClientRect();
    const view = window.visualViewport;
    const gutter = 8;
    const gap = 6;
    const left = (view?.offsetLeft || 0) + gutter;
    const top = (view?.offsetTop || 0) + gutter;
    const right = left + (view?.width || root.clientWidth) - 2 * gutter;
    const bottom = top + (view?.height || root.clientHeight) - 2 * gutter;
    const width = Math.max(0, right - left);
    panel.style.setProperty('--anchored-width', `${width}px`);
    if (panel.matches('[role=menu]')) panel.style.minInlineSize = `${Math.min(width, Math.max(rect.width, 180))}px`;
    const naturalHeight = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
    const above = Math.max(0, Math.min(bottom, rect.top - gap) - top);
    const below = Math.max(0, bottom - Math.max(top, rect.bottom + gap));
    const before = below < naturalHeight && above > below;
    panel.style.maxBlockSize = `${before ? above : below}px`;
    panel.dataset.side = before ? 'before' : 'after';
    const rtl = getComputedStyle(invoker).direction === 'rtl';
    const x = rtl ? rect.right - panel.offsetWidth : rect.left;
    panel.style.left = `${Math.max(left, Math.min(right - panel.offsetWidth, x))}px`;
    panel.style.top = `${before ? Math.min(bottom, rect.top - gap) - panel.offsetHeight : Math.max(top, rect.bottom + gap)}px`;
  }

  function watchPlacement(place) {
    let frame;
    const schedule = () => {
      if (frame !== undefined) return;
      frame = requestAnimationFrame(() => { frame = undefined; place(); });
    };
    addEventListener('resize', schedule);
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
  }

  // Menus operate and return focus immediately; CSS owns their visual exit.
  qa('[data-menu]').forEach(group => {
    const trigger = q('[aria-haspopup]', group);
    const menu = q('[role=menu]', group);
    if (!trigger || !menu) return;
    const items = qa('[role=menuitem]', menu);
    menu.classList.add('kdl-anchored');
    const place = () => { if (!menu.hidden) placeAnchored(menu, trigger); };
    function focusItem(index) {
      items[index]?.focus({ preventScroll: true });
      items[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    function open(index = 0) {
      menu.hidden = false;
      menu.inert = false;
      trigger.setAttribute('aria-expanded', 'true');
      place();
      focusItem(index);
    }
    function close(focus = true) {
      if (menu.hidden) return;
      if (focus) trigger.focus({ preventScroll: true });
      trigger.setAttribute('aria-expanded', 'false');
      menu.inert = true;
      menu.hidden = true;
    }
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open(event.key === 'ArrowDown' ? 0 : items.length - 1);
      }
    });
    items.forEach(item => {
      item.addEventListener('click', () => {
        const title = q('[data-title]', group);
        const status = q('[data-menu-output]', group);
        if (title && item.textContent.includes('short')) title.textContent = 'Atlas';
        else if (title) title.textContent = 'Atlas · North Pier';
        if (status) status.textContent = `${item.textContent} applied.`;
        flash(title);
        close();
      });
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
      if (event.key === 'Tab') { close(); return; } // Let native Tab continue from the invoker.
      const index = items.indexOf(event.target);
      const next = { Home: 0, End: items.length - 1,
        ArrowDown: (index + 1) % items.length, ArrowUp: (index + items.length - 1) % items.length }[event.key];
      if (Number.isInteger(next)) { event.preventDefault(); focusItem(next); }
    });
    document.addEventListener('pointerdown', event => {
      if (!menu.hidden && !group.contains(event.target)) close(false);
    });
    watchPlacement(place);
  });

  // Native open/dismiss/focus, including Escape and light dismiss. Placement
  // follows the source of this opening; a close button is never an anchor.
  qa('[popover]').forEach(panel => {
    const opens = trigger => trigger?.popoverTargetElement === panel && trigger.popoverTargetAction !== 'hide';
    let invoker;
    let clicked;
    document.addEventListener('click', event => {
      const trigger = event.target.closest('[popovertarget]');
      if (!opens(trigger)) return;
      clicked = trigger;
      requestAnimationFrame(() => { if (clicked === trigger) clicked = undefined; });
    }, true);
    panel.addEventListener('beforetoggle', event => {
      if (event.newState !== 'open') return;
      invoker = opens(event.source) ? event.source : clicked;
      clicked = undefined;
      panel.classList.toggle('kdl-anchored', !!invoker);
      if (!invoker) ['left', 'top', 'max-block-size'].forEach(name => panel.style.removeProperty(name));
    });
    const place = () => { if (invoker?.isConnected && panel.matches(':popover-open')) placeAnchored(panel, invoker); };
    panel.addEventListener('toggle', place);
    watchPlacement(place);
  });

  const tooltips = qa('.tooltip-wrap').filter(wrap => q('.tooltip[role=tooltip]', wrap));
  tooltips.forEach(wrap => {
    wrap.addEventListener('pointerenter', () => wrap.classList.remove('dismissed'));
    wrap.addEventListener('focusin', event => {
      if (!wrap.contains(event.relatedTarget)) wrap.classList.remove('dismissed');
    });
  });
  if (tooltips.length) document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing) return;
    for (const wrap of tooltips) {
      if (wrap.matches(':hover, :focus-within')) wrap.classList.add('dismissed');
    }
    // Observe pointer-only tooltips even when another owner handles the key.
  }, { capture: true, passive: true });

  // Specimen workshops are scoped to the sample containing their controls.
  document.querySelectorAll('.sample').forEach(sample => {
    const status = sample.querySelector('[role=status]');
    const preview = sample.querySelector('[data-preview]');
    const toast = sample.querySelector('[data-toast]');
    if (toast) {
      const dismiss = sample.querySelector('[data-dismiss-toast]');
      const output = sample.querySelector('[data-toast-output]');
      let timer;
      let count = 0;
      function clear({ animate = true } = {}) {
        clearTimeout(timer);
        const finish = () => {
          if (document.activeElement === dismiss) toast.focus();
          dismiss.hidden = true;
          output.textContent = '';
          output.classList.remove('is-leaving');
        };
        if (!animate || reduce.matches || forced.matches) return finish();
        output.classList.add('is-leaving');
        timer = setTimeout(finish, 140);
      }
      toast.addEventListener('click', () => {
        clearTimeout(timer);
        output.classList.remove('is-leaving');
        const message = `Local notification ${++count}. This message is not a live request.`;
        status.textContent = message;
        output.textContent = message;
        dismiss.hidden = false;
        timer = setTimeout(() => clear(), 6000);
      });
      dismiss.addEventListener('click', () => clear());
    }
    if (preview) {
      sample.addEventListener('change', ({ target }) => {
        const name = target.labels?.[0]?.textContent.trim() || 'Value';
        preview.textContent = target.type === 'checkbox' ? `${name}: ${target.checked ? 'on' : 'off'}.`
          : target.type === 'radio' ? `Visibility: ${name}.`
          : `${name}: ${(target.tagName === 'TEXTAREA' ? target.value : target.value.trim()) || 'empty'}.`;
      });
    }
    for (const button of sample.querySelectorAll('[data-demo-action]')) {
      button.addEventListener('click', () => {
        const list = sample.querySelector('[data-created]');
        const item = document.createElement('li');
        item.textContent = `${button.hasAttribute('aria-label') ? 'Item' : 'Project'} ${list.children.length + 1}`;
        item.classList.add('kdl-receipt-in');
        list.append(item);
        if (sample.querySelector('[data-empty-hint]')) {
          sample.querySelector('[data-empty-hint]').hidden = true;
          sample.querySelector('[data-collection-heading]').textContent = 'Local projects';
        }
        status.textContent = `${item.textContent} added to this sample.`;
        flash(list);
      });
    }
    const choices = [...sample.querySelectorAll('[data-result]')];
    choices.forEach(button => button.setAttribute('aria-pressed', String(status.textContent === button.dataset.result)));
    choices.forEach(button => button.addEventListener('click', () => {
      choices.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      status.textContent = button.dataset.result;
      flash(status);
    }));
    const search = sample.querySelector('[data-search]');
    if (search) {
      const filter = () => {
        const rows = [...sample.querySelectorAll('[data-results] li')];
        rows.forEach(row => { row.hidden = !row.textContent.toLowerCase().includes(search.value.trim().toLowerCase()); });
        const count = rows.filter(row => !row.hidden).length;
        status.textContent = count ? `${count} matching projects.` : 'No matches. Clear the search to see all projects.';
      };
      search.addEventListener('input', filter);
      sample.querySelector('[data-clear]').addEventListener('click', () => { search.value = ''; filter(); search.focus(); });
    }
  });

  // A real local check: reads the fixture rows, then completes.
  qa('[data-local-check]').forEach(local => {
    const spinner = document.getElementById(local.dataset.localCheck);
    const result = document.getElementById(local.dataset.localStatus);
    const rows = [...(local.closest('[data-fixture]')?.querySelectorAll('[data-local-check-row]') || [])];
    local.addEventListener('click', () => {
      if (local.disabled) return;
      local.disabled = true;
      spinner.hidden = false;
      spinner.removeAttribute('data-static');
      result.textContent = 'Checking the local fixture…';
      setTimeout(() => {
        spinner.hidden = true;
        spinner.setAttribute('data-static', '');
        local.disabled = false;
        result.textContent = `Local check complete: ${rows.length} of ${rows.length} fixture records read.`;
        flash(result);
        local.focus();
      }, 1200);
    });
  });

  document.addEventListener('keydown', event => {
    const disclosure = event.target.closest('details[open]');
    if (event.key === 'Escape' && disclosure) {
      disclosure.open = false;
      disclosure.querySelector('summary').focus();
    }
  });

  document.querySelectorAll('.bench').forEach(bench => {
    const find = selector => bench.querySelector(selector);
    const byId = id => document.getElementById(id);
    const result = button => byId(button.getAttribute('aria-controls'));
    const click = (selector, action) => {
      const button = find(selector);
      button?.addEventListener('click', () => action(button));
    };
    let bags = 0;
    click('[data-bump]', button => {
      bags++;
      const output = result(button);
      output.textContent = `${bags} ${bags === 1 ? 'bag' : 'bags'}`;
      flash(output);
    });
    click('[data-pin]', button => {
      const pinned = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(pinned));
      const star = button.querySelector('[aria-hidden="true"]');
      if (star) star.textContent = pinned ? '★' : '☆';
      const label = button.querySelector('[data-pin-label]');
      if (label) label.textContent = pinned ? 'Unpin reading' : 'Pin reading';
      if (button.hasAttribute('aria-label')) {
        button.setAttribute('aria-label', pinned ? 'Unpin North Pier brief' : 'Pin North Pier brief');
      }
      const output = result(button);
      output.textContent = `North Pier · ${pinned ? 'pinned' : 'unpinned'}`;
      flash(output);
    });
    click('[data-advance]', button => {
      const progress = byId(button.dataset.advance);
      if (progress.value === progress.max) return;
      progress.value++;
      result(button).textContent = `${progress.value} of ${progress.max}`;
      flash(result(button));
      if (progress.value === progress.max) {
        button.disabled = true;
        button.removeAttribute('aria-disabled');
        progress.classList.add('is-complete');
        progress.addEventListener('animationend', () => progress.classList.remove('is-complete'), { once: true });
      }
    });
    let deadline;
    const dismiss = find('[data-dismiss-message]');
    const clearMessage = () => {
      clearTimeout(deadline);
      if (document.activeElement === dismiss) find('[data-receipt]')?.focus();
      byId(dismiss.dataset.dismissMessage).textContent = '';
      dismiss.hidden = true;
    };
    click('[data-receipt]', button => {
      const ledger = byId(button.dataset.receipt);
      const receipt = document.createElement('li');
      receipt.className = 'added-receipt kdl-receipt-in';
      receipt.textContent = `Tag ${ledger.children.length} logged · North Pier`;
      ledger.append(receipt);
      result(button).textContent = receipt.textContent;
      dismiss.hidden = false;
      clearTimeout(deadline);
      deadline = setTimeout(clearMessage, 6000);
    });
    dismiss?.addEventListener('click', clearMessage);
    const flow = find('[data-discard]');
    flow?.addEventListener('close', () => {
      const discarded = flow.returnValue === 'discard';
      if (discarded) byId(flow.dataset.discard).value = '';
      const outcome = byId('discard-result');
      outcome.textContent = discarded ? 'Working label cleared.' : 'Working label kept.';
      flash(outcome);
      flow.returnValue = '';
    });
    find('[data-toggle-units]')?.addEventListener('change', event => {
      const readout = byId('units-readout');
      readout.textContent = event.target.checked ? '12 min' : '12';
      flash(readout);
    });
    find('[data-read]')?.addEventListener('input', event => {
      const control = event.target;
      byId(control.dataset.read).textContent = control.value || 'No value entered';
    });
    find('[data-selection]')?.addEventListener('change', event => {
      const form = event.currentTarget;
      byId(form.dataset.selection).textContent = [...form.querySelectorAll('input:checked')].map(input => input.value).join(', ') || 'Nothing selected';
    });
  });
})();
