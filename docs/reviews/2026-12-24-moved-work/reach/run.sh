cd /tmp/claude-0/s/709436638306/scratchpad/reach; export PYTHONDONTWRITEBYTECODE=1
k=$1; shift; timeout 600 nice -n 10 ../dark/venv/bin/python clay.py $k "$@" 2>&1 | grep -E "RENDER|Error|File|tris"
