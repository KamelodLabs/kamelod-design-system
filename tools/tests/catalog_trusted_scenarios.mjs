// Independent product evidence. CDP input is trusted by the browser; page JS
// observes state/frames and arranges the viewport, but never runs an action.
import assert from 'node:assert/strict';

export async function trustedScenarios({ rows, go, js, q, cdp, until, modes, button, snapshot, pressKey, sleep, capture }) {
  const cases = [];
  const evaluate = (fn, ...args) => js(`(${fn})(${args.map(arg => JSON.stringify(arg)).join(',')})`);
  const active = s => js(`document.activeElement === ${q(s)}`);
  const text = s => js(`${q(s)}?.textContent.trim()`);
  const check = (expression, label) => until(() => js(expression), label);
  async function scroll(selector, low = false) {
    await evaluate((selector, low) => {
      const element = document.querySelector(selector);
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (low) scrollBy({ top: element.getBoundingClientRect().bottom - (innerHeight - 14), behavior: 'instant' });
    }, selector, low);
  }
  async function click(selector, { move = true } = {}) {
    if (move) await scroll(selector);
    const { x, y, hit } = await evaluate(selector => {
      const el = document.querySelector(selector);
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
    }, selector);
    assert(hit, `Not hittable at ${x},${y}: ${selector}`);
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, x, y });
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, x, y });
  }
  async function type(selector, value) {
    await click(selector);
    for (const type of ['rawKeyDown', 'keyUp']) {
      await cdp('Input.dispatchKeyEvent', { type, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
    }
    await cdp('Input.insertText', { text: value });
    await pressKey('Tab', 9);
  }
  async function select(selector) {
    // Establish keyboard focus without opening a platform-specific picker.
    await scroll(selector);
    await js(`${q(selector)}.focus()`);
    await pressKey('ArrowDown', 40);
  }
  async function run(name, id, classification, test, { width = 768, height = 900, mode = '', prefix = '' } = {}) {
    const row = rows.find(r => r.id === id) || { id, family: 'gallery', path: 'examples/index.html', anchor: '' };
    assert(row.family !== 'gallery' || id === 'gallery', id);
    await go(row, width, prefix ? 'file' : 'http', prefix, mode, height);
    await sleep(230); // Let the authored initial reveals finish before a trusted journey.
    await js(`window.auditEvents = []; for (const type of ['click','keydown','input','change','submit']) document.addEventListener(type,e => {
      if (auditEvents.length < 80) auditEvents.push({ type, trusted:e.isTrusted, at:performance.now(), target:e.target.id || e.target.tagName, text:e.type==='click'?e.target.textContent.trim().slice(0,80):undefined, key:e.key });
    },true)`);
    try {
      const observed = await test(row);
      const events = await js('window.auditEvents');
      assert(events.some(e => e.trusted), 'No trusted browser input');
      cases.push({ name, id, layer: row.family, path: prefix ? `${prefix}/${row.path}` : row.path,
        viewport: [width, height], mode: mode || 'normal', classification, observed, events });
    } catch (error) {
      throw Error(`${name}: ${error.message}`, { cause: error });
    }
  }

  // Track elapsed, visible subject samples and the actual animated property.
  // Only samples after trusted input on the named control count.
  async function arm(action, subject, duration = 720) {
    await evaluate((action, subject, duration) => {
      window.trace = { at: null, frames: [] };
      function start(e) {
        if (!e.isTrusted || !e.target.closest(action) || trace.at !== null) return;
        trace.at = performance.now();
        const tick = time => {
          const el = document.querySelector(subject);
          if (el) {
            const r = el.getBoundingClientRect(), s = getComputedStyle(el);
            const rect = [r.x, r.y, r.width, r.height].map(x => +x.toFixed(2));
            const x = (Math.max(0, r.left) + Math.min(innerWidth, r.right)) / 2;
            const y = (Math.max(0, r.top) + Math.min(innerHeight, r.bottom)) / 2;
            const canDraw = r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight &&
              el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
            const ink = !!el.closest('.kdl-motion-layer');
            const hit = document.elementFromPoint(x, y);
            const hitSurface = el.ownerSVGElement || el;
            trace.frames.push({ t: +(time - trace.at).toFixed(1), rect,
              visible: canDraw && (ink || s.overlay === 'auto' || hitSurface.contains(hit) || hit?.contains(hitSurface)),
              opacity: s.opacity, transform: s.transform, background: s.backgroundColor, dash: s.strokeDashoffset,
              animations: el.getAnimations().map(a => [a.animationName || a.transitionProperty, a.effect.getComputedTiming().progress, a.effect.getTiming().duration]) });
          }
          if (time - trace.at < duration) requestAnimationFrame(tick);
          else trace.done = true;
        };
        requestAnimationFrame(tick);
      }
      for (const kind of ['click', 'change', 'keydown']) document.addEventListener(kind, start, true);
    }, action, subject, duration);
  }
  async function frames(property, motion = true) {
    await check('window.trace.done', 'No completed trace from trusted action');
    const result = await js('window.trace');
    const visible = result.frames.filter(f => f.visible && f.t >= 0);
    const moving = visible.filter(f => f.animations.some(([, p]) => p > 0 && p < 1));
    assert(visible.length >= 2, `Subject had no visible frame sequence: ${JSON.stringify(result.frames.slice(0, 4))}`);
    if (motion) {
      assert(moving.length >= 2 && new Set(moving.map(f => f[property])).size >= 2,
        `Named subject did not visibly change ${property}: ${JSON.stringify(visible.slice(0, 8))}`);
    } else assert(visible.every(f => f.animations.length === 0) && new Set(visible.map(f => f[property])).size === 1,
      'Still mode animated on the named subject');
    return { property, visibleFrames: visible.length, movingFrames: moving.length, frames: result.frames };
  }

  for (const width of [360, 768, 1440]) await run(`gallery-${width}`, 'gallery', 'behavior', async () => {
    await pressKey('Tab', 9);
    assert(await active('a.skip'));
    assert(await js(`${q('a.skip')}.matches(':focus-visible')`));
    return { firstFocus: 'Skip to content', horizontalOverflow: await js('document.documentElement.scrollWidth - innerWidth'),
      pngSha256: await capture?.(`gallery-${width}`) };
  }, { width });

  async function guide(id, focus, stateScope = 'body', repeats = 2) {
    const before = await snapshot(stateScope);
    const previousEvents = (await js('auditEvents')).length;
    for (let i = 0; i < repeats; i++) {
      await click(button(id));
      assert(await active(focus), `Unrelated focus for ${id}; expected ${focus}`);
    }
    assert.equal(await snapshot(stateScope), before, `Guide changed ${stateScope}`);
    const after = (await js('auditEvents')).slice(previousEvents);
    assert.equal(after.length, repeats);
    assert(after.every(e => e.type === 'click' && e.trusted && e.target.startsWith('motion-action-')));
    return { guide: id, retainedOrFocused: focus, activations: repeats, stateUnchanged: stateScope };
  }
  await run('dirty-draft-stays-unsaved', 'KIAP-05', 'behavior', async () => {
    await type('#artifact-text', 'Pilot handoff revision');
    assert.match(await text('#artifact-status'), /^Unsaved draft/);
    const result = await guide('KIAP-05', '#artifact-text');
    assert.equal(await js(`${q('#artifact-text')}.value`), 'Pilot handoff revision');
    return { ...result, draft: await text('#artifact-draft'), status: await text('#artifact-status') };
  });
  await run('private-and-granted-consent-unchanged', 'KP-012', 'behavior', async () => {
    const initial = await guide('KP-012', '#allow-title');
    assert.equal(await js(`${q('#allow-title')}.checked`), false);
    assert.match(await text('#reviewer-preview'), /Private/i);
    await click('#allow-title');
    assert.equal(await js(`${q('#allow-title')}.checked`), true);
    const granted = await guide('KP-012', '#allow-title');
    return { initial, granted, preview: await text('#reviewer-preview') };
  });
  await run('pending-and-approved-scope-unchanged', 'KIAP-10', 'behavior', async () => {
    const approve = '[data-step=approve]';
    const pending = await guide('KIAP-10', approve);
    assert(await js(`${q('[data-step=execute]')}.disabled`));
    await click(approve);
    assert(await js(`!${q('[data-step=execute]')}.disabled && ${q(approve)}.disabled`));
    const approved = await guide('KIAP-10', button('KIAP-10'));
    const projects = await js(`[...document.querySelectorAll('[data-project]')].map(el=>el.textContent)`);
    assert(projects.every(p => p.endsWith('Active')));
    return { pending, approved, projects, status: await text('#approval-status') };
  });
  await run('export-permission-unchanged', 'KDPV-12', 'behavior', async () => {
    const permission = '#csv-preview input[type=checkbox]';
    const denied = await guide('KDPV-12', permission);
    assert(await js(`!${q(permission)}.checked && ${q('#csv-result')}.value === ''`));
    await click(permission);
    const granted = await guide('KDPV-12', permission);
    assert(await js(`${q(permission)}.checked && ${q('#csv-result')}.value === ''`));
    return { denied, granted, receipt: await text('#csv-status') };
  });
  for (const id of ['KP-005', 'KP-006']) await run(`${id}-prerequisite`, id, 'behavior', async () => {
    const unavailable = await guide(id, button(id));
    await type('#title-input', 'Trusted draft');
    await click('#kp-004 form button');
    const ready = await guide(id, id === 'KP-005' ? '#revision' : '#check');
    return { unavailable, ready };
  });
  await run('hidden-and-missing-guide-targets', 'B06', 'behavior', async () => {
    const selector = '#supply-cart button';
    await js(`${q(selector)}.hidden = true`); // Negative fixture setup only.
    const hidden = await guide('B06', button('B06'));
    await js(`${q(selector)}.remove()`);
    const missing = await guide('B06', button('B06'));
    return { hidden, missing };
  });

  const dialogAction = '[data-open="discard-dialog"]';
  const popAction = 'button[popovertarget="lag-unit"]:not([popovertargetaction])';
  const menuAction = '#menu [aria-haspopup=menu]';
  const casesToSample = [
    ['core.overlays.dialog', dialogAction, '#discard-dialog', 'transform', 'click', '[open]'],
    ['core.overlays.popover', popAction, '#lag-unit', 'transform', 'click', ':popover-open'],
    ['core.overlays.menu', menuAction, '#title-actions', 'transform', 'click', ':not([hidden])'],
    ['core.navigation.tabs', '#station-history-tab', '#station-history', 'transform', 'click', ':not([hidden])'],
    ['core.feedback.spinner', '[data-local-check="spinner-live"]', '#spinner-live', 'transform', 'click', ':not([hidden])'],
    ['KP-008', '#desk-period', '#desk-exceptions li', 'transform', 'select'],
    ['B06', '#supply-cart button', '#cart-lines li', 'transform', 'click'],
    ['KDPV-01', '#metric-shift', '#metric', 'background', 'select'],
    ['KIAP-04', '#next-fragment', '#fragment-lines li', 'transform', 'click'],
    ['KIAP-08', '#apply-wording', '#wording', 'background', 'click'],
    ['Beacon', '.beacon-panel button[type=submit]', '[data-trace="feed"]', 'dash', 'click'],
    ['Ridge', '[data-clear="left"]', '.ridge-slide[data-slide="left"]', 'transform', 'click']
  ];
  for (const [id, action, subject, property, input, state] of casesToSample) {
    const sampleModes = ['core.overlays.dialog', 'core.navigation.tabs', 'KDPV-01', 'KIAP-04'].includes(id) ? ['', 'reduced', 'forced'] : [''];
    for (const mode of sampleModes) await run(`subject-${id}-${mode || 'normal'}`, id,
      mode ? 'static equivalent' : 'product motion proven visible', async () => {
        if (id === 'B06') await guide(id, action);
        await scroll(action);
        await sleep(260); // Initial render/entry is outside the input window.
        const original = await text(subject);
        await arm(action, subject, id === 'Beacon' ? 1050 : 560);
        if (input === 'select') await select(action);
        else await click(action, { move: false });
        const measurement = await frames(property, !mode);
        const value = await text(subject);
        if (state) assert(await js(`${q(subject)}.matches(${JSON.stringify(state)})`));
        if (!state && !['Beacon', 'Ridge'].includes(id)) assert(value && value !== original, `${id} did not settle in a new state`);
        if (id === 'B06') assert.match(await text('#cart-review'), /Graph notebook.*Nothing purchased/);
        if (id === 'Beacon') assert.equal(await text('#beacon-feed-readback'), 'Blocked · disconnected');
        if (id === 'Ridge') assert.match(await text('#ridge-left-readback'), /clear/i);
        if (id === 'core.feedback.spinner') await check(`${q('#spinner-status')}.textContent.includes('Local check complete')`, 'Local check did not complete');
        const pngSha256 = ['B06', 'KIAP-04', 'core.navigation.tabs'].includes(id) ? await capture?.(`${id}-${mode || 'normal'}-settled`) : undefined;
        return { action, subject, value, pngSha256, ...measurement };
      }, { mode, width: ['Beacon', 'Ridge'].includes(id) ? 1440 : id === 'core.overlays.dialog' ? 360 : 768 });
  }

  for (const mode of ['', 'reduced', 'forced']) await run(`short-viewport-signature-${mode || 'normal'}`, 'KSS-02',
    mode ? 'static equivalent (study)' : 'study only', async () => {
      const action = button('KSS-02');
      const figure = '#kss-02 img';
      const ink = '[data-motion-cue="KSS-02"] svg .kdl-motion-ink';
      const rendered = sel => evaluate(sel => {
        const r = document.querySelector(sel).getBoundingClientRect();
        return { rect: [r.x,r.y,r.width,r.height], inView: r.bottom > 0 && r.top < innerHeight };
      }, sel);
      await scroll(action, true);
      const before = await rendered(figure);
      assert(!before.inView, 'Regression must start with subject below viewport');
      const state = await snapshot('#kss-02');
      await arm(action, ink, 420);
      await click(action, { move: false });
      const during = await rendered(figure);
      assert(during.inView && await active(action));
      await sleep(160);
      const pngSha256 = await capture?.(`KSS-02-360x480-${mode || 'normal'}`);
      const measurement = await frames('transform', !mode);
      await pressKey('Escape', 27);
      assert(await js('!document.querySelector(".kdl-motion-layer")'));
      assert.equal(await snapshot('#kss-02'), state);
      return { before, during, pngSha256, ...measurement };
    }, { width: 360, height: 480, mode });

  const box = sel => evaluate(sel => {
    const el = document.querySelector(sel), r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return { x:r.x, top:r.top, right:r.right, bottom:r.bottom, height:r.height, client:el.clientHeight,
      scroll:el.scrollHeight, border:s.borderTopColor, borderWidth:s.borderTopWidth, side:el.dataset.side };
  }, sel);
  for (const mode of ['', 'reduced', 'forced']) for (const [kind, action, panel, first] of [
    ['menu', menuAction, '#title-actions', '#title-actions button:first-child'],
    ['popover', popAction, '#lag-unit', '#lag-unit [popovertargetaction=hide]']
  ]) {
    await run(`short-viewport-${kind}-${mode || 'normal'}`, `core.overlays.${kind}`, 'behavior', async () => {
      await scroll(action, true);
      const trigger = await box(action);
      await click(action, { move: false });
      await sleep(260);
      const placed = await box(panel), control = await box(first);
      assert(placed.side === 'before' && placed.bottom <= trigger.top && placed.top >= 7 && placed.x >= 7 && placed.right <= 353,
        JSON.stringify({ trigger, placed }));
      assert(control.top >= 0 && control.bottom <= 480);
      assert.notEqual(placed.borderWidth, '0px');
      const pngSha256 = await capture?.(`${kind}-360x480-${mode || 'normal'}`);
      if (kind === 'menu') {
        assert(await active(first));
        await pressKey('End', 35);
        assert(await active('#title-actions button:last-child'));
        await pressKey('Escape', 27);
        assert(await active(action));
        await pressKey('ArrowDown', 40); // Reopen before any visual exit can complete.
        assert(await active(first));
        await pressKey('Tab', 9);
        assert(await js(`${q(panel)}.hidden && ${q(action)}.getAttribute('aria-expanded')==='false'`));
        assert(await js(`!${q(panel)}.contains(document.activeElement) && document.activeElement !== ${q(action)}`));
      } else {
        await click(first, { move: false });
        assert(await js(`!${q(panel)}.matches(':popover-open')`));
        assert(await active(action));
        await pressKey('Enter', 13, '\r');
        assert(await js(`${q(panel)}.matches(':popover-open')`));
        await pressKey('Escape', 27);
        assert(await js(`!${q(panel)}.matches(':popover-open')`));
        assert(await active(action));
      }
      return { trigger, panel: placed, firstControl: control, pngSha256, rapidReopen: true };
    }, { mode, width: 360, height: 480 });
  }

  await run('popover-second-invoker-and-light-dismiss', 'core.overlays.popover', 'behavior', async () => {
    const second = '#alternate-invoker';
    await js(`(() => { const original=${q(popAction)}; const alternate=original.cloneNode(true); alternate.id='alternate-invoker'; original.parentNode.append(alternate); })()`);
    await click(second);
    await sleep(250);
    const invoker = await box(second), placed = await box('#lag-unit');
    assert(Math.abs(invoker.x - placed.x) < 1 && (placed.bottom < invoker.top || placed.top > invoker.bottom), JSON.stringify({invoker, placed}));
    await pressKey('Tab', 9);
    assert(await active('#lag-unit button'));
    await pressKey(' ', 32, ' ');
    assert(await active(second));
    await pressKey('Enter', 13, '\r');
    assert(await js(`${q('#lag-unit')}.matches(':popover-open')`));
    await click('#appearance');
    assert(await js(`!${q('#lag-unit')}.matches(':popover-open')`));
    assert(await active('#appearance'));
    await pressKey('Escape', 27);
    return { invoker, panel: placed, lightDismissFocused: '#appearance' };
  });

  for (const [id, action, panel, dismiss, flag] of [
    ['core.overlays.dialog', dialogAction, '#discard-dialog', '#discard-dialog [value=cancel]', '[open]'],
    ['core.overlays.drawer', '[data-open="queue-drawer"]', '#queue-drawer', '#queue-drawer button', '[open]'],
    ['core.overlays.popover', popAction, '#lag-unit', '#lag-unit [popovertargetaction=hide]', ':popover-open']
  ]) for (const width of [360, 1440]) await run(`exit-${id}-${width}`, id, 'product motion proven visible', async () => {
    await click(action);
    await sleep(250);
    await arm(dismiss, panel, 250);
    await click(dismiss, { move: false });
    assert(await js(`!${q(panel)}.matches(${JSON.stringify(flag)})`));
    assert(await active(action));
    const measurement = await frames('opacity');
    assert.equal(await js(`getComputedStyle(${q(panel)}).display`), 'none');
    return { action: dismiss, subject: panel, nativeClosed: true, ...measurement };
  }, { width });

  await run('menu-scrolls-in-constrained-space', 'core.overlays.menu', 'behavior', async () => {
    await scroll(menuAction);
    await click(menuAction, { move: false });
    await sleep(240);
    const placed = await box('#title-actions');
    assert(placed.scroll > placed.client && placed.top >= 7 && placed.bottom <= 179, JSON.stringify(placed));
    await pressKey('End', 35);
    const last = '#title-actions button:last-child';
    assert(await active(last));
    const item = await box(last);
    assert(item.top >= 0 && item.bottom <= 186 && await js(`${q('#title-actions')}.scrollTop > 0`));
    await pressKey('Enter', 13, '\r');
    assert(await active(menuAction));
    assert.match(await text('#menu [data-menu-output]'), /Use short title applied/);
    return { placed, focusedItem: item };
  }, { width: 360, height: 186 });

  await run('dialog-outcome-and-exit-preference-change', 'core.overlays.dialog', 'behavior', async () => {
    await click(dialogAction);
    await sleep(260);
    await click('#discard-dialog button[value="discard"]', { move: false });
    assert(await js(`!${q('#discard-dialog')}.open`));
    assert(await active(dialogAction));
    await check(`${q('#discard-result')}.textContent.includes('cleared')`, 'Discard outcome delayed or lost');
    await modes('forced');
    assert(await js(`${q('#discard-dialog')}.getAnimations().length === 0`));
    await pressKey('Enter', 13, '\r');
    assert(await js(`${q('#discard-dialog')}.open`));
    await pressKey('Escape', 27);
    assert(await js(`!${q('#discard-dialog')}.open && ${q('#discard-dialog')}.returnValue === ''`));
    assert(await active(dialogAction));
    return { exit: 'native close', focus: dialogAction, final: await text('#discard-result') };
  }, { width: 360, height: 480 });

  for (const prefix of ['dist/product-kit', 'dist/agent-context']) {
    await run('shipped-popover-fragment', 'core.overlays.popover', 'behavior', async () => {
      await click('details summary');
      const prose = await js(`document.querySelector('details').innerText`);
      for (const phrase of ['native nonmodal disclosure', 'reference.js', 'specimen-motion.css', 'actual invoker',
        'reduced motion and forced colors', 'Omit the catalog runtime', 'popovertargetaction="hide"']) assert(prose.includes(phrase), phrase);
      await click(popAction);
      await check(`${q('#lag-unit')}.matches(':popover-open') && !!${q('#lag-unit')}.dataset.side`, 'Shipped placement unavailable');
      await pressKey('Escape', 27);
      assert(await active(popAction));
      return { displayedSource: prose };
    }, { prefix, width: 360, height: 480 });
  }
  return cases;
}
