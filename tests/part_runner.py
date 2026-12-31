"""ONLY ON THIS BRANCH, never to merge: the browser tests in parts that end before the time limit of a job. Each test runs as it is written. The jobs end red on purpose."""
import os
import signal
import subprocess
import sys
import time

PARTS = {'ladder': ['esc_menu', 'live_entry', 'm1', 'm25_s2_live_ui', 'm25', 'm2'], 'ladder-wide': ['m3_space_ui', 'm3', 'm4', 'westerlund_duel'], 'ladder-hand': ['westerlund_hex', 'westerlund_light', 'westerlund_shields', 'westerlund_start', 'westerlund_union', 'westerlund_wreck'], 'ladder-cost': 'ED', 'full': '!ACf'}
LIMIT = 800


def run(name, env, left):
    t = time.time()
    p = subprocess.Popen([sys.executable, f"tests/{name}_visual_e2e.py", "--target", "server", "--out-dir", f"/tmp/visual/{name}"], env={**os.environ, **env}, start_new_session=True)
    try:
        code = p.wait(timeout=max(1, left))
    except subprocess.TimeoutExpired:
        os.killpg(p.pid, signal.SIGKILL)
        code = "out of time"
    print("PART", name, env.get("LOCK_RUNS", ""), "ends with", code, f"after {time.time() - t:.0f} s", flush=True)


def main():
    part, start = PARTS.get(os.environ.get("PART", ""), []), time.time()
    for one in [part] if isinstance(part, str) else part:
        run(*(("aa_lock", {"LOCK_RUNS": one}) if isinstance(part, str) else (one, {})), LIMIT - (time.time() - start))
    print("PART END", flush=True)
    return 1
