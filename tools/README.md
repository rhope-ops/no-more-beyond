# Tools (tools/)

Moved from AGENTS.md (the Administrator, 2026-11-13: start read under 6,000 tokens). Check this before writing a script; extend a tool with a flag rather than copy it. Each tool's docstring has usage. `python3 tools/check.py --lint` fails if a tool is missing from this table.

| Tool | Use |
|---|---|
| branches.py | Remote branches vs main (MERGED / IN-MAIN = safe to delete, OPEN = not merged); `--session` checks this checkout; `--stop-hook` is the Claude Code Stop hook (passes a clean checkout whose HEAD is on origin/main; fails closed, exit 2, when origin/main is missing or the hook errors); `--test` self-test |
| worker_guard.py | PreToolUse hook for `nmb-worker` (push to main, force-push, rebase, reset --hard) and `nmb-reviewer` (`--readonly`: also every git verb that changes the repo and shell writes into the repo: `>`, `tee`, `cp`/`mv` targets, `rm`, `touch`, `mkdir`, `sed -i`; /tmp stays allowed); `--test` self-test |
| check.py | Runs the checks a diff needs (lint, smoke, acceptance, hardening, scenarios, `--refactor` equiv, perf pairs); `--dry-run` shows the plan; `--test` is its self-test |
| smoke.py | Load, start a run, fire every weapon, check drafting rules and the invariants in `.claude/skills/nmb-rules/SKILL.md` (start kit, red warnings, NAM, Interdict, all-caps HUD) |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| equiv_scenarios.py | Seeded scenario comparison (saves, bosses, finale, cards, OVR, draw); owns `BROWSER_ARGS` |
| bench.py | Headless benchmark: `layers` pass, `--off` presentation exclusion, SWP diagnostics (bench/README.md), `--nodes all` |
| bench_pairs.py | Three alternating reference/current pairs; all samples and source fingerprint kept; means use valid matched pairs only; `--report-only` recomputes without browsers |
| drawprof.py | Per-draw-function cost, sim/draw, population mix, terrain bakes; `--canonical --allocations --readbacks`, `--view WxH@dpr`, `--root`, `--cpu` |
| simprof.py | Fixed-step simulation CPU comparison with strict state equality; `--loose` for intended behavior changes, `--time fn,...` per-function ms/tick; separate from RAF/GPU |
| balance_sim.py | Seeded early-curve report: 30 s family, HP/EXP and NVN ledgers |
| echo_income.py | Echoes banked at chosen minutes from a balance_sim report; candidate rates via flags |
| node_field.py | Builds `node-field.html` from `previews/node-previewer.html`; `--check` fails if stale. Run before each deploy |
| sky_check.py | Node Previewer backdrop: red-hue band vs `GAME.palette.danger`, arena luminance/contrast, bake and per-frame ms, seed digest, screenshots (3 sizes + busy) |
| screens.py | Screenshots of the start screen and sub-screens, or a preview with `--preview` |
| ui_audit.py | Phone/desktop readability on a page (file or http URL): controls under 44/24 px, text under 12/16 px, text contrast under 4.5:1, horizontal overflow; `--widths`, `--themes`, `--init JS`, `--setup JS`, `--wait MS`, `--shots DIR` |
| build_tuner.py | Build the Omniversal Tuner page + publish folder (`.venv/omni`, live game copy); `--check` stale, `--test` drives it headless |
| build_v2_bundle.py | Bundle `v2.html` + every module `src/main.js` loads into a standalone single-file HTML artifact (`/tmp/nmb_playable_m25.html`, not committed) following Contract E; fails when `BUNDLE_ORDER` drifts from the import graph; `--out`, `--verify` |
| build_bench_page.py | Build the probe benchmark page (game bundle + fixed Window 10 scene + `bench_page/bench.js`) as 4 files in `/tmp/nmb_bench_page` (not committed); open `index.html` (`#allowsoft` for a software GPU, `#quick` for short cases); `--out` |
| game_docs.py | Map each GAME value to its catalog.js comment and the Tuner's hand-written description (`previews/tuner/game-docs/`); `--missing` lists undocumented values |
| sync_tuner.py | Write approved Tuner values (GAME, SFX_DEF, CSS, menu text) into the source; node read-back; `--dry-run`, `--writeback` |
| sync_cards.py | Card Editor sync (`.claude/skills/sync-cards/SKILL.md`); `--writeback` builds the ArtifactData version batch |
| audit_cards.py / card_rows.py | Audit editor records against real `takeOffer` transitions / measure active Card Editor rows |
| decisions.py | Which decision-ledger bullets (Q1–119 etc.) are written into design.md; `--approved --missing` |
| codemap.py | Regenerate `docs/load-order.md` (load order, wrapper chains) after adding/reordering files; `--check` |
| layers.py / flatten.py / chains.py / live_fn.py / deadcode.py | Wrapper-layer cleanup: find/delete dead layers, flatten chains, inspect live functions, remove unreferenced code |
| staticchain.py / extract.py / alias.py / htmlscripts.py | Consolidation: wrapper chain → named functions, move a live definition to its owner, collapse aliases, locate inline scripts |
| jsedit.py / merge_helpers.py | Helper modules for editing minified legacy files and hand-merging chains (imported, not run) |
| cloud-setup.sh | Setup script for the Claude Code cloud environment |
| music/mixlive.py | In-game music vs SFX loudness, idle and while BMR fires; target music about +2 dB over effects |
| music/mixcheck.py | Offline music-manifest loudness and spectrum per game state |
| music/claude_tracks.py / claude_runs.py / claude_song.py / claude_fusion.py / claude_synth.py / claude_sfx.py | Claude's offline music and SFX synthesis (tracks, run tracks + start theme, shared layers, Nov 8 drum-and-bass x synthwave batch, toolkit, SFX samples) |
| music/westerlund_music.py | Westerlund slice 1 music: 24 short loops (8 cues x 3 art directions) as MP3 + `music.json`, with a measurement of each file; `--only`, `--out`, `--jobs`, `--stems`; `--check` compares the new melodies with every repo theme. Native tools only |
| music/westerlund_full.py | Westerlund round 2 music: 8 full tracks (3 to 4 minutes) grown from the chosen sketches and 3 new sketches, as MP3 with a measurement of each file; `--only`, `--out`, `--list`. Uses the voices of westerlund_music.py. Native tools only |
| music/westerlund_sfx.py | Westerlund slice 1 combat sounds: 14 sounds x 2 worlds (A hull, B film) x 3 ideas as MP3 + `sfx.json`; numpy and scipy only, no numba; `--out DIR`, `--only`, `--jobs`, `--list` |
| music/westerlund_sfx_arms.py | Westerlund round 4 sounds: weapons, defenses, boarding, places and interface, each with 2 or 3 ideas x 2 worlds (A hull, B film) as MP3 + rows in `sfx.json`; `--out DIR`, `--only`, `--jobs`, `--list`. Uses the methods of westerlund_sfx.py |
| music/westerlund_sfx_world.py | Westerlund round 8 sounds: sky, planets, endless space, hex grid, system map, Ship Hub, station dock (9 each), three kinds of beds and a new armor hit, x 2 worlds (A hull, B film), as MP3 + rows in `sfx-new.json`; `--out DIR`, `--only`, `--jobs`, `--list`; `--measure FILES` gives peak, loudness, regular buzz of 15 to 60 Hz and loose small hits. Uses the methods of westerlund_sfx_arms.py |
| music/westerlund_congress.py | Westerlund round 8, The Congress: 9 sounds x 3 ideas x 2 worlds (weapon behind the slit, pulse, relay, drive slits, bodies, docking) as MP3 + rows in `sfx-new.json`, `--out DIR`, `--only`, `--jobs`, `--list`; `--theme DIR` renders the faction theme + `music-new.json`; `--score` checks its notes. Its own voices: imports nothing of the first game's music tools |
| music/westerlund_sfx_crews.py | Westerlund round 9 sounds: fighters (launch, pass, swarm, landing; each for a pilot, robots, machine bodies and a living brood), legs, cutting laser, torn module, and the lids of the Jovian Navy, as MP3 + rows in `sfx-new.json`; `--out DIR`, `--only`, `--jobs`, `--list` |
| music/westerlund_heavy.py | Westerlund round 11 sounds, the heavy set: guns of each faction, blasts, hits, docking, interface and drives in layers (attack, body, drop, roar, machine, tail) with a microphone model; 4 near, 2 hull and 1 far version each, loops for beams, as MP3 + rows in `sfx-new.json`; `--out DIR`, `--only`, `--jobs`, `--list`, `--measure` |
| music/westerlund_heavy_rest.py | Westerlund round 12 sounds, the rest of the heavy set (Xenoforms, gates, tethers, gravity, tools, doors, fighters, The Congress, orders, screens, charts, skies, planets, beds): one line for each sound, layers and mix from `westerlund_heavy.py`; same options, and `--page previews/westerlund/sound-heavy.js` writes the list for the player (run it after each change) |
| music/westerlund_sfx_orders.py | Westerlund round 10 sounds: defense orders, states of the fight, guns that load, debris, intelligence, taps of the screens, and weapons, engines and alarms of UIC and ASI, as MP3 + rows in `sfx-new.json`; `--out DIR`, `--only`, `--jobs`, `--list` |
| music/westerlund_pack.py | Packs the Westerlund sounds for the page: several sounds in one MP3 + `pack.json` with byte places (an artifact holds at most 512 files); `--dir`, `--groups`, `--mb` |
| music/westerlund_themes.py | Westerlund round 7 music: 7 faction themes, 4 scenes and a battle of two themes and the repaired cold Perihelion sketch, as MP3 + rows in `music.json`; `--only`, `--out`, `--jobs`, `--list`; `--score` checks the notes for clashes without sound; `--motifs` compares the motifs. Native tools only |
| music/westerlund_score.py | Westerlund music, second edition: new pieces on a new sound engine, as MP3 + rows in `music.json`; `--only`, `--out`, `--list`; `--score` checks the notes without sound, `--check` compares the melodies with the older themes, `--pics` writes piano rolls, spectrograms and measurements |
| music/westerlund_voices.py | Sound engine for westerlund_score.py: strings, brass, choir, synths, piano, drums, rooms, mastering; numpy, scipy and numba only. `--selftest` checks the pitch and the ends of each instrument |
| music/claude_pro.py / surge_render.py / pro_fx.py / pro_kit.py / pro_sampler.py / setup_pro.sh | Only when the Administrator explicitly asks (`.claude/skills/nmb-rules/SKILL.md` "Music"). Pro sound renders (`claude_pro.py SONG`): Surge XT patches (surgepy), recorded CC0 instruments (pro_sampler: Steinway B grand, VSCO-2 string sections), CC0 drums (tools/music/kit/, SOURCES.md), zita reverb and bus compression; setup_pro.sh builds surgepy and fetches the sample packs once per machine (~10 min) |
| music/compress_assets.py / audit_assets.py / preflight.py | FLAC → Opus + manifests; verify the runtime pack; one-command music handoff check |
| music/build_desk.py / serve.py / originality.py | Build the Music Studio previewer (formerly Music Desk); local server with ES-module MIME types; melody originality check (`originality.py perihelion SONG` uses Perihelion's five lines as the reference) |
| people/people.py / bake.py / body.py / build.py / bvh.py / cast.py / cloth.py / hair.py / head.py / low.py / moves.py / pack.py / source.py / view.py | Makes the people of the Westerlund ship hub: `people.py bodies` (shape from the MakeHuman base mesh, draped clothes, hair, baked pictures; needs `bpy`), `pack`, `moves` (CMU recordings to clips) and `table` (proportions). The other files are its parts, `cast.py` says who the people are |

