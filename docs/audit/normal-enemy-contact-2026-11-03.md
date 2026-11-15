# Ordinary enemy contact — source check, November 3, 2026

Requested by the Administrator in Q104. Exact current-main snapshot: ecfeecf79519992355b68fa101f00e060296fc72. Read-only source review; no gameplay changes, browser run or runtime smoke. Findings concern ordinary walking/contact, not deliberate SLC/OVR displacement, special boss constraints or deployment acceptance.

## Finding

Ordinary enemies do not hard-block the player through a player/enemy collision solver in the inspected live path. Player movement applies directly, then resolves rocks/Needles/arena constraints. Overlapping ordinary enemies cause contact damage and a contact-invulnerability interval; no position correction pushes the player back or automatically pushes those enemies aside. Walking through a crowd can therefore overlap enemies and be lethal, which is different from solid collision.

The existing separation step moves enemies away from other sampled enemies in their grid bucket. It is not player-driven push-aside. Special knockback and OVR displacement must not be confused with ordinary walking.

## Evidence

- [index.html:48](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/index.html#L48): live resolveRocks calls resolveRocksBeforeDesign, resolveRocksBeforeRing, resolveRocksBase and resolveRocksAfterRing.
- [index.html:107](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/index.html#L107): update__base applies p.x/p.y movement directly, calls resolveRocks(p,p.radius), then updateSiegeSwarm.
- [index.html:121](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/index.html#L121): resolveRocksBase visits nearby rocks and separates the actor from those bodies; it does not inspect the enemy list.
- [design.js:129](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/design.js#L129), [ring.js:183](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/ring.js#L183): the before/after steps handle breach/ring constraints, not player/enemy separation.
- [system-world.js:113–154](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/system-world.js#L113): live updateSiegeSwarm pursues/moves enemies; line149 samples neighbors from enemy buckets and changes e.x/e.y. Line152 tests player contact, applies receivePlayerDamage, sets contact invulnerability/shake and handles death; it does not correct player/enemy overlap.
- [system-combat.js](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/system-combat.js): update calls update__base; receivePlayerDamage changes health/shield/immunity state, not player position.
- [system-response.js:65–74](https://github.com/rhope-ops/no-more-beyond/blob/ecfeecf79519992355b68fa101f00e060296fc72/system-response.js#L65): intelligence integrates R.intelligence*dt and elapsed dt each simulation update. responseFreezeBoss freezes integral/seconds. This supports the Q107 full-run average; it is not a last-instant measurement or an unweighted average of uneven samples.

## Design consequence

Q104 approves solid living-body blocking for Rampart (walking/DSH), with valid-destination SLC crossing retained. That is a separate intended behavior requiring focused implementation and fail-before/pass-after tests. This audit does NOT approve changing ordinary enemy collision, contact damage, knockback or crowd separation. Exact Rampart collision/escape geometry remains OPEN.

No claim of human/device acceptance or implemented Rampart blocking. Recheck against current main before implementing, since this evidence is pinned to one snapshot.
