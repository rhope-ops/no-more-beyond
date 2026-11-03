"""Locate inline JavaScript without confusing the loader with the gameplay core."""
import re

SCRIPT = re.compile(r'<script\b(?![^>]*\ssrc\s*=)[^>]*>(.*?)</script\s*>', re.I | re.S)
TYPE = re.compile(r'''(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))''', re.I)
JS_TYPES = {'', 'module', 'text/javascript', 'application/javascript', 'text/ecmascript', 'application/ecmascript'}

def inline_scripts(html):
    for match in SCRIPT.finditer(html):
        opening = html[match.start():match.start(1)]
        kind = TYPE.search(opening)
        if not kind or next(value for value in kind.groups() if value is not None).lower() in JS_TYPES:
            yield match

def game_core_match(html):
    """The game's inline core is the largest JavaScript block, after the loader."""
    return max(inline_scripts(html), key=lambda match: len(match.group(1)))

def inline_source(html):
    return '\n'.join(match.group(1) for match in inline_scripts(html))
