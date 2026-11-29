import copy
import json
import subprocess
import sys
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest import mock

import jsonschema

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tools import kdl


def run_cli(*arguments):
    return subprocess.run(
        [sys.executable, str(ROOT / 'tools' / 'kdl.py'), *arguments],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding='utf-8',
    )


class ValidationTests(unittest.TestCase):
    def test_all_registry_ids_reported_once(self):
        report = kdl.validate()
        registry = kdl.load(ROOT / 'registries/validation.yaml')['checks']
        expected = [row['id'] for row in registry]
        actual = [check['id'] for check in report['checks']]
        self.assertEqual(actual, expected)
        self.assertEqual(len(actual), len(expected))
        self.assertEqual(len(set(actual)), len(expected))
        self.assertEqual(
            [check['id'] for check in report['checks'] if check['result'] == 'failed'],
            [],
        )

    def test_validate_exit_zero_and_summary_counts(self):
        process = run_cli('validate')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        report = json.loads(process.stdout)
        summary = report['summary']
        registry = kdl.load(ROOT / 'registries/validation.yaml')['checks']
        self.assertEqual(summary['registry-total'], len(registry))
        self.assertEqual(summary['failed'], 0)
        self.assertEqual(
            summary['passed'] + summary['blocked'] + summary['not-run'],
            len(registry),
        )
        self.assertGreaterEqual(summary['passed'], 10)
        self.assertGreaterEqual(summary['supplemental-passed'], 2)
        self.assertEqual(summary['supplemental-failed'], 0)
        self.assertEqual(report['gate-status'], 'unverified')
        self.assertFalse(report['release-accepted'])


class ResolveTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmpdir.cleanup)
        self.template = kdl.load(ROOT / 'templates/product/kamelod.product.yaml')

    def make_product(self, name, mutate):
        data = copy.deepcopy(self.template)
        mutate(data)
        path = Path(self.tmpdir.name) / f'{name}.json'
        path.write_text(json.dumps(data), encoding='utf-8', newline='\n')
        return path

    def test_template_resolves_light_standard(self):
        resolution = kdl.resolve()
        self.assertEqual(resolution['appearance'], 'light')
        self.assertEqual(resolution['density'], 'standard')
        self.assertEqual(len(resolution['tokens']), 220)

    def test_unsupported_contexts_raise_res_005(self):
        cases = {
            'affinity-a2': lambda data: data['kdl'].__setitem__('affinity', 'A2'),
            'appearance-system': lambda data: data['experience'].__setitem__('appearance', 'system'),
            'extensions': lambda data: data['architecture'].__setitem__('extensions', ['intelligence']),
        }
        for name, mutate in cases.items():
            with self.subTest(name=name):
                product = self.make_product(name, mutate)
                process = run_cli('resolve', '--product', str(product))
                self.assertEqual(process.returncode, 2, process.stdout + process.stderr)
                self.assertIn('KDL-RES-005', process.stderr)

    def test_version_mismatch_raises_res_006(self):
        product = self.make_product(
            'version-mismatch',
            lambda data: data['kdl'].__setitem__('version', '9.9.9'),
        )
        process = run_cli('resolve', '--product', str(product))
        self.assertEqual(process.returncode, 2, process.stdout + process.stderr)
        self.assertIn('KDL-RES-006', process.stderr)


class TransformTests(unittest.TestCase):
    def test_transform_css_is_deterministic_and_lf_only(self):
        first = kdl.transform_css()
        second = kdl.transform_css()
        self.assertEqual(first, second)
        self.assertNotIn('\r', first)
        self.assertEqual(first.encode('utf-8'), (ROOT / 'dist/css/native.css').read_bytes())

    def test_transform_check_reports_no_drift(self):
        process = run_cli('transform', '--check')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        report = json.loads(process.stdout)
        self.assertEqual(report['path'], 'dist/css/native.css')
        self.assertFalse(report['drift'])


