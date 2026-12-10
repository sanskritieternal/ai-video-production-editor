# Plan 87: upstream character sheet and creature workshop, compare report (not built)

Status: owner chose both tabs on 2026-12-10; built on branch claude/upstream-character-sheets (not merged, not released). Tracker: APP-710, owner O-208.
Upstream commits: `a52a664e` (the feature) and `21412e96` (a one-word fix).

## What is in the upstream commit

| Part | What it does | Do we have it? |
|---|---|---|
| **Sheet tab** | One 16:9 picture on grey: full-body front with the face hidden, full-body back, face close-up. Generate (model choice) or upload. Storyboard frames then use it as the character's reference. | No |
| **Creature tab** | Only for creature characters. Clay sculpt (bust, turnaround), real face, material swatches, then Combine into a makeup-test photo. | No |
| **Acting-driven shot video prompts** | `utils/shotVideoPrompt`, MCP `project_video_prompt_guide` and `project_set_video_prompts`. | Yes, already ported (our file says so) |
| **MCP** | `project_generate_character_sheet`, `project_creature_workshop` | No |
| **Director-name fix** (`21412e96`) | Removes one director name from the brand filter. | Yes, our filter already matches it |

## Overlap with our own character work

- We already have a **turnaround** (front, side, back: `turnaroundUrls`) and pose and expression choices (APP-149) on the Angles and Look tabs. The upstream Sheet is different: **one** combined picture that the storyboard uses as the reference. It would be a second way to get similar views, so the page should say when to use which.
- Our window has things upstream's does not: the "use these notes" switch, relationships, locks, history. The tabs would be **added to our window**, not replace it.

## What conflicts

A trial pick on today's `main` conflicts in 5 files, 19 places.

| File | Places | What it is | How to resolve |
|---|---|---|---|
| `utils/shotVideoPrompt.ts` | 2 | We already ported it, including the director fix | Keep ours |
| `services/geminiService.ts` | 2 | Imports; the motion prompt writer (34 lines of block-structured prompt) | Check if ours already does this; keep ours unless a piece is missing |
| `services/projectAgentTools.ts` and its test | 7 | Both added fields and tools | Keep ours, add only the two new tools and their output fields |
| `ProjectHubWorkspace.tsx` | 8 | Upstream edits the sheet window inline; ours is split into `project-hub/CharacterSheetModal.tsx` and others | Hand port: tabs into our modal, the render and creature-step functions into the hub |

`components/CharacterSheetTabs.tsx` and `utils/characterSheet.ts` (+ test) are new files and apply cleanly.

## Hidden dependencies (important)

1. **Saved fields and types come from an earlier upstream commit** (`612ded7d`, "Seedream 5.5, BytePlus, Soul 2, ElevenLabs v4"), not from this one: `CreatureWorkshop`, `CreatureMaterial`, `ReferenceItem.characterSheetUrl`, `characterSheetVersions`, `creature`. We have none of them, so we add the types ourselves.
2. **Seedream 5.5 is not in this app.** Upstream's default models are Seedream 5.5 (text and edit); we have Seedream 5.0 Pro (FAL). Either use 5.0 Pro (no new provider), or bring in Seedream 5.5 first (that is the models group, APP-711).
3. **Soul 2** (face and material swatches) needs a Higgsfield key; without one upstream falls back to Seedream.
4. **fieldGuide.ts**: each new saved field needs a decision. Proposed: `characterSheetUrl` and `characterSheetVersions` skipped (media), `creature` skipped (set in the app).

## Effect of each choice

- **Both tabs**: a character gets one reference picture that carries face, outfit and proportions, which helps likeness in storyboard frames; creature characters get a method for believable monsters. Cost: the hand port above, new saved fields, two MCP tools, a page guide update. Needs image keys to prove it works.
- **Sheet tab only**: most of the likeness gain, a much smaller job (one render function, one tab, one field pair). The creature workshop is a niche tool and can follow.
- **Nothing**: no risk. We keep turnaround and poses.

## How to resolve (proposed)

1. Add the types, `characterSheet.ts` and its test, and the `fieldGuide.ts` entries.
2. Add the Sheet tab to our `CharacterSheetModal.tsx` (our colour tokens), with the render function in the hub, using Seedream 5.0 Pro Edit as the default.
3. Make storyboard frames use the sheet as the character reference when it exists (and say so on the tab).
4. Add the MCP tool `project_generate_character_sheet`.
5. Then the Creature tab and `project_creature_workshop`, if wanted.
6. Typecheck, full tests, look at it live, update `PAGE_PROJECT.md`.

## What was built

- Both tabs in `project-hub/CharacterSheetModal.tsx` (our colour tokens), Seedream 5.0 Pro as the default (Seedream 5.5 stays with the models group).
- Each paid step goes through the spending limit. The new pictures are written to files on save and read back on open (covered by the inline-data test).
- Storyboard frames use the sheet as the character's reference when there is one.
- MCP: `project_generate_character_sheet`, `project_creature_workshop`.
