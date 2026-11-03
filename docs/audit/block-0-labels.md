# Block 0.4 runtime naming migration

Code-owned labels now follow the approved path/world/family vocabulary. Internal
ids, save keys, card-rank values, spawn behavior and art lookup ids are unchanged.

| Runtime label / existing type | Before | After |
|---|---|---|
| Weapon paths | Force / Generation / Recurrence | PWR / GEN / AUX |
| Collection family and fallback legends | Accumulation / Distant Accumulation / Arena Accumulation | Acquisition / Distant Acquisition / Arena Acquisition |
| Structure registry / Mega notice | Hive / MEGA SPIRE AWAKENED | Needle / MEGA NEEDLE AWAKENED |
| Type 0 | Shard | Shiver |
| Type 1 | Skitter | Scythe |
| Type 2 (existing shield-unit id) | Prism / Bulwark | Rampart |
| Type 3 (named ten-minute boss) | Watcher | The Watcher |
| Type 4 / swarm notice | Seer / SEER SWARM | Lancer / LANCER SWARM |
| Type 5 | Dart | Vector |
| Type 6 | Conclave | Hierarch |
| Type 7 / swarm notice | Battery / ARTILLERY SWARM | Torrent / TORRENT SWARM |

Needle roster style labels also replace Shard/Skitter/Dart with
Shiver/Scythe/Vector. Their type, shape and color fields are unchanged.
The named Watcher boss remains per design §11's separate built boss table;
it is not relabeled as an ordinary Hierarch. The v52 art port explicitly maps type 2 to Rampart; the separate Stalker and
Monolith ids and new family behaviors remain Block 4.1.
Proper permanent-node names such as Arrival Force and Terminal Force remain
as authored in Appendix A; these are not weapon-path labels.

Generated Card Editor titles, face labels and copy still override the runtime
fallbacks in actual offers. Their remaining text migration is explicitly listed
in `docs/tasks/combat-card-migration.md`; no runtime override conceals that
handoff, and no card data or generated copy was edited.

## Validation

`tests/cleanup/runtime_labels.py` failed against the pre-rename build `e0f8c80`
with the actual Force/Generation/Recurrence labels, no page errors, and the
captured `SEER SWARM` event. After the migration it passes all 18 runtime
fallback path labels, eight existing type labels, the Acquisition family,
unchanged path/card ids, the actual Mega Needle critical notice and a real
Lancer swarm notice. It deliberately tests code-owned fallbacks separately from
generated Card Editor copy.

Direct SMOKE PASS and `tools/equiv.py --ref b02e42c` EQUIVALENT, with digest
`1db105cf94086246` in both trees. The simulation equivalence reference is
unchanged; this commit is the new reference for the approved runtime labels.

The v52 main merge preserves its explicit type-2 Rampart art mapping, so the code-owned label/test now use Rampart. `main` still has no separate Stalker/Monolith ids. Merged smoke, `b02e42c` equivalence and runtime labels all pass; main's v52 version and authored art/audio changes are preserved.
