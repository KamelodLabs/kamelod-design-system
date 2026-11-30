// Catalog browser regression and evidence capture. No npm packages are required.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { release, tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { trustedScenarios } from './catalog_trusted_scenarios.mjs';
import { tooltipEscapeCases } from './catalog_tooltip_escape.mjs';

const root = process.cwd() + sep;
const chrome = process.argv[2];
const acceptance = process.argv.includes('--acceptance');
const escapeOnly = process.argv.includes('--tooltip-escape');
const evidenceArg = process.argv.slice(3).find(arg => !arg.startsWith('--'));
const evidence = evidenceArg && resolve(evidenceArg);
assert(chrome, 'Pass the path to a local Chrome or Chromium executable.');
assert(!evidence || (await stat(evidence)).isDirectory(), 'Evidence directory must already exist.');
let rows = (await readFile(join(root, 'catalog/coverage.csv'), 'utf8')).trim().split(/\r?\n/).slice(1)
  .map(line => line.split(',')).map(([family, id, path, anchor, fixture]) => ({ family, id, path, anchor, fixture }));
if (process.env.ONLY) rows = rows.filter(row => row.id === process.env.ONLY);
else {
  assert.equal(rows.length, 108);
  assert.equal(new Set(rows.map(row => row.path)).size, 47);
}
const reps = ['core.typography.heading', 'KP-003', 'B02', 'KDPV-02', 'KIAP-10', 'KSS-02', 'Beacon', 'Ridge'];
const themePages = [
  'blueprints/examples/consumer-application.html', 'blueprints/examples/productivity-workspace.html',
  'blueprints/examples/enterprise-operations.html', 'blueprints/examples/intelligence-workspace.html',
  'blueprints/examples/analytical-workspace.html', 'blueprints/examples/commerce-platform.html',
  'blueprints/examples/content-publishing.html', 'blueprints/examples/developer-platform.html',
  'blueprints/examples/financial-experience.html', 'blueprints/examples/health-wellness.html',
  'blueprints/examples/learning-experience.html', 'blueprints/examples/service-automation.html',
  'extensions/data-visualization/examples/pattern-studies.html', 'extensions/data-visualization/examples/charts.html',
  'extensions/intelligence/examples/pattern-studies.html', 'extensions/intelligence/examples/approval.html'
];
const temp = await mkdtemp(join(tmpdir(), 'kdl-motion-'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep) || !(await stat(path)).isFile()) throw Error();
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
    createReadStream(path).pipe(res);
  } catch {
    res.writeHead(req.url === '/favicon.ico' ? 204 : 404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const child = spawn(chrome, ['--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', '--disable-extensions', '--no-proxy-server',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${temp}`, 'about:blank'], { stdio: 'ignore' });
const closed = new Promise(resolve => child.once('close', resolve));
let ws;
let current = 'startup';
const report = [];
const screenshots = [];
const errors = [];
const loadedFiles = new Set();
const started = performance.now();

async function until(read, message) {
  for (let i = 0; i < 250; i++) {
    const value = await read();
    if (value) return value;
    await sleep(20);
  }
  assert.fail(message);
}

try {
  const port = await until(async () => (await readFile(join(temp, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0], 'Chrome did not start');
  const debug = `http://127.0.0.1:${port}`;
  const version = await (await fetch(`${debug}/json/version`)).json();
  const [page] = (await (await fetch(`${debug}/json/list`)).json()).filter(tab => tab.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  const pending = new Map();
  let serial = 0;
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    const waiter = pending.get(msg.id);
    if (waiter) {
      pending.delete(msg.id);
      if (msg.error) waiter.reject(Error(msg.error.message));
      else waiter.resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(`${current}: ${JSON.stringify(msg.params.exceptionDetails)}`);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(`${current}: ${JSON.stringify(msg.params.args)}`);
    if (msg.method === 'Network.requestWillBeSent' && msg.params.request.url !== 'about:blank' && !msg.params.request.url.startsWith('file:') &&
        !msg.params.request.url.startsWith(`${origin}/`) && !msg.params.request.url.startsWith('data:')) {
      errors.push(`${current}: unexpected request ${msg.params.request.url}`);
    }
    if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) errors.push(`${current}: ${msg.params.response.url} ${msg.params.response.status}`);
    if (msg.method === 'Network.responseReceived' && msg.params.response.status === 200) {
      const url = new URL(msg.params.response.url);
      const path = url.protocol === 'file:' ? fileURLToPath(url) :
        url.origin === origin ? resolve(root, '.' + decodeURIComponent(url.pathname)) : '';
      if (path.startsWith(root)) loadedFiles.add(path.slice(root.length).replaceAll(sep, '/'));
    }
  };
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  async function js(expression) {
    const { result, exceptionDetails } = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!exceptionDetails, exceptionDetails?.exception?.description || exceptionDetails?.text);
    return result.value;
  }

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  const modes = (mode = '') => cdp('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: mode === 'reduced' ? 'reduce' : 'no-preference' },
    { name: 'forced-colors', value: mode === 'forced' ? 'active' : 'none' }
  ] });
  async function go(row, width, via, prefix = '', mode = '', height = 900) {
    current = `${via}:${prefix || 'canonical'}:${row.id}:${width}:${mode || 'normal'}`;
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await modes(mode);
    const path = prefix ? `${prefix}/${row.path}` : row.path;
    const url = new URL(via === 'file' ? pathToFileURL(join(root, path)) : `${origin}/${path}`);
    url.searchParams.set('kdl', `${row.id}-${mode || 'normal'}-${Date.now()}`);
    url.hash = row.anchor || '';
    const navigation = await cdp('Page.navigate', { url: url.href });
    assert(!navigation.errorText, navigation.errorText);
    await until(() => js(`location.href === ${JSON.stringify(url.href)} && document.readyState === 'complete'`).catch(() => false), `Load timeout: ${current}`);
    await js('document.fonts.ready.then(() => true)');
  }
  const control = id => `[data-motion-for="${id}"]`;
  const button = id => `${control(id)} button`;
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const layer = '.kdl-motion-layer';
  const familyFor = row => rows.filter(candidate => candidate.path === row.path).map(candidate => candidate.id).sort();

  async function prepare(row, width) {
    current = current.replace(/:[^:]+:(\d+:)/, `:${row.id}:$1`);
    const prep = await js(`(() => {
      const group = ${q(control(row.id))};
      if (!group) return { missing: true };
      const fixture = ${q(`[data-fixture="${row.fixture}"]`)};
      group.scrollIntoView({ block: 'center', behavior: 'instant' });
      const b = group.querySelector('button');
      return { owner: group.dataset.motionOwner, mode: group.dataset.motionMode,
        inOwner: document.getElementById(group.dataset.motionOwner)?.contains(group) ?? false,
        behindSafeParent: !group.closest('form,fieldset,details,dialog,[popover],[role=menu],[role=tablist],[role=tabpanel],[hidden],[inert],[aria-hidden=true]'),
         height: b?.offsetHeight, width: b?.offsetWidth, viewport: innerWidth, focusable: b?.tabIndex === 0,
         instruction: group.hasAttribute('data-motion-instruction'), note: group.querySelector('.kdl-motion-note')?.textContent,
        fixture: !!fixture, idle: !document.querySelector('.kdl-motion-layer') };
    })()`);
    assert(!prep.missing, `No study or run control for ${row.id}`);
    assert(prep.idle && prep.fixture && prep.behindSafeParent && prep.inOwner, JSON.stringify(prep));
    assert.equal(prep.owner, row.anchor);
    assert.equal(prep.viewport, width);
    if (prep.instruction) assert(prep.mode === 'product' && !prep.focusable && prep.note, JSON.stringify(prep));
    else assert(prep.focusable && prep.width >= 44 && prep.height >= 44, JSON.stringify(prep));
    assert(prep.mode === 'product' || prep.mode === 'study', JSON.stringify(prep));
    return prep;
  }

  async function snapshot(scope = 'body') {
    return js(`(() => {
      const root = ${q(scope)} || document.body;
      const nodes = [root, ...root.querySelectorAll('*')].filter(n => !n.closest('.kdl-motion-control,.kdl-motion-layer,.kdl-motion-announcement'));
      return JSON.stringify(nodes.map(n => [n.tagName, n.id, n.value, n.checked, n.open, n.hidden, n.disabled,
        n.matches?.(':popover-open') ?? false,
        [...n.attributes].filter(a => a.name.startsWith('aria-')).map(a => [a.name, a.value]),
        n.childElementCount ? null : n.textContent]));
    })()`);
  }

  async function pressKey(key, code, text) {
    await cdp('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code: key === ' ' ? 'Space' : key,
      windowsVirtualKeyCode: code, ...(text ? { text, unmodifiedText: text } : {}) });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: code });
  }

  async function study(row, mode) {
    await js(`${q(button(row.id))}.click()`);
    const sample = await js(`(() => {
      const layer = ${q(layer)};
      if (!layer) return { missing: true };
      const animations = layer.getAnimations({ subtree: true });
      const marks = [...layer.querySelectorAll('.kdl-motion-mark')];
      const visible = marks.some(mark => {
        const r = mark.getBoundingClientRect(), s = getComputedStyle(mark);
        return r.width && r.height && r.right > 0 && r.x < innerWidth && r.bottom > 0 && r.y < innerHeight && +s.opacity > 0;
      });
      return { id: layer.dataset.motionCue, mode: layer.dataset.mode, recipe: layer.dataset.recipe,
        count: animations.length, durations: animations.map(a => a.effect.getTiming().duration),
        visible, marks: marks.length };
    })()`);
    assert(!sample.missing, `No study layer for ${row.id}`);
    assert.equal(sample.id, row.id);
    assert(sample.visible && sample.marks > 0, JSON.stringify(sample));
    if (mode) {
      assert.equal(sample.mode, 'still');
      assert.equal(sample.count, 0);
    } else {
      assert.equal(sample.mode, 'play');
      assert(sample.count > 0);
      assert(sample.durations.every(duration => duration >= 280 && duration <= 800), JSON.stringify(sample));
    }
    const before = await snapshot(`[data-fixture="${row.fixture}"]`);
    await js(`${q(button(row.id))}.click()`);
    assert.equal(await js(`${q(layer)} === null`), true);
    assert.equal(await snapshot(`[data-fixture="${row.fixture}"]`), before);
    return sample;
  }

  async function product(row, prep) {
    if (prep.instruction) return 'instruction';
    const before = await snapshot('body');
    const focus = await js(`(() => {
      const guide = ${q(button(row.id))};
      const fixture = document.getElementById(${JSON.stringify(row.anchor)});
      const owner = fixture.matches('[data-fixture]') ? fixture : fixture.querySelector('[data-fixture=${JSON.stringify(row.fixture)}]');
      const target = owner.querySelector(owner.dataset.kdlTrigger);
      const events = [];
      const watch = e => { if (e.target !== guide) events.push(e.type); };
      const types = ['click','input','change','submit'];
      types.forEach(t => document.addEventListener(t,watch,true));
      for (let i=0;i<2;i++) { guide.focus(); guide.click(); }
      types.forEach(t => document.removeEventListener(t,watch,true));
      return { events, focused: document.activeElement === target, retained: document.activeElement === guide,
        unavailable: !!guide.parentElement.querySelector('.kdl-motion-status').textContent };
    })()`);
    assert.deepEqual(focus.events, []);
    assert(focus.focused || (focus.retained && focus.unavailable), `Guide focused outside its named target: ${row.id}`);
    assert.equal(await js(`${q(layer)} === null`), true, 'Product guide created a catalog overlay');
    assert.equal(await snapshot('body'), before, `Product guide changed specimen state: ${row.id}`);
    return focus.focused ? 'focused' : 'unavailable';
  }

  async function checkRow(row, via, prefix = '', mode = '') {
    await go(row, 360, via, prefix, mode);
    const prep = await prepare(row, 360);
    if (prep.mode === 'study') {
      const sample = await study(row, mode);
      report.push({ id: row.id, family: row.family, path: row.path, anchor: row.anchor, via, edition: prefix || 'canonical',
        width: 360, mode: mode || 'study', classification: mode ? 'static equivalent (study)' : 'study only',
        recipe: sample.recipe, marks: sample.marks, animations: sample.count });
    } else {
      const guide = await product(row, prep);
      report.push({ id: row.id, family: row.family, path: row.path, anchor: row.anchor, via, edition: prefix || 'canonical',
        width: 360, mode: mode || 'product', classification: 'binding / guide only', guide });
    }
  }

  async function checkRows(selection, via, prefix = '', mode = '') {
    for (const row of selection) await checkRow(row, via, prefix, mode);
  }

  if (!acceptance && !escapeOnly && !process.env.KDL_TRUSTED_ONLY) {
  // The canonical directory is a no-script index even when JavaScript is enabled.
  if (!process.env.ONLY) {
    await go({ id: 'directory', path: 'catalog/index.html' }, 360, 'file');
    assert.deepEqual(await js(`[...document.querySelectorAll('.catalog-directory .specimen a[href*="#"]')].map(a => a.getAttribute('href')).sort()`),
      rows.map(row => `../${row.path}#${row.anchor}`).sort());
    assert.equal(await js('document.scripts.length'), 0);
  }

  await checkRows(rows, 'file');
  await checkRows(rows, 'http', '', 'reduced');
  await checkRows(rows, 'http', '', 'forced');
  if (!process.env.ONLY) {
    for (const [edition, count] of [['dist/product-kit', 62], ['dist/agent-context', 60]]) {
      const shipped = rows.filter(r => r.family === 'component' || r.family === 'core' ||
        (edition.endsWith('product-kit') && ['Beacon', 'B02'].includes(r.id)));
      assert.equal(shipped.length, count);
      await checkRows(shipped, 'file', edition);
    }
  }

  // Theme and density are real on every blueprint and extension page.
  for (const path of themePages) {
    await go({ id: 'theme', path, anchor: '' }, 360, 'http');
    for (const [theme, density] of [['dark', 'compact'], ['amoled', 'comfortable'], ['light', 'standard'], ['system', 'standard']]) {
      await js(`(() => {
        const a = document.querySelector('#appearance'), d = document.querySelector('#density');
        if (!a || !d) return false;
        a.value = ${JSON.stringify(theme)}; a.dispatchEvent(new Event('change'));
        d.value = ${JSON.stringify(density)}; d.dispatchEvent(new Event('change'));
        return true;
      })()`);
      const state = await js(`({ theme: document.documentElement.dataset.theme, density: document.documentElement.dataset.density,
        background: getComputedStyle(document.body).backgroundColor })`);
      assert(['light', 'dark', 'amoled'].includes(state.theme), JSON.stringify({ path, theme, state }));
      if (theme !== 'system') assert.equal(state.theme, theme, `${path} ${theme}`);
      assert.equal(state.density, density, `${path} ${density}`);
      assert.notEqual(state.background, 'rgba(0, 0, 0, 0)', `${path} background`);
    }
    report.push({ id: `theme:${path}`, mode: 'theme/density' });
  }

  // Keyboard activation reaches the real control and the study surface.
  for (const id of ['core.typography.heading', 'KP-006', 'B06']) {
    const row = rows.find(candidate => candidate.id === id);
    await go(row, 360, 'http');
    const prep = await prepare(row, 360);
    await js(`(() => {
      const b = ${q(button(id))};
      const stops = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]')]
        .filter(n => n.tabIndex >= 0 && !n.disabled && n.getClientRects().length && !n.closest('[inert]'));
      stops[stops.indexOf(b) - 1]?.focus({ preventScroll: true });
    })()`);
    await pressKey('Tab', 9);
    assert(await js(`document.activeElement === ${q(button(id))} && ${q(button(id))}.matches(':focus-visible')`), `Focus for ${id}`);
    const before = await snapshot('body');
    await pressKey('Enter', 13, '\r');
    if (prep.mode === 'study') {
      assert(await js(`!!${q(layer)}`), `Enter did not start study for ${id}`);
      await pressKey('Escape', 27);
      assert(await js(`${q(layer)} === null`), `Escape did not clear study for ${id}`);
    } else {
      assert.equal(await snapshot('body'), before, `Enter operated ${id}`);
      const expected = id === 'B06' ? '#supply-cart button' : button(id);
      assert(await js(`document.activeElement === ${q(expected)}`), `Focus after Enter on ${id}`);
    }
    report.push({ id, mode: 'keyboard' });
  }

  // No-JS fallback keeps the static initial values and never injects a control.
  await cdp('Emulation.setScriptExecutionDisabled', { value: true });
  for (const id of ['KDPV-01', 'KDPV-06', 'KDPV-11', 'KIAP-02', 'B05', 'B06', 'B08', 'B12']) {
    const row = rows.find(candidate => candidate.id === id);
    await cdp('Page.navigate', { url: 'about:blank' });
    await go(row, 360, 'http');
    const text = await js(`document.body.innerText`);
    const expected = {
      'KDPV-01': '59 / 78 samples', 'KDPV-06': '5 of 5 stations', 'KDPV-11': '59 samples across 3 reporting stations',
      'KIAP-02': 'Included: Shift log', B05: '184', B06: '2 supplies', B08: '0 validation attempts', B12: '0 dry tests recorded'
    }[id];
    assert(text.includes(expected), `No-JS initial value missing for ${id}: ${expected}`);
    assert(await js(`document.querySelectorAll('[data-motion-for],.kdl-motion-layer').length === 0 && !!document.getElementById(${JSON.stringify(row.anchor)})`));
    report.push({ id, mode: 'script disabled' });
  }
  await cdp('Emulation.setScriptExecutionDisabled', { value: false });

  }
  assert.deepEqual(errors, [], 'Unexpected console errors or network requests');

  async function capture(name, clip) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
    const png = Buffer.from(data, 'base64');
    if (evidence) {
      const out = join(evidence, `${name}.png`);
      await writeFile(out, png, { flag: 'wx' });
      screenshots.push(out);
    }
    return createHash('sha256').update(png).digest('hex');
  }

  const browser = { rows, go, js, q, cdp, until, modes, button, snapshot, pressKey, sleep, capture: evidence ? capture : undefined };
  const digest = async paths => Object.fromEntries(await Promise.all([...new Set(paths)].sort().map(async path => [path,
    createHash('sha256').update(await readFile(join(root, path))).digest('hex')])));
  const tooltip = await tooltipEscapeCases(browser);
  const tooltipFailures = tooltip.filter(row => row.result !== 'Passed');
  console.log(JSON.stringify({ tooltipCells: tooltip.length, passed: tooltip.length - tooltipFailures.length,
    surfaces: tooltip.flatMap(row => row.surfaces).length, errors }));
  if (escapeOnly) {
    if (tooltipFailures.length || errors.length) process.exitCode = 1;
  } else if (acceptance) {
    const { catalogAcceptance } = await import('./catalog_acceptance.mjs');
    const { audit, supplemental, partial } = await catalogAcceptance(browser);
    const failures = [...audit, ...supplemental].filter(row => row.classification === 'unresolved');
    const counts = Object.fromEntries([...Map.groupBy(audit, row => row.classification)].map(([k,v]) => [k,v.length]));
    console.log(JSON.stringify({ browser:version.Browser, canonical:audit.length, supplemental:supplemental.length, counts,
      failures:failures.map(({id,mode,viewport,failure}) => ({id, mode, viewport, failure})), errors,
      elapsed:+((performance.now()-started)/1000).toFixed(2) }));
    if (evidence) {
      assert(!partial, 'Partial runs cannot emit the canonical acceptance record');
      const artifacts = ['canonical-ledger.jsonl', 'supplemental.jsonl', 'input-hashes.jsonl', 'tooltip-escape.jsonl'];
      const write = (file, data) => writeFile(join(evidence, file), data.map(row => JSON.stringify(row)).join('\n') + '\n', { flag:'wx' });
      await write(artifacts[0], audit);
      await write(artifacts[1], supplemental);
      await write(artifacts[2], [{ subjectFiles:await digest([...loadedFiles, 'catalog/coverage.csv', 'tools/tests/catalog_motion_browser.mjs',
        'tools/tests/catalog_acceptance.mjs', 'tools/tests/catalog_acceptance_cases.mjs', 'tools/tests/catalog_tooltip_escape.mjs',
        'components/overlays/tooltip/contract.yaml']), errors }]);
      await write(artifacts[3], tooltip);
      const record = {
        id:'browser.catalog-motion-acceptance', check:'Canonical catalog visible-motion and immediate-state acceptance',
        result: failures.length || tooltipFailures.length || errors.length ? 'Failed' : 'Passed', method:'automated-browser',
        tool:{ name:'Chrome DevTools Protocol', version:version['Protocol-Version'], node:process.version },
        environment:{ os:`${process.platform} ${release()}`, browser:version.Browser, viewport:'768×900 primary, 360×480 representative; DPR 1',
          appearance:'default, reduced motion and emulated forced colors', density:'standard' },
        target:'108 canonical fixtures over a local loopback server; Tooltip in the canonical reference and both offline editions',
        command:`node tools/tests/catalog_motion_browser.mjs "${chrome}" "${evidenceArg}" --acceptance`,
        artifacts:[...artifacts.map(p=>join(evidence,p)), ...screenshots].map(path=>path.slice(root.length).replaceAll(sep,'/')),
        findings:[`${audit.length} canonical rows: ${JSON.stringify(counts)}`, `${supplemental.length} additional mode/viewport rows; ${failures.length} unresolved cases combined.`,
          `${tooltip.length - tooltipFailures.length}/${tooltip.length} Tooltip Escape cells passed on both authored surfaces.`,
          `${errors.length} captured exceptions, console errors or unexpected network requests.`],
        limitations:['One Chromium build, authored branches and viewport samples only. Not a perceptual, performance, assistive-technology, or release attestation.'],
        timestamp:new Date().toISOString()
      };
      await writeFile(join(evidence, 'browser-inspection.json'), JSON.stringify(record,null,2) + '\n', {flag:'wx'});
    }
    if (failures.length || tooltipFailures.length || errors.length) process.exitCode = 1;
  } else {
  assert.equal(tooltipFailures.length, 0, 'Tooltip Escape regression');
  const scenarios = await trustedScenarios(browser);
  assert.deepEqual(errors, [], 'Unexpected console errors or network requests while exercising the catalog');
  if (evidence) {
    const relative = path => path.slice(root.length).replaceAll(sep, '/');
    const ledger = join(evidence, 'per-id.jsonl');
    await writeFile(ledger, report.map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx' });
    const matrix = join(evidence, 'trusted-scenarios.jsonl');
    const paths = [...new Set([...loadedFiles, ...scenarios.map(s => s.path), ...rows.map(r => r.path),
      'catalog/coverage.csv', 'catalog/index.html', 'examples/shared/reference.js', 'examples/shared/specimen-motion.css',
      'examples/shared/catalog-motion.js', 'examples/shared/catalog-motion.css', 'tools/tests/catalog_motion_browser.mjs',
      'tools/tests/catalog_trusted_scenarios.mjs'])].sort();
    const subjectFiles = await digest(paths);
    await writeFile(matrix, [{ subjectFiles, errors }, ...scenarios].map(row => JSON.stringify(row)).join('\n') + '\n', { flag: 'wx' });
    const record = {
      id: 'browser.catalog-product-audit', check: 'Catalog bindings and independently sampled trusted-input scenarios', result: 'Passed', method: 'automated-browser',
      tool: { name: 'Chrome DevTools Protocol', version: version['Protocol-Version'], node: process.version },
      environment: { os: `${process.platform} ${release()}`, browser: version.Browser, viewport: '360×186, 360×480; 360, 768, 1440 × 900 CSS px; DPR 1', appearance: 'Specimen defaults, dark, amoled, forced colors', density: 'standard, compact, comfortable' },
      target: '108 canonical catalog owners, both offline editions and 16 blueprint/extension pages',
      command: `node tools/tests/catalog_motion_browser.mjs "${chrome}" "${process.argv[3]}"`,
      artifacts: [ledger, matrix, ...screenshots].map(relative),
      findings: [
        `${report.length} catalog and supporting check rows. Binding rows measure guide integrity or study behavior, not product motion.`,
        `${scenarios.length} trusted-input cases. Measurements, observed state and classification are recorded per case. Unlisted actions and IDs are not measured.`,
        'No observed console errors or nonlocal page requests.',
        `Elapsed ${((performance.now()-started)/1000).toFixed(2)} seconds.`
      ],
      limitations: ['Chromium, sampled cases only; viewport/style samples are not a rendering performance benchmark or proof of production flows.',
        'No manual assistive technology, human visual approval or signature recognition.'],
      timestamp: new Date().toISOString()
    };
    await writeFile(join(evidence, 'browser-inspection.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
  }
  console.log(JSON.stringify({ browser: version.Browser, protocol: version['Protocol-Version'], replay: report.filter(r => ['study', 'product'].includes(r.mode) && r.edition === 'canonical').length, rows: report.length, trustedCases: scenarios.length,
    elapsed: +((performance.now()-started)/1000).toFixed(2), results: Object.fromEntries([...Map.groupBy(report, r => r.mode)].map(([name, hits]) => [name, hits.length])) }));
  }
} catch (error) {
  console.error(current, error);
  process.exitCode = 1;
} finally {
  ws?.close();
  server.closeAllConnections();
  server.close();
  child.kill();
  await closed;
  await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }).catch(error => console.error(error.message));
}
