import assert from 'node:assert/strict';

export async function tooltipEscapeCases({ rows, go, js, cdp, until, pressKey, sleep }) {
  const row = rows.find(row => row.id === 'core.overlays.tooltip');
  const cases = [];
  const evalPage = (fn, ...args) => js(`(${fn})(${args.map(arg => JSON.stringify(arg)).join(',')})`);
  const away = () => cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 4 });
  const backTab = async () => {
    for (const type of ['rawKeyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', {
      type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8
    });
  };
  for (const prefix of ['', 'dist/product-kit', 'dist/agent-context']) for (const mode of ['', 'reduced', 'forced']) for (const input of ['keyboard', 'pointer']) {
    const primary = '[data-kdl-specimen=tooltip]';
    const record = { edition: prefix || 'canonical', viewport: [360, 480], mode: mode || 'normal', input };
    cases.push(record);
    // Each cell exercises the catalog pin fixture and the documented component sample.
    record.surfaces = [];
    for (const [selector, outside] of [['#source-time-info', `${primary} summary`], ['#tip', '#density']]) {
      const surface = { selector };
      record.surfaces.push(surface);
      try {
        await go(row, 360, prefix ? 'file' : 'http', prefix, mode, 480);
        await away();
        const trigger = `[aria-describedby="${selector.slice(1)}"]`;
        const read = () => evalPage((selector, trigger, outside) => {
          const tip = document.querySelector(selector), owner = document.querySelector(trigger), style = getComputedStyle(tip);
          const rect = node => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return [x, y, width, height];
          };
          return { visible: tip.checkVisibility({ visibilityProperty: true, opacityProperty: true }), opacity: style.opacity,
            bounds: rect(tip), ownerBounds: rect(owner), scroll: [scrollX, scrollY],
            pin: owner.getAttribute('aria-pressed'), readback: document.querySelector('#source-time-state').textContent,
            focus: document.activeElement === owner ? 'trigger' : document.activeElement === document.querySelector(outside) ? 'outside' : 'other',
            hover: owner.matches(':hover') };
        }, selector, trigger, outside);
        const hover = async () => {
          const point = await evalPage(trigger => {
            const owner = document.querySelector(trigger);
            const { x, y, width, height } = owner.getBoundingClientRect();
            const point = { x: x + width / 2, y: y + height / 2 };
            return owner.contains(document.elementFromPoint(point.x, point.y)) ? point : null;
          }, trigger);
          assert(point, 'Tooltip trigger not hittable');
          await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point });
        };
        await evalPage((trigger, outside, input) => {
          const owner = document.querySelector(trigger), other = document.querySelector(outside);
          if (input === 'keyboard') {
            const tabbable = [...document.querySelectorAll('a[href], button, select, summary')]
              .filter(node => !node.disabled && node.tabIndex >= 0 && node.checkVisibility());
            tabbable[tabbable.indexOf(owner) - 1].focus({ preventScroll: true });
          } else other.focus({ preventScroll: true });
          owner.scrollIntoView({ block: 'center', behavior: 'instant' });
          window.escapeAudit = [];
          window.addEventListener('keydown', e => {
            if (e.key === 'Escape') escapeAudit.push({ trusted: e.isTrusted, defaultPrevented: e.defaultPrevented });
          });
        }, trigger, outside, input);
        if (input === 'keyboard') await pressKey('Tab', 9);
        else await hover();
        const visible = async () => {
          const state = await read(), [x, y, width, height] = state.bounds;
          return state.visible && state.opacity === '1' && x >= 0 && y >= 0 && x + width <= 360 && y + height <= 480 && state;
        };
        surface.before = await until(visible, 'Tooltip did not open fully in the viewport');
        assert.equal(surface.before.focus, input === 'keyboard' ? 'trigger' : 'outside');
        assert.equal(surface.before.hover, input === 'pointer');
        await pressKey('Escape', 27);
        surface.escapes = await js('window.escapeAudit');
        assert.deepEqual(surface.escapes, [{ trusted: true, defaultPrevented: false }], 'Escape did not reach the outside listener normally');
        surface.after = await read();
        assert.equal(surface.after.visible, false, `Tooltip remained visible at opacity ${surface.after.opacity} after Escape`);
        await sleep(510); // Longer than the authored entry delay plus the fade.
        surface.held = await read();
        for (const state of [surface.after, surface.held]) {
          assert(!state.visible, 'Dismissal did not persist with the same intent');
          for (const key of ['focus', 'hover', 'pin', 'readback', 'ownerBounds', 'scroll']) assert.deepEqual(state[key], surface.before[key], `Escape changed ${key}`);
        }
        if (input === 'keyboard') {
          await backTab();
          assert.notEqual((await read()).focus, 'trigger');
          await pressKey('Tab', 9);
        } else {
          await away();
          assert.equal((await read()).hover, false);
          await hover();
        }
        surface.reopened = await until(visible, 'Fresh intent did not reopen tooltip');
        assert.equal(surface.reopened.focus, surface.before.focus);
        assert.equal(surface.reopened.pin, surface.before.pin);
        surface.result = 'Passed';
      } catch (error) {
        surface.result = 'Failed';
        surface.failure = error.message;
        console.error(`${record.edition} ${record.mode} ${input} ${selector}: ${error.message}`);
      }
    }
    record.result = record.surfaces.every(surface => surface.result === 'Passed') ? 'Passed' : 'Failed';
  }
  return cases;
}
