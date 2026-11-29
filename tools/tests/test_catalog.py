"""Catalog-wide authoring regressions (no browser or third-party parser needed)."""
import html
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class ReferenceCatalog(unittest.TestCase):
    def test_disclosures_match_published_examples(self):
        for location in ('components', 'patterns/examples', 'extensions'):
            for page in (ROOT / location).rglob('*.html'):
                text = page.read_text('utf8')
                fragments = re.findall(r'<summary>Source fragment</summary><p>(.*?)</p><pre><code>(.*?)</code></pre>', text, re.S)
                self.assertEqual(len(fragments), text.count('<div class="sample">'), page)
                for requirements, escaped in fragments:
                    markup = html.unescape(escaped)
                    self.assertTrue(markup.startswith('<div class="sample">'), page)
                    self.assertIn(markup, text, page)
                    if 'data-demo-action' in markup:
                        self.assertIn('role="status"', markup)
                        self.assertIn('reference.js', requirements)

    def test_every_contract_has_a_disclosed_specimen(self):
        contracts = list((ROOT / 'components').rglob('contract.yaml'))
        self.assertEqual(len(contracts), 48)
        for contract in contracts:
            for path, marker in re.findall(r'- file: (components/.*?\.html)\s+marker: ([\w-]+)', contract.read_text('utf8')):
                section = (ROOT / path).read_text('utf8').split(f'<!-- COMPONENT: {marker} -->')[1].split('<!-- END COMPONENT:')[0]
                self.assertIn('<summary>Source fragment</summary>', section, contract)

    def test_distinct_chart_series_and_named_headers(self):
        text = (ROOT / 'extensions/data-visualization/examples/charts.html').read_text('utf8')
        tables = re.findall('<table>(.*?)</table>', text, re.S)
        self.assertEqual(len(tables), 6)
        self.assertEqual(len({tuple(re.findall('<td>(.*?)</td>', t)) for t in tables}), 6)
        for table in tables:
            self.assertIn('<caption>', table)
            self.assertIn('scope="row"', table)

    def test_handoff_is_canonical_only(self):
        target = 'blueprints/examples/enterprise-operations.html'
        self.assertIn(target, (ROOT / 'registries/blueprints.yaml').read_text())
        self.assertIn(target, (ROOT / 'examples/index.html').read_text('utf8'))
        self.assertIn('extensions: []', (ROOT / 'blueprints/specifications/b03.yaml').read_text())
        for kit in ('product-kit', 'agent-context'):
            self.assertFalse((ROOT / 'dist' / kit / target).exists())

    def test_region_destinations_and_pattern_tasks(self):
        articles = []
        for page in (ROOT / 'blueprints/examples').glob('*.html'):
            for body in re.findall(r'<article [^>]*id="region-[^"]+">(.*?)</article>', page.read_text('utf8')):
                target = re.search(r'href="([^"]+)"', body)[1]
                self.assertTrue((page.parent / target).is_file(), target)
                articles.append(re.search(r'<p>(.*?)</p>', body)[1])
        self.assertEqual(len(set(articles)), 16)
        for page in (ROOT / 'patterns/examples').glob('*.html'):
            self.assertNotRegex(page.read_text('utf8'), 'Example input|Validate locally|flow reference only')
