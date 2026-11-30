/* Exact geometry read from the registered SVG masters in assets/signatures/.
   Catalog studies draw these coordinates; no offset artwork table is used. */
window.KDL_SIGNATURE_GEOMETRY = {
  'KSS-01': [
    { tag: 'path', attrs: { d: 'M16 48H80' }, trace: true }
  ],
  'KSS-02': [
    { tag: 'path', attrs: { d: 'M8 8H64L88 32V88H8Z' }, fill: true },
    { tag: 'path', attrs: { d: 'M64 8L88 32' }, trace: true }
  ],
  'KSS-03': [
    { tag: 'path', attrs: { d: 'M8 8H88V88H8Z' }, fill: true },
    { tag: 'path', attrs: { d: 'M8 64H88V88H8Z' }, fill: true }
  ],
  'KSS-04': [
    { tag: 'rect', attrs: { x: 8, y: 8, width: 80, height: 80 }, trace: true },
    { tag: 'path', attrs: { d: 'M8 24V8H24M72 88H88V72' }, trace: true }
  ],
  'KSS-05': [
    { tag: 'path', attrs: { d: 'M12 72L52 32' }, trace: true },
    { tag: 'path', attrs: { d: 'M28 80L68 40' }, trace: true },
    { tag: 'path', attrs: { d: 'M44 88L84 48' }, trace: true }
  ],
  'KSS-06': [
    { tag: 'circle', attrs: { cx: 48, cy: 48, r: 16 }, trace: true },
    { tag: 'circle', attrs: { cx: 48, cy: 48, r: 28 }, trace: true },
    { tag: 'circle', attrs: { cx: 48, cy: 48, r: 40 }, trace: true },
    { tag: 'path', attrs: { d: 'M48 48L76.284271 19.715729' }, trace: true },
    { tag: 'circle', attrs: { cx: 48, cy: 48, r: 6 }, fill: true },
    { tag: 'circle', attrs: { cx: 76.284271, cy: 19.715729, r: 3 }, fill: true }
  ],
  'KSS-07': [
    { tag: 'path', attrs: { d: 'M8 80H32V56H56V32H88' }, trace: true },
    { tag: 'circle', attrs: { cx: 88, cy: 32, r: 3 }, fill: true }
  ],
  'KSS-08': [
    { tag: 'path', attrs: { d: 'M12 12H84' }, trace: true },
    { tag: 'path', attrs: { d: 'M12 30H48' }, trace: true },
    { tag: 'path', attrs: { d: 'M12 44H48' }, trace: true },
    { tag: 'text', attrs: { x: 12, y: 80, 'font-size': 24 }, text: '01', fill: true }
  ],
  'KSS-09': [
    { tag: 'path', attrs: { d: 'M8 8L88 88' }, trace: true },
    { tag: 'path', attrs: { d: 'M8 88L88 8' }, trace: true },
    { tag: 'circle', attrs: { cx: 48, cy: 48, r: 6 }, fill: true }
  ],
  'KSS-10': [
    { tag: 'path', attrs: { d: 'M8 22H88' }, trace: true },
    { tag: 'path', attrs: { d: 'M8 40H70' }, trace: true },
    { tag: 'path', attrs: { d: 'M8 58H80' }, trace: true },
    { tag: 'path', attrs: { d: 'M8 80H32' }, trace: true }
  ]
};
