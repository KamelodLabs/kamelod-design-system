/* Catalog annotations. Interactive specimens run their own controls; only
   static references, figures and signatures receive a catalog-only study. */
(() => {
  'use strict';
  const source = document.currentScript;
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const layers = 'component core blueprint data intelligence signature applied'.split(' ');
  const recipes = 'readout baseline edge rail corners boundary route count axis evidence scope spin optics power signature'.split(' ');
  const productFamilies = new Set(['core', 'blueprint', 'data', 'intelligence', 'applied']);
  const productComponents = new Set([
    'core.actions.button', 'core.actions.icon-button',
    'core.inputs.text-field', 'core.inputs.text-area', 'core.inputs.select',
    'core.inputs.checkbox', 'core.inputs.radio-group', 'core.inputs.switch',
    'core.navigation.tabs', 'core.overlays.dialog', 'core.overlays.drawer',
    'core.overlays.popover', 'core.overlays.tooltip', 'core.overlays.menu',
    'core.feedback.toast', 'core.feedback.spinner', 'core.feedback.progress-bar',
    'core.feedback.empty-state'
  ]);
  const forbidden = '.well, [role=status], [role=alert], output, .readout, .toast, .spinner, button, input, select, textarea, [popover], dialog, [role=menu], [role=tabpanel], [role=tab]';
  const unsafe = 'form, fieldset, details, dialog, [popover], [role="menu"], [role="tablist"], [role="tabpanel"], [hidden], [inert], [aria-hidden="true"]';
  const mounts = 'section, article, aside, main, [data-fixture]';
  const svgNS = 'http://www.w3.org/2000/svg';
  let active;
  let reposition;
  let guideAnnouncement;
  const controls = [];

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function box(node) {
    if (!node || !node.isConnected || node.closest('[hidden], [inert]') ||
        !node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
    const rect = node.getBoundingClientRect();
    return rect.width && rect.height ? rect : null;
  }

  function inView(rect) {
    return rect && rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight;
  }

  function finish() {
    if (!active) return;
    cancelAnimationFrame(reposition);
    reposition = undefined;
    const { layer, button, observer, read } = active;
    active = undefined;
    observer?.disconnect();
    layer.remove();
    button.textContent = read();
  }

  function signature(mark, id) {
    const geometry = window.KDL_SIGNATURE_GEOMETRY?.[id];
    if (!geometry) return;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 96 96');
    geometry.forEach((item, index) => {
      const glyph = document.createElementNS(svgNS, item.tag);
      for (const [name, value] of Object.entries(item.attrs || {})) glyph.setAttribute(name, value);
      glyph.classList.add('kdl-motion-ink');
      if (item.trace && item.tag === 'circle') glyph.classList.add('kdl-motion-orbit');
      else if (item.trace && item.tag === 'rect') glyph.classList.add('kdl-motion-frame');
      else if (item.trace) {
        glyph.setAttribute('pathLength', '1');
        glyph.classList.add('kdl-motion-trace');
      }
      if (item.fill) glyph.classList.add('kdl-motion-fill');
      if (item.text) glyph.textContent = item.text;
      glyph.style.setProperty('--kdl-motion-order', Math.min(index, 3));
      svg.append(glyph);
    });
    mark.append(svg);
  }

  function position() {
    reposition = undefined;
    if (!active) return;
    const { marks, layer } = active;
    const origin = layer.getBoundingClientRect();
    const boxes = marks.map(({ target }) => box(target));
    if (!inView(boxes[0])) return finish();
    marks.forEach(({ mark }, index) => {
      const rect = boxes[index];
      mark.hidden = !inView(rect);
      if (mark.hidden) return;
      mark.style.left = `${rect.x - origin.x}px`;
      mark.style.top = `${rect.y - origin.y}px`;
      mark.style.width = `${rect.width}px`;
      mark.style.height = `${rect.height}px`;
    });
  }

  function schedulePosition() {
    if (active && reposition === undefined) reposition = requestAnimationFrame(position);
  }

  function startStudy(binding, reveal = true) {
    const toggleOff = active?.button === binding.button;
    finish();
    if (toggleOff || document.hidden) return;
    const { id, fixture, select, family, recipe, button, read } = binding;
    const candidates = fixture.matches(select) ? [fixture, ...fixture.querySelectorAll(select)] : [...fixture.querySelectorAll(select)];
    const targets = candidates
      .filter(target => !target.closest(forbidden) || target === fixture)
      .filter(box)
      .slice(0, 4);
    if (!targets.length) return;
    if (reveal && !inView(box(targets[0]))) {
      targets[0].scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
    if (!inView(box(targets[0]))) return;
    const layer = element('div', 'kdl-motion-layer');
    layer.setAttribute('aria-hidden', 'true');
    layer.dataset.motionCue = id;
    layer.dataset.family = family;
    layer.dataset.recipe = recipe;
    layer.dataset.mode = quiet.matches ? 'still' : 'play';
    const marks = targets.map((target, index) => {
      const mark = element('div', 'kdl-motion-mark');
      mark.style.setProperty('--kdl-motion-order', index);
      if (recipe === 'signature') signature(mark, id);
      else {
        mark.append(element('span', 'kdl-motion-ink'));
        if (['corners', 'optics', 'power'].includes(recipe)) mark.append(element('span', 'kdl-motion-ink'));
      }
      layer.append(mark);
      return { target, mark };
    });
    fixture.append(layer);
    const observer = window.ResizeObserver ? new ResizeObserver(schedulePosition) : null;
    targets.forEach(target => observer?.observe(target));
    active = { button, read, layer, marks, recipe, observer };
    position();
    if (!active) return;
    if (quiet.matches) {
      button.textContent = 'Clear study';
      return;
    }
    const animations = layer.getAnimations({ subtree: true });
    if (!animations.length) return finish();
    button.textContent = 'Stop study';
    Promise.all(animations.map(animation => animation.finished)).then(() => {
      if (active?.layer === layer) finish();
    }, () => {
      if (active?.layer !== layer) return;
      if (quiet.matches) updatePreference();
      else finish();
    });
  }

  function guideProduct(fixture, selector, status) {
    const matches = fixture.querySelectorAll(selector);
    const target = matches.length === 1 ? matches[0] : null;
    if (target?.matches('button, input, select, textarea, summary, a[href]') &&
        !target.matches(':disabled') && !target.closest('[aria-disabled="true"], [aria-hidden="true"], .kdl-motion-control') && box(target)) {
      target.focus({ preventScroll: true });
      if (document.activeElement === target) {
        target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        status.textContent = '';
        return;
      }
    }
    status.textContent = 'The named control is unavailable here. Follow the instructions in this example.';
    guideAnnouncement.textContent = status.textContent;
  }

  function updatePreference() {
    const running = active && controls.find(control => control.button === active.button);
    if (running && quiet.matches && active.layer.dataset.mode === 'still') return;
    finish();
    controls.forEach(({ button, read, product }) => { if (!product) button.textContent = read(); });
    if (running && quiet.matches) startStudy(running, false);
  }

  function attach(id, anchor, fixtureName, family, recipe, select, subject, note, override) {
    const owner = document.getElementById(anchor);
    if (!owner || !layers.includes(family) || !recipes.includes(recipe) || !note || !subject) return;
    if (recipe === 'signature' && !window.KDL_SIGNATURE_GEOMETRY?.[id]) return;
    const fixtureSelector = `[data-fixture="${CSS.escape(fixtureName)}"]`;
    const fixture = owner.matches(fixtureSelector) ? owner : owner.querySelector(fixtureSelector);
    if (!fixture || fixture.closest(unsafe) || controls.some(control => control.id === id)) return;
    const product = override === 'product' || (!override && (productFamilies.has(family) || productComponents.has(id))) && !fixture.hasAttribute('data-kdl-study');
    if (!product) {
      const candidates = fixture.matches(select) ? [fixture, ...fixture.querySelectorAll(select)] : [...fixture.querySelectorAll(select)];
      const target = candidates.find(node => (!node.closest(forbidden) || node === fixture) && box(node));
      if (!target) return;
    }
    const group = element('div', 'kdl-motion-control');
    group.dataset.motionFor = id;
    group.dataset.motionOwner = anchor;
    group.dataset.motionMode = product ? 'product' : 'study';
    const explicit = product && fixture.dataset.kdlTrigger;
    const selector = explicit && fixture.querySelectorAll(explicit).length === 1 ? explicit : null;
    const read = () => quiet.matches ? 'Show study' : 'Replay study';
    const button = !product || selector ? element('button', 'kdl-motion-button', product ? 'Focus example control' : read()) : null;
    const title = element('span', 'kdl-motion-subject', subject);
    title.id = `motion-subject-${anchor}`;
    const explanation = element('small', 'kdl-motion-note',
      product ? `${note} ${fixture.dataset.kdlGuide || (selector ? 'Focus only; use the specimen control to take action.' : 'Follow the instructions and use the controls in the example.')}`
        : `${note} Catalog annotation only; it does not operate the product.`);
    explanation.id = `motion-note-${anchor}`;
    const binding = { id, fixture, family, recipe, select, button, read, product };
    if (button) {
      button.type = 'button';
      button.id = `motion-action-${anchor}`;
      button.setAttribute('aria-labelledby', `${button.id} ${title.id}`);
      button.setAttribute('aria-describedby', explanation.id);
      group.append(button);
      if (product) {
        const status = element('small', 'kdl-motion-status');
        if (!guideAnnouncement) {
          // Keep catalog feedback out of the specimen's live-region contract.
          guideAnnouncement = element('span', 'visually-hidden kdl-motion-announcement');
          guideAnnouncement.setAttribute('role', 'status');
          document.body.append(guideAnnouncement);
        }
        button.addEventListener('click', () => {
          guideAnnouncement.textContent = '';
          guideProduct(fixture, selector, status);
        });
        group.append(title, explanation, status);
      } else {
        button.addEventListener('click', () => startStudy(binding));
        group.append(title, explanation);
      }
    } else {
      group.dataset.motionInstruction = '';
      group.append(title, explanation);
    }
    if (fixture === owner) {
      const heading = owner.querySelector(':scope > :is(h1, h2, h3)');
      owner.insertBefore(group, heading ? heading.nextSibling : owner.firstChild);
    } else {
      owner.insertBefore(group, fixture);
    }
    controls.push(binding);
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!Element.prototype.getAnimations || !Element.prototype.checkVisibility || !quiet.addEventListener ||
        !getComputedStyle(document.documentElement).getPropertyValue('--kdl-motion-styles').trim()) return;
    for (const row of source.dataset.kdlMotion.trim().split(/\n\s*/)) {
      const fields = row.split('|').map(field => field.trim());
      attach(...fields);
    }
    quiet.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
    window.addEventListener('pagehide', finish);
    window.addEventListener('resize', schedulePosition);
    document.addEventListener('scroll', schedulePosition, { capture: true, passive: true });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && event.target === active?.button) finish();
    });
  }, { once: true });
})();
