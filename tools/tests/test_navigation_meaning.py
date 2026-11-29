import re
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET


class NavigationMeaning(unittest.TestCase):
    def test_destination_and_current(self):
        root = Path(__file__).resolve().parents[2]
        for edition in (root, root/'dist/product-kit', root/'dist/agent-context'):
            page = edition/'components/navigation.html'
            html = page.read_text(encoding='utf-8')
            heading = re.search(r'<h1>(.*?)</h1>', html)[1]
            for kind in ('breadcrumb', 'navigation-item'):
                with self.subTest(edition=edition.name, specimen=kind):
                    section = ET.fromstring(re.search(fr'<section[^>]*data-kdl-specimen="{kind}".*?</section>', html, re.S)[0])
                    sample = section.find('div')
                    current, = sample.findall('.//*[@aria-current="page"]')
                    for link in sample.iter('a'):
                        dest = (page.parent/link.attrib['href']).resolve()
                        self.assertEqual(link.text, re.search(r'<h1>(.*?)</h1>', dest.read_text(encoding='utf-8'))[1])
                        self.assertEqual(dest == page, link is current)
                    self.assertEqual(current.text, heading)
                    if kind == 'breadcrumb':
                        self.assertIsNotNone(sample.find('nav/ol/li/a'))
                        self.assertNotIn('a', [el.tag for el in current.iter()])
