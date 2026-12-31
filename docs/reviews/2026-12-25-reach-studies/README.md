# New ships of Perdition's Reach: two studies

Order of the Administrator (2026-12-24, 8:15 PM, `docs/specs/westerlund-decisions.md`): "Reach should get significantly reworked to be more gruesome. i was imagining ships with teeth and mouths; ... something like a squid latching on to a ship and eating through it to find the crew inside." The present look was "fantastic. extremely well done", so the kinship stays: real sterns of First Impression and Second Wind, swept bone bands, tissue below them, thick bone over the mind.

These are pictures of studies, not game models. No present ship changes before a picture of before and after, and a Yes. No warpaint is on them: paint comes only after kills.

| | Rest | Open | Hunt |
|---|---|---|---|
| **1. The hand**, about 180 m | [a1](a1.jpg) eight closed arms are the bow | [a2](a2.jpg) arms and ring mouth are one funnel | [a3](a3.jpg) it holds the plate from both sides, eats the rim and feels along the decks |
| **2. The belly**, about 430 m | [b1](b1.jpg) twelve ribs on each side close the belly | [b2](b2.jpg) the ribs are the jaw | [b3](b3.jpg) the ribs go through a whole ship and break its back |

Forms alone: [clay.jpg](clay.jpg). The victim is the Common Watch of the Union, 209 m, the real game model.

## Judgement of the builder (self-review)

No fresh reader has judged these pictures yet. In order of strength:

1. **a2, open hand.** The mouth reads at once, and the arms look grown. Weak: from straight ahead it has a little of a starfish, because the arms leave the mouth at nearly even angles. The three people that should give the scale are too small to find.
2. **b2, open belly.** The best new idea: the present ribs become a jaw, and a ship of 209 m fits into it. Weak: the row of muscles is very regular.
3. **a3, hunt of the hand.** The words of the Administrator, nearly one to one: it holds, eats and looks for the crew. Weak: the mouth stands beside the hole and not in it, and the rooms look like boxes.
4. **b3, hunt of the belly.** Repaired since the first forms: the broken decks are open to the lens, and each rib goes through the plate in a torn hole. Weak: the decks are a pattern of boxes when seen near, and the last rib on the right looks blunt because it points at the lens.
5. **b1, rest.** Calm, large, and clearly of the family of Second Wind. A little red below the bone is the only warning.
6. **a1, rest.** The weakest. Red lines now part the closed arms, but from far away they still read as one long spike and not as fingers. The model needs deeper gaps between the arms.

REC: build direction 2 first and direction 1 as the small boarding ship beside it. They are two sizes of one people, not two choices against each other. Direction 2 keeps the most of the approved look and costs the least.

Rules kept: no crew or room inside a Reach ship; people only in suits, whole and far away; the blood and organs are those of the ships.

## From study to model

**Weight, tried and not only estimated.** The open bodies were made lighter by machine and looked at again ([weight.jpg](weight.jpg): left the hand with 30,000 triangles, right the belly with 26,000).

| Body | Study | Holds its form at | Fails at | Present ship of that size |
|---|---|---|---|---|
| Hand | about 600,000 | 30,000 | 14,000: arms become flat sheets, the ring mouth closes | First Impression 8,928; Trial Skin 8,934 |
| Belly | about 360,000 | 26,000 | not tried | Second Wind 21,754; Loan Word 21,796 |

So the belly costs about what its place costs today. The hand open costs three times as much. Its closed bow hides mouth and inner teeth, so the goal is two states: closed at most 10,000, open 30,000, and the open one is drawn only when it opens and is near. A machine-made reduction is only the proof that the weight is enough; the models are built by hand in `reach-a.js` and `reach-b.js` with the tools of `reach-kit.js` (`coat`, `plate`, `under`, `sinew`).

**Moving parts.**

| Part | Count | How |
|---|---|---|
| Ribs of the belly | 24 | One hinge each: `lid()` of `yard.js`. The ribs stay in the mesh of the hull, so there are no more draw calls. Each has its own angle, so the jaw closes round what it holds |
| Skin between the ribs | 22 | Each piece belongs to one rib and slides below the next one. No stretched mesh |
| Tongue | 1 | The same bend as an arm |
| Arms of the hand | 8 | They must bend, and `lid()` only turns stiff parts. REC: one new vertex shader that lays a straight arm along a curve of four points; one instanced draw for all arms. Other way: eight stiff pieces for each arm (64 lids); no new shader, but the joints show |
| Ring mouth | 1 | The ring of cutters turns: motion `spin`, as a drum |
| Feelers | 3 | The arm shader with a thin arm |

An arm or a rib that is shot off is its own section, so the present damage rules can take it away. The wound then loses blood and tissue, as decided on 2026-12-24.

**Which present ships they would replace** (nothing is replaced yet):

| Study | First | Then | Why |
|---|---|---|---|
| Hand | Trial Skin, 178 m | First Impression, 161 m; Open Door, 43 m, as a small hand of four arms | Their text already says that they take hold of the enemy with living lines |
| Belly | Second Wind, 432 m | Hand-Me-Down, 463 m; Loan Word, 538 m | The present ribs become the jaw. Hand-Me-Down already holds a dead ship under its body |
| Neither | Power of Attorney, Naturalized, both sovereigns, stations | | A form of 1,400 m or more needs its own study: a larger copy of one mouth looks like a toy |

**Order.** (1) Belly as a second form of Second Wind, with before and after. (2) Arm shader, measured alone. (3) Hand as a second form of Trial Skin. (4) After a Yes, the rest. Each step has its own Yes.

**What can go wrong.** Three guns of Second Wind, its larder and its keel stand below the line where the jaw opens (`reach-a.js`): they need a new place on the back first, and the fit of the ship must stay the same. The rule for guns (`gun-fit.js`) and the test for loose parts see the ribs in the closed state only: both states need a test. Fleets of 6 to 9 ships are no problem; the great attack of 35 with all mouths open would add about 1 million triangles, so only the nearest few open.

## Make the pictures again

`python3 tools/reach/reach.py --help` (Blender as a Python package, in a venv outside the repository).
