# PR #20 review (T03), 2026-11-04

**Resolved 2026-11-04:** PR #27 (T03a) mapped all 41 rows and restored the unsuperseded rules; merged into #20, and #20 merged to main as `b00cb31`. See the master-plan Log.

**Result: not merged.** PR https://github.com/rhope-ops/no-more-beyond/pull/20 (`gpt/design-decisions-nov3` @ 9d9fea1) merges with one conflict (AGENTS.md "Current task", trivial). But its `docs/design.md` diff (+79 / -76 lines) removes text whose opening 60 characters appear nowhere in the merged file. Many are probably rewordings. Some are clearly dropped approved rules: the Hierarch block at main line 482 replaces 25 lines of Nov 2 [APPROVED] text with Nov 3 bullets, and none of these appear in the new file or in `docs/tasks/design-decisions-nov3.md`:

- brain damage-reduction table (3+ links 90%, 2 60%, 1 30%, 0 0%) and "retain linked defenders' physical interception"
- "A regular Hierarch boosts intelligence of nearby enemies across a very large radius…"
- "Hierarch command: on the baseline difficulty, accumulated command intelligence comes entirely from enslaved units…"
- "[APPROVED future higher-difficulty direction]: intelligence growth over enslavement time…"
- "Linked units respond more fluidly, coordinate better, deal more damage and gain a modest amount of health"
- "Destroying a normal Hierarch makes its enslaved survivors berserk simultaneously" (Nov 3 bullets cover severance-berserk only)
- "Armor status" paragraph (likely superseded by Q102–103: confirm)

This is the failure mode in docs/claude-context.md "Incidents" (a rewrite silently erasing a decision).

