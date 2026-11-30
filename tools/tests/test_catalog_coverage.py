"""Registry/source/edition checks. A source probe is not a browser or AT result."""
import csv
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from kdl import load

VOID = set('area base br col embed hr img input link meta param source track wbr'.split())


class Element:
    def __init__(self, tag='', attrs=()):
        self.tag = tag
        self.attrs = dict(attrs)
        self.children = []
        self.text = []

    def walk(self):
        yield self
        for child in self.children:
            yield from child.walk()


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.root = Element()
        self.open = [self.root]
        self.feed(path.read_text(encoding='utf8'))
        self.nodes = list(self.root.walk())
        self.ids = Counter(node.attrs['id'] for node in self.nodes if 'id' in node.attrs)

    def handle_starttag(self, tag, attrs):
        node = Element(tag, attrs)
        self.open[-1].children.append(node)
        if tag not in VOID:
            self.open.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.open) - 1, 0, -1):
            if self.open[i].tag == tag:
                del self.open[i:]
                break

    def handle_data(self, data):
        self.open[-1].text.append(data)


REGISTRIES = {
    'component': ('registries/components.yaml', 'components'),
    'core': ('registries/patterns.yaml', 'patterns'),
    'blueprint': ('registries/blueprints.yaml', 'blueprints'),
    'data': ('extensions/data-visualization/registry.yaml', 'patterns'),
    'intelligence': ('extensions/intelligence/registry.yaml', 'patterns'),
    'signature': ('registries/signatures.yaml', 'signatures'),
}
APPLIED = {'Beacon': 'examples/beacon-check.html', 'Ridge': 'labs/ridge-observatory/index.html'}
FRAMING = {'button', 'input', 'select', 'textarea', 'output', 'dialog', 'details', 'dl', 'ol', 'ul',
           'table', 'figure', 'aside', 'article', 'pre', 'hr', 'nav', 'strong', 'h5', 'header'}


