# Plan 55: one voice per character, the same engines on every page

Status: Built and completed in 3.2.228 (APP-545 to APP-548, PR 415, tag v3.2.228 pushed, QA copy updated). Stages 0 to 4 done; the live checks with the owner's keys (O-67, O-68) are Done. Date: 2026-12-09.
Owner decisions are marked **Owner**. Each stage ends with a gate: the next stage starts only when its gate passes.
Tracker: APP-545 to APP-548.

## Problem

The owner's screenshots show a conflict. The Character Sheet (Concept page) offers only ElevenLabs boxes. The Filming Narrator picker offers ElevenLabs, Gemini and MiniMax. The Voice page and Settings list more engines. Three voice records exist and do not read each other.

## What was found (read-only, 2026-12-09)

- **Character Sheet** (`src/workspaces/project-hub/ConceptPhase.tsx` lines about 1274-1318): "Fetch Voices", Voice ID, Model ID and Output Format. They write `ReferenceItem.elevenLabsVoiceId`, `elevenLabsModelId`, `elevenLabsOutputFormat` (`src/types.ts` about 1445). There is no engine choice. `voiceProfile` is never shown on the sheet.
- **`ReferenceItem.voiceProfile`** (`src/services/characterVoice.ts` line 66): engine (edge, azure, windows, local, gemini, elevenlabs, minimax, custom), voice, rate, pitch, volume, model, clone and design info, consent, reference fingerprint. Set only from Voice page -> Character voices (`CharacterVoicesDialog.tsx`). Used by `voiceForShot` and `voiceForSpeaker` in `VoiceStudioWorkspace.tsx`, `voiceCast.ts` and `voiceConvert.ts`.
- **One-way link**: `CharacterVoicesDialog.tsx` line 100 copies the id into `elevenLabsVoiceId`, only for ElevenLabs. Editing the sheet does not change `voiceProfile`.
- **Narrator** (`src/components/NarratorPanel.tsx`, `src/services/narratorVoice.ts`): `storyBible.narratorVoice` with provider `elevenlabs | gemini | minimax` and a free-text voice. Only Gemini has a suggestion list. It ignores locked character voices and the Settings default.
- **Per-shot voiceover** (`ProjectHubWorkspace.tsx` lines about 3370-3391): ElevenLabs or one picked endpoint (`loadHubVoiceEndpoint`), reading the old `elevenLabs*` fields only. A character locked to Edge or Gemini on the Voice page gets an ElevenLabs call with an empty voice id.
- **Settings default** (Settings -> AI providers -> Voice, "Default: ElevenLabs"): not read by the Character Sheet, Narrator or shot voiceover.
- The engine list and voice lists already exist in `src/services/voiceStudio.ts` (`VOICE_ENGINES`, `VOICE_ENGINE_LABELS`, `synthesizeVoice`, `engineIsPaid`).
- The `elevenLabs*` keys are also read or written by `projectAgentTools.ts` (lines 64, 571, 1016), `projectPackage.ts` (226), `scriptgen/fieldGuide.ts` (83), `scriptgen/bible.ts` and `bibleFields.ts`, and `mcp/modules/voiceScriptFlowTools.ts`.

Stage 0 re-checks these claims against the code before any design is fixed.

## Owner decisions (2026-12-09)

- **Owner**: the Character Sheet offers all eight engines, matching the Voice page.
- **Owner**: the Narrator offers both ways: use a character's locked voice, or pick an engine and voice of its own.
- **Owner**: the Settings default voice provider is the fallback wherever a character or narrator has no locked voice.
- **Owner**: old ElevenLabs fields are migrated automatically when a project opens. The old fields stay in place for older tools.

## Design

- `voiceProfile` is the single source of truth for a character's voice. The `elevenLabs*` fields become compatibility fields, written from `voiceProfile` when its engine is ElevenLabs, and read only by the migration.
- One shared voice picker component (engine, voice list, model and format for ElevenLabs only, Test, Lock) used by the Character Sheet, the Narrator panel and, where it fits, the Voice page. A provider cannot appear in one place and not another.
- One function `resolveVoice({ shot, characters, narrator, defaults })` in `src/services/` returns the settings to speak with, in this order: the shot's character voice, the narrator choice, the Settings default. It reports which one it used so the screen can say so. Pure code, run under node's test runner.

