# Keep the Script Generator in step with Project work (every text field the app saves)

Priority: High for the goal "the imported project needs no hand-filling before pictures are made".
Size: Large. Six slices, each its own release.
Status: plan written 2026-12-03 from the source of `origin/main` (3.2.182 era). **All slices are built** (2026-12-03): slices 0 and 1 in 3.2.191 (field guide, per-shot choices), slices 2 and 3 in 3.2.192 (wardrobe, Concept leftovers), slices 4 and 5 in 3.2.193 (World page, Script page fields and director lists). The Publishing fields of slice 5 were already written by the YouTube extra. Decisions taken by the owner on 2026-12-03: fill wardrobe/outfits, camera feel and continuity, persona/DNA overrides and transition length; audit every page; everything text-based filled; the AI drafts and the owner reviews in the wizard; future app fields must stay in step with the generator. Open questions answered by me, as the owner asked me to continue without asking: shot fields first; the World lists are drafted only when the story turns on a world; at most three outfits per character, one per distinct costume; a film look is still named in the brief, not set in layers. Not done: the generator's own markdown rules in the separate generator folder; a real AI draft of the new fields has not been run. Releases are local tags v3.2.191 (pushed), v3.2.192 and v3.2.193 (local).
Related: tracker APP-269 to APP-273, [src/scriptgen](../src/scriptgen), the importer `src/services/projectPackage.ts`.

## What was checked (code only, not live)
Three read-only audits compared the saved project data of Script, World, Concept and Casting, Brand Kit, Moodboard, Research, Storyboard, Filming, Review, Marketing and Publishing with what the generator writes and the importer reads. Screens were not opened (screen capture is blank on this PC), so labels come from the code.

Already in step: the character bible (about 27 fields), props and products, the Universe basics, the seven Creative DNA choices, moodboard boards, research sources, chapters, and the core shot fields (prompt, action, key message, camera, lens, angle, movement, voiceover, music, sound effects, transition, sources).

Cannot be part of a package, by design: pictures, videos, audio; Brand Kit (kept in the app's data folder); most Filming video-model settings (kept in local app settings, not the project file).

## The gaps (what the app saves and the generator leaves out)
| Area | Missing |
|---|---|
| Shot, camera feel | `focusStyle`, `cameraStability`, `cameraPace`, `cameraMovementPreset2` (the importer already reads them; the generator never writes them) |
| Shot, continuity | `usePreviousShotContext` (Auto / Force On / Force Off) and its reason |
| Shot, wardrobe | `outfitSelections` per character |
| Shot, overrides | `directorPersonaOverride`, `creativeDNAOverride` (written as empty lines), `visualTriggers`, `analysisNotes` |
| Shot, other | `voiceSource`; transition length (fixed 1 s); named `contextReferences` |
| Characters | outfits with garment pieces; age variants; base wardrobe mode; background and perspective (always "auto"); `useNotesInPrompts`; scale note |
| Props and products | `leaveOut` (the importer reads it; the generator has no column) |
| Places (Concept) | coverage zones |
| World | factions (10 fields each; only a one-line summary now), map regions (9 fields; empty table), world places (type, region, biome, mood, purpose, hazards, resources, notes), lore terms (category, details, on-screen look, example line), `subGenre`, custom looks, `lookStyleIds` |
| Script page | director persona stacks, script length type, project group and subgroup, plot beats, target audience; film look settings |
| Publishing | pinned comment and upload settings (needs a check of what the YouTube extra writes) |

## Slice 0: the guard (first, small)
A list in `src/scriptgen` names every field of the app's shot, character, place, prop and world types and marks each one `written` or `skipped` with a reason (media, runtime, app-level, set in the app). It is typed so `npx tsc -p tsconfig.build.json --noEmit` fails when a field is added to `ShotPrompt`, `ReferenceItem`, `WorldbuildingState` or the related types and the list does not mention it. A unit test also checks that every field marked `written` is read back by the importer. A line in `CLAUDE.md` says: when you add a saved field to Project work, classify it in the generator's field list in the same pull request.

## Slice 1: shot fields
Camera feel (three lists and the second movement, from `src/data/cameraFeel.ts`), continuity context, persona and DNA overrides (ids from the app's lists), visual triggers, voice source, transition length. Step 4 drafts them with the shot; the Check step validates ids against the app's lists; Fix links offer a replacement for an unknown id.

## Slice 2: wardrobe
Step 3 (bible) drafts outfits per character (name, prompt, description, garment pieces by category) and age variants (label, age). The importer gets a real path for outfits (today it only warns on an outfit table). Step 4 picks the outfit per character per shot. Check: every selected outfit exists, every outfit is used or marked spare.

## Slice 3: Concept leftovers
Base wardrobe mode, background, perspective, scale note, `useNotesInPrompts`, `leaveOut`, coverage zones.

## Slice 4: World
Factions, map regions with positions, world places, lore terms with categories, sub-genre, custom looks. Step 3 gets a World section; the AI drafts it from the research and the brief.

## Slice 5: Script page and Publishing
Persona stacks, script length type, group and subgroup, plot beats, target audience, film look; pinned comment and upload settings.

## Rules for every slice
- The AI drafts, the owner reviews in the wizard; the Check step reports anything unknown, and Fix links repair it. The MCP route gets the same fields (schemas shared with the app model).
- Frozen Python checker texts stay unchanged; only app levels and display change.
- Each slice: tracker row, CHANGELOG section, own patch version, local annotated tag, unit tests, and a live check in an isolated editor (import the package, read the field back in Project work). Report what was checked live and what was only unit-tested.
- Push, pull request, merge, tag push and the QA copy only on the owner's word.

## Open questions for the owner
1. Slice order: shot fields first (suggested), or wardrobe first?
2. World page: should every run get a World section, or only when the brief says the film has a world (explainers rarely do)?
3. Outfits: how many per character by default (suggested: one per distinct costume in the script, at most 3)?
4. Film look settings: the app has its own look picker; should the generator only name a look, or also the layers and intensity?