class CatalogCoverage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (ROOT / 'catalog/coverage.csv').open(encoding='utf8', newline='') as stream:
            cls.rows = list(csv.DictReader(stream))
        cls.registry = {layer: load(ROOT / filename)[key] for layer, (filename, key) in REGISTRIES.items()}
        cls.expected = {(layer, row['id']): row for layer, records in cls.registry.items() for row in records}
        cls.expected.update({('applied', name): {'specimen': path} for name, path in APPLIED.items()})

    def test_registry_source_and_fixture_bijection(self):
        self.assertEqual(Counter(row['layer'] for row in self.rows), {
            'component': 48, 'core': 12, 'blueprint': 12, 'data': 12, 'intelligence': 12, 'signature': 10, 'applied': 2})
        self.assertEqual(Counter((row['layer'], row['id']) for row in self.rows), Counter(self.expected.keys()))
        self.assertEqual(len({row['fixture'] for row in self.rows}), len(self.rows))
        self.assertEqual(len({(row['path'], row['anchor']) for row in self.rows}), len(self.rows))
        domains = ('components', 'patterns/examples', 'blueprints/examples', 'extensions', 'catalog', 'labs', 'examples')
        found = Counter((str(path.relative_to(ROOT).as_posix()), node.attrs['data-fixture'])
                        for domain in domains for path in (ROOT / domain).rglob('*.html')
                        for node in Page(path).nodes if 'data-fixture' in node.attrs)
        self.assertEqual(found, Counter((row['path'], row['fixture']) for row in self.rows))
        self.assertEqual(len({r['path'] for r in self.rows if r['layer'] == 'component'}), 22)
        self.assertEqual(len({r['path'] for r in self.rows if r['layer'] == 'core'}), 7)

    def test_directory_links_each_exact_catalog_id_once_without_scripts(self):
        source = ROOT / 'catalog/index.html'
        page = Page(source)
        self.assertFalse(any(node.tag == 'script' for node in page.nodes))
        expected = {f"../{row['path']}#{row['anchor']}": row['id'] for row in self.rows}
        links = [node for node in page.nodes if node.tag == 'a' and node.attrs.get('href', '').startswith('../')
                 and urlsplit(node.attrs['href']).fragment]
        self.assertEqual(Counter(node.attrs['href'] for node in links), Counter(expected.keys()))
        for link in links:
            with self.subTest(href=link.attrs['href']):
                self.assertIn(expected[link.attrs['href']], ' '.join(text for node in link.walk() for text in node.text))

    def test_each_anchor_contains_material_structure(self):
        parsed = {}
        for row in self.rows:
            layer, identifier, path, anchor, fixture, probe = (row[k] for k in ('layer', 'id', 'path', 'anchor', 'fixture', 'source-probe'))
            with self.subTest(id=identifier):
                expected = self.expected[layer, identifier]
                source = ROOT / path
                self.assertTrue(source.resolve().is_relative_to(ROOT) and source.is_file(), path)
                if path not in parsed:
                    parsed[path] = Page(source)
                page = parsed[path]
                self.assertEqual(page.ids[anchor], 1, anchor)
                target = next(n for n in page.nodes if n.attrs.get('id') == anchor)
                nodes = list(target.walk())
                fixtures = [n for n in nodes if n.attrs.get('data-fixture') == fixture]
                self.assertEqual(len(fixtures), 1)
                tags = {n.tag for n in fixtures[0].walk()}
                self.assertTrue(set(probe.split('+')) <= tags, (probe, tags))
                self.assertTrue(tags & FRAMING, 'Fixture is only a label, link, or prose')
                self.assertTrue(any(n.tag in {'h1', 'h2', 'h3'} and ''.join(n.text).strip() for n in nodes))
                if layer == 'component':
                    self.assertEqual(path, expected['sheet'])
                else:
                    self.assertEqual(target.attrs.get('data-study'), identifier)
                if layer in {'component', 'core'}:
                    text = source.read_text(encoding='utf8')
                    marker = expected.get('marker', identifier.lower())
                    opening, closing = f'<!-- COMPONENT: {marker} -->', f'<!-- END COMPONENT: {marker} -->'
                    self.assertEqual((text.count(opening), text.count(closing)), (1, 1))
                    self.assertIn(f'data-kdl-specimen="{marker}"', text.split(opening)[1].split(closing)[0])
                    if layer == 'component':
                        self.assertIn(f'data-fixture="{fixture}"', text.split(opening)[1].split(closing)[0])
                if layer in {'blueprint', 'applied'}:
                    self.assertEqual(path, expected['specimen'])
                if layer == 'blueprint':
                    contract = load(ROOT / expected['contract'])
                    self.assertEqual(Counter(n.attrs['data-region'] for n in nodes if 'data-region' in n.attrs), Counter(contract['spatial-composition']))
                    self.assertEqual([target.attrs['data-extension']] if 'data-extension' in target.attrs else [], contract['extensions'])
                if layer == 'signature':
                    images = [(source.parent / n.attrs['src']).resolve() for n in nodes if n.tag == 'img']
                    self.assertEqual(images, [ROOT / expected['asset']])
                if layer in {'data', 'intelligence'}:
                    self.assertTrue(source.is_relative_to((ROOT / expected['contract']).parents[1]))

    def test_reference_paths_and_edition_boundaries(self):
        pages = {r['path'] for r in self.rows} | {'examples/index.html', 'catalog/index.html'}
        parsed = {}
        def get_page(file):
            if file not in parsed:
                parsed[file] = Page(file)
            return parsed[file]

        for relative in sorted(pages):
            source = ROOT / relative
            page = get_page(source)
            self.assertFalse([i for i, amount in page.ids.items() if amount != 1], relative)
            for node in page.nodes:
                attr = 'src' if 'src' in node.attrs else 'href' if 'href' in node.attrs else None
                if not attr:
                    continue
                link = urlsplit(node.attrs[attr])
                self.assertFalse(link.scheme or link.netloc, (relative, node.attrs[attr]))
                target = (source.parent / unquote(link.path)).resolve() if link.path else source
                self.assertTrue(target.is_relative_to(ROOT) and target.is_file(), (relative, node.attrs[attr]))
                if link.fragment and target.suffix == '.html':
                    self.assertEqual(get_page(target).ids[unquote(link.fragment)], 1, (relative, node.attrs[attr]))
                layers = target.relative_to(ROOT).parts
                if relative.startswith(('components/', 'patterns/')):
                    self.assertNotIn(layers[0], {'catalog', 'blueprints', 'extensions', 'labs'}, relative)
                if relative.startswith('extensions/') and layers[0] == 'extensions':
                    self.assertEqual(layers[1], Path(relative).parts[1], relative)
                if relative.startswith('blueprints/') and layers[0] == 'extensions':
                    binding = next(r for r in self.registry['blueprint'] if r['specimen'] == relative)
                    self.assertIn(layers[1], load(ROOT / binding['contract'])['extensions'], relative)
                if node.tag == 'script':
                    self.assertNotRegex(target.read_text(encoding='utf8'), r'\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(', relative)

        for edition in ('product-kit', 'agent-context'):
            base = ROOT / 'dist' / edition
            for path in ('catalog', 'extensions', 'labs'):
                self.assertFalse((base / path).exists(), (edition, path))
            expected = {'B02'} if edition == 'product-kit' else set()
            actual = {r['id'] for r in self.registry['blueprint'] if (base / r['specimen']).exists()}
            self.assertEqual(actual, expected, edition)
            policy = load(ROOT / 'dist/build.yaml')['distributions']
            if edition == 'product-kit':
                self.assertEqual(next(r for r in policy if r['id'] == edition)['metadata']['configuration'],
                                 {'affinity': 'A0', 'blueprint': 'B02', 'extensions': []})
            self.assertEqual((base / APPLIED['Beacon']).exists(), edition == 'product-kit')
            for gallery in ('examples/index.html',):
                for node in get_page(base / gallery).nodes:
                    if node.tag not in {'a', 'script', 'link', 'img'}:
                        continue
                    url = urlsplit(node.attrs.get('href', node.attrs.get('src', '')))
                    if url.path:
                        target = (base / 'examples' / unquote(url.path)).resolve()
                        self.assertTrue(target.is_relative_to(base) and target.is_file(), (edition, gallery, url.path))


if __name__ == '__main__':
    unittest.main()
