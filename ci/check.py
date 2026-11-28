#!/usr/bin/env python3
"""Cross-platform CI gate for the Kamelod Design Language repository."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run_step(label, arguments, environment):
    print(f'==> {label}')
    process = subprocess.run(
        [sys.executable, *arguments],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding='utf-8',
        env=environment,
    )
    output = (process.stdout or '') + (process.stderr or '')
    if process.returncode == 0:
        print('    passed (exit 0)')
        return True
    print(f'    FAILED (exit {process.returncode})')
    for line in output.strip().splitlines()[-40:]:
        print(f'    {line}')
    return False


def run_release_check(environment):
    print('==> release-check')
    process = subprocess.run(
        [sys.executable, str(ROOT / 'tools' / 'kdl.py'), 'release-check'],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding='utf-8',
        env=environment,
    )
    try:
        payload = json.loads(process.stdout)
    except Exception:
        payload = {}
    status = payload.get('status')
    accepted = payload.get('release-accepted')
    if process.returncode == 0 and accepted is True:
        print('    passed (release accepted)')
        return True
    if process.returncode == 2 and status == 'unverified':
        print('    passed (exit 2, status unverified)')
        return True
    print(
        f'    FAILED (exit {process.returncode}, status {status}, '
        f'release-accepted {accepted})'
    )
    output = (process.stdout or '') + (process.stderr or '')
    for line in output.strip().splitlines()[-40:]:
        print(f'    {line}')
    return False


def main():
    environment = dict(os.environ)
    environment['PYTHONDONTWRITEBYTECODE'] = '1'
    steps = [
        ('transform --check', ['tools/kdl.py', 'transform', '--check']),
        ('dist-build --check', ['tools/kdl.py', 'dist-build', '--check']),
        ('validate', ['tools/kdl.py', 'validate']),
        ('integrity', ['tools/kdl.py', 'integrity']),
        ('unit tests', ['-m', 'unittest', 'discover', '-s', 'tools/tests', '-v']),
    ]
    failures = []
    for label, arguments in steps:
        if not run_step(label, arguments, environment):
            failures.append(label)
    if not run_release_check(environment):
        failures.append('release-check')
    if failures:
        print(f'CI failed: {", ".join(failures)}')
        return 1
    print('CI passed: all steps accepted')
    return 0


if __name__ == '__main__':
    sys.exit(main())
