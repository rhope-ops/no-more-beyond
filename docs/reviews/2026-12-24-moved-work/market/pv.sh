#!/bin/bash
# pv.sh name W H spp "cam" "target" fov roll [exposure] : a trial picture
cd /tmp/claude-0/s/709436638306/scratchpad/mk; nice ./pt2 sc $2 $3 $4 $5 $6 $7 $8 v_$1.raw && nice python3 dev.py v_$1.raw $2 $3 v_$1.png ${9:-1.2}
