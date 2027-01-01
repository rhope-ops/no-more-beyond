# Job 17: After the Fight — Review Report
Branch: `ag/aftermath` (merged `ag/combat` @ `79701463` over `ag/aftermath-start`)

## What Was Built
- **Persistent wrecks & always-available exit** (`previews/westerlund/lock-aftermath.js`, `lock-aftermath-view.js`, `lock-page.js`, `lock.css`, `lock.html`): destroyed ships stay as 2 jagged drifting broken hull halves with zero engine plumes (disabled hulks stay whole); player flies between wrecks and own ship (`Wrecks & ship`), while **`Move on [M]`** is always visible top-right (ignores `e.repeat`, never bypassed by double-press).
- **EVA salvage, part-gated time-lapse repairs & escalating risk**: crew exit on EVA (`cutting` -> `carrying` -> `returning`) to cut unique modules or strip hull plate/parts into persistent inventory (`inv.plate`, `inv.parts`, `inv.modules`). Time-lapse hull repairs strictly require real `plate` + `parts` from wrecks OR calling faction/nearby ship (credits + delay + noise). Real `lock-wear.js` breaches scale with `1 - hullFrac` and close as hull rises. Discovery risk escalates monotonically; arriving visitors block new work with a **22 s real-second countdown** (dropping time-lapse to idle rate, auto-recalling outside crew on timeout) offering `Engage` vs `Move on`.
- **Crew casualties, wounded recovery & rescued survivors** (`lock-run.js`, `lock-aftermath.js`): deaths & wounds persist across `CombatRun.toJSON()/fromJSON()` save/load; wounded heal over time (48m) and at Port (`visitPort`, even at 100% hull); dead never resurrect; rescued survivors join the roster with unique fight/seed-scoped IDs.
- **Mandatory ship-loss eject sequence** (`?eject=rescued`, `?eject=captured`, real battle `shipLost`): `Eject pod` is mandatory on ship loss before continuing; outcome (`rescued`/`captured`) depends on allies, own/foe fleet, and enemy presence; renders the cracked own-ship ruins, metallic escape capsule, and a real painted vessel of the picking-up faction (`exuPship1` / `gfdAship1`).
- **Wreck hologram (PICTURES ONLY)**: zero live hologram widget in game code. Three concept JPGs in `docs/reviews/2026-12-31-aftermath/00-wreck-hologram-{overview,module,field}.jpg` (`107–131 KB` each).

## Checks & Proof
- **Node tests (`51/51 PASS`, 0 skipped/loosened)**: `lock-aftermath.test.mjs` (`8/8`: `pieces=2` parity, unique IDs, EVA flow, strict part-gated repair + supply call, visitor action lock + 22 s real-second ETA + full-hull threshold parity, strict `MOVE ON` leave-behind vs recall, battle casualties + port/time healing + survivor rescue, eject probabilities, all visitor models validated in `BY_MODEL`) + `lock-plan`, `lock-roster`, `lock-real`, `lock-shields-neven`, `lock-crew`, `lock-ruin`.
- **Headless Chrome E2E (`lock.html?aftermath=1` & `?eject=rescued|captured`)**: `0` console errors, `0` page errors, `0` bad HTTP, `0` overlaps and `0` overflow across `1366x768`, `1707x960`, and `2560x1440`; `Move on` and eject exit cleanly to `#start`.
  - Final screenshots (872 KB total in `docs/reviews/2026-12-31-aftermath/`, all `< 135 KB`): `01-aftermath-field-1366.jpg`, `02-aftermath-eva-1707.jpg`, `03-aftermath-repair-visitor-2560.jpg`, `04-eject-rescued-1707.jpg`, `05-eject-captured-1366.jpg` + `00-wreck-hologram-*.jpg`.
- **Repo checks**: `scripts/check.sh --fast` + `python3 scripts/check_content.py --all` run before final push (see swarm report for pass lines).

## Reviews & Spend
- **Visual check — Hologram concepts (`visual-holo-last.json`, 4 rounds)**: R1 (4 MAJOR) -> R2 (3 MAJOR) -> R3 (3 MAJOR) -> R4 (2 MAJOR: overview label crossing repaired post-R4 via PIL re-composite and verified visually; field Navy `jsnPship2` hull slab look is pre-existing in `fleet-jsn.js`, untouched).
- **Visual check — Live screenshots (`visual-live-last.json`, 3 rounds)**: R1 (3 MAJOR) -> R2 (2 MAJOR) -> R3 (3 MAJOR noted honestly: EVA suit scale/detail at distance, escape pod silhouette/proximity, distant pickup ship framing — code fixes applied for one-shot EVA zoom; no further visual round run).
- **Code review vs `79701463` (`code-1.json`, `code-2.json`, 2-call cap reached)**: R1 (7 MAJOR, 6 MINOR) all repaired in `a98d625c`. R2 (3 MAJOR, 5 MINOR) all repaired after R2: 22 s real-second visitor ETA + idle rate + auto-recall on timeout, skip tutorial on `oneOffFight`, save `lastBattleCrew` on non-run `finishAftermath()`, `no_crew` button states, shared `repairCost`/`canRepair` full-hull threshold, one-shot EVA zoom, `stage?.free?.()` on load catch, and hide `Launch again` in Run mode on `#eject`.

## Open It
- `python3 -m http.server 8000` -> `http://localhost:8000/previews/westerlund/lock.html?aftermath=1`
- `http://localhost:8000/previews/westerlund/lock.html?eject=rescued` or `?eject=captured`

## Not Proved
- 3rd code-review pass after R2 repairs (2-call cap reached).
- 4th live visual check after final code repairs (no live re-capture after final `lock-aftermath-view.js` one-shot EVA zoom edit).
- Real-GPU WebGL FPS & AA quality (SwiftShader CPU software rendering only) and optional `sounds/*.mp3` playback.
- Live wreck-hologram UI widget intentionally NOT built (pictures-only rule pending owner sign-off on `00-wreck-hologram-*.jpg`).
- Pre-existing `fleet-jsn.js` slab silhouette visible on `Thebe` in `00-wreck-hologram-field.jpg` (untouched by Job 17).
- Full `lock-aftermath.test.mjs` covers pure logic; end-to-end Run victory -> `Survey wrecks` -> `Engage` -> `Eject` -> `Continue run` browser playthrough was verified via unit tests and direct URL entries, not a full manual battle win/loss under SwiftShader.
