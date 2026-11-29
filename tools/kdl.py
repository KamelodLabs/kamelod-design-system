#!/usr/bin/env python3
"""Offline reference tooling for the Kamelod Design Language development preview."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED_DIRS = {'.git', '.build', '__pycache__', '.pytest_cache', '.venv', 'venv'}
APPEARANCES = ['light', 'dark', 'amoled']
DENSITIES = ['compact', 'standard', 'comfortable']
MANIFEST_SPECS = (
    ('product-kit', ROOT / 'dist/product-kit/checksums.sha256', ROOT / 'dist/product-kit'),
    ('agent-context', ROOT / 'dist/agent-context/checksums.sha256', ROOT / 'dist/agent-context'),
    ('root', ROOT / 'checksums.sha256', ROOT),
)
BUILD_POLICY = ROOT / 'dist/build.yaml'
BUILD_STAGING = ROOT / 'dist/.build'
REFERENCE_KEYS = (
    'contract',
    'sheet',
    'file',
    'asset',
    'specimen',
    'manifest',
    'registry',
    'license-file',
)
SHORTHANDS = {
    'canvas': 'surface.canvas',
    'surface': 'surface.surface',
    'ink': 'content.primary',
    'secondary': 'content.secondary',
    'context': 'surface.context',
    'on-context': 'content.on-context',
    'action': 'action.primary.background.rest',
    'hover': 'action.primary.background.hover',
    'pressed': 'action.primary.background.pressed',
    'on-action': 'action.primary.foreground',
    'border': 'border.interactive',
    'decorative': 'border.decorative',
    'focus': 'focus',
    'danger': 'feedback.danger.foreground',
    'danger-bg': 'feedback.danger.background',
}
ICON_TARGET_DIR = 'assets/icons/lucide'
ICON_LICENSE_TARGET = 'assets/icons/lucide/LICENSE'
FONT_TARGET_DIR = 'assets/fonts'
MANUAL_CHECKS = {
    'preview.accessibility-manual': (
        'Requires assistive technology, keyboard and screen-reader testing of rendered '
        'specimens; not executed.'
    ),
    'preview.signature-recognition': (
        'Requires participant recognition research on rendered signature studies; not executed.'
    ),
    'preview.visual-review': (
        'Requires rendered visual, reflow, platform and performance inspection; not executed.'
    ),
}


class StrictLoader(yaml.SafeLoader):
    pass


def _mapping(loader, node, deep=False):
    data = {}
    for key_node, value_node in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if key in data:
            raise ValueError(f'duplicate key: {key}')
        data[key] = loader.construct_object(value_node, deep=deep)
    return data


StrictLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _mapping)


def read_text(path):
    return Path(path).read_text(encoding='utf-8')


def load(path):
    path = Path(path)
    text = read_text(path)
    return json.loads(text) if path.suffix == '.json' else yaml.load(text, Loader=StrictLoader)


def sha256_file(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def _normalized_text(text):
    return text.replace('\r\n', '\n').replace('\r', '\n')


def _file_state(path):
    path = Path(path)
    if not path.is_file():
        return 'missing'
    try:
        return 'present' if path.stat().st_size > 0 else 'invalid'
    except OSError:
        return 'invalid'


def _is_plausible_svg(path):
    try:
        root = ET.parse(path).getroot()
    except Exception:
        return False
    return root.tag.split('}')[-1] == 'svg'


def atomic_write_bytes(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, raw = tempfile.mkstemp(prefix=path.name + '.', suffix='.tmp', dir=str(path.parent))
    tmp = Path(raw)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(data)
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            tmp.unlink()


def atomic_write_text(path, text):
    atomic_write_bytes(path, _normalized_text(text).encode('utf-8'))


def flat(data, prefix=''):
    out = {}
    for key, value in data.items():
        if key.startswith('$'):
            continue
        name = f'{prefix}.{key}' if prefix else key
        if isinstance(value, dict):
            if '$value' in value:
                out[name] = value
            else:
                out.update(flat(value, name))
    return out


def resolve(appearance='light', density='standard'):
    if appearance not in APPEARANCES or density not in DENSITIES:
        raise ValueError('KDL-RES-005 unsupported context')
    tokens = {}
    sources = [ROOT / 'tokens' / f'{name}.json' for name in ('primitives', 'identity', 'semantic')]
    sources.append(ROOT / f'themes/brands/native/{appearance}.json')
    for path in sources:
        tokens.update(flat(load(path)))
    cache = {}
    trace = {}

    def visit(key, chain):
        if key in chain:
            raise ValueError(f'KDL-RES-002 circular reference: {key}')
        if key not in tokens:
            raise ValueError(f'KDL-RES-001 missing reference: {key}')
        if key in cache:
            return cache[key]
        value = tokens[key]['$value']
        token_type = tokens[key]['$type']
        steps = [key]
        if isinstance(value, str) and value.startswith('{') and value.endswith('}'):
            target = value[1:-1]
            resolved = visit(target, chain + [key])
            steps += trace[target]
            if resolved['type'] != token_type:
                raise ValueError(f'KDL-RES-003 type mismatch: {key}')
            value = resolved['value']
        cache[key] = {'type': token_type, 'value': value}
        trace[key] = steps
        return cache[key]

    for key in sorted(tokens):
        visit(key, [])
    density_data = load(ROOT / 'themes/contexts/density.yaml')[density]
    for token_name, density_key in [
        ('inset.control-x', 'control-x'),
        ('inset.container', 'container'),
        ('inline.control', 'inline'),
        ('stack.related', 'related'),
        ('stack.content', 'content'),
        ('group.default', 'group'),
        ('section.default', 'section'),
    ]:
        key = 'semantic.spacing.' + token_name
        cache[key] = {'type': 'dimension', 'value': {'value': density_data[density_key], 'unit': 'px'}}
        trace[key] = [key, f'themes/contexts/density.yaml:{density}.{density_key}']
    return {
        'appearance': appearance,
        'density': density,
        'tokens': cache,
        'trace': trace,
        'limitations': ['Native A0 only; no product override or extension resolution.'],
    }


def css_value(token):
    value = token['value']
    token_type = token['type']
    if token_type == 'color':
        return value['hex']
    if token_type in ('dimension', 'duration'):
        return f"{value['value']}{value['unit']}"
    if token_type == 'fontFamily':
        return ', '.join(f'"{name}"' if ' ' in name else name for name in value)
    if token_type == 'cubicBezier':
        return 'cubic-bezier(' + ','.join(map(str, value)) + ')'
    return str(value)


def transform_css():
    blocks = []
    for appearance in APPEARANCES:
        tokens = resolve(appearance)['tokens']
        selector = ':root, [data-theme=light]' if appearance == 'light' else f'[data-theme={appearance}]'
        declarations = ''.join(
            f'  --kdl-{key.replace(".", "-")}: {css_value(token)};\n' for key, token in tokens.items()
        )
        aliases = ''.join(
            f'  --{name}: var(--kdl-semantic-color-{target.replace(".", "-")});\n'
            for name, target in SHORTHANDS.items()
        )
        scheme = 'light' if appearance == 'light' else 'dark'
        blocks.append(
            selector + '{\n' + declarations + aliases + f'  color-scheme: {scheme};\n' + '}'
        )
    density_map = load(ROOT / 'themes/contexts/density.yaml')
    for density in DENSITIES:
        data = density_map[density]
        blocks.append(
            f'[data-density={density}]'
            + '{--control:' + str(data['control-height']) + 'px;--inset:' + str(data['container']) + 'px;}'
        )
    return '/* Derived from canonical Native token sets. */\n' + '\n'.join(blocks) + '\n'


def transform():
    css = transform_css()
    path = ROOT / 'dist/css/native.css'
    atomic_write_text(path, css)
    return path.relative_to(ROOT).as_posix()


def transform_check():
    css = transform_css().encode('utf-8')
    path = ROOT / 'dist/css/native.css'
    existing = path.read_bytes() if path.is_file() else b''
    return {
        'path': path.relative_to(ROOT).as_posix(),
        'drift': existing != css,
        'sha256': sha256_bytes(css),
    }


def luminance(hex_color):
    channels = [int(hex_color[index:index + 2], 16) / 255 for index in (1, 3, 5)]
    weights = [0.2126, 0.7152, 0.0722]
    return sum(
        weight * (value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4)
        for value, weight in zip(channels, weights)
    )


def contrast_ratio(foreground, background):
    high, low = sorted((luminance(foreground), luminance(background)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def check_source_structure():
    errors = []
    docs = [
        path for path in ROOT.rglob('*')
        if path.suffix in ('.yaml', '.json')
        and not ({'dist', 'evidence', '.git'} & set(path.relative_to(ROOT).parts))
    ]
    for path in docs:
        try:
            load(path)
        except Exception as exc:
            errors.append(f'{path.relative_to(ROOT).as_posix()}: {exc}')
    return errors, f'{len(docs)} JSON/YAML source files parsed; dist/ and evidence/ excluded'


def check_contract_schema():
    errors = []
    checked = 0

    def check(obj, schema_name):
        nonlocal checked
        checked += 1
        try:
            schema = load(ROOT / f'schemas/{schema_name}.schema.json')
            jsonschema.Draft202012Validator(schema).validate(obj)
        except Exception as exc:
            message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
            errors.append(f'{schema_name}: {message}')

    schema_files = sorted((ROOT / 'schemas').glob('*.json'))
    for path in schema_files:
        try:
            jsonschema.Draft202012Validator.check_schema(load(path))
        except Exception as exc:
            errors.append(str(exc))
    for registry, schema, key, field in [
        ('components', 'component', 'components', 'contract'),
        ('patterns', 'pattern', 'patterns', 'contract'),
        ('blueprints', 'blueprint', 'blueprints', 'contract'),
        ('extensions', 'extension', 'extensions', 'manifest'),
    ]:
        for row in load(ROOT / f'registries/{registry}.yaml')[key]:
            check(load(ROOT / row[field]), schema)
    for registry, schema in [
        ('signatures', 'signature'),
        ('icons', 'icon'),
        ('assets', 'asset'),
        ('dependencies', 'dependency'),
        ('decisions', 'decision'),
    ]:
        for row in load(ROOT / f'registries/{registry}.yaml')[registry]:
            check(row, schema)
    for extension in load(ROOT / 'registries/extensions.yaml')['extensions']:
        manifest = load(ROOT / extension['manifest'])
        for row in load(ROOT / manifest['resources']['registry'])['patterns']:
            check(load(ROOT / row['contract']), 'pattern')
    for path, schema in [
        ('templates/product/kamelod.product.yaml', 'product'),
        ('themes/brands/native/theme.yaml', 'theme'),
        ('themes/brands/native/theme.yaml', 'brand'),
        ('resolvers/resolution-policy.yaml', 'resolution-policy'),
        ('ai/task-template.yaml', 'agent-task'),
        ('release.yaml', 'release'),
    ]:
        check(load(ROOT / path), schema)
    for path in sorted((ROOT / 'registries').glob('*.yaml')):
        check(load(path), 'registry')
    for row in load(ROOT / 'registries/validation.yaml')['checks']:
        check(row, 'validation')
    return errors, (
        f'{checked} record/document checks and {len(schema_files)} schema meta-validations; '
        'preliminary constraints only'
    )


def check_registry_references():
    errors = []
    components = load(ROOT / 'registries/components.yaml')['components']
    component_ids = {row['id'] for row in components}
    patterns = load(ROOT / 'registries/patterns.yaml')['patterns']
    pattern_ids = {row['id'] for row in patterns}
    expected = load(ROOT / 'release.yaml')['release']['counts']['component-contracts']
    if len(component_ids) != expected:
        errors.append(
            f'component count {len(component_ids)} does not match release.yaml '
            f'release.counts.component-contracts {expected}'
        )
    for row in components:
        for field in ('contract', 'sheet'):
            if not (ROOT / row[field]).is_file():
                errors.append(row[field])
    for row in patterns:
        for component in load(ROOT / row['contract'])['composition']:
            if component not in component_ids:
                errors.append(component)
    for row in load(ROOT / 'registries/blueprints.yaml')['blueprints']:
        for pattern in load(ROOT / row['contract'])['core-patterns']:
            if pattern not in pattern_ids:
                errors.append(pattern)
        if 'specimen' in row and not (ROOT / row['specimen']).exists():
            errors.append(row['specimen'])
    return errors, (
        f'{len(component_ids)} component contracts match release.yaml counts; '
        'core pattern, blueprint and specimen references checked'
    )


def check_html_markers():
    errors = []
    sheets = sorted((ROOT / 'components').glob('*.html'))
    paired = 0
    for path in sheets:
        text = read_text(path)
        opening = re.findall(r'<!-- COMPONENT: ([\w-]+) -->', text)
        closing = re.findall(r'<!-- END COMPONENT: ([\w-]+) -->', text)
        paired += len(opening)
        if opening != closing or len(opening) != len(set(opening)):
            errors.append(path.name)
    for component in load(ROOT / 'registries/components.yaml')['components']:
        if f'<!-- COMPONENT: {component["marker"]} -->' not in read_text(ROOT / component['sheet']):
            errors.append(component['id'])
    return errors, f'{paired} paired component specimens across {len(sheets)} sheets'


def check_token_resolution():
    errors = []
    counts = []
    for appearance in APPEARANCES:
        for density in DENSITIES:
            try:
                counts.append(len(resolve(appearance, density)['tokens']))
            except Exception as exc:
                errors.append(str(exc))
    context_count = len(APPEARANCES) * len(DENSITIES)
    token_count = counts[0] if counts else 0
    return errors, (
        f'{context_count} Native appearance/density contexts; {token_count} tokens each; '
        'no full DTCG conformance claimed'
    )


def check_theme_contrast():
    errors = []
    pairs = []
    for appearance in APPEARANCES:
        tokens = resolve(appearance)['tokens']

        def hex_value(name):
            return tokens['semantic.color.' + name]['value']['hex']

        specs = [
            ('action.primary.foreground', f'action.primary.background.{state}', 4.5)
            for state in ('rest', 'hover', 'pressed')
        ]
        specs += [
            ('content.primary', f'surface.{surface}', 4.5)
            for surface in ('canvas', 'surface', 'raised', 'inset')
        ]
        specs += [
            ('content.secondary', 'surface.surface', 4.5),
            ('content.on-context', 'surface.context', 4.5),
            ('border.interactive', 'surface.surface', 3),
            ('focus', 'surface.surface', 3),
        ]
        specs += [
            (f'feedback.{state}.foreground', f'feedback.{state}.background', 4.5)
            for state in ('success', 'warning', 'danger', 'info')
        ]
        for foreground, background, threshold in specs:
            value = contrast_ratio(hex_value(foreground), hex_value(background))
            pairs.append({
                'appearance': appearance,
                'foreground': foreground,
                'background': background,
                'ratio': value,
                'threshold': threshold,
                'passed': value >= threshold,
            })
            if value < threshold:
                errors.append(f'{appearance} {foreground}/{background}: {value:.4f}')
    return errors, pairs, f'{len(pairs)} opaque sRGB pairs; no rendering or perceptual claim'


def check_svg_structure():
    errors = []
    files = sorted((ROOT / 'assets/signatures').glob('*.svg'))
    for path in files:
        try:
            root = ET.parse(path).getroot()
            for element in root.iter():
                tag = element.tag.split('}')[-1]
                attributes = element.attrib
                if tag in ('script', 'foreignObject'):
                    errors.append(path.name)
                elif any(
                    key.lower().startswith('on') or 'href' in key.lower()
                    for key in attributes
                ):
                    errors.append(path.name)
        except Exception as exc:
            errors.append(f'{path.name}: {exc}')
    return errors, (
        f'{len(files)} original SVG reference files; restricted structural scan, '
        'not comprehensive sanitization'
    )


def dependency_plan():
    icons = load(ROOT / 'registries/icons.yaml')['icons']
    fonts = load(ROOT / 'registries/fonts.yaml')['fonts']
    dependencies = load(ROOT / 'registries/dependencies.yaml')['dependencies']
    lucide = next((row for row in dependencies if row.get('id') == 'lucide'), {})
    icon_rows = []
    for icon in icons:
        provider = icon.get('provider', 'lucide')
        source = next(
            (row.get('source') for row in dependencies if row.get('id') == provider),
            None,
        )
        icon_rows.append({
            'id': icon['id'],
            'provider': provider,
            'resource': icon['resource'],
            'version': icon.get('version'),
            'target': f"{ICON_TARGET_DIR}/{icon['resource']}.svg",
            'license': 'ISC',
            'license-target': ICON_LICENSE_TARGET,
            'source': source,
        })
    font_rows = []
    for font in fonts:
        font_rows.append({
            'id': font['id'],
            'family': font.get('family'),
            'target': f"{FONT_TARGET_DIR}/{font['id']}.woff2",
            'license': font.get('license'),
            'license-target': f"{FONT_TARGET_DIR}/{font['id']}.LICENSE.txt",
            'source': font.get('source'),
        })
    license_targets = [
        {'target': ICON_LICENSE_TARGET, 'license': 'ISC', 'scope': 'icons/lucide'},
    ] + [
        {'target': row['license-target'], 'license': row['license'], 'scope': row['id']}
        for row in font_rows
    ]
    return {
        'plan': 'dependency-acquisition',
        'authorization-required': True,
        'provider': {
            'id': 'lucide',
            'version': lucide.get('version'),
            'license': 'ISC',
            'source': lucide.get('source'),
        },
        'icons': icon_rows,
        'fonts': font_rows,
        'license-targets': license_targets,
        'summary': {
            'icons': len(icon_rows),
            'fonts': len(font_rows),
            'icon-targets': len(icon_rows),
            'font-targets': len(font_rows),
            'license-targets': len(license_targets),
        },
        'result': 'plan',
        'note': 'No files are fetched. Acquisition requires explicit authorization.',
    }


def dependency_check():
    plan = dependency_plan()
    registry_icons = {
        row['id']: row.get('availability', 'unavailable')
        for row in load(ROOT / 'registries/icons.yaml')['icons']
    }
    registry_fonts = {
        row['id']: row for row in load(ROOT / 'registries/fonts.yaml')['fonts']
    }
    categories = {
        'icons': {'total': 0, 'present': 0, 'missing': 0, 'invalid': 0},
        'fonts': {'total': 0, 'present': 0, 'missing': 0, 'invalid': 0},
        'licenses': {'total': 0, 'present': 0, 'missing': 0, 'invalid': 0},
    }
    invalid = []
    availability = []
    for icon in plan['icons']:
        categories['icons']['total'] += 1
        target = ROOT / icon['target']
        if not target.is_file():
            categories['icons']['missing'] += 1
        elif _is_plausible_svg(target):
            categories['icons']['present'] += 1
        else:
            categories['icons']['invalid'] += 1
            invalid.append({
                'target': icon['target'],
                'reason': 'not a parseable SVG document',
            })
        observed = 'available' if target.is_file() else 'unavailable'
        declared = registry_icons.get(icon['id'], 'unavailable')
        if declared != observed:
            availability.append({
                'id': icon['id'],
                'declared': declared,
                'observed': observed,
            })
    for font in plan['fonts']:
        categories['fonts']['total'] += 1
        state = _file_state(ROOT / font['target'])
        categories['fonts'][state] += 1
        if state == 'invalid':
            invalid.append({
                'target': font['target'],
                'reason': 'file is empty or unreadable',
            })
        if state == 'present' and registry_fonts[font['id']].get(
            'artifact-verification'
        ) == 'not-run':
            availability.append({
                'id': font['id'],
                'declared': 'artifact-verification: not-run',
                'observed': 'font file present',
            })
    for license_row in plan['license-targets']:
        categories['licenses']['total'] += 1
        state = _file_state(ROOT / license_row['target'])
        categories['licenses'][state] += 1
        if state == 'invalid':
            invalid.append({
                'target': license_row['target'],
                'reason': 'file is empty or unreadable',
            })
    missing = sum(category['missing'] for category in categories.values())
    invalid_count = sum(category['invalid'] for category in categories.values())
    if invalid_count:
        result = 'failed'
    elif missing:
        result = 'blocked'
    else:
        result = 'passed'
    return {
        'plan': 'dependency-acquisition',
        'check': True,
        'categories': categories,
        'invalid': invalid,
        'availability-mismatches': availability,
        'result': result,
        'note': 'No files were fetched.',
    }


def check_dependency_artifacts():
    errors = []
    icons = load(ROOT / 'registries/icons.yaml')['icons']
    assets = load(ROOT / 'registries/assets.yaml')['assets']
    fonts = load(ROOT / 'registries/fonts.yaml')['fonts']
    for asset in assets:
        if not (ROOT / asset['file']).is_file():
            errors.append(f'{asset["id"]}: missing {asset["file"]}')
    icon_present = 0
    icon_missing = 0
    icon_invalid = 0
    mismatches = []
    for icon in icons:
        target = ROOT / ICON_TARGET_DIR / f'{icon["resource"]}.svg'
        declared = icon.get('availability', 'unavailable')
        exists = target.is_file()
        if exists:
            if _is_plausible_svg(target):
                icon_present += 1
            else:
                icon_invalid += 1
                errors.append(
                    f'{icon["id"]}: invalid SVG {target.relative_to(ROOT).as_posix()}'
                )
        else:
            icon_missing += 1
            if declared == 'available':
                errors.append(
                    f'{icon["id"]}: declared available but '
                    f'{target.relative_to(ROOT).as_posix()} is missing'
                )
        observed = 'available' if exists else 'unavailable'
        if declared != observed:
            mismatches.append(icon['id'])
    icon_license_state = _file_state(ROOT / ICON_LICENSE_TARGET)
    license_present = 1 if icon_license_state == 'present' else 0
    license_missing = 1 if icon_license_state == 'missing' else 0
    license_invalid = 1 if icon_license_state == 'invalid' else 0
    if icon_license_state == 'invalid':
        errors.append(f'{ICON_LICENSE_TARGET}: empty or unreadable')
    font_present = 0
    font_missing = 0
    font_invalid = 0
    for font in fonts:
        target = ROOT / FONT_TARGET_DIR / f'{font["id"]}.woff2'
        state = _file_state(target)
        if state == 'present':
            font_present += 1
        elif state == 'missing':
            font_missing += 1
        else:
            font_invalid += 1
            errors.append(
                f'{font["id"]}: invalid font file {target.relative_to(ROOT).as_posix()}'
            )
        license_target = ROOT / FONT_TARGET_DIR / f'{font["id"]}.LICENSE.txt'
        license_state = _file_state(license_target)
        if license_state == 'present':
            license_present += 1
        elif license_state == 'missing':
            license_missing += 1
        else:
            license_invalid += 1
            errors.append(
                f'{font["id"]}: invalid license file '
                f'{license_target.relative_to(ROOT).as_posix()}'
            )
        if state == 'present' and font.get('artifact-verification') == 'not-run':
            mismatches.append(f'{font["id"]}:verification-not-run')
    missing = icon_missing + font_missing + license_missing
    invalid = icon_invalid + font_invalid + license_invalid
    scope = (
        f'Dependency target layout: {icon_present}/{len(icons)} icon SVGs present '
        f'({icon_missing} missing, {icon_invalid} invalid); {font_present}/{len(fonts)} '
        f'font binaries present ({font_missing} missing, {font_invalid} invalid); '
        f'{license_present}/{1 + len(fonts)} license files present '
        f'({license_missing} missing, {license_invalid} invalid); '
        f'{len(mismatches)} availability or verification mismatch(es). '
        'External acquisition and pinned license verification are NOT performed.'
    )
    if errors:
        result = 'failed'
    elif missing:
        result = 'blocked'
    else:
        result = 'passed'
    return errors, scope, result


def check_evidence_integrity():
    errors = []
    manifest_path = ROOT / 'checksums.sha256'
    if not manifest_path.is_file():
        return ['checksums.sha256 missing'], 'Evidence integrity unavailable'
    manifest = {}
    for line in read_text(manifest_path).splitlines():
        if not line.strip():
            continue
        digest, relative = line.split('  ', 1)
        manifest[relative] = digest
    schema = load(ROOT / 'schemas/evidence.schema.json')
    records = []
    for path in sorted((ROOT / 'validation/evidence').rglob('*.json')):
        if path.name in ('automated.json', 'template.json', 'report.json'):
            continue
        if any(part.startswith('lighthouse-') for part in path.parts):
            continue
        relative = path.relative_to(ROOT).as_posix()
        try:
            data = load(path)
            jsonschema.Draft202012Validator(schema).validate(data)
        except Exception as exc:
            message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
            errors.append(f'{relative}: {message}')
            continue
        if relative not in manifest:
            errors.append(f'{relative}: not covered by checksums.sha256')
        elif sha256_file(path) != manifest[relative]:
            errors.append(f'{relative}: checksum mismatch')
        for artifact in data.get('artifacts', []):
            target = ROOT / artifact
            if not target.is_file():
                errors.append(f'{relative}: missing artifact {artifact}')
            elif artifact not in manifest:
                errors.append(f'{relative}: artifact not covered by checksums.sha256: {artifact}')
            elif sha256_file(target) != manifest[artifact]:
                errors.append(f'{relative}: artifact checksum mismatch: {artifact}')
        records.append(relative)
    if not records:
        errors.append('no evidence records found')
    return errors, (
        f'{len(records)} evidence records schema-validated and verified against '
        'checksums.sha256; truthfulness attestation remains a manual review step'
    )


def _manifest_entry_paths(base, manifest):
    base = Path(base)
    manifest = Path(manifest)
    files = []
    for current, dirnames, filenames in os.walk(base):
        dirnames[:] = sorted(name for name in dirnames if name not in EXCLUDED_DIRS)
        for name in sorted(filenames):
            if name.endswith('.tmp'):
                continue
            path = Path(current) / name
            if path == manifest or not path.is_file():
                continue
            files.append(path)
    return sorted(files, key=lambda path: path.relative_to(base).as_posix())


def verify_manifest(manifest, base):
    manifest = Path(manifest)
    base = Path(base)
    identity = manifest.relative_to(ROOT).as_posix()
    if not manifest.is_file():
        return {
            'manifest': identity,
            'result': 'failed',
            'listed': 0,
            'mismatched': 0,
            'missing': 0,
            'unlisted': 0,
            'files': {'mismatched': [], 'missing': [], 'unlisted': []},
            'errors': ['manifest missing'],
        }
    errors = []
    listed = 0
    mismatched = []
    missing = []
    expected = set()
    for line_number, line in enumerate(read_text(manifest).splitlines(), 1):
        if not line.strip():
            continue
        parts = line.split('  ', 1)
        if len(parts) != 2 or len(parts[0]) != 64:
            errors.append(f'line {line_number}: malformed entry')
            continue
        digest, relative = parts
        relative_path = Path(relative)
        if relative_path.is_absolute() or '..' in relative_path.parts:
            errors.append(f'line {line_number}: unsafe path {relative}')
            continue
        if relative in expected:
            errors.append(f'line {line_number}: duplicate entry {relative}')
            continue
        expected.add(relative)
        target = base / relative
        if not target.is_file():
            missing.append(relative)
            continue
        listed += 1
        actual = sha256_file(target)
        if actual != digest:
            mismatched.append(relative)
    actual_paths = {
        path.relative_to(base).as_posix() for path in _manifest_entry_paths(base, manifest)
    }
    unlisted = sorted(actual_paths - expected)
    passed = not (mismatched or missing or unlisted or errors)
    return {
        'manifest': identity,
        'result': 'passed' if passed else 'failed',
        'listed': listed,
        'mismatched': len(mismatched),
        'missing': len(missing),
        'unlisted': len(unlisted),
        'files': {
            'mismatched': mismatched,
            'missing': missing,
            'unlisted': unlisted,
        },
        'errors': errors,
    }


def integrity_report():
    return [verify_manifest(manifest, base) for _, manifest, base in MANIFEST_SPECS]


def build_manifest(manifest, base):
    manifest = Path(manifest)
    base = Path(base)
    lines = []
    for path in _manifest_entry_paths(base, manifest):
        relative = path.relative_to(base).as_posix()
        lines.append(f'{sha256_file(path)}  {relative}\n')
    return ''.join(lines)


def integrity_write():
    written = []
    for name, manifest, base in MANIFEST_SPECS:
        atomic_write_text(manifest, build_manifest(manifest, base))
        written.append({
            'distribution': name,
            'manifest': manifest.relative_to(ROOT).as_posix(),
            'listed': len(read_text(manifest).splitlines()),
        })
    return written


def check_distribution_integrity():
    reports = integrity_report()
    errors = []
    listed = 0
    mismatched = 0
    missing = 0
    unlisted = 0
    for report in reports:
        listed += report['listed']
        mismatched += report['mismatched']
        missing += report['missing']
        unlisted += report['unlisted']
        if report['result'] != 'passed':
            errors.append(
                f"{report['manifest']}: {report['mismatched']} mismatched, "
                f"{report['missing']} missing, {report['unlisted']} unlisted"
            )
            errors.extend(report['errors'])
    scope = (
        f'{len(reports)} checksum manifests (root, product-kit, agent-context): '
        f'{listed} listed entries; {mismatched} mismatched, {missing} missing, '
        f'{unlisted} unlisted.'
    )
    return errors, scope


class _PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.references = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if 'id' in attributes and attributes['id'] is not None:
            self.ids.append(attributes['id'])
        if tag == 'a' and 'name' in attributes and attributes['name'] is not None:
            self.ids.append(attributes['name'])
        for attribute in ('href', 'src'):
            value = attributes.get(attribute)
            if value is not None:
                self.references.append((attribute, value))


def _parse_pages(pages):
    parsed = {}
    for page in pages:
        parser = _PageParser()
        parser.feed(read_text(page))
        parser.close()
        parsed[page] = parser
    return parsed


def check_reference_behavior():
    errors = []
    pages = sorted(
        path for path in ROOT.rglob('*.html')
        if not ({'dist', 'evidence'} & set(path.relative_to(ROOT).parts))
    )
    parsed = _parse_pages(pages)
    for page, document in parsed.items():
        seen = set()
        for identifier in document.ids:
            if identifier in seen:
                errors.append(f'{page.relative_to(ROOT).as_posix()}: duplicate id {identifier}')
            seen.add(identifier)
        for attribute, raw_value in document.references:
            value = raw_value.strip()
            if not value:
                continue
            if value.startswith('#'):
                fragment = value[1:]
                if fragment and fragment not in seen:
                    errors.append(
                        f'{page.relative_to(ROOT).as_posix()}: broken self fragment {value}'
                    )
                continue
            if re.match(r'^[A-Za-z][A-Za-z0-9+.-]*:', value) or value.startswith('//'):
                continue
            path_part, _, fragment = value.partition('#')
            path_part = unquote(path_part)
            target = (page.parent / path_part).resolve() if path_part else page
            try:
                target.relative_to(ROOT)
            except ValueError:
                errors.append(
                    f'{page.relative_to(ROOT).as_posix()}: {attribute} leaves repository {value}'
                )
                continue
            if not target.exists():
                errors.append(
                    f'{page.relative_to(ROOT).as_posix()}: missing {attribute} target {value}'
                )
                continue
            if fragment and target in parsed:
                target_ids = set(parsed[target].ids)
                if fragment not in target_ids:
                    errors.append(
                        f'{page.relative_to(ROOT).as_posix()}: broken fragment {value}'
                    )
    node = shutil.which('node')
    if node:
        process = subprocess.run(
            [node, '--check', 'examples/shared/reference.js'],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding='utf-8',
        )
        if process.returncode != 0:
            errors.append(
                'node --check examples/shared/reference.js: '
                + (process.stderr.strip() or process.stdout.strip())
            )
        js_scope = 'JavaScript syntax checked with node --check'
    else:
        js_scope = 'JavaScript syntax not checked (node is not on PATH)'
    return errors, (
        f'{len(pages)} canonical root HTML pages (dist excluded); local href/src and fragments '
        f'checked; duplicate IDs checked; {js_scope}'
    )


def _result(result, scope, errors):
    return result, scope, errors


def _run_registry_checks():
    rows = load(ROOT / 'registries/validation.yaml')['checks']
    checks = []
    contrast_pairs = []
    for row in rows:
        identifier = row['id']
        errors = []
        result = None
        scope = ''
        if identifier == 'preview.source-structure':
            errors, scope = check_source_structure()
        elif identifier == 'preview.contract-schema':
            errors, scope = check_contract_schema()
        elif identifier == 'preview.registry-references':
            errors, scope = check_registry_references()
        elif identifier == 'preview.html-markers':
            errors, scope = check_html_markers()
        elif identifier == 'preview.token-resolution':
            errors, scope = check_token_resolution()
        elif identifier == 'preview.theme-contrast':
            errors, contrast_pairs, scope = check_theme_contrast()
        elif identifier == 'preview.svg-structure':
            errors, scope = check_svg_structure()
        elif identifier == 'preview.dependency-artifacts':
            errors, scope, result = check_dependency_artifacts()
        elif identifier == 'preview.evidence-integrity':
            errors, scope = check_evidence_integrity()
        elif identifier == 'preview.distribution-integrity':
            errors, scope = check_distribution_integrity()
        elif identifier == 'preview.reference-behavior':
            errors, scope = check_reference_behavior()
        elif identifier in MANUAL_CHECKS:
            scope = MANUAL_CHECKS[identifier]
            result = 'not-run'
        else:
            scope = 'No implementation registered for this check ID; required evidence unspecified.'
            errors = ['unimplemented registry check']
            result = 'not-run'
        if result is None:
            result = 'failed' if errors else 'passed'
        checks.append({
            'id': identifier,
            'result': result,
            'method': row['method'],
            'gate': row['gate'],
            'mandatory': row['mandatory'],
            'scope': scope,
            'errors': errors,
        })
    return checks, contrast_pairs


def check_version_consistency():
    version = read_text(ROOT / 'VERSION').strip()
    declarations = {
        'release.yaml': load(ROOT / 'release.yaml')['release']['version'],
        'templates/product/kamelod.product.yaml': load(
            ROOT / 'templates/product/kamelod.product.yaml'
        )['kdl']['version'],
        'dist/product-kit/kit-manifest.yaml': load(
            ROOT / 'dist/product-kit/kit-manifest.yaml'
        )['version'],
        'dist/agent-context/context-manifest.yaml': load(
            ROOT / 'dist/agent-context/context-manifest.yaml'
        )['version'],
        'dist/product-kit/release.yaml': load(
            ROOT / 'dist/product-kit/release.yaml'
        )['release']['version'],
    }
    for extension in load(ROOT / 'registries/extensions.yaml')['extensions']:
        manifest_path = extension['manifest']
        declarations[f'{manifest_path}:compatibility.kdl'] = load(
            ROOT / manifest_path
        )['compatibility']['kdl']
    errors = [
        f'{path}: {value} != {version}'
        for path, value in declarations.items()
        if str(value) != version
    ]
    state = 'all match' if not errors else 'mismatches found'
    return errors, f'VERSION {version} compared with {len(declarations)} declared version fields; {state}'


def check_native_css_drift():
    generated = transform_css().encode('utf-8')
    path = ROOT / 'dist/css/native.css'
    existing = path.read_bytes() if path.is_file() else b''
    digest = sha256_bytes(generated)
    errors = [] if existing == generated else [f'generated CSS differs from {path.relative_to(ROOT).as_posix()}']
    state = 'equals' if not errors else 'differs from'
    return errors, f'generated CSS {state} dist/css/native.css bytes (sha256 {digest})'


def _run_supplemental_checks():
    checks = []
    version_errors, version_scope = check_version_consistency()
    checks.append({
        'id': 'system.version-consistency',
        'result': 'failed' if version_errors else 'passed',
        'method': 'automated',
        'gate': 'integrity',
        'mandatory': False,
        'scope': version_scope,
        'errors': version_errors,
    })
    drift_errors, drift_scope = check_native_css_drift()
    checks.append({
        'id': 'system.native-css-drift',
        'result': 'failed' if drift_errors else 'passed',
        'method': 'automated',
        'gate': 'integrity',
        'mandatory': False,
        'scope': drift_scope,
        'errors': drift_errors,
    })
    return checks


def validate():
    checks, contrast_pairs = _run_registry_checks()
    supplemental = _run_supplemental_checks()
    counts = {'passed': 0, 'failed': 0, 'blocked': 0, 'not-run': 0}
    for check in checks:
        counts[check['result']] = counts.get(check['result'], 0) + 1
    supplemental_passed = sum(1 for check in supplemental if check['result'] == 'passed')
    supplemental_failed = sum(1 for check in supplemental if check['result'] == 'failed')
    return {
        'checks': checks,
        'supplemental': supplemental,
        'contrast-pairs': contrast_pairs,
        'summary': {
            'registry-total': len(checks),
            'passed': counts['passed'],
            'failed': counts['failed'],
            'blocked': counts['blocked'],
            'not-run': counts['not-run'],
            'supplemental-passed': supplemental_passed,
            'supplemental-failed': supplemental_failed,
        },
        'gate-status': 'unverified',
        'release-accepted': False,
    }


def has_failures(report):
    entries = report['checks'] + report['supplemental']
    return any(entry['result'] == 'failed' for entry in entries)


def _table_cell(value):
    return str(value).replace('|', r'\|').replace('\n', ' ')


def render_markdown(report):
    summary = report['summary']
    lines = [
        '# KDL automated validation report',
        '',
        f"**Registry checks:** {summary['passed']} passed, {summary['failed']} failed, "
        f"{summary['blocked']} blocked, {summary['not-run']} not run "
        f"(of {summary['registry-total']}).",
        f"**Supplemental checks:** {summary['supplemental-passed']} passed, "
        f"{summary['supplemental-failed']} failed.",
        '',
        '**Gate status:** unverified. **Release accepted:** false.',
        '',
        '## Registry checks',
        '',
        '| ID | Result | Method | Gate | Mandatory | Scope |',
        '|---|---|---|---|---|---|',
    ]
    for check in report['checks']:
        lines.append(
            f"| {_table_cell(check['id'])} | {check['result']} | {check['method']} | "
            f"{check['gate']} | {str(check['mandatory']).lower()} | {_table_cell(check['scope'])} |"
        )
    lines += [
        '',
        '## Supplemental checks',
        '',
        '| ID | Result | Method | Gate | Mandatory | Scope |',
        '|---|---|---|---|---|---|',
    ]
    for check in report['supplemental']:
        lines.append(
            f"| {_table_cell(check['id'])} | {check['result']} | {check['method']} | "
            f"{check['gate']} | {str(check['mandatory']).lower()} | {_table_cell(check['scope'])} |"
        )
    lines += [
        '',
        '## Contrast pairs',
        '',
        f"{len(report['contrast-pairs'])} opaque sRGB pairs evaluated; minimum ratio "
        f"{min((pair['ratio'] for pair in report['contrast-pairs']), default=0.0):.4f}. "
        'This is not a rendering or perceptual claim.',
        '',
    ]
    return '\n'.join(lines)


def write_evidence(report):
    payload = dict(report)
    payload['generated-by'] = 'tools/kdl.py validate --write-evidence'
    atomic_write_text(
        ROOT / 'validation/evidence/automated.json',
        json.dumps(payload, indent=2, ensure_ascii=False) + '\n',
    )
    return ROOT / 'validation/evidence/automated.json'


def _policy_failure(message):
    raise ValueError(f'KDL-DIST-001 invalid build policy: {message}')


def _normalize_relative(value, label):
    if not isinstance(value, str) or not value.strip():
        _policy_failure(f'{label} must be a non-empty string')
    normalized = value.strip().replace('\\', '/')
    path = Path(normalized)
    if path.is_absolute() or normalized.startswith('/') or '..' in path.parts:
        _policy_failure(f'{label} must be a relative path without "..": {value}')
    return normalized


def _is_reference(value):
    if not isinstance(value, str):
        return None
    raw = value.strip().replace('\\', '/')
    if not raw or raw.startswith('#'):
        return None
    if re.match(r'^[A-Za-z][A-Za-z0-9+.-]*:', raw) or raw.startswith('//'):
        return None
    path = Path(raw)
    if path.is_absolute() or '..' in path.parts:
        return None
    return raw


def _is_glob(value):
    return any(character in value for character in '*?[')


def _root_files(pattern):
    if not _is_glob(pattern):
        candidates = [ROOT / pattern]
    elif pattern.endswith('/**'):
        base = ROOT / pattern[:-3]
        candidates = base.rglob('*') if base.is_dir() else []
    else:
        candidates = ROOT.glob(pattern)
    files = []
    for path in candidates:
        try:
            relative = path.relative_to(ROOT)
        except ValueError:
            continue
        if not path.is_file():
            continue
        if any(part in EXCLUDED_DIRS for part in relative.parts):
            continue
        files.append(path)
    return sorted(files, key=lambda item: item.relative_to(ROOT).as_posix())


def _load_build_policy(path=BUILD_POLICY):
    try:
        policy = load(path)
    except Exception as exc:
        raise ValueError(f'KDL-DIST-001 invalid build policy: {exc}') from exc
    if not isinstance(policy, dict):
        _policy_failure('document must be a mapping')
    if policy.get('schema-version') != '1.0':
        _policy_failure("schema-version must be '1.0'")
    distributions = policy.get('distributions')
    if not isinstance(distributions, list) or not distributions:
        _policy_failure('distributions must be a non-empty list')
    seen_ids = set()
    outputs = []
    for index, distribution in enumerate(distributions):
        label = f'distributions[{index}]'
        if not isinstance(distribution, dict):
            _policy_failure(f'{label} must be a mapping')
        identifier = distribution.get('id')
        if not isinstance(identifier, str) or not re.fullmatch(
            r'[a-z0-9][a-z0-9-]*', identifier
        ):
            _policy_failure(f'{label}.id must be lowercase kebab-case')
        if identifier in seen_ids:
            _policy_failure(f'duplicate distribution id: {identifier}')
        seen_ids.add(identifier)
        output = _normalize_relative(distribution.get('output'), f'{identifier}.output')
        output_parts = Path(output).parts
        if len(output_parts) < 2 or output_parts[0] != 'dist':
            _policy_failure(f'{identifier}.output must be under dist/')
        if (
            output_parts[1] in ('overrides', '.build')
            or output == 'dist/build.yaml'
            or output.startswith('dist/build.yaml/')
        ):
            _policy_failure(
                f'{identifier}.output must not be inside overrides, staging or the build policy'
            )
        for other in outputs:
            if output == other or output.startswith(other + '/') or other.startswith(output + '/'):
                _policy_failure(f'{identifier}.output overlaps another distribution output')
        outputs.append(output)
        manifest = distribution.get('manifest')
        if not isinstance(manifest, str) or not manifest.strip() or Path(manifest).name != manifest:
            _policy_failure(f'{identifier}.manifest must be a file name only')
        if manifest == 'checksums.sha256':
            _policy_failure(f'{identifier}.manifest must not be checksums.sha256')
        include = distribution.get('include')
        if not isinstance(include, list) or not include:
            _policy_failure(f'{identifier}.include must be a non-empty list')
        for pattern in include:
            normalized = _normalize_relative(pattern, f'{identifier}.include')
            if not _root_files(normalized):
                _policy_failure(f'{identifier}.include pattern matches nothing: {pattern}')
        closure = distribution.get('reference-closure', False)
        if not isinstance(closure, bool):
            _policy_failure(f'{identifier}.reference-closure must be a boolean')
        for key in ('overrides', 'unique'):
            mapping = distribution.get(key) or {}
            if not isinstance(mapping, dict):
                _policy_failure(f'{identifier}.{key} must be a mapping')
            for destination, source in mapping.items():
                _normalize_relative(destination, f'{identifier}.{key} destination')
                source_path = _normalize_relative(
                    source, f'{identifier}.{key}.{destination}'
                )
                if not (ROOT / source_path).is_file():
                    _policy_failure(
                        f'{identifier}.{key}.{destination} source missing: {source}'
                    )
        metadata = distribution.get('metadata')
        if not isinstance(metadata, dict) or not metadata:
            _policy_failure(f'{identifier}.metadata must be a non-empty mapping')
    return policy


def _staging_yaml(staging):
    files = set()
    for name in ('registries', 'templates'):
        directory = Path(staging) / name
        if not directory.is_dir():
            continue
        files.update(directory.rglob('*.yaml'))
        files.update(directory.rglob('*.yml'))
    return sorted(files, key=lambda path: path.as_posix())


def _reference_values(data):
    if isinstance(data, dict):
        for key, value in data.items():
            if key in REFERENCE_KEYS or key == 'contextual-tokens':
                if isinstance(value, str):
                    yield key, value
                elif isinstance(value, list):
                    for item in value:
                        if isinstance(item, str):
                            yield key, item
            yield from _reference_values(value)
    elif isinstance(data, list):
        for item in data:
            yield from _reference_values(item)


def _close_references(staging):
    copied = 0
    scanned = set()
    while True:
        pending = [path for path in _staging_yaml(staging) if path not in scanned]
        if not pending:
            break
        for path in pending:
            scanned.add(path)
            data = load(path)
            for _, raw in _reference_values(data):
                reference = _is_reference(raw)
                if not reference:
                    continue
                for source in _root_files(reference):
                    relative = source.relative_to(ROOT).as_posix()
                    target = Path(staging) / relative
                    if target.exists():
                        continue
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, target)
                    copied += 1
    return copied


def _validate_staged_html(staging):
    staging = Path(staging)
    pages = sorted(staging.rglob('*.html'))
    parsed = _parse_pages(pages)
    errors = []
    checked = 0
    for page, document in parsed.items():
        relative = page.relative_to(staging).as_posix()
        seen = set()
        for identifier in document.ids:
            if identifier in seen:
                errors.append(f'{relative}: duplicate id {identifier}')
            seen.add(identifier)
        for attribute, raw_value in document.references:
            value = raw_value.strip()
            if not value:
                continue
            if value.startswith('#'):
                fragment = value[1:]
                if fragment and fragment not in seen:
                    errors.append(f'{relative}: broken self fragment {value}')
                checked += 1
                continue
            if re.match(r'^[A-Za-z][A-Za-z0-9+.-]*:', value) or value.startswith('//'):
                continue
            path_part, _, fragment = value.partition('#')
            path_part = unquote(path_part)
            target = (page.parent / path_part).resolve() if path_part else page
            try:
                target.relative_to(staging.resolve())
            except ValueError:
                errors.append(f'{relative}: {attribute} leaves distribution {value}')
                continue
            if not target.exists():
                errors.append(f'{relative}: missing {attribute} target {value}')
                continue
            if fragment and target in parsed:
                if fragment not in set(parsed[target].ids):
                    errors.append(f'{relative}: broken fragment {value}')
            checked += 1
    return errors, checked


def _validate_staged_references(staging):
    staging = Path(staging)
    errors = []
    checked = 0
    globs = 0
    for path in _staging_yaml(staging):
        relative = path.relative_to(staging).as_posix()
        data = load(path)
        for key, raw in _reference_values(data):
            reference = _is_reference(raw)
            if not reference:
                continue
            if _is_glob(reference):
                globs += 1
                matches = [item for item in staging.glob(reference) if item.is_file()]
                if not matches:
                    errors.append(f'{relative}: {key} glob matches nothing: {raw}')
                checked += len(matches)
            else:
                target = staging / reference
                if not target.is_file():
                    errors.append(f'{relative}: missing {key} reference: {raw}')
                else:
                    checked += 1
    task_path = staging / 'ai/task-template.yaml'
    if task_path.is_file():
        task = load(task_path)
        context = task.get('task', {}).get('context', {})
        for key in ('ct1', 'ct2', 'ct3'):
            for reference in context.get(key, []):
                target = staging / reference
                if not target.is_file():
                    errors.append(
                        f'ai/task-template.yaml: missing {key} path: {reference}'
                    )
                else:
                    checked += 1
    html_errors, html_checked = _validate_staged_html(staging)
    for css in staging.rglob('*.css'):
        for _, raw in re.findall(r'''url\(\s*(['"]?)([^)'"\s]+)\1\s*\)''', css.read_text(encoding='utf-8'), re.I):
            if raw.startswith(('#', 'data:')):
                continue
            target = (css.parent / raw.split('#')[0].split('?')[0]).resolve()
            if not target.is_relative_to(staging.resolve()) or not target.is_file():
                errors.append(f'{css.relative_to(staging)}: unresolved CSS URL: {raw}')
            checked += 1
    errors.extend(html_errors)
    checked += html_checked
    return {
        'result': 'passed' if not errors else 'failed',
        'checked': checked,
        'globs': globs,
        'html-checked': html_checked,
        'missing': errors,
    }


def _write_generated_manifest(staging, distribution):
    data = dict(distribution['metadata'])
    data['version'] = read_text(ROOT / 'VERSION').strip()
    data['generated-by'] = 'tools/kdl.py dist-build'
    data['selection-policy'] = 'dist/build.yaml'
    text = yaml.safe_dump(
        data,
        sort_keys=False,
        default_flow_style=False,
        allow_unicode=True,
        width=1000,
    )
    atomic_write_text(Path(staging) / distribution['manifest'], text)


def _copy_file(source, target):
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)


def _build_distribution(distribution, staging):
    staging = Path(staging)
    if staging.exists():
        shutil.rmtree(staging)
    staging.mkdir(parents=True)
    for pattern in distribution['include']:
        for source in _root_files(pattern):
            _copy_file(source, staging / source.relative_to(ROOT))
    for destination, source in (distribution.get('overrides') or {}).items():
        _copy_file(ROOT / source, staging / destination)
    for destination, source in (distribution.get('unique') or {}).items():
        _copy_file(ROOT / source, staging / destination)
    closure_copied = 0
    if distribution.get('reference-closure'):
        closure_copied = _close_references(staging)
    _write_generated_manifest(staging, distribution)
    atomic_write_text(
        staging / 'checksums.sha256',
        build_manifest(staging / 'checksums.sha256', staging),
    )
    references = _validate_staged_references(staging)
    files = sum(1 for path in staging.rglob('*') if path.is_file())
    return {
        'distribution': distribution['id'],
        'output': distribution['output'],
        'manifest': distribution['manifest'],
        'files': files,
        'closure-copied': closure_copied,
        'references': references,
    }


def _tree_files(base):
    base = Path(base)
    if not base.exists():
        return {}
    return {
        path.relative_to(base).as_posix(): path
        for path in base.rglob('*')
        if path.is_file()
    }


def _compare_distribution(staging, output):
    expected = _tree_files(staging)
    actual = _tree_files(output)
    missing = sorted(set(expected) - set(actual))
    unexpected = sorted(set(actual) - set(expected))
    changed = sorted(
        relative
        for relative in set(expected) & set(actual)
        if expected[relative].read_bytes() != actual[relative].read_bytes()
    )
    return missing, unexpected, changed


def _remove_path(path):
    path = Path(path)
    if path.is_dir() and not path.is_symlink():
        shutil.rmtree(path)
    elif path.exists() or path.is_symlink():
        path.unlink()


def _replace_output(staging, output):
    staging = Path(staging)
    output = Path(output)
    backup = staging.with_name(staging.name + '-old')
    _remove_path(backup)
    had_output = output.exists() or output.is_symlink()
    if had_output:
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(output), str(backup))
    try:
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(staging), str(output))
    except Exception:
        _remove_path(output)
        if had_output and backup.exists():
            shutil.move(str(backup), str(output))
        raise
    _remove_path(backup)


def _acquire_build_lock():
    BUILD_STAGING.mkdir(parents=True, exist_ok=True)
    lock_path = BUILD_STAGING / '.lock'
    for attempt in (0, 1):
        try:
            descriptor = os.open(
                lock_path,
                os.O_CREAT | os.O_EXCL | os.O_WRONLY,
                0o600,
            )
            with os.fdopen(descriptor, 'w', encoding='utf-8') as stream:
                stream.write(str(os.getpid()))
            return lock_path
        except FileExistsError:
            try:
                age = time.time() - lock_path.stat().st_mtime
            except OSError:
                age = 0
            if attempt == 0 and age > 900:
                try:
                    lock_path.unlink()
                except OSError:
                    pass
                continue
            raise ValueError(
                'KDL-DIST-004 another dist-build write is in progress; '
                'retry after it completes'
            )


def dist_build(check=False, distribution=None, output=None):
    policy = _load_build_policy()
    distributions = policy['distributions']
    if distribution is not None:
        selected = [row for row in distributions if row['id'] == distribution]
        if not selected:
            raise ValueError(f'KDL-DIST-002 unknown distribution: {distribution}')
    else:
        selected = distributions
    if output is not None and (distribution is None or len(selected) != 1):
        raise ValueError('KDL-DIST-003 --output requires exactly one --distribution')
    BUILD_STAGING.mkdir(parents=True, exist_ok=True)
    report = {
        'build-policy': 'dist/build.yaml',
        'check': bool(check),
        'distributions': [],
        'missing': [],
        'unexpected': [],
        'changed': [],
        'references': [],
        'result': 'passed',
    }
    lock_path = None
    session = None
    try:
        if not check:
            lock_path = _acquire_build_lock()
        session = Path(tempfile.mkdtemp(prefix='run-', dir=str(BUILD_STAGING)))
        for row in selected:
            target = Path(output) if output is not None else ROOT / row['output']
            staging = session / row['id']
            try:
                built = _build_distribution(row, staging)
                references = built['references']
                if references['result'] != 'passed':
                    report['references'].extend(
                        f"{row['id']}: {error}" for error in references['missing']
                    )
                if check:
                    missing, unexpected, changed = _compare_distribution(staging, target)
                    built['missing'] = missing
                    built['unexpected'] = unexpected
                    built['changed'] = changed
                    if (
                        missing
                        or unexpected
                        or changed
                        or references['result'] != 'passed'
                    ):
                        built['result'] = 'failed'
                        report['result'] = 'failed'
                    else:
                        built['result'] = 'passed'
                    report['missing'].extend(f"{row['id']}:{item}" for item in missing)
                    report['unexpected'].extend(
                        f"{row['id']}:{item}" for item in unexpected
                    )
                    report['changed'].extend(f"{row['id']}:{item}" for item in changed)
                elif references['result'] != 'passed':
                    built['result'] = 'failed'
                    report['result'] = 'failed'
                else:
                    _replace_output(staging, target)
                    built['result'] = 'passed'
                report['distributions'].append(built)
            finally:
                if staging.exists():
                    _remove_path(staging)
    finally:
        if session is not None:
            _remove_path(session)
        if lock_path is not None:
            try:
                lock_path.unlink()
            except OSError:
                pass
        try:
            BUILD_STAGING.rmdir()
        except OSError:
            pass
    return report


def release_check():
    report = validate()
    integrity = integrity_report()
    dist = dist_build(check=True)
    version_errors, _ = check_version_consistency()
    failures = [
        entry['id']
        for entry in report['checks'] + report['supplemental']
        if entry['result'] == 'failed'
    ]
    for item in integrity:
        if item['result'] == 'failed':
            failures.append(f"integrity:{item['manifest']}")
    failures.extend(f'dist-missing:{value}' for value in dist['missing'])
    failures.extend(f'dist-unexpected:{value}' for value in dist['unexpected'])
    failures.extend(f'dist-changed:{value}' for value in dist['changed'])
    failures.extend(f'dist-reference:{value}' for value in dist['references'])
    failures.extend(f'version:{error}' for error in version_errors)
    release = load(ROOT / 'release.yaml')['release']
    gates = release['quality'].get('gates', {})
    all_gates_passed = bool(gates) and all(value == 'passed' for value in gates.values())
    authorized = release['quality'].get('publication-authorized') is True
    accepted = bool(all_gates_passed and authorized and not failures)
    if accepted:
        status = 'accepted'
    elif failures or any(value == 'blocked' for value in gates.values()):
        status = 'blocked'
    else:
        status = 'unverified'
    return {
        'release-accepted': accepted,
        'status': status,
        'target': release['target'],
        'gates': gates,
        'automated-summary': report['summary'],
        'failures': failures,
        'limitations': release['limitations'],
    }, 0 if accepted else 2


def inspect_repository():
    return {
        'version': read_text(ROOT / 'VERSION').strip(),
        'components': len(load(ROOT / 'registries/components.yaml')['components']),
        'patterns': len(load(ROOT / 'registries/patterns.yaml')['patterns']),
        'blueprints': len(load(ROOT / 'registries/blueprints.yaml')['blueprints']),
        'extensions': len(load(ROOT / 'registries/extensions.yaml')['extensions']),
        'schemas': len(list((ROOT / 'schemas').glob('*.json'))),
        'registries': len(list((ROOT / 'registries').glob('*.yaml'))),
        'status': 'development preview',
        'python': f'{sys.version_info.major}.{sys.version_info.minor}',
        'tooling': 'reference',
    }


def _distribution_version(name):
    try:
        from importlib import metadata
        return metadata.version(name)
    except Exception:
        return None


def git_state():
    executable = shutil.which('git')
    if not executable:
        return {'available': False, 'commit': None, 'dirty': None}
    try:
        commit_process = subprocess.run(
            [executable, 'rev-parse', '--short', 'HEAD'],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding='utf-8',
        )
        status_process = subprocess.run(
            [executable, 'status', '--porcelain'],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding='utf-8',
        )
    except OSError:
        return {'available': False, 'commit': None, 'dirty': None}
    commit = (
        commit_process.stdout.strip() or None
        if commit_process.returncode == 0
        else None
    )
    dirty = (
        bool(status_process.stdout.strip())
        if status_process.returncode == 0
        else None
    )
    return {'available': True, 'commit': commit, 'dirty': dirty}


def node_state():
    executable = shutil.which('node')
    if not executable:
        return {'available': False, 'version': None}
    try:
        process = subprocess.run(
            [executable, '--version'],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding='utf-8',
        )
    except OSError:
        return {'available': False, 'version': None}
    version = process.stdout.strip() or process.stderr.strip() or None
    return {'available': process.returncode == 0, 'version': version}


def line_ending_policy():
    attributes = ROOT / '.gitattributes'
    policy = {'gitattributes': attributes.is_file(), 'eol': None}
    executable = shutil.which('git')
    if not (executable and policy['gitattributes']):
        return policy
    try:
        process = subprocess.run(
            [executable, 'check-attr', 'eol', '--', 'tools/kdl.py'],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            encoding='utf-8',
        )
    except OSError:
        return policy
    if process.returncode == 0:
        parts = process.stdout.strip().split(': ')
        policy['eol'] = parts[-1] if parts else None
    return policy


def _writable():
    try:
        BUILD_STAGING.mkdir(parents=True, exist_ok=True)
        handle, name = tempfile.mkstemp(prefix='.kdl-doctor-', dir=str(BUILD_STAGING))
    except OSError:
        return False
    os.close(handle)
    try:
        Path(name).unlink()
    except OSError:
        pass
    return True


def doctor():
    python_compliant = sys.version_info >= (3, 10)
    pyyaml_version = _distribution_version('PyYAML')
    jsonschema_version = _distribution_version('jsonschema')
    dependencies_ready = pyyaml_version is not None and jsonschema_version is not None
    payload = {
        'root': '.',
        'version': read_text(ROOT / 'VERSION').strip(),
        'python': {
            'version': platform.python_version(),
            'executable': sys.executable,
            'required': '>=3.10',
            'compliant': python_compliant,
        },
        'dependencies': {
            'pyyaml': pyyaml_version,
            'jsonschema': jsonschema_version,
            'available': dependencies_ready,
        },
        'git': git_state(),
        'node': node_state(),
        'writable': _writable(),
        'platform': {
            'system': platform.system(),
            'release': platform.release(),
            'machine': platform.machine(),
        },
        'line-endings': line_ending_policy(),
        'commands': {
            name: shutil.which(name) is not None
            for name in ('git', 'node', 'python', 'kdl')
        },
        'result': (
            'ready' if python_compliant and dependencies_ready else 'incomplete'
        ),
    }
    return payload, 0 if payload['result'] == 'ready' else 1


def render_doctor_markdown(payload):
    def yes_no(value):
        return 'yes' if value else 'no'

    lines = [
        '# KDL doctor',
        '',
        f"**Result:** {payload['result']}",
        f"**Root:** {payload['root']}",
        f"**Version:** {payload['version']}",
        f"**Python:** {payload['python']['version']} "
        f"(required {payload['python']['required']}, "
        f"compliant {yes_no(payload['python']['compliant'])})",
        f"**PyYAML:** {payload['dependencies']['pyyaml']}",
        f"**jsonschema:** {payload['dependencies']['jsonschema']}",
        f"**Git:** available {yes_no(payload['git']['available'])}, "
        f"commit {payload['git']['commit']}, dirty {payload['git']['dirty']}",
        f"**Node:** available {yes_no(payload['node']['available'])}, "
        f"version {payload['node']['version']}",
        f"**Writable:** {yes_no(payload['writable'])}",
        f"**Platform:** {payload['platform']['system']} "
        f"{payload['platform']['release']} {payload['platform']['machine']}",
        f"**Line endings:** .gitattributes "
        f"{yes_no(payload['line-endings']['gitattributes'])}, "
        f"eol {payload['line-endings']['eol']}",
        f"**Commands:** {', '.join(f'{name}={yes_no(value)}' for name, value in payload['commands'].items())}",
        '',
    ]
    return '\n'.join(lines)


def product_summary(product_path):
    path = Path(product_path)
    if not path.is_absolute():
        path = ROOT / path
    if not path.is_file():
        raise FileNotFoundError(path.as_posix())
    try:
        display = path.relative_to(ROOT).as_posix()
    except ValueError:
        display = path.as_posix()
    product = load(path)
    summary = {
        'path': display,
        'id': product.get('product', {}).get('id'),
        'name': product.get('product', {}).get('name'),
        'version': product.get('kdl', {}).get('version'),
        'affinity': product.get('kdl', {}).get('affinity'),
        'appearance': product.get('experience', {}).get('appearance'),
        'density': product.get('experience', {}).get('density'),
        'blueprints': product.get('architecture', {}).get('blueprints', []),
        'extensions': product.get('architecture', {}).get('extensions', []),
        'warnings': [],
    }
    try:
        check_product(product)
    except Exception as exc:
        summary['warnings'].append(str(exc))
    return summary


def _current_state():
    report = validate()
    integrity = integrity_report()
    distribution = dist_build(check=True)
    dependencies = dependency_check()
    blocked = [
        check['id'] for check in report['checks'] if check['result'] == 'blocked'
    ]
    not_run = [
        check['id'] for check in report['checks'] if check['result'] == 'not-run'
    ]
    failed = [
        check['id']
        for check in report['checks'] + report['supplemental']
        if check['result'] == 'failed'
    ]
    return {
        'repository-version': read_text(ROOT / 'VERSION').strip(),
        'git': git_state(),
        'python': platform.python_version(),
        'validate': {
            'summary': report['summary'],
            'blocked': blocked,
            'not-run': not_run,
            'failed': failed,
        },
        'integrity': {
            'result': (
                'passed'
                if all(item['result'] == 'passed' for item in integrity)
                else 'failed'
            ),
            'manifests': [
                {
                    'manifest': item['manifest'],
                    'result': item['result'],
                    'mismatched': item['mismatched'],
                    'missing': item['missing'],
                    'unlisted': item['unlisted'],
                }
                for item in integrity
            ],
        },
        'dist-build': {
            'result': distribution['result'],
            'changed': len(distribution['changed']),
            'unexpected': len(distribution['unexpected']),
            'missing': len(distribution['missing']),
            'references': 'passed' if not distribution['references'] else 'failed',
        },
        'deps': {
            'result': dependencies['result'],
            'categories': dependencies['categories'],
        },
    }


def _bullets(items):
    return '\n'.join(f'- {item}' for item in items) if items else '- None'


def _context_paths(context, key):
    return _bullets([row['path'] for row in context.get(key, [])])


def render_brief_markdown(payload):
    intent = payload['intent']
    state = payload['state']
    product = payload.get('product')
    context = payload['context']
    summary = state['validate']['summary']
    lines = [
        f"# KDL agent brief — {intent['id']}",
        '',
        f"**Role:** {intent['role']}",
        f"**Intent:** {intent['id']}",
        f"**Mode:** {intent['mode']}",
        f"**Delegation:** {intent['delegation']}",
        f"**Human review:** {intent['human-review']}",
        '',
        '## Objective',
        '',
        intent['objective'],
        '',
        '## Context',
        '',
        '### CT1 Essential',
        '',
        _context_paths(context, 'ct1'),
        '',
        '### CT2 Task',
        '',
        _context_paths(context, 'ct2'),
        '',
        '### CT3 Deep',
        '',
        _context_paths(context, 'ct3'),
        '',
        '## Current state',
        '',
        f"**Repository version:** {state['repository-version']}",
        f"**Python:** {state['python']}",
        f"**Git commit:** {state['git']['commit']} "
        f"(dirty: {state['git']['dirty']})",
        f"**Validation:** {summary['passed']} passed, {summary['failed']} failed, "
        f"{summary['blocked']} blocked, {summary['not-run']} not run.",
        f"**Blocked checks:** {', '.join(state['validate']['blocked']) or 'none'}",
        f"**Not-run checks:** {', '.join(state['validate']['not-run']) or 'none'}",
        f"**Integrity:** {state['integrity']['result']}",
        f"**Distribution build:** {state['dist-build']['result']} "
        f"({state['dist-build']['changed']} changed, "
        f"{state['dist-build']['unexpected']} unexpected, "
        f"{state['dist-build']['missing']} missing; "
        f"references {state['dist-build']['references']})",
        f"**Dependency check:** {state['deps']['result']}",
        '',
        '## Constraints',
        '',
        _bullets([
            'Preserve unrelated changes and functional behavior.',
            'Do not hand-edit checksum manifests; regenerate them with integrity --write.',
            'Use UTF-8 text and LF line endings.',
            'Use evidence states: Passed, Failed, Not Run, Blocked, Not Applicable.',
            'Do not claim release readiness or accepted gates.',
            'External actions require actual authorization.',
            'Do not invent resources, results, tool versions or attestations.',
        ]),
        '',
        '## Commands',
        '',
        _bullets(intent.get('commands', [])),
        '',
        '## Acceptance',
        '',
        _bullets(intent.get('acceptance', [])),
        '',
        '## Evidence',
        '',
        _bullets(intent.get('evidence', [])),
        '',
        '## Stop conditions',
        '',
        _bullets(intent.get('stop-conditions', [])),
        '',
        '## Handoff',
        '',
        f"Return the format in `{intent['handoff']}`. Saving notes to memory is not "
        'delivery; the handoff is the deliverable.',
        '',
    ]
    if product:
        lines += [
            '## Product',
            '',
            f"**Path:** {product['path']}",
            f"**Identity:** {product['id']} — {product['name']}",
            f"**KDL version:** {product['version']}",
            f"**Affinity:** {product['affinity']}",
            f"**Appearance:** {product['appearance']}",
            f"**Density:** {product['density']}",
            f"**Blueprints:** {', '.join(product['blueprints']) or 'none'}",
            f"**Extensions:** {', '.join(product['extensions']) or 'none'}",
            '',
        ]
        if product['warnings']:
            lines += [
                '**Product warnings:**',
                '',
                _bullets(product['warnings']),
                '',
            ]
    return '\n'.join(lines)


def brief_payload(intent_id, product_path=None):
    document = load(ROOT / 'ai/intents.yaml')
    intents = {row['id']: row for row in document['intents']}
    if intent_id not in intents:
        raise KeyError(intent_id)
    intent = intents[intent_id]
    context = {'ct1': [], 'ct2': [], 'ct3': [], 'missing': []}
    for key in ('ct1', 'ct2', 'ct3'):
        for relative in intent.get('context', {}).get(key, []):
            exists = (ROOT / relative).exists()
            context[key].append({'path': relative, 'exists': exists})
            if not exists:
                context['missing'].append(f'{key}:{relative}')
    if context['missing']:
        return {'intent': intent, 'context': context, 'missing': context['missing']}, 1
    state = _current_state()
    product = product_summary(product_path) if product_path else None
    payload = {
        'intent': intent,
        'context': context,
        'state': state,
        'product': product,
        'prompt': '',
        'generated-by': 'tools/kdl.py brief',
    }
    payload['prompt'] = render_brief_markdown(payload)
    return payload, 0


def render_deps_markdown(payload):
    if payload.get('check'):
        lines = [
            '# KDL dependency check',
            '',
            f"**Result:** {payload['result']}",
            '',
            '| Category | Total | Present | Missing | Invalid |',
            '|---|---|---|---|---|',
        ]
        for name, counts in payload['categories'].items():
            lines.append(
                f"| {name} | {counts['total']} | {counts['present']} | "
                f"{counts['missing']} | {counts['invalid']} |"
            )
        lines += [
            '',
            f"{len(payload['availability-mismatches'])} availability or verification "
            'mismatch(es).',
            '',
        ]
        if payload['invalid']:
            lines += ['## Invalid', '']
            lines += [
                f"- `{row['target']}`: {row['reason']}" for row in payload['invalid']
            ]
            lines += ['']
        return '\n'.join(lines)
    lines = [
        '# KDL dependency acquisition plan',
        '',
        f"**Authorization required:** {str(payload['authorization-required']).lower()}",
        f"**Provider:** {payload['provider']['id']} {payload['provider']['version']} "
        f"({payload['provider']['license']})",
        '',
        '## Icons',
        '',
        '| ID | Resource | Target | License |',
        '|---|---|---|---|',
    ]
    for row in payload['icons']:
        lines.append(
            f"| {row['id']} | {row['resource']} | {row['target']} | {row['license']} |"
        )
    lines += ['', '## Fonts', '', '| ID | Family | Target | License |', '|---|---|---|---|']
    for row in payload['fonts']:
        lines.append(
            f"| {row['id']} | {row['family']} | {row['target']} | {row['license']} |"
        )
    lines += [
        '',
        f"**Summary:** {payload['summary']['icons']} icons, "
        f"{payload['summary']['fonts']} fonts, "
        f"{payload['summary']['license-targets']} license targets.",
        '',
        payload['note'],
        '',
    ]
    return '\n'.join(lines)


def check_product(product):
    try:
        schema = load(ROOT / 'schemas/product.schema.json')
        jsonschema.Draft202012Validator(schema).validate(product)
    except Exception as exc:
        message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
        raise ValueError('KDL-RES-007 mandatory constraint failure: product schema: ' + message)
    version = read_text(ROOT / 'VERSION').strip()
    if product['kdl']['version'] != version:
        raise ValueError(
            'KDL-RES-006 incompatible dependency: product kdl.version '
            f"{product['kdl']['version']} != {version}"
        )
    blueprints = product.get('architecture', {}).get('blueprints') or []
    known_blueprints = {
        row['id'] for row in load(ROOT / 'registries/blueprints.yaml')['blueprints']
    }
    for blueprint in blueprints:
        if blueprint not in known_blueprints:
            raise ValueError(f'KDL-RES-001 missing reference: blueprint {blueprint}')
    extensions = product.get('architecture', {}).get('extensions') or []
    known_extensions = {
        row['id'] for row in load(ROOT / 'registries/extensions.yaml')['extensions']
    }
    for extension in extensions:
        if extension not in known_extensions:
            raise ValueError(f'KDL-RES-001 missing reference: extension {extension}')
    experience = product['experience']
    if (
        product['kdl']['affinity'] != 'A0'
        or product.get('identity', {}).get('brand-theme', 'native') != 'native'
        or extensions
        or experience.get('preferences')
        or experience.get('appearance') == 'system'
    ):
        raise ValueError('KDL-RES-005 unsupported context: Native A0 preview only')


def main(argv=None):
    parser = argparse.ArgumentParser(prog='kdl')
    parser.add_argument(
        'command',
        choices=[
            'inspect',
            'validate',
            'report',
            'resolve',
            'transform',
            'integrity',
            'dist-build',
            'release-check',
            'brief',
            'doctor',
            'deps',
        ],
    )
    parser.add_argument('--product')
    parser.add_argument('--intent')
    parser.add_argument('--format', choices=['json', 'markdown'])
    parser.add_argument('--write-evidence', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--write', action='store_true')
    parser.add_argument('--distribution')
    parser.add_argument('--output')
    args = parser.parse_args(argv)

    if args.command == 'brief':
        if not args.intent:
            print('KDL-BRIEF-001 --intent is required', file=sys.stderr)
            return 2
        try:
            payload, code = brief_payload(args.intent, args.product)
        except KeyError as exc:
            print(f'KDL-BRIEF-001 unknown intent: {exc.args[0]}', file=sys.stderr)
            return 2
        except FileNotFoundError as exc:
            print(f'KDL-BRIEF-003 product not found: {exc}', file=sys.stderr)
            return 1
        if code:
            print(
                'KDL-BRIEF-002 missing context: ' + ', '.join(payload['missing']),
                file=sys.stderr,
            )
            return 1
        if (args.format or 'json') == 'markdown':
            print(payload['prompt'])
        else:
            print(json.dumps(payload, indent=2))
        return 0
    if args.command == 'doctor':
        payload, code = doctor()
        if (args.format or 'json') == 'markdown':
            print(render_doctor_markdown(payload))
        else:
            print(json.dumps(payload, indent=2))
        return code
    if args.command == 'deps':
        if args.check:
            payload = dependency_check()
            if (args.format or 'json') == 'markdown':
                print(render_deps_markdown(payload))
            else:
                print(json.dumps(payload, indent=2))
            return 0 if payload['result'] == 'passed' else 1
        payload = dependency_plan()
        if (args.format or 'json') == 'markdown':
            print(render_deps_markdown(payload))
        else:
            print(json.dumps(payload, indent=2))
        return 0
    if args.command == 'inspect':
        print(json.dumps(inspect_repository(), indent=2))
        return 0
    if args.command == 'validate':
        report = validate()
        if args.write_evidence:
            write_evidence(report)
        if (args.format or 'json') == 'markdown':
            print(render_markdown(report))
        else:
            print(json.dumps(report, indent=2))
        return 1 if has_failures(report) else 0
    if args.command == 'report':
        report = validate()
        if (args.format or 'markdown') == 'markdown':
            print(render_markdown(report))
        else:
            print(json.dumps(report, indent=2))
        return 1 if has_failures(report) else 0
    if args.command == 'resolve':
        product = load(Path(args.product)) if args.product else load(
            ROOT / 'templates/product/kamelod.product.yaml'
        )
        check_product(product)
        resolution = resolve(
            product['experience']['appearance'],
            product['experience']['density'],
        )
        print(json.dumps(resolution, indent=2))
        return 0
    if args.command == 'transform':
        if args.check:
            report = transform_check()
            print(json.dumps(report, indent=2))
            return 1 if report['drift'] else 0
        path = transform()
        print(json.dumps({'path': path, 'sha256': sha256_file(ROOT / path)}, indent=2))
        return 0
    if args.command == 'integrity':
        if args.write:
            print(json.dumps({'written': integrity_write()}, indent=2))
            return 0
        report = integrity_report()
        print(json.dumps(report, indent=2))
        return 0 if all(item['result'] == 'passed' for item in report) else 1
    if args.command == 'dist-build':
        try:
            report = dist_build(
                check=args.check,
                distribution=args.distribution,
                output=args.output,
            )
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 2
        print(json.dumps(report, indent=2))
        return 0 if report['result'] == 'passed' else 1
    if args.command == 'release-check':
        payload, code = release_check()
        print(json.dumps(payload, indent=2))
        return code
    return 2


def cli():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except (AttributeError, ValueError):
            pass
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(2)


if __name__ == '__main__':
    cli()
