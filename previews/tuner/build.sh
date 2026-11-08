#!/bin/sh
# Assembles the single-file tuner page from its parts.
cd "$(dirname "$0")"
{ cat a-shell.html; echo '<script>'; cat b-core.js c-terrain.js c2-modules.js; for f in w-*.js; do [ -e "$f" ] && cat "$f"; done; cat d-items.js e-scenes.js f-app.js; echo '</script>'; } > ../visual-tuner.html
