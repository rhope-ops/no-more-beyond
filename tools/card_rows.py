#!/usr/bin/env python3
"""Measure active Card Editor rows without changing the game or source catalog.

python3 tools/card_rows.py [--output data/card-rows.json] [--evidence /tmp/card-rows-measurements.json]
python3 tools/card_rows.py --merge /tmp/cards-with-rows.json  # also writes a scratch merged catalog
All numeric gains come from audit_cards.observe() (real takeOffer/cast transitions).
"""
import argparse
import asyncio
from copy import deepcopy
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import subprocess
import time

import audit_cards as audit

ROOT = Path(__file__).resolve().parents[1]
FORCE = {
    'BMR': ['ROUND DAMAGE', 'ROUND WIDTH', 'TRAVEL RANGE'],
    'SLC': ['ROUTE DAMAGE', 'BLAST DAMAGE', 'TRAVEL RANGE', 'ROUTE WIDTH', 'BLAST RADIUS'],
    'SWP': ['PATH DAMAGE', 'MAX RANGE'],
    'NAM': ['BASE COLLAPSE', 'MASS DAMAGE / UNIT', 'CAPTURE RADIUS', 'THROW RANGE'],
    'DRN': ['SNIPER DAMAGE', 'MANUAL LASER / S', 'SOURCE RANGE', 'LASER WIDTH'],
    'CLR': ['FULL FAN DAMAGE', 'FAN ANGLE', 'FAN REACH'],
}
GENERATION = {'BMR': 'PROJECTILES', 'SLC': 'ARRIVAL ECHOES', 'SWP': 'SAME-PATH RECASTS',
              'NAM': 'CORES', 'DRN': 'DRONES', 'CLR': 'FOLLOW-UP RUPTURES'}
TIME_LABELS = {'CYCLE', 'CHARGE RECOVERY', 'FULL CHARGE', 'PULL DURATION'}
PERCENT_LABELS = {'NVN COST REDUCTION', 'REFUND / ENEMY', 'CRIT CHANCE', 'DAMAGE REDUCTION',
                  'PARENT DAMAGE', 'SECONDARY DAMAGE', 'BLAST BONUS / ENEMY', 'GROWTH / PROJECTILE',
                  'SOURCE DAMAGE', 'TRANSFER PRESSURE', 'ALL WEAPON DAMAGE'}
TIMES_LABELS = {'DAMAGE', 'DAMAGE / RIFLE', 'CRIT DAMAGE', 'XP GAIN', 'RARITY WEIGHT BASE'}


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + '\n')


def spec(card, rank):
    return next((r for r in card['ranks'] if r['rank'] == rank), card['ranks'][0])


def existing(card, rank, tier):
    r = spec(card, rank)
    return deepcopy((r.get('tierRows') or {}).get(str(tier), r.get('rows', [])))


def matching_ids():
    """Preserve whole cards the original audit already verified (brief A.5)."""
    findings = json.loads((ROOT / 'docs/audit/cards.json').read_text())['findings']
    ids = {f['id'] for f in findings}
    return {cid for cid in ids if all(f['status'] == 'MATCH' for f in findings if f['id'] == cid)}


def prepare(cards):
    prepared = deepcopy([c for c in cards if c['active']])
    for c in prepared:
        ranks = []
        for rank in range(1, c['maxRank'] + 1):
            r = deepcopy(spec(c, rank)); r['rank'] = rank
            if c['id'].endswith('_force'):
                labels = FORCE[c['weapon']][:]
                if rank in (3, 6, 9):
                    if c['weapon'] == 'BMR': labels.append('MILESTONE / PIERCE')
                    if c['weapon'] == 'SLC': labels.append('NVN COST REDUCTION')
            elif c['id'].endswith('_generation'):
                labels = [GENERATION[c['weapon']]]
            else:
                labels = [row['label'] for row in r.get('rows', [])]
            # Placeholder endpoint strings only select labels for the runtime probe.
            r['rows'] = [dict(label=label, before='0', after='0') for label in labels]
            if c['kind'] == 'ordinary': r['tierRows'] = {str(t): deepcopy(r['rows']) for t in range(6)}
            ranks.append(r)
        c['ranks'] = ranks
    return prepared


def number(n, digits, grouping=False, *, intl=False):
    """Preserve toFixed's binary endpoint rounding; Intl rounds decimal input."""
    source = Decimal(str(n)) if intl else Decimal.from_float(float(n))
    n = source.quantize(Decimal(1).scaleb(-digits), rounding=ROUND_HALF_UP)
    value = format(n, (',' if grouping else '') + f'.{digits}f')
    return value.rstrip('0').rstrip('.') if digits else value


def format_value(value, label):
    if not isinstance(value, (int, float)): return str(value)
    if label in TIME_LABELS: return number(value, 3) + 's'
    if label in PERCENT_LABELS: return number(value, 2) + '%'
    suffix = '°' if label == 'FAN ANGLE' else '×' if label in TIMES_LABELS else ''
    magnitude = abs(value)
    if magnitude >= 10000:
        tier = 0
        while abs(value) >= 1000 and tier < 6: value /= 1000; tier += 1
        return number(value, 2, True, intl=True) + ['', 'k', 'M', 'G', 'T', 'P', 'E'][tier] + suffix
    return number(value, 2 if magnitude < 10 else 1, True) + suffix


