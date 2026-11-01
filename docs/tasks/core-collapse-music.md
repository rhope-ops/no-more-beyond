# Core Collapse modular music — implementation handoff

Branch: `gpt/core-collapse-music`. Base: `5d6156f43695e283cee605ad13ed837cf3be4bf3`.

## User-approved scope

Integrate arrangement A as **Core Collapse** (drop the A in game). Keep the system modular: individual layer gains, enabled states, aggression/progression rules, and future modifiers must be data-driven. Rework the inaudible aggression layer into a distinct gritty midrange instrument, with longer phrases answering the bass. Do not use the rejected newer horn/brass recipes or shrill repeating ornaments. Claude will build the Music Editor artifact and wire/merge/publish the existing game hooks.

Preserve current audio and separate a published configuration from an auditionable draft. The editor and game must share the playback implementation. Do not infer gameplay aggression from DPS: the seven-tier aggression/intelligence design is approved but not implemented in the inspected base.

## Checkpoint

This initial checkpoint preserves the task across workspace maintenance. Audio, shared modules, test results and exact integration instructions will be added on this branch. No existing game file or gameplay behavior is changed.

## Repository boundaries

`AGENTS.md` assigns existing core/legacy hooks and live artifact deployment to Claude. New music modules, configuration, assets, standalone demonstration and tests belong to this handoff. Do not add another wrapper layer over RingMusic. Claude must remove/disable the old music path when attaching the new owner, update CODEMAP and complete smoke/equivalence/performance checks before merging or publishing.