## Stage 0: confirm the facts (no code)

1. Re-read the call sites above. List every reader and writer of `elevenLabsVoiceId`, `elevenLabsModelId`, `elevenLabsOutputFormat` and `narratorVoice`.
2. Find where the Settings default voice is stored and how to read it from the Hub.
3. List what each engine needs for a voice list (key, desktop app, install).
4. Gate: the list is written into this file under "Readers and writers".

### Readers and writers (Stage 0 result, 2026-12-09)

Gate passed. The `elevenLabs*` keys (voice id, model id, output format) are touched in these places:

| Place | Reads or writes | What it means for the work |
|---|---|---|
| `types.ts` 1445-1447 | the fields | stay; become compatibility fields |
| `ConceptPhase.tsx` 1289-1315 | writes all three, reads id and model | replaced by the shared picker (stage 2) |
| `CharacterVoicesDialog.tsx` 100, 183, 222, 295 | writes the id after lock, import, clone and design | already one-way sync from `voiceProfile`; keep, move into one helper |
| `ProjectHubWorkspace.tsx` 3388-3390 | reads all three for per-shot voiceover | switch to `resolveVoice` (stage 3) |
| `projectAgentTools.ts` 64, 571-573, 1016-1018 | reads and writes through the project tools | keep the parameters; also report and set `voiceProfile` |
| `projectPackage.ts` 226 | copies them as character text on export and import | add the migration on import; also check `voiceProfile` survives export |
| `projectService.ts` 1601 | already sanitises `voiceProfile` on load | the right place to run the migration |
| `mcp/modules/voiceScriptFlowTools.ts` 819-843 | an `elevenLabsVoiceId` argument for a backup try | unrelated to the character field; leave |
| `scriptgen/bible.ts` 345, 495, 607; `bibleFields.ts` 172-174; `fieldGuide.ts` 83-84 | the generator leaves them empty and marks them `set-in-app` | no generator change; `voiceProfile` is already `set-in-app` |

`narratorVoice` has two meanings. `StoryBible.narratorVoice` (`types.ts` 1321, `NarratorPanel.tsx`) is the provider and voice for Filming. The Script Generator's `brief.narratorVoice` (`scriptgen/brief.ts`, `bible.ts`, checker files) is a different thing: man, woman, boy or girl. Do not touch the generator one, and name the new field so the two are not confused.

There are three "default voice" settings, not one:

1. Settings -> AI providers -> Defaults -> Voice (`aiProviderDefaults.ts`, key `ai_provider_defaults_v1`): `'elevenlabs' | 'minimax' | 'custom'`, plus a model (`ai_model_defaults_v1`). Read only by the Settings page and `getDefaultVoiceModel()`. No Filming or Character Sheet code routes by it.
2. The Voice page's last-used settings (`voice_studio_settings_v1`, `loadVoiceSettings()` in `voiceStudio.ts`): any of the eight engines, default Edge.
3. The Hub voice endpoint (`project_hub_voice_endpoint_v1`, `loadHubVoiceEndpoint()`): one endpoint, or ElevenLabs when empty.

Decision for the fallback (stage 3): `resolveVoice` uses (1) the Settings default, mapped to an engine (`elevenlabs` -> ElevenLabs, `minimax` -> MiniMax, `custom` -> its voice endpoint), and says which it used. The Voice page's last-used engine (2) is not a project default and is not used. The Settings default list has only three choices; widening it to all eight engines is a separate step, listed under "Not in this plan" until the owner asks.

## Stage 1: one record, with migration (APP-545)

1. A migration `migrateCharacterVoices(references)`: a character with `elevenLabsVoiceId` and no `voiceProfile` gets a locked ElevenLabs profile (voice, model, default settings). A character that has both keeps its `voiceProfile`. The migration is idempotent and never deletes a field.
2. Run it when a project is opened and when a package is imported (`projectService.ts`, `projectPackage.ts`).
3. Keep the old fields in step when an ElevenLabs profile is locked (the dialog already does this) and when the new picker changes an ElevenLabs voice.
4. Decide each changed saved field in `src/scriptgen/fieldGuide.ts` (`written`, `planned` or `skipped`) in the same change; the build fails until it is done.
5. Tests: id only, profile only, both, empty id, a second run changes nothing, import of an old package.
6. Gate: typecheck and `npm test`.