def baseline_row(card, rank, tier, label, obs):
    old = next((r for r in existing(card, rank, tier) if r['label'] == label), None)
    if old: return old
    # Missing geometry uses the observed initial value; never a hand-entered gain.
    value = obs['initial'][label]
    return dict(label=label, before=format_value(value, label), after=format_value(value, label))


def generate(cards, observations):
    keep = matching_ids(); output = {}; missing = []
    bykey = {(o['id'], o['rank'], o['tier']): o for o in observations if 'before' in o}
    for c in (c for c in cards if c['active']):
        ranks = []
        for rank in range(1, c['maxRank'] + 1):
            original = spec(c, rank); tiers = range(6) if c['kind'] == 'ordinary' else [original.get('tier', 0)]
            tier_rows = {}
            for tier in tiers:
                obs = bykey[c['id'], rank, tier]
                if not obs['taken']: raise RuntimeError(f"Unreachable {c['id']} rank {rank}, tier {tier}")
                rows = []
                if c['id'] in keep:
                    rows = existing(c, rank, tier)
                else:
                    for selection in obs['rows']:
                        label = selection['label']; old = baseline_row(c, rank, tier, label, obs)
                        # Milestone-only placeholders and categorical states describe actual steps.
                        if label in {'ARRIVAL ECHOES', 'SAME-PATH RECASTS', 'NVN COST REDUCTION', 'ORBIT INTERIOR'}:
                            row = dict(label=label, before=format_value(obs['before'][label], label), after=format_value(obs['after'][label], label))
                        else:
                            measurement = audit.classify(obs, old)
                            value = measurement.get('normalizedMeasured')
                            if value is None:
                                missing.append(dict(id=c['id'], rank=rank, tier=tier, label=label, reason=measurement['reason']))
                                row = old  # Preserve, rather than invent, an unmeasurable endpoint.
                            elif measurement['status'] == 'MATCH': row = old  # Avoid cosmetic changes.
                            else: row = dict(label=label, before=old['before'], after=format_value(value, label))
                        rows.append(row)
                tier_rows[str(tier)] = rows
            selected = str(original.get('tier', 0))
            ranks.append(dict(rank=rank, rows=tier_rows[selected], tierRows=tier_rows if c['kind'] == 'ordinary' else {}))
        output[c['id']] = dict(gameId=c['gameId'].replace('_multi', '_generation'), ranks=ranks)
    return output, missing


def merge(cards, rows):
    result = deepcopy(cards)
    for c in result:
        if c['id'] not in rows: continue
        payload = rows[c['id']]; c['gameId'] = payload['gameId']; originals = deepcopy(c)
        c['ranks'] = [dict(deepcopy(spec(originals, r['rank'])), **r) for r in payload['ranks']]
    return result


def changes(cards, rows):
    details = []
    for c in cards:
        if c['id'] not in rows: continue
        added = removed = changed = 0
        for r in rows[c['id']]['ranks']:
            original = spec(c, r['rank']); tiers = range(6) if c['kind'] == 'ordinary' else [original.get('tier', 0)]
            for t in tiers:
                old = {v['label']: v for v in existing(c, r['rank'], t)}
                new = {v['label']: v for v in (r['tierRows'].get(str(t)) or r['rows'])}
                added += len(new.keys() - old.keys()); removed += len(old.keys() - new.keys())
                changed += sum(old[k] != new[k] for k in old.keys() & new.keys())
        details.append(dict(id=c['id'], added=added, removed=removed, modified=changed,
                            rowsChanged=added+removed+changed, gameIdChanged=rows[c['id']]['gameId'] != c['gameId']))
    return details


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=ROOT / 'data/card-rows.json')
    p.add_argument('--evidence', type=Path, default=ROOT / 'docs/audit/card-rows-measurements.json')
    p.add_argument('--merge', type=Path, help='Write merged catalog to this scratch path; source catalog is read only')
    args = p.parse_args(); started = time.monotonic()
    protected = {(ROOT / name).resolve() for name in ('data/cards.json', 'docs/audit/cards.json')}
    targets = [args.output, args.evidence] + ([args.merge] if args.merge else [])
    if any(path.resolve() in protected for path in targets): p.error('Outputs must not replace the source catalog or original audit')
    if len({path.resolve() for path in targets}) != len(targets): p.error('Output paths must be distinct')
    raw = (ROOT / 'data/cards.json').read_bytes(); cards = json.loads(raw)
    observations = asyncio.run(asyncio.wait_for(audit.observe(prepare(cards)), 570))
    rows, missing = generate(cards, observations); details = changes(cards, rows)
    write_json(args.output, rows)
    if args.merge: write_json(args.merge, merge(cards, rows))
    evidence = dict(sourceCommit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT).decode().strip(),
                    catalogSha256=hashlib.sha256(raw).hexdigest(), rowsSha256=hashlib.sha256(args.output.read_bytes()).hexdigest(),
                    activeCards=len(rows), cardsChanged=sum(bool(d['rowsChanged'] or d['gameIdChanged']) for d in details),
                    rowsChanged=sum(d['rowsChanged'] for d in details), unmeasurableRows=missing,
                    details=details, observations=observations, seconds=round(time.monotonic()-started,3))
    write_json(args.evidence, evidence)
    print(json.dumps({k:v for k,v in evidence.items() if k not in {'details','observations'}}, indent=2))


if __name__ == '__main__': main()
