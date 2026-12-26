# Handoff: the firing window (2026-12-26, morning)

**Where it stands.** The Maintainer played the sandbox at commit `166b4123` (both private pages hold that code) and gave six points. Their words, and what followed on cradles and the Limited Intelligence: `docs/specs/westerlund-decisions.md`, "The firing window, automatic movement and simple orders". The plan: `docs/tasks/westerlund-window.md`.

**Step 1 is built.** `pass.html` with `pass.js`, `flight.js`, `volley.js`, `pass-stage.js`, `pass-hud.js`, `pass-page.js`; tests `pass.test.mjs` and `tests/westerlund_pass_visual_e2e.py` (played at laptop and desktop size, the eye turns 15 degrees a second at most and never cuts). A fresh reviewer gave 15 findings, all repaired. Its private page, "The firing window" (artifact `2c517e98-fc52-4d38-b4e0-d5284d1b5ecb`, version `1798292011-f8ca`), holds the code of commit `13edd5d6`; the Maintainer has not played it yet. Next: what they say about the feel of it, then step 2 of the plan.

**Done.** Heat: a turn without a shot did not cool the ship in about one turn of three, because hits on the arc shield (.85 of what it stops) and a hard burn (24, with closed radiators) ate the 18 to 28 that it cools. Now .5, 8 and 24 to 36; `duel.test.mjs` "who holds fire cools down"; `heatWords()` names what heated and what cooled. The hull has no glow any more; the shield goes from its own colour to a fiery red as it wears out (`duel-reel.js`). These changes are on the branch and not on the pages.

**Order from the coordinator.** The window alone first, on a private page of its own; then the rest; the two live pages change only when the whole new fight is ready. A fresh reviewer before each link. Pull request 157 waits for the Maintainer's own yes.

**How to work here.** No browser in the sandbox: pages run in the `browser` workflow (20 minutes at most), pictures come out of its log. The name list for the push check stands outside of the repository. Tests in short parts, side by side.

**Cradles.** The Maintainer gave more points at 6:57 AM; defaults for step 2 stand in the decisions file. Open: battles of fleets; nothing is built for them.
