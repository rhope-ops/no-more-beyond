"""ONLY ON THIS BRANCH, never to merge: some browser tests in parts that end before the time limit of a job. Each test runs as it is written. The jobs end red on purpose."""
import os
import signal
import subprocess
import sys
import time

PARTS = {'ladder': [['aa_blast', {'BLAST_RUNS': 'new', 'BLAST_VIEWS': 'seat', 'BLAST_MAKERS': 'uic exu'}]], 'ladder-wide': [['aa_blast', {'BLAST_RUNS': 'new', 'BLAST_VIEWS': 'near', 'BLAST_MAKERS': 'uic exu'}]], 'ladder-hand': [['aa_blast', {'BLAST_RUNS': 'old', 'BLAST_MAKERS': 'gfd uic'}]]}
LIMIT = 960 if os.environ.get("PART") == "full" else 800


def main():
    start = time.time()
    for name, env in PARTS.get(os.environ.get("PART", ""), []):
        t = time.time()
        p = subprocess.Popen([sys.executable, f"tests/{name}_visual_e2e.py", "--target", "server", "--out-dir", f"/tmp/visual/{name}"], env={**os.environ, **env}, start_new_session=True)
        try:
            code = p.wait(timeout=max(1, LIMIT - (time.time() - start)))
        except subprocess.TimeoutExpired:
            os.killpg(p.pid, signal.SIGKILL)
            code = "out of time"
        print("PART", name, env, "ends with", code, f"after {time.time() - t:.0f} s", flush=True)
    print("PART END", flush=True)
    return 1
