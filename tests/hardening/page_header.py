"""The page a scenario runs on: its first line may be `// page: v2.html` (default index.html).

Used by tests/hardening/run.py and by the self-test of tools/check.py, which runs on each push: import nothing that
needs a browser (Playwright) here, so that a push works on a computer without it.
"""
import re

PAGES = ("index.html", "v2.html")


def page_of(text):
    """The page that the header of a scenario names; an unknown page stops the run."""
    m = re.match(r"\s*//\s*page:\s*(\S+)", text)
    page = m.group(1) if m else "index.html"
    assert page in PAGES, "page header must be one of " + ", ".join(PAGES) + ": " + page
    return page
