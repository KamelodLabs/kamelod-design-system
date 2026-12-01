"""Fail closed on missing, duplicate or unshipped catalog motion bindings."""
from collections import Counter
import csv
import os
from pathlib import Path
import shutil
import subprocess
import unittest

from test_catalog_coverage import Page, ROOT
from test_specimen_journeys import CHROME

DOMAINS = ('components', 'patterns/examples', 'blueprints/examples', 'extensions', 'catalog', 'labs', 'examples')


class CatalogMotion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ROOT / 'catalog/coverage.csv').open(encoding='utf8', newline='') as stream:
            cls.ledger = list(csv.DictReader(stream))

    def bindings(self, base):
        found = []
        for domain in DOMAINS:
            for path in (base / domain).rglob('*.html'):
                page = Page(path)
                bindings = [n for n in page.nodes if 'data-kdl-motion' in n.attrs]
                if not bindings:
                    continue
                with self.subTest(path=path.relative_to(base)):
                    self.assertEqual(len(bindings), 1)
                    script = bindings[0]
                    self.assertEqual(script.tag, 'script')
                    self.assertIn('defer', script.attrs)
                    self.assertNotIn('type', script.attrs)
                    self.assertEqual((path.parent / script.attrs['src']).resolve(), base / 'examples/shared/catalog-motion.js')
                    self.assertTrue((base / 'examples/shared/catalog-motion.js').is_file())
                    self.assertTrue((base / 'examples/shared/catalog-motion.css').is_file())
                    self.assertFalse(any('data-motion-for' in node.attrs or 'data-motion-cue' in node.attrs for node in page.nodes))
                    for binding in script.attrs['data-kdl-motion'].strip().splitlines():
                        fields = [part.strip() for part in binding.split('|')]
                        self.assertEqual(len(fields), 8)
                        identifier, anchor, fixture, family, recipe, selector, subject, note = fields
                        self.assertTrue(all(fields))
                        self.assertNotRegex(selector, r'(^|,)\s*(\*|html|body|main|:root|:scope|\[data-fixture[^\]]*\])\s*(,|$)')
                        self.assertNotIn('motion-button', selector)
                        self.assertNotIn('motion-control', selector)
                        self.assertNotIn('pre code', selector)
                        self.assertGreaterEqual(len(note.split()), 6)
                        self.assertEqual(page.ids[anchor], 1)
                        owner = next(node for node in page.nodes if node.attrs.get('id') == anchor)
                        self.assertEqual(sum(n.attrs.get('data-fixture') == fixture for n in owner.walk()), 1)
                        found.append((family, identifier, path.relative_to(base).as_posix(), anchor, fixture))
        return Counter(found)

    def test_canonical_binding_bijection(self):
        parts = ('layer', 'id', 'path', 'anchor', 'fixture')
        expected = Counter(tuple(row[key] for key in parts) for row in self.ledger)
        self.assertEqual(sum(expected.values()), 108)
        self.assertEqual(len({row[2] for row in expected}), 47)
        self.assertEqual(self.bindings(ROOT), expected)

    def test_editions_have_only_their_local_bindings(self):
        for edition, extra in (('agent-context', set()), ('product-kit', {'B02', 'Beacon'})):
            with self.subTest(edition=edition):
                expected = Counter(tuple(row[key] for key in ('layer', 'id', 'path', 'anchor', 'fixture'))
                                   for row in self.ledger if row['layer'] in {'component', 'core'} or row['id'] in extra)
                self.assertEqual(sum(expected.values()), 60 + len(extra))
                self.assertEqual(self.bindings(ROOT / 'dist' / edition), expected)

    @unittest.skipUnless(
        os.getenv('KDL_BROWSER_ACCEPTANCE') == '1'
        and os.getenv('CHROME_BIN')
        and Path(os.getenv('CHROME_BIN')).is_file()
        and shutil.which('node'),
        'Set KDL_BROWSER_ACCEPTANCE=1 and CHROME_BIN for browser acceptance',
    )
    def test_browser_replays_real_specimens(self):
        command = ['node', 'tools/tests/catalog_motion_browser.mjs', CHROME]
        result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf8', timeout=420)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('"replay":108', result.stdout)


if __name__ == '__main__':
    unittest.main()
