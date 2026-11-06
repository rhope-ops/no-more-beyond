# T36 — interim integration and NMB testing build

Authority: master-plan T36 and Tyler's Nov 6 request to integrate, then publish the existing NMB Site for testing. Branch: `gpt/interim`; starting reference: `a4dc716` (v56). Merge T12, T13, T14 in order, preserving T25b/c effects. No main push or history rewrite.

## T12 resolution

Kept T25b/c enhanced-root costs (including SWP 25), node cost reductions, Starting Reserve, Passive Recovery and Active Recovery. Combined T12 expiry/death-batch state with node initialization, and use pooled retirement after boosted partial collection. Benchmark accepts both `--nodes all` and `--pickups 384`.

Economy fixture now expects the newer SWP cost and explicitly checks all three Reserve effects, boosted partial collection plus expiry, free base weapons, enhanced costs and node cuts. Economy 11/11 repeat-stable; existing flight 23 contracts repeat-stable. Response 58/58 after correcting the legacy NAM fixture to own its D24 root (initial four failures retained under T36/t12-response-initial.*). These tests exercise enhanced pull/siphon; base NAM remains covered by smoke's D24 checks.

## Curve reference

The optional fresh baseline used the exact requested seed/options against isolated `a4dc716`. Stopped after the 240 s progress window when the swarm reached 45,000, retaining `T36/before.txt`; no complete JSON was produced. Its 180 s kills: 42,029 (T26 historical seed-11 reference: 42,248). Eight-minute comparison uses the recorded T26 reference (189,777 kills / 21 Echoes), not a claim of a fully matched fresh 480 s pair. The required integrated 480 s run follows after the merges.

## Publishing

Existing public Site: `appgprj_6ad6d0698bd08191a3e97cdd47ddd561`, https://no-more-beyond.perkyhorse15.chatgpt.site. Preserve its audience and hosting identity. Sites source helper is absent in this cloud image and unavailable through the cloud skill resource API; use ordinary credential-scoped Git and a static archive with the existing hosting manifest. Credentials stay in process memory/stdin. Only runtime files and published music/SFX assets are packaged; audition tracks are excluded. The GitHub engineering branch remains separate from the Site's own source repository.

## T13 resolution

Preserved T26's 900-second range and automatic progress logging while retaining T13 report-only output, optional progress format, final-family birth bins and early-group reporting. Updated the curve's NVN ledger to count uncollected fuel retired by T12 expiry/oldest replacement; the prior ledger incorrectly treated all retired pickups as conserved field fuel. No gameplay retuning.

## T14 resolution

T14 production code merged cleanly with T13; documentation conflicts retain the interim queue and all three task records. Enhanced NAM response-fixture correction retained alongside T14 range-valid fixture positions. Historical T14 prototype patch is retained byte-for-byte, including its pre-existing trailing whitespace; new source changes pass whitespace checks.