### Stage 1 result (2026-12-09)

Built: `migrateCharacterVoices`, `profileFromLegacyFields` and `legacyVoicePatch` in `src/services/characterVoice.ts`. The migration runs when a project is loaded (`projectService.ts`, after the voice profile is sanitised). `CharacterVoicesDialog.tsx` uses `legacyVoicePatch` for its two lock and import writes. No new saved field, so `fieldGuide.ts` is unchanged.
Checked: 7 new unit tests (id only, id with model, profile already there, empty id, other kinds of reference, second run, long id, sanitising round trip, which engines write the old id); typecheck; the full suite (4824 passed, 0 failed). Not checked: opening a real old project in the app.
Changed from the plan: the output format has no place in `voiceProfile`, so it stays only in `elevenLabsOutputFormat` and stage 3 must read it from there. Package import was left alone: the Script Generator leaves these fields empty, so the load migration covers what a package brings in on the next open.

## Stage 2: Character Sheet picker (APP-546)

1. Replace the three ElevenLabs boxes with the shared picker: engine dropdown with all eight engines, that engine's voice list (Fetch Voices for ElevenLabs; the Edge, Gemini and Windows lists for the others), model and output format only for ElevenLabs.
2. Show the current voice as `describeProfile`, with Test and Lock, and "Open Character voices" for cloning and design.
3. An engine that is not set up (no key, not installed) stays in the list with a one-line reason and the way to fix it.
4. Update `docs/pages/PAGE_<ID>.md` for the Concept page.
5. Gate: typecheck, `npm test`, a live look in the dev server (dark and light, 1600 and 1024 wide, `node scripts/audit-ui-pages.mjs`), with at least one non-ElevenLabs engine locked and seen on the sheet and on the Voice page.

### Stage 2 result (2026-12-09)

Built: `src/components/CharacterVoicePicker.tsx` (the picker) and `src/services/characterVoicePicker.ts` (pure helpers: `switchEngine`, `withVoice`, `withModel`, `engineProblem`, `legacyPatchForPick`), used in `ConceptPhase.tsx` in place of the three ElevenLabs boxes. The picker is self-contained: it loads its own lists, so the Concept page's old `elevenLabsVoices` and `handleLoadElevenLabsVoices` props are no longer used there (left in place for now; remove them with the other copies of the phase code).
Also fixed: removing a locked voice on the Voice page now clears the old ElevenLabs id and model too (`withoutVoice`); without that, stage 1's migration would have given the voice back on the next open.
Choices: picking another engine starts with that engine's own voice and keeps speed, pitch, volume and the reference voice; the voice is saved as you pick (there is no separate Lock step on the sheet); Test voice asks first on a paid engine. The Voice page's own picker was not replaced: it has more (favourites, samples, tuning), so the shared component is used on the sheet only for now.
Checked: unit tests for the helpers; typecheck; in the app (dev server, light and dark, 1600 and 1024 wide): Gemini, ElevenLabs with a stand-in voice list, Edge's desktop-only message, Remove voice, no horizontal overflow. Not checked: real voice lists and test lines from the other engines.

## Stage 3: Narrator and shot voiceover (APP-547, APP-548)

1. Narrator panel: a choice "A character's voice" (a list of the cast) or "Its own voice" (the shared picker). `storyBible.narratorVoice` gains the choice. Saved values `{ provider, voice }` keep working and are read as "own voice".
2. `NarratorPanel.record` and `handleGenerateShotVoiceover` call `resolveVoice` and then `synthesizeVoice`. The confirm text says which voice and engine will be used and whether it costs credits (`engineIsPaid`).
3. Settings default: used when nothing is locked. The Settings page text says what it does.
4. A picked hub voice endpoint (`loadHubVoiceEndpoint`) keeps its meaning and is shown as the source when it wins.
5. MCP and agent tools: the voice a tool reports and sets goes through `voiceProfile`; the old `elevenLabsVoiceId` parameter keeps working.
6. Tests: `resolveVoice` order, a locked Edge character is not sent to ElevenLabs, an unlocked character uses the default, a narrator that is a character, old `narratorVoice` values.
7. Gate: typecheck, `npm test`, a live look at Filming with the same screens as before the change. One real clip or recording per paid engine needs the owner's keys; say plainly what was only unit-tested.

