#!/bin/bash
export THREE_DIR=/tmp/claude-0/s/709436638306/scratchpad/nt/node_modules/three NODE_PATH=/tmp/claude-0/s/709436638306/scratchpad/nt/node_modules
cd /tmp/claude-0/s/709436638306/scratchpad/crewfix
nice timeout 1800 node pir5.mjs $1 $2 > pir5-$1-$2.txt 2>&1; echo "exit $?" >> pir5-$1-$2.txt; tail -4 pir5-$1-$2.txt
