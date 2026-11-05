#!/usr/bin/env python3
"""Echo income per run from a balance_sim curve report (T26).

python3 tools/echo_income.py OUT.json                         # today's GAME.progression, minutes 3 8 15
python3 tools/echo_income.py OUT.json --minutes 3 5 8 10 15
python3 tools/echo_income.py run.log                          # balance_sim stderr progress lines also work
python3 tools/echo_income.py OUT.json --kills-per-echo 4000 --seconds-per-echo 30 --victory 12 --kill-cap 8

Reads the 30-second windows that tools/balance_sim.py --curve writes (clock, kills) and applies the run-end
formula in system-saves.js recordRun: floor(kills / killsPerEcho) + floor(seconds / secondsPerEcho)
(+ victoryBonus when the run lasts the full 900 s). --kill-cap limits the kill term (a candidate rule, not built
unless GAME.progression.echoKillCap exists). Values default to GAME.progression in catalog.js.

What the numbers mean: Echoes a run would bank if it ended (death or retire) at that minute, for the bot policy that
produced the report (immortal bots kill far more than a dying player; use them as an upper bound on the kill term).
They are not human income and say nothing about difficulty. Legacy Memory/Salvage multipliers are not applied.
"""
import argparse, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def progression():
    text = (ROOT / 'catalog.js').read_text()
    block = text[text.index('progression:{'):][:4000]
    out = {}
    for key in ('killsPerEcho', 'secondsPerEcho', 'victoryBonus', 'echoKillCap'):
        m = re.search(key + r':([0-9.]+)', block)
        if m:
            out[key] = float(m.group(1))
    return out


def load(path):
    text = path.read_text()
    if text.lstrip().startswith('{'):
        return json.loads(text)['runs']
    runs = {}
    for m in re.finditer(r'progress seed=(\d+) sim=(\d+)s \S+ level=(\d+) kills=(\d+)', text):
        seed, clock, level, kills = map(int, m.groups())
        runs.setdefault(seed, []).append({'clock': clock, 'level': level, 'kills': kills})
    return [{'seed': k, 'clock': v[-1]['clock'], 'windows': v} for k, v in runs.items()]


def at(windows, seconds):
    """Last window at or before `seconds` (the windows are cumulative)."""
    best = None
    for w in windows:
        if w['clock'] <= seconds + 1e-6:
            best = w
    return best


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('report', type=Path, nargs='+', help='balance_sim --curve JSON (one or more)')
    ap.add_argument('--minutes', type=float, nargs='+', default=[3, 8, 15])
    ap.add_argument('--kills-per-echo', type=float)
    ap.add_argument('--seconds-per-echo', type=float)
    ap.add_argument('--victory', type=float, help='bonus for a run that reaches 15:00')
    ap.add_argument('--kill-cap', type=float, help='cap on the kill term per run (candidate rule)')
    ap.add_argument('--json', action='store_true', help='print rows as JSON')
    a = ap.parse_args()
    g = progression()
    kpe = a.kills_per_echo or g.get('killsPerEcho', 25)
    spe = a.seconds_per_echo or g.get('secondsPerEcho', 60)
    vic = g.get('victoryBonus', 10) if a.victory is None else a.victory
    cap = a.kill_cap if a.kill_cap is not None else g.get('echoKillCap')
    rows = []
    for path in a.report:
        for run in load(path):
            for minute in a.minutes:
                w = at(run['windows'], minute * 60)
                if not w or w['clock'] < minute * 60 - 1e-6:
                    rows.append({'seed': run['seed'], 'minute': minute, 'kills': None, 'echoes': None, 'note': 'run ended at %.0f s' % run['clock']})
                    continue
                kt = int((w['kills'] + 1e-9) // kpe)
                if cap is not None:
                    kt = min(kt, int(cap))
                tt = int((w['clock'] + 1e-6) // spe)
                won = int(vic) if w['clock'] >= 900 - 1e-6 else 0
                rows.append({'seed': run['seed'], 'minute': minute, 'clock': w['clock'], 'kills': w['kills'], 'level': w['level'],
                             'killTerm': kt, 'timeTerm': tt, 'victory': won, 'echoes': kt + tt + won})
    if a.json:
        print(json.dumps(rows, indent=1))
        return
    print(f'formula: floor(kills/{kpe:g}){" capped at %g" % cap if cap is not None else ""} + floor(seconds/{spe:g}) + {vic:g} on victory')
    print(f'{"seed":>5} {"min":>4} {"kills":>9} {"lvl":>4} {"kill":>6} {"time":>5} {"win":>4} {"echoes":>7}')
    for r in rows:
        if r['kills'] is None:
            print(f'{r["seed"]:>5} {r["minute"]:>4g}  {r["note"]}')
        else:
            print(f'{r["seed"]:>5} {r["minute"]:>4g} {r["kills"]:>9,} {r["level"]:>4} {r["killTerm"]:>6,} {r["timeTerm"]:>5} {r["victory"]:>4g} {r["echoes"]:>7,}')


if __name__ == '__main__':
    main()
