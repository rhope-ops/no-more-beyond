"""TEMPORARY: the new-game test and the whole way through the sandbox first, so that their answer comes soon. It ends red on purpose."""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
for name in ("westerlund_new_game", "westerlund_union"):
    print(f"probe {name}", flush=True)
    subprocess.run([sys.executable, str(HERE / f"{name}_visual_e2e.py"), "--target", "server", "--out-dir", f"/tmp/probe/{name}"], check=False)
sys.exit(1)
