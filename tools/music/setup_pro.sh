#!/bin/sh
# Install the pro music toolchain (Surge XT synthesizer as a Python module, DawDreamer, pedalboard) and the CC0 sample packs.
# Usage: sh tools/music/setup_pro.sh   (about 10 min on 4 CPUs; on Debian/Ubuntu it installs the build tools with apt)
set -e
# Build tools, plus the X11 and ALSA headers that JUCE's build helper (juceaide) needs even for the Python module
# (fresh machine, Nov 9). apt skips packages that are already installed.
if command -v apt-get >/dev/null; then
  SUDO=; [ "$(id -u)" -ne 0 ] && SUDO=sudo
  $SUDO apt-get update -qq && DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq cmake ninja-build g++ git pkg-config \
    libx11-dev libxrandr-dev libxinerama-dev libxcursor-dev libxext-dev libasound2-dev libfreetype6-dev libfontconfig1-dev
fi
pip install --break-system-packages -q dawdreamer pedalboard numba soundfile scipy  # numba, soundfile, scipy: claude_synth and pro_kit import them
SRC=${SURGE_SRC:-$HOME/surge-src}
[ -d "$SRC/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 https://github.com/surge-synthesizer/surge "$SRC"
cd "$SRC"
git submodule update --init --depth 1 --recursive -j 4
cmake -B build -G Ninja -DSURGE_BUILD_PYTHON_BINDINGS=ON -DSURGE_BUILD_TESTRUNNER=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --target surgepy -j "$(nproc)"
mkdir -p /usr/local/share/surge-xt && cp -r resources/data/* /usr/local/share/surge-xt/
echo "surgepy built in $SRC/build/src/surge-python (export SURGEPY_PATH to use another path)"
# Recorded instruments (CC0): Steinway B grand from VCSL, string sections from VSCO-2 CE (sparse: only what claude_pro uses).
S=${NMB_SAMPLES:-$HOME/nmb-samples}; mkdir -p "$S"; cd "$S"
fetch() {  # repo dir paths...
  [ -d "$2/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 --filter=blob:none --no-checkout "https://github.com/$1" "$2"
  (cd "$2" && git sparse-checkout init --no-cone && shift 2 && git sparse-checkout set --no-cone "$@" && git checkout -q)
}
fetch sgossner/VCSL smp-VCSL '/Chordophones/Zithers/Grand Piano, Steinway B/Sus/*_vl2_*' '/Chordophones/Zithers/Grand Piano, Steinway B/Sus/*_vl3_*' '/LICENSE'
fetch sgossner/VSCO-2-CE smp-VSCO-2-CE '/Strings/Violin Section/susVib/' '/Strings/Viola Section/susvib/' '/Strings/Cello Section/susvib/' '/LICENSE'
echo "samples in $S (export NMB_SAMPLES to use another path)"
