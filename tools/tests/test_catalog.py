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
                source_files = re.findall(r'<summary>Source files</summary><p><a href="([^"]+)">Page markup</a> · <a href="([^"]+)">', text)
                self.assertEqual(len(fragments) + len(source_files), len(re.findall(r'<div class="sample"[^>]*>', text)), page)
                for markup_path, script_path in source_files:
                    self.assertEqual((page.parent / markup_path).resolve(), page.resolve())
                    self.assertTrue((page.parent / script_path).is_file(), script_path)
                    self.assertIn(f'src="{script_path}"', text)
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

    def test_beacon_is_discoverable_only_in_full_gallery_and_product_kit(self):
        paths = [f'examples/beacon-check.{ext}' for ext in ('html', 'css', 'js')]
        for edition in (ROOT, ROOT / 'dist/product-kit'):
            gallery = (edition / 'examples/index.html').read_text('utf8')
            self.assertRegex(gallery, r'href="beacon-check\.html">Beacon Check(?:<|\s)')
            page = (edition / paths[0]).read_text('utf8')
            self.assertIn('href="index.html"', page)
            for target in re.findall(r'(?:href|src)="([^"#]+)"', page):
                self.assertTrue((edition / 'examples' / target).is_file(), target)
            for path in paths:
                self.assertEqual((edition / path).read_bytes(), (ROOT / path).read_bytes())
        context = ROOT / 'dist/agent-context'
        self.assertNotIn('beacon-check', (context / 'examples/index.html').read_text('utf8'))
        self.assertFalse(any((context / path).exists() for path in paths))

    def test_ridge_lab_is_only_linked_and_shipped_in_full_repository(self):
        base = 'labs/ridge-observatory'
        path = f'{base}/index.html'
        gallery = (ROOT / 'examples/index.html').read_text('utf8')
        self.assertIn('id="opt-in-labs"', gallery)
        self.assertEqual(gallery.count(f'href="../{path}"'), 1)
        page = (ROOT / path).read_text('utf8')
        self.assertIn('href="../../examples/index.html"', page)
        for target in re.findall(r'(?:href|src)="([^"#]+)"', page):
            self.assertTrue((ROOT / base / target).is_file(), target)
        for edition in ('product-kit', 'agent-context'):
            kit = ROOT / 'dist' / edition
            self.assertNotIn('ridge-observatory', (kit / 'examples/index.html').read_text('utf8'))
            self.assertFalse((kit / base).exists())
            manifest = kit / 'checksums.sha256'
            self.assertNotIn('ridge-observatory', manifest.read_text('utf8'))

    def test_region_destinations_and_pattern_tasks(self):
        articles = []
        for page in (ROOT / 'blueprints/examples').glob('*.html'):
            for body in re.findall(r'<article [^>]*id="region-[^"]+">(.*?)</article>', page.read_text('utf8'), re.S):
                target = re.search(r'href="([^"]+)"', body)[1]
                self.assertTrue((page.parent / target).is_file(), target)
                articles.append(re.search(r'<p>(.*?)</p>', body)[1])
        self.assertEqual(len(set(articles)), 16)
        for page in (ROOT / 'patterns/examples').glob('*.html'):
            self.assertNotRegex(page.read_text('utf8'), 'Example input|Validate locally|flow reference only')
