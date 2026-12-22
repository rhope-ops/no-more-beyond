"""TEMPORARY (removed before the pull request): repeats one browser test on the runner; the run number picks it."""
import os, subprocess, sys
from pathlib import Path
T = Path(__file__).resolve().parent
k = int(os.environ["GITHUB_RUN_NUMBER"]) % 3
name, n = [("m25_s2_live_ui_visual_e2e.py", 25), ("esc_menu_visual_e2e.py", 25), ("zz_old_s2.py", 25)][k]
ok = 0
for i in range(n):
    r = subprocess.run([sys.executable, str(T / name)], capture_output=True, text=True, check=False)
    ok += r.returncode == 0
    if r.returncode:
        print(i, "FAILED", [x for x in (r.stdout + r.stderr).splitlines() if "FAIL" in x or "Error" in x or "line 97" in x][-4:], flush=True)
print("REPEAT", name, ok, "of", n)
sys.exit(1)
