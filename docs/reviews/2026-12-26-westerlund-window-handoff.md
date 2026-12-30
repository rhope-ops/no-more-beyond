# Handoff: the firing window (2026-12-26, morning)

**Where it stands.** The Administrator played the sandbox at commit `166b4123` (both private pages hold that code) and gave six points. Their words, and what followed on cradles and the Limited Intelligence: `docs/specs/westerlund-decisions.md`, "The firing window, automatic movement and simple orders". The plan: `docs/tasks/westerlund-window.md`.

**The new fight is built** and is the only one: `duel.html` with `pass-page.js`, `pass.js`, `foes.js`, `volley.js`, `flight.js`, `pass-set.js`, `pass-words.js`, `pass-stage.js`, `pass-hud.js`, `pace.js`; tests `pass.test.mjs`, `pace.test.mjs`, `tests/westerlund_duel_visual_e2e.py`. What it does and what was counted: `docs/tasks/westerlund-window.md`, "Step 2 as it is built". Next: what the Administrator says about it; then the cheaper drawing from the branch of the ship count test; then cradles, "Linted" modules and rocks.

**Guided way.** The Administrator wants the six steps of the sandbox finished as a guided way from the new game to the first reward, and nothing else before that. Every place names the next step; three short pages come before the first fight. A fresh player without instructions reached the reward alone (69 presses) and could explain the fight; they lost the tow at the wreck and did not find the way out from the visitor, both are repaired. Whoever only presses the button in colour comes to the end too (checked without pictures for two of the ships).

**Done.** Heat: a turn without a shot did not cool the ship in about one turn of three, because hits on the arc shield (.85 of what it stops) and a hard burn (24, with closed radiators) ate the 18 to 28 that it cools. Now .5, 8 and 24 to 36; `duel.test.mjs` "who holds fire cools down"; `heatWords()` names what heated and what cooled. The hull has no glow any more; the shield goes from its own colour to a fiery red as it wears out (`duel-reel.js`).

**Pages.** The sandbox and the fight alone get the new fight together. Pull request 157 waits for the Administrator's own yes.

**How to work here.** No browser in the sandbox: pages run in the `browser` workflow (20 minutes at most), pictures come out of its log. The name list for the push check stands outside of the repository. Tests in short parts, side by side.

**Cradles.** The Administrator gave more points at 6:57 AM; defaults for step 2 stand in the decisions file. Open: battles of fleets; nothing is built for them.
