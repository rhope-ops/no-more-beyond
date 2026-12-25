export S=/tmp/claude-0/s/709436638306/scratchpad R=/tmp/claude-0/s/709436638306/scratchpad/gbase/tools/rooms D=/tmp/claude-0/s/709436638306/scratchpad/dark
export PEOPLE_MAKEHUMAN=$D/src/mh/makehuman/data PYTHONDONTWRITEBYTECODE=1
rooms(){ nice -n 10 $D/venv/bin/python $R/rooms.py "$@"; }
room4(){ for i in $(seq 200); do [ $(free -m | awk 'NR==2{print $7}') -gt 5500 ] && break; sleep 5; done; rooms "$@"; }
sure(){ l=$1; shift; for k in 1 2 3 4; do room4 "$@" > $l 2>&1; grep -qE 'under 2|Traceback|saved' $l && return; sleep 20; done; echo GAVEUP >> $l; }
