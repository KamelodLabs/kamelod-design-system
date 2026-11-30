"""Static quality regressions for the corrective catalog pass."""
import csv
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class CatalogQuality(unittest.TestCase):
    def read(self, relative):
        return (ROOT / relative).read_text(encoding='utf8')

    def test_specimen_motion_is_token_driven_and_surface_scoped(self):
        css = self.read('examples/shared/specimen-motion.css')
        for token in ('--kdl-semantic-motion-press', '--kdl-semantic-motion-state',
                      '--kdl-semantic-motion-feedback', '--kdl-semantic-motion-enter',
                      '--kdl-semantic-motion-exit'):
            self.assertIn(token, css)
        for selector in ('.tactile-press', '.tactile-switch .switch-track::before',
                         '[data-tabs] [role=tab]::after', 'dialog.drawer',
                         '[popover].kdl-anchored', '.toast[data-toast-output]',
                         '.tooltip', '.spinner', 'progress::-webkit-progress-value'):
            self.assertIn(selector, css)
        self.assertNotRegex(css, r'transition:\s*all')
        self.assertNotRegex(css, r'^\s*\*\s*\{', re.M)
        self.assertIn('@media (prefers-reduced-motion: reduce), (forced-colors: active)', css)

    def test_signature_geometry_matches_registered_masters(self):
        geometry = self.read('catalog/signature-geometry.js')
        self.assertIn('KDL_SIGNATURE_GEOMETRY', geometry)
        self.assertNotIn('const artwork', self.read('examples/shared/catalog-motion.js'))
        for index in range(1, 11):
            identifier = f'KSS-{index:02d}'
            svg = self.read(f'assets/signatures/kss-{index:02d}.svg')
            self.assertIn(identifier, geometry)
            for path in re.findall(r'<path d="([^"]+)"', svg):
                if path in geometry:
                    continue
                for segment in ('M' + part for part in path.split('M') if part):
                    self.assertIn(segment, geometry, identifier)
            for rect in re.findall(r'<rect ([^/]+)/>', svg):
                for name in ('x', 'y', 'width', 'height'):
                    value = re.search(rf'{name}="([^"]+)"', rect)
                    if value:
                        self.assertIn(value.group(1), geometry, identifier)
            for circle in re.findall(r'<circle ([^/]+)/>', svg):
                for name in ('cx', 'cy', 'r'):
                    value = re.search(rf'{name}="([^"]+)"', circle)
                    if value:
                        self.assertIn(value.group(1), geometry, identifier)

    def test_kp002_requires_reviewed_evidence_and_persists_only_reviewed_state(self):
        page = self.read('patterns/examples/identity-onboarding.html')
        script = self.read('patterns/examples/catalog-branches.js')
        self.assertIn('id="setup-reviewed"', page)
        self.assertIn('verify.disabled = !reading || !reviewed.checked', script)
        self.assertIn('reviewed.checked', script)
        self.assertIn('verified: reviewed.checked && verified', script)
        self.assertIn("if (!notes.has(station.value) || !reviewed.checked)", script)

    def test_component_surfaces_and_native_state(self):
        self.assertIn('class="primary tactile-press"', self.read('components/button.html'))
        switch = self.read('components/switch.html')
        self.assertIn('tactile-switch', switch)
        self.assertIn('switch-track', switch)
        menu = self.read('components/menu.html')
        self.assertIn('data-menu', menu)
        self.assertIn('role="menu"', menu)
        self.assertIn('kdl-anchored', self.read('examples/shared/reference.js'))
        self.assertIn('popovertarget', self.read('components/popover.html'))
        self.assertIn('data-toast-output', self.read('components/feedback.html'))
        self.assertIn('.toast[data-toast-output]', self.read('examples/shared/specimen-motion.css'))
        feedback = self.read('components/feedback.html')
        self.assertIn('data-local-check', feedback)
        self.assertIn('id="spinner-live"', feedback)
        reference = self.read('examples/shared/reference.js')
        self.assertIn('button.disabled = true', reference)
        self.assertNotIn("button.setAttribute('aria-disabled', 'true')", reference)
        self.assertIn('role="region"', self.read('components/data-display.html'))
        self.assertIn('<main id="shell-main">', self.read('components/application-shell.html'))
        navigation = self.read('components/navigation.html')
        self.assertNotIn('href="#navigation-list"', navigation)
        self.assertIn('../patterns/examples/search-discovery.html#stations', navigation)

    def test_blueprints_and_extensions_share_controls_and_live_outputs(self):
        pages = ['blueprints/examples/commerce-platform.html', 'blueprints/examples/content-publishing.html',
                 'blueprints/examples/developer-platform.html', 'blueprints/examples/financial-experience.html',
                 'blueprints/examples/health-wellness.html', 'blueprints/examples/learning-experience.html',
                 'blueprints/examples/service-automation.html',
                 'extensions/data-visualization/examples/pattern-studies.html',
                 'extensions/intelligence/examples/pattern-studies.html']
        for page in pages:
            text = self.read(page)
            with self.subTest(page=page):
                self.assertIn('data-density="standard"', text)
                self.assertIn('examples/shared/reference.js', text)
                self.assertIn('id="appearance"', text)
                self.assertIn('id="density"', text)
        analytical = self.read('blueprints/examples/analytical-workspace.html')
        self.assertIn('id="survey-count"', analytical)
        self.assertIn('id="survey-stations"', analytical)
        commerce = self.read('blueprints/examples/commerce-platform.html')
        self.assertIn('id="supply-count"', commerce)
        self.assertIn('id="cart-lines"', commerce)
        for page in ('blueprints/examples/developer-platform.html', 'blueprints/examples/service-automation.html'):
            self.assertIn('data-empty', self.read(page))
        workflows = self.read('blueprints/examples/workflows.js')
        self.assertIn("querySelector('[data-empty]')?.remove()", workflows)
        data = self.read('extensions/data-visualization/examples/pattern-studies.html')
        for marker in ('class="scale"', 'class="timeline"', 'id="paired-excluded"',
                       'Derived backlog', 'id="backlog-excluded"', '59 / 78 samples',
                       '5 of 5 stations', '59 samples across 3 reporting stations'):
            self.assertIn(marker, data)
        intelligence = self.read('extensions/intelligence/examples/pattern-studies.html')
        self.assertIn('Included: Shift log', intelligence)
        self.assertIn('id="save-draft"', intelligence)
        self.assertIn('id="publish-edition" disabled', intelligence)
        self.assertIn('id="receipt-state" aria-live="polite"', intelligence)
        self.assertIn("$('next-fragment').disabled = true", self.read('extensions/intelligence/examples/pattern-studies.js'))
        charts = self.read('extensions/data-visualization/examples/charts.html')
        self.assertIn('samples</text>', charts)
        self.assertIn('pattern-studies.html#kdpv-02', charts)
        self.assertIn('pattern-studies.html#kdpv-03', charts)

    def test_component_copy_has_no_contract_fragment_concatenations(self):
        fragments = [
            'Present a contextual dialog Modal:',
            'Present a lateral contextual region Modal or nonmodal',
            'Communicate temporary noncritical feedback Never sole',
            'Reveal contextual content anchored to a control Nonmodal',
            'Provide brief supplementary text No interactive',
            'Switch between related content panels Use',
            'Compose adaptive application regions Optional',
            'Provide tonal material and depth No',
            'Group related content Static',
            'Provide contextual information or controls Use',
            'Toggle an independent selection Support',
            'Represent an entity using image or fallback Use',
            'Orient user with title and contextual actions Heading',
            'Present an ordered or unordered collection Maintain',
            'Represent one item in a collection Keep',
            'Present tabular relationships Use',
            'Communicate a measure with context Include',
            'Present persistent contextual feedback Use',
            'Display concise classification or status Text',
            'Indicate indeterminate activity Only',
            'Communicate measured or indeterminate progress Never',
            'Represent provisional content structure Decorative',
            'Explain absence and next action Differentiate',
            'Enter a single line of text Persistent',
            'Coordinate related form fields Group',
            'Arrange content along block axis Logical',
            'Arrange content along inline axis Wrap',
            'Arrange content in a responsive grid Avoid',
            'Constrain readable content width Width',
            'Compose primary and secondary regions Stack',
            'Present a list of related commands Menu',
            'Group related navigation destinations Use',
            'Access identifiable segments of a collection Use',
            'Choose exactly one option from a set Group',
            'Choose from available options Native',
            'Enter multiple lines of text Preserve',
            'Present readable semantic text Use',
            'Communicate hierarchy Heading',
            'Present technical identifiers and code Preserve',
            'Represent a semantic symbol Provider',
            'Separate related content Use',
            'Expose text to assistance without ordinary visual display Do',
        ]
        text = '\n'.join(self.read(f'components/{path.name}')
                         for path in sorted((ROOT / 'components').glob('*.html')))
        for fragment in fragments:
            self.assertNotIn(fragment, text, fragment)

    def test_b05_gap_is_derived_from_current_selection(self):
        analytical = self.read('blueprints/examples/analytical-workspace.html')
        self.assertNotIn('Two stations have missing readings.', analytical)
        self.assertIn('id="survey-gaps"', analytical)
        self.assertIn('selected stations missing', self.read('blueprints/examples/workflows.js'))

    def test_core_copy_and_marker_boundaries(self):
        search = self.read('patterns/examples/search-discovery.html')
        section = search.split('<!-- COMPONENT: kp-003 -->')[1].split('<!-- END COMPONENT: kp-003 -->')[0]
        self.assertIn('id="stations"', section)
        identity = self.read('patterns/examples/identity-onboarding.html')
        self.assertIn('Open the field guide with a guest pass', identity)
        self.assertIn('aria-describedby="guide-access-state"', identity)
        self.assertIn("setAttribute('aria-invalid', 'true')", self.read('patterns/examples/catalog-branches.js'))
        self.assertNotIn('Only this page', self.read('patterns/examples/creation-editing.html'))
        self.assertNotIn('rel="icon"', self.read('examples/index.html'))
        consumer = self.read('blueprints/examples/consumer-application.html')
        for marker in ('id="guide-search"', 'id="reader-mode"', 'id="guide-digest"', 'id="guide-count"'):
            self.assertIn(marker, consumer)

    def test_auxiliary_markers_stay_out_of_catalog_semantics(self):
        markers = ['button-with-icon', 'card-action', 'card-interactive', 'input-field-icon',
                   'typography-label', 'typography-technical', 'typography-numeric']
        for marker in markers:
            with self.subTest(marker=marker):
                text = ''.join(self.read(path) for path in
                               ('components/button.html', 'components/card.html', 'components/input-field.html',
                                'components/typography.html'))
                section = text.split(f'<!-- COMPONENT: {marker} -->')[1].split('<!-- END COMPONENT:')[0]
                self.assertIn('data-kdl-auxiliary="true"', section)
        self.assertIn('data-kdl-auxiliary="true"', self.read('components/data-display.html'))
        with (ROOT / 'catalog/coverage.csv').open(encoding='utf8', newline='') as stream:
            ledger = list(csv.DictReader(stream))
        self.assertEqual(len(ledger), 108)
        self.assertFalse({row['id'] for row in ledger} & set(markers))

    def test_applied_figures_do_not_use_readback_overlays_or_favicon_misuse(self):
        beacon = self.read('examples/beacon-check.html')
        ridge = self.read('labs/ridge-observatory/index.html')
        self.assertIn('head lens shows ready', beacon)
        self.assertNotIn('kss-06.svg', beacon)
        self.assertNotIn('kss-06.svg', ridge)
        self.assertIn('This control runs the local check', beacon)
        self.assertIn('This control starts the opt-in ambience', ridge)
        self.assertIn('data-kdl-trigger="button[type=submit]"', beacon)
        self.assertIn('data-kdl-trigger="[data-ambience-toggle]"', ridge)


if __name__ == '__main__':
    unittest.main()