### Stage 3 result (2026-12-09)

Built: `src/services/resolveVoice.ts` (`resolveVoice`, `describeResolved`), `src/services/speakResolved.ts` (speaks with the answer; reads the Settings default and the picked endpoint), and in `narratorVoice.ts` the new shapes (`characterId`, `profile`) with `narratorOwnProfile` and `narratorFromProfile`. Used by `NarratorPanel.tsx` (new "Its own voice" or "A character's voice" choice, with the shared picker for the first) and by `handleGenerateShotVoiceover` in `ProjectHubWorkspace.tsx`. `VoiceSettings` gained a one-line `outputFormat` so a character's ElevenLabs file format still reaches the call.
Order of choice, as built: the voice endpoint picked for the project, the shot's character, the narrator, the Settings default. A character with no voice, or one that cannot be used, is passed over and the shot's notes say which voice was used.
Kept: an older saved narrator (provider and voice) still works and is shown as its own voice; the narrator panel still opens on Gemini and Kore when nothing was chosen (as before), while a shot with no character and no narrator set uses the Settings default.
Agent tools: not changed to write a voice. `projectAgentTools.ts` says agents cannot change a locked voice, so the `elevenLabsVoiceId` parameter only speaks while the character has no locked voice; its description now says so.
Checked: 12 unit tests for the order, the old id, the endpoint, the narrator shapes and damaged data; typecheck; the Narrator panel on a test page with sample shots (own voice, character voice, no voice, old id, confirm text; light and dark, 1024 wide). Not checked: the Filming and Storyboard pages themselves, a real shot voiceover, a real recording, the Settings hint on screen.

### Live check of stage 3 (2026-12-09, after the pull request was opened)

On the real project page (dev server, sample characters and shots loaded into the page, stand-ins for ElevenLabs and Gemini):
- Filming, Narrator: "A character's voice" lists the cast and shows each one's voice. The real dialog said "Edge · Madhur (the narrator, Ravi's voice)" with no credits line, "Gemini · Puck (the narrator, Gita's voice)" with the credits line, and for a character with no voice the default ElevenLabs voice plus "Maya has no voice chosen".
- Shot voiceover, no narrator set: Ravi (Edge) made no network call, so nothing went to ElevenLabs; Maya (no voice) and a shot with no character used the default ElevenLabs voice and kept a note on the shot; Gita called Gemini; a character with only an old ElevenLabs id spoke with that id.
- Shot voiceover, narrator = Gita: Maya and the shot with no character both called Gemini.
- Settings, Defaults: the line under Voice reads correctly.
Found and fixed: the dialog text read "...has no voice chosen., the same voice for every one". The notes are now their own sentence (`describeVoiceUsed`, `describeResolved`).
Not done: the Generate Voiceover button itself was not pressed (the handler it calls was), and no real voice was spoken.

## Stage 4: release

CHANGELOG entry, the next free patch version from `origin/main`, tracker rows set to Completed with how each was checked, `npm run tasks`, and a row in `tracker/OWNER_TODO.md` for the checks that need the owner's keys. Tags stay local until the owner says to push.

## Risks

- Several sessions edit the main folder. Run `git status` before committing, stage only these files, and recheck the free version number and tracker ids against `origin/main`.
- The Concept, Filming and other Project Hub phase files share large blocks of copied code (the same imports appear in each). Change the shared code once where it exists; do not patch only one copy.
- Changing a saved field can break the Script Generator's field guide test. Stage 1 handles it.
- Do not edit regexes through shell heredocs or msys `sed -i` (strips CRLF); use the Edit tool.

## Not in this plan

- Cloning and designing voices (already on the Voice page).
- Per-line speaker casting on the Voice page.
- New voice engines.
- Widening the Settings default voice list (now ElevenLabs, MiniMax, custom) to all eight engines. Ask the owner first.
