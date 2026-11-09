#!/bin/sh
# Install the pro music toolchain (Surge XT synthesizer as a Python module, DawDreamer, pedalboard).
# Usage: sh tools/music/setup_pro.sh   (about 10 min on 2 CPUs; needs cmake, ninja, g++)
set -e
pip install --break-system-packages -q dawdreamer pedalboard
SRC=${SURGE_SRC:-$HOME/surge-src}
[ -d "$SRC/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 https://github.com/surge-synthesizer/surge "$SRC"
cd "$SRC"
git submodule update --init --depth 1 --recursive -j 4
cmake -B build -G Ninja -DSURGE_BUILD_PYTHON_BINDINGS=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build --target surgepy -j "$(nproc)"
mkdir -p /usr/local/share/surge-xt && cp -r resources/data/* /usr/local/share/surge-xt/
echo "surgepy built in $SRC/build/src/surge-python (export SURGEPY_PATH to use another path)"
