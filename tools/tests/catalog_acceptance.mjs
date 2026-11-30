import assert from 'node:assert/strict';
import { productCases } from './catalog_acceptance_cases.mjs';

const specials = new Set(['core.overlays.dialog', 'core.overlays.menu', 'core.overlays.popover', 'core.navigation.tabs', 'core.inputs.switch', 'B06', 'KDPV-01', 'KIAP-04', 'KSS-02', 'Beacon', 'Ridge']);
const quietRegressions = new Set(['core.overlays.tooltip', 'KP-004', 'KP-005']);
const stillMode = id => specials.has(id) ? ['reduced', 'forced'] : ['reduced'];
const classifications = { motion: 'measured real product motion', study: 'measured visible study', still: 'intentionally instant/no product motion' };

// Executed in the test page. Only reads rendered state; input goes through CDP.
function observe(action, kinds, subject, fixture, study, id, sourceSelector, property, status, invariant, windowMs) {
  const $ = s => document.querySelector(s);
  const root = $(fixture);
  const box = el => el.getBoundingClientRect().toJSON();
  const rendered = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const inView = b => b.right > 0 && b.bottom > 0 && b.x < innerWidth && b.y < innerHeight && b.width > 0 && b.height > 0;
  const inspect = el => [el.tagName, el.id || null, el.getAttribute('aria-label'), el.labels?.[0]?.textContent.trim() || el.textContent.trim().slice(0, 100)];
  const range = n => +n.toFixed(2);
  const rect = r => [r.x, r.y, r.width, r.height].map(range);
  const text = n => (n?.textContent || '').trim();
  const ready = new Function('$', `return !!(${invariant})`);
  const read = () => ({ text: text($(status)), invariant: ready($) });
  const candidates = root.matches(sourceSelector) ? [root, ...root.querySelectorAll(sourceSelector)] : [...root.querySelectorAll(sourceSelector)];
  const report = window.catalogObservation = { before: read(), frames: [], input: null, subject: null };
  const props = study ? ['opacity', 'transform', 'strokeDashoffset'] : [property];
  const baseline = $(subject);
  const existing = new Set(baseline?.getAnimations() || []);
  function sample(el, index) {
    const s = getComputedStyle(el), r = box(el);
    // Axis-aligned SVG strokes can paint even when their geometric box is flat.
    const matrix = el.getScreenCTM?.();
    if (matrix && s.stroke !== 'none') {
      const pad = parseFloat(s.strokeWidth) * Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d)) / 2;
      if (pad > 0) { r.left -= pad; r.right += pad; r.top -= pad; r.bottom += pad; r.x = r.left; r.y = r.top; r.width += pad * 2; r.height += pad * 2; }
    }
    const x = (Math.max(0, r.x) + Math.min(innerWidth, r.right)) / 2;
    const y = (Math.max(0, r.y) + Math.min(innerHeight, r.bottom)) / 2;
    const hit = document.elementFromPoint(x, y);
    const surface = el.ownerSVGElement || el;
    const inFixture = root.contains(el);
    const painted = !study || (el instanceof SVGElement ? s.stroke !== 'none' || s.fill !== 'none' :
      ['Top', 'Right', 'Bottom', 'Left'].some(side => parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Color`] !== 'transparent'));
    return { index, box: rect(r), visible: inView(r) && rendered(el) && painted &&
      (study ? inFixture : s.overlay === 'auto' || surface.contains(hit) || !!hit?.contains(surface)),
      values: props.map(key => s[key]), animations: el.getAnimations().filter(a => !existing.has(a)).map(a =>
        [a.animationName || a.transitionProperty, range(a.currentTime || 0), range(a.effect.getComputedTiming().progress ?? -1)]) };
  }
  function start(event) {
    const el = event.target.closest(action);
    if (!event.isTrusted || !el || report.input) return;
    const begin = performance.now();
    report.input = { type: event.type, trusted: true, control: inspect(el), inViewport: inView(box(el)), withinFixture: root.contains(el) };
    function tick() {
      const t = performance.now() - begin;
      const layer = study && $(`[data-motion-cue="${id}"]`);
      const node = !study && $(subject);
      if (layer && !report.subject) {
        const marks = [...layer.querySelectorAll('.kdl-motion-mark')].filter(m => !m.hidden);
        const targetBoxes = candidates.filter(n => rendered(n)).map(n => ({ target: inspect(n), box: box(n) }));
        report.subject = { mode: layer.dataset.mode, recipe: layer.dataset.recipe, marks: marks.map(mark => {
          const b = box(mark);
          const actual = targetBoxes.find(({ box: a }) => ['x', 'y', 'width', 'height'].every(k => Math.abs(a[k] - b[k]) < 1));
          return { box: rect(b), target: actual?.target || null, visible: inView(b) };
        }) };
      } else if (node && !report.subject) report.subject = { node: inspect(node), withinFixture: root.contains(node) };
      const surfaces = layer ? [...layer.querySelectorAll('.kdl-motion-ink')].filter(e => !e.closest('[hidden]')) : node ? [node] : [];
      report.frames.push({ t: range(t), state: read(), surfaces: surfaces.map(sample) });
      if (t < windowMs) requestAnimationFrame(tick);
      else { report.after = read(); report.complete = true; }
    }
    requestAnimationFrame(tick);
  }
  for (const kind of kinds) document.addEventListener(kind, start, true);
}

export async function catalogAcceptance({ rows, go, js, q, cdp, until, pressKey, sleep, snapshot, capture }) {
  const audit = [], supplemental = [];
  const ev = (fn, ...args) => js(`(${fn})(${args.map(arg => JSON.stringify(arg)).join(',')})`);
  const studyIds = new Set();
  const caseIds = new Set(Object.keys(productCases));
  assert.equal(caseIds.size, 65);
  assert([...caseIds].every(id => rows.some(r => r.id === id)));
  function key(name, code, text) { return pressKey(name, code, text); }
  async function act({ selector, input, value }) {
    if (input === 'type' || input === 'next') {
      assert(await js(`(() => { const el=${q(selector)}; el?.scrollIntoView({block:'center',behavior:'instant'}); el?.focus();
        return el && document.activeElement===el && !el.disabled; })()`), `Control not focusable: ${selector}`);
      if (input === 'next') return key('ArrowDown', 40);
      await cdp('Input.dispatchKeyEvent', { type:'rawKeyDown', key:'a', code:'KeyA', windowsVirtualKeyCode:65, modifiers:2 });
      await cdp('Input.dispatchKeyEvent', { type:'keyUp', key:'a', code:'KeyA', windowsVirtualKeyCode:65, modifiers:2 });
      return cdp('Input.insertText', { text: value });
    }
    const point = await ev(selector => {
      const el = document.querySelector(selector);
      if (!el || el.matches(':disabled')) return null;
      el.scrollIntoView({ block:'center', behavior:'instant' });
      const r = el.getBoundingClientRect(), x = (r.left+r.right)/2, y = (r.top+r.bottom)/2;
      return el.contains(document.elementFromPoint(x,y)) ? { x,y } : null;
    }, selector);
    assert(point, `Control not hittable: ${selector}`);
    if (input === 'hover') return cdp('Input.dispatchMouseEvent', { type:'mouseMoved', ...point });
    await cdp('Input.dispatchMouseEvent', { type:'mousePressed', button:'left', clickCount:1, ...point });
    await cdp('Input.dispatchMouseEvent', { type:'mouseReleased', button:'left', clickCount:1, ...point });
  }
  function motionProof(frames) {
    const series = new Map();
    for (const frame of frames) for (const surface of frame.surfaces) {
      if (!surface.visible) continue;
      for (const [name, time, progress] of surface.animations) {
        if (!(time > 0 && progress > 0 && progress < 1)) continue;
        const key = `${surface.index}:${name}`;
        if (!series.has(key)) series.set(key, []);
        series.get(key).push({ t:frame.t, time, box:surface.box, values:surface.values });
      }
    }
    return [...series].filter(([, samples]) => new Set(samples.map(p => p.time)).size > 1 &&
      new Set(samples.map(p => JSON.stringify(p.values))).size > 1).map(([name, samples]) =>
      ({ name, count:samples.length, first:samples[0], last:samples.at(-1) }));
  }
  async function run(row, mode = '', width = 768, height = 900) {
    const result = { ...row, mode: mode || 'normal', viewport: [width, height], classification: 'unresolved' };
    try {
      await go(row, width, 'http', '', mode, height);
      const fixture = `[data-fixture=${JSON.stringify(row.fixture)}]`;
      const binding = await ev((id, anchor, f) => {
        const group = document.querySelector(`[data-motion-for="${id}"]`);
        const row = [...document.scripts].flatMap(s => (s.dataset.kdlMotion || '').split('\n')).map(line => line.split('|').map(s => s.trim())).find(r => r[0] === id);
        return { mode:group?.dataset.motionMode, withinOwner:document.getElementById(anchor)?.contains(document.querySelector(f)), recipe: row?.[4], selector: row?.[5], subject: row?.[6] };
      }, row.id, row.anchor, fixture);
      const study = binding.mode === 'study';
      result.subjectLabel = binding.subject;
      assert(binding.withinOwner && binding.selector && binding.mode === (caseIds.has(row.id) ? 'product' : 'study'), 'Missing, misplaced, or differently classified binding');
      if (study) studyIds.add(row.id);
      const [action, subject, expected, effect, setup = [], invariant = 'true', status = subject] = study ?
        [{ selector:`[data-motion-for="${row.id}"] button`, input:'click' }, '.kdl-motion-ink', /^$/, 'study'] : productCases[row.id];
      const instant = effect.startsWith('still:');
      Object.assign(result, { action, subject: study ? binding.selector : subject, expected: expected.toString(), requestedEffect: effect });
      if (setup.length) { for (const step of setup) { await act(step); await sleep(100); } }
      if (!study) await sleep(235); // Separate initial and prerequisite animations from measured input.
      const before = study && await snapshot(fixture);
      const kinds = {click:['click'], next:['change'], type:['input'], hover:['mouseover']}[action.input];
      const windowMs = study ? (mode ? 110 : 520) : action.input === 'hover' ? 650 : ['Beacon','Ridge'].includes(row.id) ? 830 : 300;
      const observedSubject = mode && ({ Beacon:'#beacon-summary', Ridge:'.ridge-panel [role=status]' })[row.id] || subject;
      if (observedSubject !== subject) { result.subject = observedSubject; result.requestedEffect = 'still: equivalent state readback (decorative motion suppressed)'; }
      await ev(observe, action.selector, kinds, observedSubject, fixture, study, row.id, binding.selector, instant ? 'opacity' : effect,
        study ? '.kdl-motion-evidence-placeholder' : status, invariant, windowMs);
      await act(action);
      const screenshot = capture && (width === 360 || (study && ['KSS-05','KDPV-02'].includes(row.id)));
      if (screenshot && study) {
        await sleep(150);
        result.pngSha256 = await capture(`${row.id}-${width}-${mode || 'normal'}`);
      }
      await until(() => js('window.catalogObservation.complete'), 'No completed observation after trusted input');
      const o = await js('window.catalogObservation');
      result.observed = { input:o.input, subject:o.subject, before:o.before, after:o.after,
        frames:o.frames.length, visible:o.frames.filter(f => f.surfaces.some(s => s.visible)).length,
        motion:motionProof(o.frames), observedAnimations:[...new Set(o.frames.flatMap(f => f.surfaces.flatMap(s => s.animations.map(a=>a[0]))))] };
      assert(o.input?.trusted && o.input.inViewport, 'No trusted activation of a control located in the viewport');
      assert(result.observed.visible >= 2, `Named surface had fewer than two visible frames (${JSON.stringify(o.frames[1]?.surfaces.slice(0,3))})`);
      if (study) {
        assert.equal(o.subject?.mode, mode ? 'still' : 'play');
        assert(o.subject.marks.length && o.subject.marks.every(m => m.target && m.visible), 'Ink not registered to visible authored target(s)');
        assert.equal(await snapshot(fixture), before, 'Study changed fixture state');
      } else {
        const matches = state => state.invariant && expected.test(state.text);
        assert(matches(o.after), `Expected ${expected} and invariant, observed ${JSON.stringify(o.after)}`);
        if (instant) {
          assert(!matches(o.before), 'Immediate outcome was already true before input');
          assert(o.frames.slice(0, 2).some(f => matches(f.state) && f.surfaces.some(s=>s.visible)), 'Expected immediate visible semantic outcome');
        }
        if (row.id === 'core.feedback.spinner') await until(() => js(`${q('#spinner-status')}.textContent.includes('Local check complete')`), 'Local check never completed');
      }
      if (mode || instant) {
        assert.deepEqual(result.observed.observedAnimations, [], 'Quiet or intentionally still subject animated');
        if (mode && observedSubject !== subject) assert.equal(await js(`${q(subject)}.getAnimations().length`), 0);
      }
      else assert(result.observed.motion.length, 'No changing rendered property on the animated, visible subject');
      if (screenshot && !study) result.pngSha256 = await capture(`${row.id}-${width}-${mode || 'normal'}`);
      result.classification = study ? (mode ? 'visible static study equivalent' : classifications.study) :
        instant ? classifications.still : mode ? 'visible static product equivalent' : classifications.motion;
    } catch (error) {
      result.failure = error.message;
      console.error(`${row.id} ${mode || 'normal'}: ${error.message}`);
    }
    return result;
  }
  const only = process.env.KDL_ACCEPTANCE_IDS?.split(',');
  for (const row of rows.filter(row => !only || only.includes(row.id))) {
    audit.push(await run(row));
    if (!caseIds.has(row.id)) {
      for (const mode of stillMode(row.id)) supplemental.push(await run(row, mode));
    }
    if (quietRegressions.has(row.id)) for (const mode of ['reduced', 'forced']) supplemental.push(await run(row, mode));
    if (specials.has(row.id)) for (const mode of ['', 'reduced', 'forced']) {
      const applied = ['Ridge','Beacon'].includes(row.id);
      supplemental.push(await run(row, mode, applied ? 1440 : 360, applied ? 900 : 480));
    }
  }
  if (!only) {
    assert.equal(audit.length, 108);
    assert.equal(studyIds.size, 43);
  }
  return { audit, supplemental, partial:!!only };
}
