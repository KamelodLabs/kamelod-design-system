import json
import subprocess
import sys
import unittest
from pathlib import Path

import jsonschema

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tools import kdl

INTENT_IDS = {
    'inspect',
    'plan',
    'implement',
    'validate',
    'release',
    'evidence-browser',
    'human-evidence',
    'acquire-dependencies',
    'contribute',
}
REQUIRED_INTENT_FIELDS = {
    'id',
    'role',
    'mode',
    'delegation',
    'human-review',
    'objective',
    'context',
    'capabilities',
    'commands',
    'acceptance',
    'evidence',
    'stop-conditions',
    'handoff',
}
EVIDENCE_KEYS = {
    'id',
    'check',
    'result',
    'method',
    'tool',
    'environment',
    'target',
    'command',
    'artifacts',
    'findings',
    'limitations',
    'timestamp',
}


def run_cli(*arguments):
    return subprocess.run(
        [sys.executable, str(ROOT / 'tools' / 'kdl.py'), *arguments],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding='utf-8',
    )


class IntentsTests(unittest.TestCase):
    def test_all_intents_load_with_required_fields_and_context(self):
        document = kdl.load(ROOT / 'ai/intents.yaml')
        self.assertEqual(document['schema-version'], '1.0')
        intents = {row['id']: row for row in document['intents']}
        self.assertEqual(set(intents), INTENT_IDS)
        for identifier, intent in intents.items():
            with self.subTest(intent=identifier):
                self.assertTrue(REQUIRED_INTENT_FIELDS <= set(intent))
                self.assertEqual(set(intent['context']), {'ct1', 'ct2', 'ct3'})
                for context_class, paths in intent['context'].items():
                    self.assertIsInstance(paths, list)
                    self.assertTrue(paths)
                    for relative in paths:
                        self.assertTrue(
                            (ROOT / relative).exists(),
                            f'{identifier} {context_class}: missing {relative}',
                        )
                self.assertTrue((ROOT / intent['handoff']).is_file())
                self.assertTrue(intent['capabilities'])
                self.assertTrue(intent['acceptance'])
                self.assertTrue(intent['evidence'])
                self.assertTrue(intent['stop-conditions'])

    def test_brief_inspect_json(self):
        process = run_cli('brief', '--intent', 'inspect')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        payload = json.loads(process.stdout)
        for key in ('intent', 'context', 'state', 'prompt'):
            self.assertIn(key, payload)
        self.assertEqual(payload['intent']['id'], 'inspect')
        self.assertTrue(payload['context']['ct1'])
        self.assertTrue(payload['state']['validate']['summary'])
        self.assertIn('dist-build', payload['state'])
        self.assertEqual(payload['state']['dist-build']['result'], 'passed')
        self.assertIn('KDL agent brief', payload['prompt'])

    def test_brief_inspect_markdown(self):
        process = run_cli('brief', '--intent', 'inspect', '--format', 'markdown')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        self.assertIn('Role:', process.stdout)
        self.assertIn('## Commands', process.stdout)
        self.assertIn('## Stop conditions', process.stdout)
        self.assertIn('## Handoff', process.stdout)

    def test_brief_implement_exits_zero(self):
        process = run_cli('brief', '--intent', 'implement')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)

    def test_unknown_intent_exits_two(self):
        process = run_cli('brief', '--intent', 'does-not-exist')
        self.assertEqual(process.returncode, 2, process.stdout + process.stderr)
        self.assertIn('unknown intent', process.stderr)

    def test_product_warning_is_rendered_in_markdown(self):
        document = kdl.load(ROOT / 'ai/intents.yaml')
        intent = next(
            row for row in document['intents'] if row['id'] == 'inspect'
        )
        payload = {
            'intent': intent,
            'context': {'ct1': [], 'ct2': [], 'ct3': [], 'missing': []},
            'state': {
                'repository-version': 'test',
                'python': 'test',
                'git': {'commit': None, 'dirty': None},
                'validate': {
                    'summary': {
                        'passed': 0,
                        'failed': 0,
                        'blocked': 0,
                        'not-run': 0,
                    },
                    'blocked': [],
                    'not-run': [],
                },
                'integrity': {'result': 'passed'},
                'dist-build': {
                    'result': 'passed',
                    'changed': 0,
                    'unexpected': 0,
                    'missing': 0,
                    'references': 'passed',
                },
                'deps': {'result': 'blocked', 'categories': {}},
            },
            'product': {
                'path': 'product.yaml',
                'id': 'probe',
                'name': 'Probe',
                'version': 'test',
                'affinity': 'A2',
                'appearance': 'light',
                'density': 'standard',
                'blueprints': [],
                'extensions': [],
                'warnings': ['KDL-RES-005 unsupported context'],
            },
        }
        text = kdl.render_brief_markdown(payload)
        self.assertIn('Product warnings', text)
        self.assertIn('KDL-RES-005', text)


