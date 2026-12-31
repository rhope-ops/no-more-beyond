"""ONLY ON THIS TEST BRANCH, never to merge: ends part 2 at once."""
import os
raise SystemExit(1 if os.environ.get("GITHUB_ACTIONS") else 0)