## Fix (task T03a, GPT, on the same branch)
For every row below, either name the ledger entry (Q number, or the Administrator date) that supersedes it, or restore the rule in the new text. Put the table in the PR description. Merge `origin/main` into the branch (merge, not rebase; resolve AGENTS.md by keeping main's entries and adding one line for this PR). Then mark the row REVIEW; Claude Code merges.

## Removed lines with no exact match in the merged design.md (41)

| main line | Removed text (first 140 chars) |
|---|---|
| 52 | \| 10:00 \| The Watcher (§11) appears. It does not end the run. \| BUILT \| |
| 141 | \| SWP \| RMB sets centre; drag radius; LMB confirms \| **[APPROVED redesign; not implemented]** §6 owns footprint/range rules. RMB during an a |
| 306 | **Active targeting:** right-click establishes the cast centre; drag outward to choose radius and left-click confirms. Immediately left-click |
| 329 | Against Hierarch, hitting the brain siphons its network; hitting a subordinate siphons that individual's link and is much less effective. Li |
| 338 | **Passive:** a free sniper effect searches within its targeting radius. Elite targets take priority regardless of family: the Administrator's rule is “h |
| 338 | **Base form and NVN activation:** before permanent NVN activation, DRN provides the free sniper and a conventional damaging laser perimeter. |
| 338 | **Active enhanced barrier:** pays a flat activation fee (§4), then drains NVN while toggled on. Drones fan out into a complete perimeter aro |
| 346 | The rotating ground-laser presentation is superseded. Rework individual cards and permanent nodes for the barrier; do not silently reinterpr |
| 376 | **Collapse:** explosion damage scales continuously with elapsed activation time; early cancellation gives a smaller explosion. Radius extend |
| 478 | ### Movement-blocking enemy [APPROVED concept; not implemented] |
| 478 | A dedicated enemy, provisionally called **Wall**, exists to block movement and force the player to choose among several directions of escape |
| 482 | **Armor status:** intended armor rules and BMR's small penetration require further definition. The unmerged combat-response branch already h |
| 482 | **Hierarch [APPROVED revision; not implemented]:** the dedicated command unit. Enslavement takes time and uses visible external NVN links so |
| 482 | A regular Hierarch boosts intelligence of nearby enemies across a very large radius, independently of global aggression and compounding with |
| 482 | **[APPROVED — the Administrator, Nov 2; not implemented] Hierarch command:** on the baseline difficulty, accumulated command intelligence comes entirely |
| 482 | **Linked Hierarch merger [APPROVED correction — the Administrator, Nov 2; not implemented]:** higher aggression makes the tactical decision to merge fas |
| 482 | **[APPROVED future higher-difficulty direction — the Administrator, Nov 2; difficulty modes not implemented]:** allow intelligence growth over enslaveme |
| 482 | Destroying a normal Hierarch makes its enslaved survivors berserk simultaneously: mindless behavior rushing the player. For the revised two- |
| 482 | **[APPROVED migration — the Administrator, Nov 2; not implemented]:** exclusive ownership and close-range linked pairing (latest correction, not physica |
| 482 | **[APPROVED — the Administrator, Nov 2]** Retain linked defenders' physical interception and the following provisional brain damage-reduction table: |
| 482 | \| Links remaining \| Brain damage reduction \| Damage received \| |
| 482 | Linked units respond more fluidly, coordinate better, deal more damage and gain a modest amount of health. The previous implementation's ind |
| 542 | > * **[APPROVED]** Elites start with one aura per rank tier and gain 1 to 3 more over the run. **[OPEN O-18]** |
| 550 | \| The Watcher \| Ten-minute command threat. Does not end the run. \| |
| 552 | Up to four boss entities can exist at once. |
| 570 | \| Magnet \| Attract all EXP and NVN until collected \| Instant \| |
| 570 | \| Reactor Surge \| Double manual recharge speed \| 6 s \| |
| 609 | **[APPROVED — the Administrator, Nov 2; pending implementation] Alert revision:** stable IDs and exact copy are recorded in `docs/audit/alert-inventory- |
| 698 | \| O-03 \| Boss cadence \| Roughly every 3 minutes is assumed by the soundtrack plan; the boss roster has no schedule. Set the schedule. \| |
| 707 | \| O-16 \| Needle rosters \| Counter scoring, tie-breaking and whether rosters refresh after later upgrades. \| |
| 709 | \| O-18 \| Aura rules \| Elite aura counts: Numeral 1, Innumeral 2, Prime 3 at spawn, then +1 to 3 over time. Confirm that reading and the grow |
| 709 | \| O-20 \| Reactor Surge \| Whether it stays. \| |
| 723 | \| O-35 \| Alert implementation \| Channel purposes are approved in §13. Define event triggers, wording, priorities and bounded routing alongsi |
| 728 | \| O-39 \| Aggression-exclusive resource idea \| Explore linking OVR or a new weapon to resources/enemies available only through aggressive pla |
| 730 | \| O-40 \| Movement-blocking enemy \| Define Wall movement, formation/obstruction geometry, warning and commitment, counterplay and how several |
| 732 | \| O-41 \| NVN activation nodes and DSH \| Define each weapon’s base and NVN-enabled form, relative elite effectiveness, first-node Echo costs/ |
| 735 | \| O-43 \| Aim confirmation and pressure \| Define CLR's exact charge/confirmation sequence while retaining double-click activation and full-ch |
| 735 | \| O-44 \| DRN NVN toggle \| Define exact perimeter link geometry, base active cadence/duration, enhanced damage/slowing and ongoing drain, act |
| 744 | \| O-48 \| Hierarch linked-merger tuning \| [APPROVED latest] (the Administrator, Nov 2): no minimum decision wait (option reserved); higher aggression spe |
| 744 | \| O-49 \| Hierarch migration and NAM conflicts \| [APPROVED] (the Administrator, Nov 2): progressive individual severance during siphoning plus remaining- |
| 747 | \| O-51 \| Level types \| Choose how a level type is selected (fixed order, random, progression unlock), whether biomes change gameplay, and ap |