class DoctorTests(unittest.TestCase):
    def test_doctor_exit_zero_and_keys(self):
        process = run_cli('doctor')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        payload = json.loads(process.stdout)
        for key in (
            'root',
            'version',
            'python',
            'dependencies',
            'git',
            'node',
            'writable',
            'platform',
            'line-endings',
            'commands',
        ):
            self.assertIn(key, payload)
        self.assertEqual(payload['root'], '.')
        self.assertTrue(payload['python']['compliant'])
        self.assertTrue(payload['dependencies']['available'])


class DependencyTests(unittest.TestCase):
    def test_deps_plan_lists_icons_and_fonts(self):
        icons = kdl.load(ROOT / 'registries/icons.yaml')['icons']
        fonts = kdl.load(ROOT / 'registries/fonts.yaml')['fonts']
        process = run_cli('deps')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        payload = json.loads(process.stdout)
        self.assertEqual(len(payload['icons']), len(icons))
        self.assertEqual(len(payload['fonts']), len(fonts))
        self.assertEqual(
            payload['summary']['license-targets'],
            1 + len(fonts),
        )
        for icon in payload['icons']:
            self.assertEqual(
                icon['target'],
                f"assets/icons/lucide/{icon['resource']}.svg",
            )
            self.assertEqual(icon['license-target'], 'assets/icons/lucide/LICENSE')
        for font in payload['fonts']:
            self.assertEqual(font['target'], f"assets/fonts/{font['id']}.woff2")
            self.assertEqual(
                font['license-target'],
                f"assets/fonts/{font['id']}.LICENSE.txt",
            )

    def test_deps_check_passes_with_installed_assets(self):
        plan = kdl.dependency_plan()
        process = run_cli('deps', '--check')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        payload = json.loads(process.stdout)
        self.assertEqual(payload['result'], 'passed')
        self.assertEqual(payload['categories']['icons']['missing'], 0)
        self.assertEqual(payload['categories']['fonts']['missing'], 0)
        self.assertEqual(payload['categories']['licenses']['missing'], 0)
        self.assertEqual(payload['categories']['icons']['present'], len(plan['icons']))
        self.assertEqual(payload['categories']['fonts']['present'], len(plan['fonts']))
        self.assertEqual(
            payload['categories']['licenses']['present'],
            plan['summary']['license-targets'],
        )
        self.assertTrue((ROOT / 'assets/icons/lucide/PROVENANCE.json').is_file())
        self.assertTrue((ROOT / 'assets/fonts/PROVENANCE.json').is_file())

    def test_validate_summary_invariants(self):
        registry = kdl.load(ROOT / 'registries/validation.yaml')['checks']
        report = kdl.validate()
        summary = report['summary']
        self.assertEqual(summary['registry-total'], len(registry))
        self.assertEqual(summary['failed'], 0)
        self.assertGreaterEqual(summary['passed'], 10)
        self.assertGreaterEqual(summary['supplemental-passed'], 2)


class TaskSchemaTests(unittest.TestCase):
    def test_task_template_validates_against_schema(self):
        schema = kdl.load(ROOT / 'schemas/agent-task.schema.json')
        template = kdl.load(ROOT / 'ai/task-template.yaml')
        jsonschema.Draft202012Validator(schema).validate(template)
        self.assertFalse(schema['additionalProperties'])
        self.assertFalse(schema['properties']['task']['additionalProperties'])


class EvidenceTemplateTests(unittest.TestCase):
    def test_evidence_template_is_valid_json_with_required_keys(self):
        template = json.loads(
            (ROOT / 'validation/evidence/template.json').read_text(encoding='utf-8')
        )
        self.assertEqual(EVIDENCE_KEYS, set(template))
        self.assertIn(
            template['result'],
            {'Passed', 'Failed', 'Not Run', 'Blocked', 'Not Applicable'},
        )


if __name__ == '__main__':
    unittest.main()
