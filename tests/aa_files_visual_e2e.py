"""Which files the pages of the sandbox ask for. TEMPORARY: only a manual run works, and it stops the job on purpose."""
import http.server
import json
import os
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch":
        print("[SKIP] files of the sandbox: only a manual run")
        return 0
    seen, old = set(), http.server.SimpleHTTPRequestHandler.send_head

    def send_head(self):
        seen.add(self.path.split("?")[0])
        return old(self)
    http.server.SimpleHTTPRequestHandler.send_head = send_head
    names = ["westerlund_union_visual_e2e.py", "westerlund_duel_visual_e2e.py"]
    for name in names[int(os.environ["GITHUB_RUN_NUMBER"]) % 2:][:1]:
        print(name, runpy.run_path(str(ROOT / name), run_name="files")["main"]([]), flush=True)
    print("westerlund files", json.dumps(sorted(x.split("/")[-1] for x in seen if "westerlund" in x)))
    return 3


if __name__ == "__main__":
    sys.exit(main())
