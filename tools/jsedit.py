#!/usr/bin/env python3
"""Small helpers for editing the minified legacy files safely (used during consolidation)."""
import re


def block_end(t, i):
    """Index just past the brace block that starts at the first '{' at or after i (string/regex-naive but quote-aware)."""
    j = t.index('{', i)
    depth, k, q = 0, j, None
    while k < len(t):
        c = t[k]
        if q:
            if c == '\\':
                k += 2; continue
            if c == q:
                q = None
        elif c in '\'"`':
            q = c
        elif c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return k + 1
        k += 1
    raise ValueError('unbalanced')


def cut_statement(path, start_marker, func_marker='=function'):
    """Remove `start_marker ... X=function(...){...};` (the whole wrapper statement)."""
    t = open(path).read()
    i = t.index(start_marker)
    assert t.count(start_marker) == 1, (path, start_marker)
    f = t.index(func_marker, i)
    e = block_end(t, f)
    if t[e:e + 1] == ';':
        e += 1
    removed = t[i:e]
    open(path, 'w').write(t[:i] + t[e:])
    return removed
