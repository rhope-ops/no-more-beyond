. /tmp/claude-0/s/709436638306/scratchpad/dark/env.sh; cd $D
for n in room across gallery; do rooms shot $n --work $D --clay --size 640x360 --samples 24 --minutes 6 --out $D/st-$n.jpg > st-$n.log 2>&1; done
