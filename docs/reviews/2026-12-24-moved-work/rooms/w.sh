# w.sh FILE PATTERN: waits up to 112 s until the file has the pattern
cd /tmp/claude-0/s/709436638306/scratchpad/dark
for i in $(seq 52); do grep -qE "$2" $1 2>/dev/null && break; sleep 2; done; tail -n 2 $1
