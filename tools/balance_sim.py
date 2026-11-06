#!/usr/bin/env python3
"""Earned-run diagnostics using the existing rebuild driver (no duplicate simulator).

python3 tools/balance_sim.py OUT.json --curve --seconds 180 --seeds 11 29 47 --slc
python3 tools/balance_sim.py OUT.json --curve --immortal --policy focused --progress
python3 tools/balance_sim.py OUT.json --report-only

See --help for flags. Reports births, HP/EXP and NVN ledgers per 30 seconds.
Healing runs measure conditional pressure, not survival; no human balance/FPS claim.
This early-curve mode is not the full 15-minute O-33 simulator from its old brief.
"""
import runpy
from pathlib import Path
if __name__=='__main__':
    runpy.run_path(str(Path(__file__).resolve().parents[1]/'tests/rebuild/earned.py'),run_name='__main__')