class IntegrityTests(unittest.TestCase):
    def test_integrity_verifies_all_three_manifests(self):
        process = run_cli('integrity')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        report = json.loads(process.stdout)
        self.assertEqual(len(report), 3)
        self.assertEqual(
            {item['manifest'] for item in report},
            {
                'checksums.sha256',
                'dist/product-kit/checksums.sha256',
                'dist/agent-context/checksums.sha256',
            },
        )
        for item in report:
            self.assertEqual(item['result'], 'passed')
            self.assertEqual(item['mismatched'], 0)
            self.assertEqual(item['missing'], 0)
            self.assertEqual(item['unlisted'], 0)

    def test_dist_build_check_passes(self):
        process = run_cli('dist-build', '--check')
        self.assertEqual(process.returncode, 0, process.stdout + process.stderr)
        report = json.loads(process.stdout)
        self.assertEqual(report['result'], 'passed')
        self.assertEqual(report['missing'], [])
        self.assertEqual(report['unexpected'], [])
        self.assertEqual(report['changed'], [])
        self.assertEqual(report['references'], [])
        for distribution in report['distributions']:
            self.assertEqual(distribution['result'], 'passed')
            self.assertEqual(distribution['references']['result'], 'passed')

    def test_trailing_double_star_expands_files_portably(self):
        files = kdl._root_files('accessibility/**')
        self.assertTrue(files)
        self.assertIn(
            'accessibility/standard.md',
            [path.relative_to(ROOT).as_posix() for path in files],
        )

    def test_build_policy_includes_resolve(self):
        policy = kdl._load_build_policy()
        for distribution in policy['distributions']:
            with self.subTest(distribution=distribution['id']):
                for pattern in distribution['include']:
                    self.assertTrue(
                        kdl._root_files(pattern),
                        f"include pattern matched nothing: {pattern}",
                    )
                for key in ('overrides', 'unique'):
                    for destination, source in (
                        distribution.get(key) or {}
                    ).items():
                        self.assertTrue(
                            (ROOT / source).is_file(),
                            f'{key} {destination}: missing {source}',
                        )

    def test_agent_context_is_standalone(self):
        report = kdl.dist_build(check=True)
        self.assertEqual(report['result'], 'passed')
        distributions = {
            row['distribution']: row for row in report['distributions']
        }
        agent_context = distributions['agent-context']
        self.assertEqual(agent_context['references']['result'], 'passed')
        self.assertGreater(agent_context['files'], 100)
        self.assertEqual(
            distributions['product-kit']['references']['result'], 'passed'
        )

    def test_dist_build_checks_are_concurrent_safe(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            reports = list(pool.map(lambda _: kdl.dist_build(check=True), range(2)))
        self.assertEqual(
            [report['result'] for report in reports],
            ['passed', 'passed'],
        )

    def test_dist_build_write_lock_rejects_concurrent_writer(self):
        lock = kdl.BUILD_STAGING / '.lock'
        lock.parent.mkdir(parents=True, exist_ok=True)
        lock.write_text('test', encoding='utf-8')
        try:
            with self.assertRaises(ValueError) as raised:
                kdl.dist_build(check=False, distribution='product-kit')
            self.assertIn('KDL-DIST-004', str(raised.exception))
        finally:
            lock.unlink(missing_ok=True)

    def test_distribution_task_template_context_paths_exist(self):
        schema = kdl.load(ROOT / 'schemas/agent-task.schema.json')
        for name in ('product-kit', 'agent-context'):
            base = ROOT / 'dist' / name
            task = kdl.load(base / 'ai/task-template.yaml')
            jsonschema.Draft202012Validator(schema).validate(task)
            for key in ('ct1', 'ct2', 'ct3'):
                for relative in task['task']['context'][key]:
                    self.assertTrue(
                        (base / relative).is_file(),
                        f'{name} {key}: missing {relative}',
                    )

    def test_release_check_exits_two(self):
        process = run_cli('release-check')
        self.assertEqual(process.returncode, 2, process.stdout + process.stderr)
        report = json.loads(process.stdout)
        self.assertFalse(report['release-accepted'])
        self.assertEqual(report['status'], 'unverified')

    def test_release_check_accepts_only_when_all_gates_pass_and_authorized(self):
        original_load = kdl.load

        def fake_load(path):
            data = original_load(path)
            candidate = Path(path)
            if candidate == kdl.ROOT / 'release.yaml':
                data = json.loads(json.dumps(data))
                gates = data['release']['quality']['gates']
                data['release']['quality']['gates'] = {key: 'passed' for key in gates}
                data['release']['quality']['publication-authorized'] = True
            return data

        with mock.patch.object(kdl, 'load', side_effect=fake_load):
            payload, code = kdl.release_check()
        self.assertEqual(code, 0)
        self.assertTrue(payload['release-accepted'])
        self.assertEqual(payload['status'], 'accepted')
        self.assertEqual(payload['failures'], [])


class ProductSchemaTests(unittest.TestCase):
    def test_unknown_top_level_key_is_rejected(self):
        schema = kdl.load(ROOT / 'schemas/product.schema.json')
        product = kdl.load(ROOT / 'templates/product/kamelod.product.yaml')
        product['unknown-top-level'] = True
        with self.assertRaises(jsonschema.exceptions.ValidationError):
            jsonschema.Draft202012Validator(schema).validate(product)


if __name__ == '__main__':
    unittest.main()
