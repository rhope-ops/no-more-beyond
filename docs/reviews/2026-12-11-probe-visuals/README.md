# Probe visuals: before and after (Lane B, 2026-12-11)

Scene: the benchmark scene (W10 Hostile, seed 20261211), 65,535 swarm probes, headless render. Branch `claude/m25-probe-visuals`, commit 3491016.

## Basin camera (zoom 0.28)

| Before | After |
|---|---|
| ![before](before_65535_z0.28.jpg) | ![after](after_65535_z0.28.jpg) |

Before: each probe draws as a glowing pale square, all with the same rotation. After: dark faceted diamonds, glow only on the edge seam. Still a dense carpet.

## Role shapes (top row before, bottom row after)

Left to right: collector, explorer, logistic, soldier, director, architect, cluster glyph. Smallest outline difference: 2.5% before, 19% after (A52 needs 8%).

![roles](roles_compare.jpg)

## Surface (zoom 0) and Region (zoom 0.56)

| Before | After |
|---|---|
| ![before z0](before_65535_z0.00.jpg) | ![after z0](after_65535_z0.00.jpg) |
| ![before z0.56](before_65535_z0.56.jpg) | ![after z0.56](after_65535_z0.56.jpg) |

## 650 probes, Basin camera

| Before | After |
|---|---|
| ![before 650](before_650_z0.28.jpg) | ![after 650](after_650_z0.28.jpg) |

## Why it is still a carpet

At the Basin camera each probe is 41 px wide; in the densest cell the probe footprints add up to 2.8 times the cell area (3 probes deep). 99% of the swarm stands still, and the sim does not write the heading bits yet, so all probes face the same way. Options: A smaller probes (less overlap, less detail); B draw at most about 200 probes per cell on screen (some not drawn, count stays right); C keep the size and only add headings (carpet stays).
