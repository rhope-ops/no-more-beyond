# Rule conflict check: the merge rule, 2026-12-30

Procedure: `.claude/skills/rule-change/SKILL.md` "Conflict check". Reviewer: a fresh subagent on the author's model tier, given the changed line, AGENTS.md, docs/DECISIONS.md and the standard brief. Commit 015a836a.

Changed line: the hard rule "The Maintainer's approval" got the four sentences that stand in docs/DECISIONS.md, row 2026-12-30.

| # | Sev | Finding | Result |
|---|---|---|---|
| 1 | MAJOR | The new sentences don't name a privacy risk, a data write or a pull request of somebody else, which the same rule and "Git history" still ask about. | Repaired in the decision row: those cases still ask. The approved text stays word for word. |
| 2 | MINOR | "Sessions" and the deliver skill still say that a preview's look waits for a yes. | The decision row says which wins. |

The same review read the repair of the captain's names: no input of its brief is wrong; five rare surnames ("zur Linden") got worse and are repaired. # pass 36 # fail 0 

rule-conflict-check: e72daa4e6077
