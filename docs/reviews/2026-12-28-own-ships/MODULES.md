# The modules of the new ships, as they stand in the data (2026-12-28)

Each line comes from the model itself (`k.mods` of its builder, and the engines that `assemble()` adds). `shipFrom()` in `shipdata.js` reads the same names, so a fight can compare two ships by them: "windows for hitting and dodging" depend on the modules of both ships and on the captain or pilot (the Administrator, 2026-12-28, 7:03 AM Central, from a note of the coordinator).

- An engine on a mount that turns is now a `Swivel engine` in the data (`yard.js`, `shipdata.js`). No ship of today has one, so no ship of today changes. A swivel engine still counts as a normal engine in a fight: what it does for a dodge is not decided.
- (new): `shipdata.js` has no line for this name yet, and it stops on purpose when it meets one. Each needs a rule before its ship can fight. The names are Jammer, Stunner, Anchor launcher, Boarding ram, Fold anchor, Cold mass and Ward. The Fold anchor is only an idea: no rule stops a fold.
- A mother carries her sons, so their modules are in her list.

| Ship | Faction | Engines | Swivel engines | Folder engine | Other modules |
|---|---|---|---|---|---|
| *Every Mother’s Son* | Reach | 64 | - | 5 | Sensor 8, Reactor 6, Tank 15, Radiator 2, Core |
| *Standard Deviation* | UIC | 1 | 4 | - | Stunner (new), Shield emitter 2, Radiator 2, Reactor, Tank, Sensor |
| *Pasithee* | Navy | 4 | 4 | inside | Jammer (new), Radiator, Point defence 2, Sensor, Reactor |
| *Warm Welcome* | Union | 3 | 4 | 1 | Reactor, Radiator 2, Sensor, Point defence 3, Anchor launcher 2 (new) |
| *Due Process* | Union | 2 | - | 1 | Spine railgun, Point defence 12, Railgun 3, Sensor, Missile cells 5, Shield emitter, Reactor, Radiator 2 |
| *Public Works* | Union | 7 | - | 1 | Reactor, Sensor, Radiator 2, Point defence 2, Tank 2, Crane |
| *By Force of Law* | Union | 4 | - | 2 | Spine railgun 2, Point defence 12, Railgun 6, Missile cells 2, Sensor, Laser 4, Tank 4, Reactor 4, Radiator 2 |
| *Laying On* | Reach | 3 | 4 | 1 | Reactor, Tank 3, Radiator 2, Sensor 8, Grip 8, Core |
| *Daily Bread* | Reach | 3 | 4 | 1 | Reactor, Tank 3, Radiator 2, Sensor 4, Grip 24, Core |
| *Grace Before* | Reach | 3 | 4 | 1 | Reactor, Tank 4, Radiator 2, Sensor 4, Core |
| *Just Borrowing* | Guild | 3 | 2 | - | Sensor, Mining laser 2, Crane, Radiator, Point defence, Reactor |
| *Family Business* | Guild | 4 | - | 1 | Processing cage 2, Mining laser 2, Radiator 4, Processing bay, Crane, Greenhouse 5, Sensor, Reactor, Point defence 2 |
| *House Call* | UIC | 12 | - | 1 | Shield emitter 2, Ward 4 (new), Reactor, Radiator 2, Point defence 3, Sensor |
| *Sample Size* | UIC | 2 | 4 | - | Shield emitter, Sealed vault, Radiator, Reactor, Sensor |
| *Helike* | Navy | 4 | 4 | - | Cargo hold, Crane, Sensor, Reactor, Radiator |
| *Signed For* | No More Beyond | 1 | 2 | - | Sealed vault, Reactor, Radiator 2, Point defence, Sensor |
| *Voice Vote* | Congress | slits in the back | - | inside | Mind core, Relay, Reactor |
| *Long Live* | Federation | 3 | 4 | 1 | Spine railgun, Railgun 4, Sensor, Shield emitter, Boarding ram 10 (new), Point defence 7, Radiator 2, Reactor, Missile cells |
| *Silver Service* | Federation | 3 | 2 | - | Cargo hold, Crane 2, Radiator 2, Sensor, Point defence, Reactor |
| *Royal Warrant* | Federation | 4 | - | 1 | Reactor, Missile cells 2, Point defence 12, Sensor, Radiator 2, Broadside gun 22, Railgun 12, Shield emitter 2, Spine beam |
| *Monitor 31* | Union | 3 | - | 1 | Railgun 3, Point defence 5, Laser 2, Missile cells, Sensor, Reactor, Nose laser 2, Radiator 2 |
| *First Mother*, refined | Reach | 49 | - | 3 | Reactor 4, Tank 9, Radiator 2, Sensor 6, Core |
| *Peer Guard*, refined | UIC | 1 | 2 | - | Shield emitter 2, Stunner (new), Radiator, Reactor, Sensor |
| *Blind Eye*, refined | Navy | 6 | 8 | inside | Jammer 3 (new), Reactor, Sensor |
| *Monitor 44*, refined | Union | 4 | 4 | 1 | Reactor, Radiator 2, Railgun 2, Point defence 4, Missile cells, Sensor, Spine railgun |
| *Signal Mast*, refined | Union | 4 | - | 1 | Reactor, Jammer 6 (new), Radiator 2, Point defence 4, Laser 2, Missile cells, Railgun |
| *Silent Watch*, refined | Navy | 3 | 4 | - | Cargo hold, Reactor |
| *Sample Return*, refined | UIC | 2 | 4 | - | Shield emitter, Sealed vault 4, Radiator, Reactor, Sensor |
| *Wet Nurse*, refined | Reach | 3 | 4 | 1 | Reactor, Tank 4, Radiator 2, Sensor 2, Core |
| *Sunk Trap*, refined | ASI | 2 | - | - | Mind, Reactor, Drive, Fold anchor (new) |
| *Second Motion*, refined | Congress | slits in the back | - | inside | Mind core, Relay, Reactor |
| *Paydirt*, refined | Guild | 3 | 2 | 1 | Point defence, Processing bay, Mining laser 2, Greenhouse, Radiator, Reactor |
| *Bonded Courier*, refined | No More Beyond | 3 | 2 | - | Sealed vault, Reactor, Radiator 2, Point defence |
| *Privy Purse*, refined | Federation | 3 | 2 | - | Sealed vault 4, Radiator 2, Sensor, Point defence 2, Reactor |
| *Heat Ledger*, refined | Congress | slits in the back | - | inside | Cold mass 4 (new), Mind core, Reactor |
