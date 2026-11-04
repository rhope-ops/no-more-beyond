#!/usr/bin/env python3
"""Build the silent music-engine test fixture used by tests/music/runtime.test.mjs.

Usage:
  python3 tests/music/build_fixture.py            # writes tests/music/fixtures/
  python3 tests/music/build_fixture.py --check    # verify the fixture matches its files

The fixture is a structure-only track: 7 layers x 4 sections of digital silence encoded as
Ogg Opus by ffmpeg. The engine tests read only container headers, durations, byte counts and
SHA-256 digests (their decodeAudioData stub never decodes samples), so silence exercises the
same code paths as a real score. It contains no music. Layer ids, rules, section lengths and
channel counts are fixed below so the tests' expectations (7 sources per section, a 'drums'
layer, 4 sections, decoded memory under the test's MIB bound) stay true.
"""
import argparse, hashlib, json, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent / 'fixtures'
RATE = 44100
SECTION_FRAMES = [1085538, 1085539, 1085539, 1085538]  # 4 x ~24.6 s at 44.1 kHz (156 BPM, 16 bars each)
LAYERS = [
 {
  "id": "drums",
  "label": "LAYER 1",
  "role": "foundation",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.54608154296875,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0,
    "cards": 0,
    "chrono": 0.6,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     1
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "bass",
  "label": "LAYER 2",
  "role": "foundation",
  "enabled": True,
  "gainDb": 0,
  "channels": 1,
  "pan": 0,
  "peak": 0.4402585616994611,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0.2,
    "cards": 0.2,
    "chrono": 0.85,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     1
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "harmony",
  "label": "LAYER 3",
  "role": "foundation",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.09747314453125,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0.2,
    "cards": 0.2,
    "chrono": 0.85,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     1
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "theme",
  "label": "LAYER 4",
  "role": "theme",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.24587468802928925,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0,
    "cards": 0,
    "chrono": 0.85,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     1
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "aggression",
  "label": "LAYER 5",
  "role": "aggression",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.3102779686450958,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0,
    "cards": 0,
    "chrono": 0.85,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     0
    ],
    [
     0.25,
     0.25
    ],
    [
     0.5,
     0.65
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "drive",
  "label": "LAYER 6",
  "role": "pressure",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.12890625,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0,
    "cards": 0,
    "chrono": 0.6,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     0
    ],
    [
     0.5,
     0
    ],
    [
     0.75,
     0.55
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 },
 {
  "id": "space",
  "label": "LAYER 7",
  "role": "atmosphere",
  "enabled": True,
  "gainDb": 0,
  "channels": 2,
  "pan": 0,
  "peak": 0.02630615234375,
  "rules": {
   "modes": {
    "running": 1,
    "pause": 0.2,
    "cards": 0.2,
    "chrono": 0.85,
    "emergence": 1
   },
   "aggression": [
    [
     0,
     1
    ],
    [
     1,
     1
    ]
   ],
   "progress": [
    [
     0,
     1
    ],
    [
     900,
     1
    ]
   ]
  }
 }
]


def encode(frames, channels, out):
    layout = 'mono' if channels == 1 else 'stereo'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'anullsrc=r={RATE}:cl={layout}',
                    '-t', f'{frames / RATE:.6f}', '-c:a', 'libopus', '-b:a', '16k', '-map_metadata', '-1',
                    '-fflags', '+bitexact', '-flags:a', '+bitexact', str(out)], check=True)


def build():
    audio = ROOT / 'audio'
    audio.mkdir(parents=True, exist_ok=True)
    for old in audio.glob('*.opus'):
        old.unlink()
    sections, start = [], 0
    for i, frames in enumerate(SECTION_FRAMES):
        assets = {}
        for layer in LAYERS:
            lid, ch = layer['id'], layer['channels']
            with tempfile.TemporaryDirectory() as tmp:
                tmpfile = pathlib.Path(tmp) / 'x.opus'
                encode(frames, ch, tmpfile)
                data = tmpfile.read_bytes()
            digest = hashlib.sha256(data).hexdigest()
            name = f'{lid}-{i}-{digest[:12]}.opus'
            (audio / name).write_bytes(data)
            assets[lid] = {'file': name, 'frames': frames, 'bytes': len(data), 'sha256': digest}
        sections.append({'id': f'section-{i}', 'startFrame': start, 'endFrame': start + frames, 'assets': assets})
        start += frames
    track = {
        'schemaVersion': 1, 'id': 'engine-fixture', 'title': 'ENGINE FIXTURE', 'revision': 'r1', 'status': 'published',
        'bpm': 156, 'bars': 64, 'sampleRate': RATE, 'frames': start, 'assetBase': 'audio/',
        'transition': {'fadeInSeconds': .35, 'fadeOutSeconds': .2, 'smoothingSeconds': 1.25, 'quantizeBeats': 4, 'deadband': .05, 'holdSeconds': 1.5},
        'notes': 'Silent structure-only fixture for tests/music/runtime.test.mjs; built by tests/music/build_fixture.py. Not music.',
        'layers': LAYERS,
        'sections': sections,
    }
    (ROOT / 'engine-fixture.json').write_text(json.dumps(track, indent=1) + '\n')
    total = sum(f.stat().st_size for f in audio.glob('*.opus'))
    print(f'fixture: {len(LAYERS)} layers x {len(sections)} sections, {total / 1024:.0f} KiB audio')


def check():
    track = json.loads((ROOT / 'engine-fixture.json').read_text())
    bad = 0
    for s in track['sections']:
        for a in s['assets'].values():
            data = (ROOT / track['assetBase'] / a['file']).read_bytes()
            if len(data) != a['bytes'] or hashlib.sha256(data).hexdigest() != a['sha256']:
                print('MISMATCH', a['file']); bad += 1
    print('fixture OK' if not bad else f'{bad} mismatches')
    return 1 if bad else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--check', action='store_true', help='verify sizes and digests instead of rebuilding')
    sys.exit(check() if ap.parse_args().check else build())
