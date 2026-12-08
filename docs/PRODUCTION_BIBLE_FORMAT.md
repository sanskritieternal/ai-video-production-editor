<!-- guide: writers | title: Production Bible format | order: 1 | summary: Every field the importer reads, section by section, with what each one does in the app. -->

# Production Bible — Full Reference

`SCRIPT_FORMAT_RULES.md` covers only the script text layer (sluglines,
scene boundaries). This doc covers *everything else* this app can hold for
a project: universe/world, factions, map, lore, characters, environments,
props, branding/look, camera & director style, storyboard, filming
(motion/camera prompts), and voice — so you can take a full "production
bible" from your own generator and know exactly where each piece of it
belongs in this app.

Everything below is a real field in the codebase (`src/types.ts`,
`src/data/worldbuildingTypes.ts`), not a proposal — this documents what
already works today, confirmed live in a running project via the app's
own UI, not just by reading source. Three gaps found in an earlier pass
have since been closed; one narrower gap (a general planned duration
before the shot is on the Timeline) is still open. §14 has both, and §15
lists what each MCP tool covers.

⚠️ There is also a **second, separate pipeline** — Microdrama Studio —
with its own structure and vocabulary. It's not part of the §1–§13
mapping below because it's a different content format. See §18 before
assuming your content should go through the main 7-step pipeline.

## 1. Universe / World (`storyBible.worldbuilding`)

Lives in the Worldbuilding panel. One object per project:

```
universeName, genre, tone, era, coreConflict, magicSystem,
technologyLevel, rules, history, mapLegend, factionsSummary,
lookStyleIds[], lookNotes, subGenre (story blend: heist, slow-burn
mystery), customLooks[] (label, prompt, avoid)
```

- **Lore** → `history`, `rules`, `coreConflict`, `magicSystem`,
  `technologyLevel`, plus the `glossary[]` (term/meaning pairs — your
  lore dictionary: deity names, concepts, in-universe terms).
- **Look** → `lookStyleIds` (links to style presets) + `lookNotes` (free
  text) — this is the project-wide visual DNA, separate from per-shot
  style.

## 2. Map & Factions

Still inside `worldbuilding`:

```
mapRegions: [{ id, name, kind, summary, climate, terrain, x, y, color,
               notes, factionIds[] }]
factions: [{ id, name, archetype, influence, leader, baseRegionId,
             color, agenda, beliefs, allies, rivals, notes }]
```

Confirmed live: the Factions panel also shows a **Visual identity**
field (uniforms, sigils, rituals) — this is the faction's `notes` field
relabeled in the UI, not a separate type field.

`kind` is one of: `continent | kingdom | city | wildlands | landmark |
sea | route`. Regions reference factions by `factionIds`; factions
reference a home region by `baseRegionId`. This is a real map (x/y
coordinates + color) rendered in the Worldbuilding panel, not just text.

## 3. Places / Environments (two layers — don't conflate them)

- **World-level environment** (`worldbuilding.environments[]`): narrative
  description of a place — `containerType` (`region|city|dungeon|
  settlement|frontier|sanctuary`), `linkedRegionId`, `biome`, `mood`,
  `purpose`, `description`, `hazards`, `resources`, `notes`. This is
  *lore* about a place.
- **Production-level environment** (`storyBible.references[]` with
  `type: 'environment'`): the actual visual asset used to generate shots
  — `name`, `description`, `prompt` (image-gen prompt), `imageUrl`,
  `environmentTimeOfDay`, `environmentCoverageZones[]`, plus optional 3D
  world-build fields (`worldProvider`, `worldPanoramaUrl`,
  `blockoutMeshUrl`, etc.) if you generate a navigable 3D set.

Link them by name/id in your notes; the app doesn't auto-link these two
layers today, so if your bible has one "place" that's both lore and a
shootable location, it becomes one entry in each layer.

## 4. Characters (`storyBible.references[]`, `type: 'character'`)

```
name, description, prompt, imageUrl, backstory, characterGoals,
characterArc, personalityNotes, voiceNotes, speechStyle, gestureNotes,
doDontRules, outfits[], baseAge, ageVariants[],
elevenLabsVoiceId, elevenLabsModelId, elevenLabsOutputFormat,
characterPerspective, characterBackground, consistencyLocks[],
relationships, lockStates, recognitionSignature, consistencyNotes, tags[]
```

This is the richest reference type — it covers exactly the
personality/voice/arc fields a deity/character bible usually has.
`elevenLabsVoiceId` is where a named **voice profile** per character
lives (not per-scene — see §9 for the per-scene override).

## 5. Props & Products (`storyBible.references[]`, `type: 'prop' | 'product'`)

```
name, description, prompt, imageUrl, propStatePrompt, leaveOut,
brandingColorNotes, brandingApplicationPrompt
```

`propStatePrompt` covers a prop's condition/state across the story;
`brandingColorNotes` / `brandingApplicationPrompt` cover **branding** —
logo/color/material rules for a product or branded prop.

`leaveOut` (optional) is what a picture of this prop or product must not show, written as things: `chains, a bird`. The app adds it to
the picture prompt as "Do not include: ...". A prop's `prompt` describes the object only (see §16, §5): the picture is built from the
object, the project's look, a plain background and "Only this one object is in the picture".

## 5a. Project basics (Script page, top of Story Bible panel)

Confirmed live in the app, visible on the Script page's right-hand Story
Bible panel — the project identity, separate from everything above:

```
title (Project Title)
logline
directorPersona (dropdown; "Persona import, stacks and custom prompt" —
  import a saved persona, stack several, or write a custom director prompt)
selectedStyle (Visual Style box + "Presets" picker)
categorizedMoodboard / moodboard (separate "Moodboard" panel — style
  references for preproduction, distinct from §1's lookStyleIds and
  §6's styleReferences: this one is a loose collection panel, not tied
  to the 4-slot World→Look picker)
```

Confirmed live: Moodboard is a full canvas-per-department system, not
one flat collection. It has a dedicated board per category —
**Color Palette, Lighting, Composition, Environment, Set Design,
Architecture, Character Design, Costume, Hair & Makeup, Sound Design,
Music, VFX, Editing, World Building, Uncategorized** — each an
infinite canvas (images, sticky notes, text, connector arrows). If your
generator's "Storyboard Notes" cite visual references by department
(e.g. a hair/makeup reference vs. a lighting reference), this is where
each one belongs, filed under its own board rather than dumped
together.

## 6. Project-wide branding/look (`storyBible` top level)

```
selectedStyle, styleReferences[] (moodboard/upload/library images used
  as Midjourney --sref style anchors), styleWeight, midjourneyParams,
productionFormat (aspect ratio + look + casting template)
```

This is separate from `worldbuilding.lookNotes` — this is the literal
image-generation style lock (reference images + weight + model params),
not narrative description of the look.

## 7. Director / camera style (`storyBible` top level — Creative DNA)

```
directorPersona, directorPersonaPrompt, directorPersonas[] (named presets),
directorPersonaPresets[] (bundles a persona with a camera/lens/lighting preset)
creativeDNA: {
  directorMode: intimate|prestige|kinetic|dreamlike|documentary|comic|product_hero
  emotionalVector: restrained|tender|charged|anxious|triumphant
  pacingMode: slow_burn|measured|urgent|hyper_cut
  characterEnergy: stoic|playful|authoritative|chaotic|vulnerable|magnetic
  cameraBehavior: locked|gliding|handheld|aggressive
  editRhythm: invisible|motivated|music_led|trailer
  lightingIntent: natural|contrast|golden|neon|studio
  notes?
}
creativeDNASceneOverrides[]  // override the profile for one scene
```

This is the project's default "filmmaking voice." Your per-scene
**Camera Direction** and **Color Grade/Mood** fields map onto
`creativeDNASceneOverrides` (per scene) or `ShotPrompt`-level
`creativeDNAOverride` (per shot, see §9) when a scene needs to deviate
from the project default.

## 8. Script (plain text) — see `SCRIPT_FORMAT_RULES.md`

Unchanged. `storyBible.script` is plain text parsed into scenes by
slugline. This is still the backbone that scenes/shots number against.

### In practice: one dense `description`, not many small fields

Confirmed live on a real production project: a shot's `description`
field in practice is written as one dense block covering location,
scene time budget, visual action, audio/dialogue cues, target
format, render status, continuity/consistency rules, and even
historical-source links — not split across many separate UI inputs.
Example (real shot from a running project):

```
001 / S01-01 | 00:00-00:08 | Edit 8s / VEO request 8s | EWS
SCENE 01 — THE LAND REMEMBERS
Location: Aravalli hills at dawn
Scene budget: 90 seconds
ACTION: Slow aerial across layered Aravalli ridges in pale dawn haze.
AUDIO: Wind and birds; no speech.
Target: 16:9 | 1080p. Final film target: 1500 seconds / 25:00.
STATUS: Planned/unrendered. ...continuity rules... Historical sources: ...
```

So when mapping your generator's fields into `description`, writing
one structured multi-line block (like the example above) is the
established pattern here — not a workaround.

## 9. Storyboard shots (`storyBible` shots, type `ShotPrompt`)

One object per shot — this is where most of your per-scene metadata
actually belongs:

```
shot, sceneNumber, sceneShotNumber, shotLabel, sceneSlugline,
prompt (image-gen prompt), description, characters[], environment,
products[], shotTypePresetId, lightingPresetId, cameraAngle,
imageUrl, videoUrl,
voiceoverText, voiceCharacterId, voiceChangerEnabled, voiceoverUrl,
textCardMode ('app' | 'model'), musicCue, sfxCue, plannedTransition,
leaveOut, creativeDNAOverride (per-shot override of §7's profile),
compositionPresetId, weatherPresetId, focalLengthMm, apertureStop,
focusDistanceM, eyelinePresetId, screenSideId, filmLookOverride,
audioPolicy (UI only; the shot tool ignores it)
```

In a script package the voice line is `voiceCharacterName` (the character's
name); the import turns it into `voiceCharacterId`. The composition, weather,
eyeline and screen-side ids are the words of `project_cinematic_vocabulary`
(for example `rule_of_thirds`, `fog`, `off_left`, `left`).

Mapping from your generator's fields:
- **Visual Description** → `description`
- **Storyboard Notes** → `description` / `analysisNotes[]`
- **On-Screen Character IDs** → `characters[]`
- **Location ID** → `environment`
- **Voiceover (Hindi)** → `voiceoverText`
- **Speaker ID / Voice Profile** → `voiceCharacterId` (links to a
  character reference's `elevenLabsVoiceId`)
- **Color Grade/Mood** → `creativeDNAOverride.lightingIntent` /
  `.notes`, or free text in `description`

## 10. Filming — motion & camera movement (`ShotPrompt`, filming fields)

```
motionPrompt, motionPromptIsGenerating, motionReferenceUrl,
cameraMovementPreset, motionControlMode (std|pro),
motionControlOrientation, motionControlKeepSound,
cameraPresetId, lensPresetId, cameraYaw, cameraPitch,
directorPersonaOverride, outfitSelections{}
```

Mapping:
- **Camera Direction** → `cameraMovementPreset` (if it matches a preset)
  else free text in `motionPrompt`
- **Transition to Next Scene** → `clip.transitionOut.type`, once the
  shot is placed on the Timeline (see §12) — before that, there's no
  slot at the Storyboard/Filming stage; carry it as a plan note in
  shot `description` until placed

## 11. Chapters / batches (`SceneWallReel`, Scene Wall)

```
SceneWallReel: { id, name, index, sceneRange: { start, end }, color }
SceneWallSceneCard: { id, sceneNumber, sceneCode, reelId, order, slugline,
                       vfxLabel, shotCards[], linkedShotNumbers[],
                       linkedReferenceIds[] }
```

A **reel** is the closest existing match for your **Chapter** /
**Batch Number** concept — it groups a contiguous scene range under one
label (e.g. "Batch 01, Scenes 1–25"). `sceneCode` gives each scene a
short code (your "Scene N of Batch M" numbering can live here). This is
separate from `storyBible.projectGroup`/`projectSubgroup`, which are
whole-project categories, not per-batch groupings.

## 12. Editing / Timeline layer (after a shot becomes a clip)

Once a generated shot is placed on the Timeline it becomes a
`TimelineClip` (`src/types.ts`), which is where **Duration**,
**Start/End Time**, and **Transition to Next Scene** actually live as
real, structured data — not at the Storyboard/`ShotPrompt` stage
(§9–10), which only implies duration via the generated clip length:

```
TimelineClip: { start, end, duration, sourceIn, sourceOut, speed, volume,
        transitionOut: { type: TransitionType, duration },
        effects[], fxStack, textConfig, subtitleSegment, kenBurns,
        chromaKey, blendMode }

TransitionType: CROSS_FADE | FADE_TO_BLACK | FADE_TO_WHITE | DIP_TO_WHITE
  | ZOOM_IN | SWIPE_LEFT | GLITCH_CUT | WHIP_PAN | WHIP_PAN_LEFT
  | WHIP_PAN_RIGHT | PUSH_UP | PUSH_DOWN | LIGHTNING_FLASH | FILM_BURN
```

So: **Transition to Next Scene** → `TimelineClip.transitionOut.type`
(pick the closest `TransitionType`, or leave free text for the editor
to apply manually). **Duration / Start / End Time** →
`TimelineClip.start/end/duration`
once the shot is on the timeline — if you need these values *before*
that (at script-generation time, as a target/plan), there's still no
slot for a planned duration at the Storyboard stage; carry it in
`description`/`analysisNotes[]` until it's placed.

## 12a. Scene Map — floor plan, blocking, camera plan (`SceneMapState`)

Found live under the **Scene Map** tool (separate from the 7-step
pipeline, in the left CREATE sidebar) — a 2D floor-plan editor, not to
be confused with Worldbuilding's geographic Map (§2):

- Drag in set elements (wall, door, window, table, chair, sofa, bed,
  desk, counter, shelf, cabinet, screen, floor lamp, plant, …) to build
  a scene's floor plan.
- Place **Character** and **Camera** tools directly on the floor plan.
- A **Blocking-Timeline** lets you key character and camera positions
  over the scene's duration (drag, Save Position = keyframe).
- The same set auto-generates a **Shot List**, and a **3D blockout**
  toggle promotes the flat plan into a rough 3D blockout.
- Per-scene settings: Duration (seconds), aspect ratio.

This is where "Camera Direction" as blocking/staging (not just a
motion-prompt string) actually gets planned — it's the step before
Storyboard, not a duplicate of it.

## 12b. Set Design — full 3D previsualization

A separate **Set Design** tool: a full 3D scene editor (Layout /
Camera / Lighting / Assets tabs, object outliner, camera + light
objects) for building and lighting an actual 3D previs of a set before
generating shots. This is the deepest layer for "look" — real 3D
camera placement and lighting rigs, not just a text prompt. Optional;
most projects skip straight from Concept environments to Storyboard.

## 12c. Sound — voice, music, SFX, mix (separate from Filming)

A dedicated **Sound** tool (Fairlight/Pro Tools-style) with its own
timeline, separate from the per-shot `voiceoverText` in Storyboard:

```
Tabs: Voice | Music | SFX | Stems
Voice: provider (ElevenLabs), "what should the voice say" text,
  voice settings
Music: model (e.g. Google Lyria 2), a single free-text prompt —
  literally "Style, Tempo, Mood, Instruments" — plus Duration (s).
  This IS where "Background Music Mood" lives, confirmed live — but
  as a one-shot generation prompt, not a structured per-scene field.
SFX / Stems: effects and stem export
Tracks: Dialogue, Music, Effects, Ambience (volume faders per track)
Mix check: loudness (LUFS), stem assignment, duck-music-under-dialog
Output: normalize, include stems, mixdown to WAV
```

## 12d. Avatar — presenter/narrator generation

A separate **Avatar** tool (Characters and presenters): pick or
upload an avatar image, a model (e.g. OmniHuman avatar+audio), type or
upload voiceover audio, generate a talking presenter clip. This is the
right place for an on-camera narrator/host figure, distinct from a
`character` reference's `elevenLabsVoiceId` (which only drives
voice, not an on-screen talking figure).

## 12e. Review phase — QA only, not bible input

Confirmed live: the **Review** page (step 6 of 7) is pure analysis —
Gemini Continuity Review (compares rendered shots against start
frames/prior shots/concept anchors/moodboard), AI Producer analysis
(continuity, pacing, visual consistency, shot-by-shot feedback), and
export to XML for Premiere/Resolve or to Timeline. It reads and
critiques what's already in the bible/storyboard; it has no fields of
its own to fill in. Don't look here for missing bible data — it's a
consumer of everything built in §1–12d, not a source.

## 12f. Research & sourcing (`storyBible.researchReports` / `researchSources`)

Confirmed live under a separate **Research** tool — this is exactly
where your "Storyboard Notes with sourcing" field belongs:

```
Internal Research: topic/brand/theme, mode (e.g. Creative/Film),
  web/news/images toggles, sources-per-kind — runs a search and builds
  a dossier (→ ProjectResearchReport)
ResearchSourceLink: { url, title, tags[] } — added manually or found
  automatically; feeds a Knowledge Graph (reports, found sources, your
  sources, topics, as linked nodes)
NotebookLM MCP: a separate integration tab (not covered here)
```

If your bible cites sources (e.g. `"Historical sources: https://
www.tourism.rajasthan.gov.in/..."` as seen in a real shot description),
those links belong as `ResearchSourceLink` entries, not buried in
`description` — `description` can still reference them by title.

## 13. Marketing / extra deliverables (`storyBible.extraAssets`)

```
ExtraAsset: { id, category: poster|thumbnail|social_media|promo|custom,
              name, description, imageUrl, linkedConceptIds[],
              linkedShotNumbers[], linkedScriptExcerpt, aspectRatio }
```

If your bible includes poster art, thumbnails, or social/promo images,
they belong here — linked back to reference IDs and shot numbers.
Confirmed live: the **Marketing** page (step 7 of 7) has exactly these
five tabs — Movie Poster, Thumbnail, Social Media, Promo Material,
Custom — a 1:1 match with `ExtraAssetCategory`.

Script package only, no MCP tool (fill them in the editor):
- `publishDetails` (`PublishDetails`): title options, the chosen title and
  why, description, tags, thumbnail text and prompt, and the shot the
  thumbnail is based on. The generator writes them to
  `Extras/YouTube_Metadata.md`.
- `extraDocuments[]` (`ExtraDocument`): other written extras, such as an
  Instagram caption, each with an `id`, `name` and `fileName` in `Extras/`.
  A later import of the same file replaces it.

## 14. Fields that were gaps — now closed

These three had no dedicated slot as of the earlier audit. They've now
been added as real fields on `ShotPrompt` (`src/types.ts`), exposed
through `project_upsert_shots`/`project_list_shots` (the
`ai-video-studio` MCP tools), and given UI controls in the Storyboard
and Filming shot editors:

- **Speaker Type** (narrator vs. character) → `ShotPrompt.speakerType`
  (`'narrator' | 'character'`). UI: a dropdown next to Voice Character
  in the Filming panel.
- **Key Message** (the scene's pedagogical/thematic point) →
  `ShotPrompt.keyMessage` (free text). UI: a field in the Storyboard
  "Action Description" editor, clearly marked as a planning note never
  rendered into a generation prompt.
- **Planned voiceover duration** (before the shot is on the Timeline)
  → `ShotPrompt.voiceoverDurationSeconds` (number). UI: a field next to
  Speaker Type in the Filming panel. Once the shot is placed on the
  Timeline, `TimelineClip.duration` (§12) becomes the authoritative
  value — this field is only for the planning stage before that.

The one remaining gap from the earlier list — **planned duration at
script-generation time** in general (not specific to voiceover) —
still has no field at the Storyboard stage; only the voiceover-specific
case above was added, since that's what your generator's field set
actually needed. A general planned-duration field is still a candidate
for a future extension if it turns out to matter beyond voiceover.

## 15. How to actually get data in — and the real MCP coverage map

Two paths:

1. **Manual** — through the app's own UI, phase by phase (§1–§13).
2. **Programmatic, while the app is open** — the `ai-video-studio` MCP
   server. An earlier pass found this coverage was much narrower than
   the full schema; those gaps have since been closed by extending the
   existing tools and adding 5 new ones (`project_update_creative_dna`,
   `project_upsert_research_sources`/`project_list_research_sources`,
   `project_upsert_extra_assets`/`project_list_extra_assets`,
   `project_upsert_reels`/`project_list_reels`). The table below is
   exhaustive — verified directly against
   `src/services/projectAgentTools.ts`, not inferred. The remaining "UI
   only" items are intentionally excluded (see "Deliberately not
   scripted" below), not overlooked.

### `project_update_story` — project basics (§5a)

Covers: `title`, `logline`, `script`, `plotBeats`, `productionGuidelines`,
`selectedStyle`, `targetAudience`, `productionFormat`, `projectType`,
`directorPersona`, `directorPersonaPrompt`, `styleReferences[]`,
`styleWeight`, `midjourneyParams`.

**UI only**: `directorPersonas[]`/`directorPersonaPresets[]` (saved
Persona Stacks are a UI bundling convenience, not raw data — set
`directorPersona`/`directorPersonaPrompt` directly instead), and
`categorizedMoodboard`/`moodboard` (an image pinboard, not structured
data — upload references through the Moodboard tool).

### `project_update_world` — Universe, Map & Factions (§1/§2)

Covers: `universeName`, `genre`, `tone`, `era`, `coreConflict`,
`magicSystem`, `technologyLevel`, `rules`, `history`, `factionsSummary`,
`lookNotes`, `mapLegend`, `lookStyleIds[]`, `mapRegions[]` (`name, kind,
climate, terrain, summary, notes` — position/color are visual-only, set
in the app), `factions[]` (everything, **including** `baseRegionId` —
resolved by matching an existing region's id or name), `environments[]`
(everything, **including** `linkedRegionId` — resolved the same way),
`glossary[]` (`term, meaning`).

This closes what was previously the single biggest gap: the entire
Map/Regions feature is now scriptable, and factions/environments can
link to a region by name without knowing its generated id.

### `project_upsert_reference` — Characters/Environments/Props/Products (§4/§5)

Covers: `id`, `type`, `name`, `description`, `prompt`, `tags[]`,
`consistencyNotes`, `consistencyLocks[]`, `relationships`, `lockStates`, `recognitionSignature`, `baseReferenceMode`,
`perspective`, `background`, `backstory`, `characterGoals`,
`characterArc`, `personalityNotes`, `voiceNotes`, `speechStyle`,
`gestureNotes`, `doDontRules`, `designNotes`, `baseAge`,
`elevenLabsVoiceId`, `elevenLabsModelId`, `elevenLabsOutputFormat`,
`propStatePrompt`, `brandingColorNotes`, `brandingApplicationPrompt`,
`environmentTimeOfDay`, `environmentCoverageZones[]`, `imageUrl`,
`imagePath`.

**UI only**: `ageVariants[]` and the 3D world-gen fields
(`worldProvider`, `worldPanoramaUrl`, `blockoutMeshUrl`, etc.) —
deliberately, since generating these always triggers an image/3D
render, not just a data write (see "Deliberately not scripted").

### `project_upsert_outfits` — Outfits

Covers: `name`, `description`, `prompt` — fully covered.

### `project_upsert_shots` / `project_list_shots` — Storyboard & Filming (§9/§10)

Covers: `shot`, `sceneNumber`, `sceneShotNumber`, `shotLabel`,
`sceneSlugline`, `prompt`, `description`, `characters[]`, `environment`,
`products[]`, `cameraAngle`, `shotTypePresetId`, `lightingPresetId`,
`cameraPresetId`, `lensPresetId`, `cameraYaw`, `cameraPitch`,
`motionPrompt`, `cameraMovementPreset`, `voiceoverText`,
`voiceCharacterId`, `voiceChangerEnabled`, `speakerType`,
`voiceoverDurationSeconds`, `keyMessage`, `directorPersonaOverride`,
`leaveOut`, `filmLookOverride`, `compositionPresetId`, `weatherPresetId`,
`focalLengthMm`, `apertureStop`, `focusDistanceM`, `eyelinePresetId`,
`screenSideId`, `creativeDNAOverride` (merged, not replaced), `analysisNotes[]`
(**appended**, not replaced — so an agent's notes never erase the
AI-generated continuity notes already in that array), `visualTriggers[]`,
`imageUrl`/`imagePath`, `videoUrl`/`videoPath`, `resetContinuity`.

This closes what was previously the second-biggest gap: voiceover,
every camera-movement/lens/preset field, and the per-shot Director DNA
override are now all scriptable.

**UI only**: `motionControlMode`/`Orientation`/`KeepSound` (advanced
Kling-specific motion-control settings) and `audioPolicy` (what sound the
shot may have; the shot tool accepts the call and ignores the field,
checked 2026-12-06). `outfitSelections` is settable by id as
`{ characterId: outfitId }`, and the import turns the names of a script
package into those ids.

### `project_update_creative_dna` — Director DNA (§7)

New tool. Covers: `directorMode`, `emotionalVector`, `pacingMode`,
`characterEnergy`, `cameraBehavior`, `editRhythm`, `lightingIntent`,
`notes` — the project-wide default every shot inherits unless
overridden via `project_upsert_shots.creativeDNAOverride`.

### `project_upsert_research_sources` / `project_list_research_sources` — Research & sourcing (§12f)

New tool. Covers: `url`, `title`, `tags[]`, matched by `url`. Does not
run Internal Research searches (still UI only) — just lets an agent
record known citations directly.

### `project_upsert_extra_assets` / `project_list_extra_assets` — Marketing (§13)

New tool. Covers the metadata: `category`, `name`, `linkedConceptIds[]`,
`linkedShotNumbers[]`, `linkedScriptExcerpt`, `aspectRatio`, matched by
category + name. Does **not** generate the poster/thumbnail image
itself — that still goes through the Marketing phase UI, same as
`project_upsert_reference` doesn't render a character's portrait on its
own.

### `project_list_presets` — the preset ids

New tool. Returns the id and display name of every camera, lens,
camera-movement, shot-type and lighting preset (the tables in §16), so a generator can write ids without opening the app.

### `project_import_package` — import the written files in one call

New tool. Reads a package of written files (Brief, Research, Production
Bible, Script, Shots) in the format of this document and merges it into
the open project, instead of filling each section through its own tool.

- Give it `folderPath` (reads the `.md`, `.markdown`, `.txt` and
  `.fountain` files directly in that folder), `paths` (individual
  files), or `files` (`name` + `text` inline, for agents that cannot
  hand the editor a path). The file name decides what a file is read as.
- Without `apply` it only previews: which file was read as what, counts
  of what would be created or updated, and warnings. Nothing changes.
  Call it again with `apply: true` to write.
- Existing references are matched by name and shots by number, so
  generated images survive a re-import. `replaceShots: true` drops the
  shots the package does not list; the shots it does list are merged as
  in any re-import, so they keep their pictures and clips. Chapters in
  the package update by name on a re-import and are not added again.
- A file named `6_Push_Report.md` (the generator's own report of its
  checks) is left out of an import without a warning. Any other file
  that is not a brief, research, bible, script or shots file is
  reported in `warnings` as skipped.
- Parsing is exact, not AI: anything it cannot place is reported in
  `warnings`, never guessed.

### `project_upsert_reels` / `project_list_reels` — Chapters/Batches (§11)

New tool. Covers: `name`, `sceneStart`/`sceneEnd` (written as
`SceneWallReel.sceneRange`), matched by name. Does not touch individual
`SceneWallSceneCard`s (per-scene `sceneCode`/`vfxLabel`) — those are
still assigned to a reel through the Scene Wall UI.

### Deliberately not scripted

A few things stay UI-only on purpose, not because they were missed:

- **Timeline/`TimelineClip`** (§12) — tied to actual rendered/edited
  media; there's nothing meaningful to script before footage exists.
- **`ageVariants[]` and 3D world-gen fields** — generating these always
  triggers a render, not a plain data write; scripting them belongs
  with the existing `project_generate_*` tools' pattern, not a plain
  upsert.
- **Moodboard canvas, Persona Stacks,
  `motionControlMode`/`Orientation`/`KeepSound`** — niche UI
  conveniences or advanced per-provider settings, not core bible data.

### What this means in practice

The MCP-reachable surface now covers nearly everything a generator like
yours would actually produce: project basics (including director
persona and style), the full Universe/Map/Factions/Environments/
Glossary, the bulk of a character's depth, outfits, the full storyboard
and filming field set (including voiceover and camera movement),
project-wide Director DNA, research citations, marketing metadata, and
chapters/batches. What remains UI-only is either a UI-only convenience
(Moodboard, Persona Stacks) or something that inherently requires
triggering a render (age variants, 3D world-gen, Timeline editing).

This doc is the field-by-field target. Once you share your actual bible
files, the next step is a concrete mapping table from your exact field
names to these, plus a decision on whether to automate the push via the
MCP tools or build a one-time import script.

## 16. Field formatting guidelines

Every field in this doc is free text in the app — nothing is enforced
except sluglines (`SCRIPT_FORMAT_RULES.md`). These are *conventions*,
not validation rules, drawn from how fields are actually written in a
real running project plus the app's own field placeholders. This
section goes field-by-field through every section above — §1–§13 plus
§5a and the lettered §12 sub-sections (§12, §12a, §12c, §12f) — so your
generator's output is fully specified, the same way a slugline is, not
just the handful of flagship fields.

### §5a — Project basics

- **title** — 3–10 words. First word and proper nouns capitalized; no
  ALL CAPS. Colon or em dash separates a subtitle, not a hyphen.
  `✅ "Maharana Pratap: Unbowed — Pipeline QA"` `❌ "MAHARANA PRATAP UNBOWED"`
- **logline** — 1–2 sentences, present tense, names the protagonist/
  force and the central tension directly. No "In a world where..."
  `✅ "As winter's grip loosens, Surya Dev begins his journey north —
  and across India, families fly kites to greet the returning light."`
- **directorPersona** — either `None` (style carried by `selectedStyle`
  + `lookNotes` instead) or the exact label of a saved/imported persona
  — never free text here, it's a selection.
- **selectedStyle** — 1 short sentence to 1 short paragraph, semicolon-
  separated clauses: medium/era, aspect+resolution, performance style,
  palette, lighting. `✅ "English historical epic; photorealistic 16:9
  cinema; 1080p; restrained performances; warm sandstone, indigo and
  forest green; natural light; sixteenth-century Mewar; no modern..."`
- **moodboard entries** — label is optional 2–4 words identifying the
  reference's purpose (`"Costume reference"`, not left blank).

### §1 — Universe

- **universeName** — 2–6 words, Title Case, em dash for a subtitle.
  `✅ "Sanatan Cosmos — The Solar Cycle"`
- **genre** — 2–5 words, matching the app's chip style; free text
  beyond presets is fine. `✅ "Historical drama"` `❌ "kind of an epic I guess"`
- **tone** — 2–6 comma-separated adjectives, no sentences.
  `✅ "Epic, restrained, humane, resilient"`
- **era** — a period name plus a concrete date/century range in
  parentheses or after a comma. `✅ "Sixteenth-century Mewar, 1572–1590s"`
- **technologyLevel** — 1 short noun phrase naming the tech tier, may
  list 2–3 representative items. `✅ "Pre-industrial: horses, bows,
  steel weapons, stone"`
- **coreConflict** — one paragraph, 2–4 sentences, states the opposing
  forces and the stakes; no scene-level detail or dialogue.
- **magicSystem** — 1 short paragraph: costs, limits, taboos, in that
  order. For non-magic projects, state the governing non-magical
  principle instead (e.g. cosmic/ritual order) — don't leave blank if
  something plays that role; omit entirely only if nothing does.
- **rules** — bullet-style sentences or a short paragraph on social
  rules, taboos, travel limits — concrete and checkable, not vibes.
- **history** — 1–2 paragraphs: key wars, cataclysms, dynasties/eras in
  chronological order. No character-level backstory here (that's §4).
- **mapLegend** — 1 short paragraph: how travel/connectivity on the
  map works, plus any disclaimers (schematic vs. geographic accuracy).
- **factionsSummary** — 1 sentence per faction max, or omit if only one
  faction (the faction's own fields in §2 already carry the detail).
- **lookStyleIds** — selection only (pick from the 4-slot style-
  reference grid), not free text.
- **lookNotes** — same clause style as `selectedStyle` above: palette,
  light quality, period/material details, explicit exclusions.
- **glossary term** — `term`: 1–3 words, Capitalized, no definite
  article (`"Maharana"`, not `"The Maharana"`). `meaning`: one sentence,
  ≤25 words, states what it is and why it matters in-world.

### §2 — Map & Factions

- **region name** — 1–3 words, proper noun. `✅ "Mewar"`
- **region kind** — must be one of the fixed enum values: `continent |
  kingdom | city | wildlands | landmark | sea | route`.
- **region climate / terrain** — short noun phrases, not sentences.
  `✅ "Semi-arid; seasonal water"` `❌ "The region has a semi-arid
  climate with seasonal water."`
- **region "why it matters"** — 1 sentence on narrative stakes, not
  physical description (that's terrain).
- **region "controlled by"** — must reference an existing faction name
  exactly, or `Contested` / `Unclaimed` if none.
- **faction name** — 2–4 words, usually `[Adjective/Place] + [Noun]`.
  `✅ "Mewar resistance"` `❌ "The People Who Resist Mewar's Enemies"`
- **faction archetype / influence** — short noun phrases, 3–8 words
  each.
- **faction leader** — a name only, matching a character reference's
  name exactly if that character exists.
- **faction base region** — must reference an existing region name
  exactly, or `None` if the faction has no fixed home region.
- **faction agenda** — 1 sentence, present tense, states what they want
  *right now* (not their whole history).
- **faction beliefs / allies / rivals** — comma-separated short phrases
  or one short sentence each; name other factions/groups by their
  exact `name`, not a paraphrase.
- **faction visual identity** (stored as `notes`) — comma-separated:
  colors, materials, no invented modern insignia unless the project
  calls for it. `✅ "Saffron, indigo, practical mail; no invented
  modern insignia."`

### §3 — Places / Environments

- **worldbuilding.environments.name** — 2–5 words, specific not
  generic. `✅ "Gogunda stone hall"` `❌ "A palace"`
- **containerType** — one of the fixed enum: `region | city | dungeon |
  settlement | frontier | sanctuary`.
- **biome / mood / purpose ("used for")** — short noun phrases, 2–6
  words each, not sentences. `✅ mood: "Austere, intimate, ceremonial"`
- **"what it feels like" (description)** — 1 sentence, sensory, present
  tense. `✅ "Daylight enters open doors; quiet footfalls, cloth and stone."`
- **hazards / resources** — comma-separated short items, or `"None"` /
  a one-line qualifier (`"Political uncertainty; no fantasy hazards"`)
  rather than leaving blank.
- **set design notes** — comma-separated continuity constraints: period,
  materials to preserve, lighting direction, entrances.
- **reference environment name/description/prompt** — same rules as
  §9's `prompt` field below (clause list, not sentences).
- **environmentTimeOfDay** — one of: `auto | day | night | sunset |
  sunrise`.

### §4 — Characters

- **name** — the name as spoken/known in-story; no repeated honorific
  if role already implies it.
- **description** — one sentence: role + age + 1–2 defining physical
  traits. `✅ "Central character: weathered Rajput ruler in his
  thirties, medium-brown skin, strong brows, dark eyes, swept moustache."`
- **backstory** — 1–2 sentences on who they are/were and why the story
  dramatizes them; flag invented vs. historical if relevant.
- **characterGoals** — 1 sentence, present tense, concrete and
  actionable, not a theme. `✅ "Protect people and preserve Mewar
  autonomy without making civilians bear avoidable harm."`
- **characterArc** — 1 sentence, `from X to Y` shape.
  `✅ "Moves from the burden of kingship through loss toward practical
  reconstruction."`
- **personalityNotes** — 2–5 comma-separated traits, no sentences.
  `✅ "Restrained, responsible, compassionate under pressure."`
- **voiceNotes** — register + accent/cadence + 1 pronunciation note if
  relevant. `✅ "Natural adult male English voice; measured cadence;
  respectful pronunciation of Mewar names."`
- **speechStyle** — 2–4 comma-separated descriptors (pace, formality,
  language). `✅ "Warm, storytelling, gentle pacing, Hindi."`
- **gestureNotes / doDontRules** — short imperative bullets or a single
  comma-separated line; `doDontRules` always phrased as do/don't pairs.
- **designNotes / consistencyNotes** — comma-separated: costume colors,
  materials, what must stay identical across shots.
  `✅ "Muted saffron turban, indigo cloth, practical steel and mail.
  Maintain face and silhouette."`
- **outfits[].name** — 2–5 words naming the outfit, not a description
  (`"Pratap's Practical Rajput Armor"`); the prompt field carries detail.
- **baseAge / ageVariants** — integers only; one base age, variants as
  age labels matching the app's own presets (Child, Teen, Young adult,
  Adult, Senior) unless a custom age is needed.
- **elevenLabsVoiceId / ModelId / OutputFormat** — exact IDs from the
  provider, never invented placeholders — leave blank until fetched via
  "Fetch Voices" rather than guessing a string.
- **characterPerspective / characterBackground** — selection from the
  fixed enum values only (§4 code block), not free text.
- **tags[]** — short lowercase keywords, no spaces (`protagonist`,
  `deity`, `narrator`), for filtering, not description.

### §5 — Props & Products

- **name** — 2–5 words, specific. `✅ "Chetak's bridle"` `❌ "A horse thing"`
- **description / prompt** — same clause-list style as §9's prompt.
- **propStatePrompt** — comma-separated condition descriptors: age/
  wear, color, position/action. `✅ "New, vibrant kite, red and yellow
  paper, taut string, mid-flight against blue sky."`
- **brandingColorNotes** — exact color names/hexes + where they apply.
- **brandingApplicationPrompt** — clause list, same style as any other
  image prompt, describing how the brand mark sits on the object.
- **prompt** (a prop or product) — the object only, 12 to 30 words: what
  it is, material, colour, size or shape, and one or two details that
  identify it. `✅ "small bright brass handbell, wooden handle, slightly
  worn"`. Leave out the project's style line (the app adds the look),
  words about people ("family", "held", "worn by"), places and scenes
  ("in the tower"), words about text ("title", "reads", "logo"), "no ..."
  rules and what happens to the object in the story. An app test drew
  families, birds and made-up titles around a bell, a nest and a handbell
  when the prompt ended with the style line or named a place.
- **leaveOut** — optional. Things, not rules: `chains, a bird`, never
  `no chains`.

### §6 — Project-wide branding/look

- **styleWeight** — integer 0–1000 only.
- **Film look (optional, read by the app; the generator writes it when the brief asks for one).**
  Keys of the project-wide look, no new numbered section. They may sit in the
  same fenced block as `styleWeight`, or in their own block right after it: the
  generator writes `### 9a. Film look (optional)` (its own numbering calls the
  project-wide look section 9; this document's §6 is the same part, so "6a") with
  a fenced block of the seven keys, and only when the brief asks for a film look.
  The importer reads every fenced block of the section; a filled key of the later
  block wins, a blank one keeps the earlier value. Keys: `filmLook` (the primary complete
  look, an id like `amber` or the name shown in the editor), `filmLookSecondary`,
  `filmLookSecondaryShare` (10–50, the percent the secondary takes of the
  blend; needs a secondary), `filmLookLayers` (palettes, atmospheres, film,
  tonal and optical looks, separated by `;`), `filmLookIntensity` (0–100,
  50 is balanced), `filmLookLocked` (`yes`/`no`) and `filmLookSceneAdapt`
  (`yes`/`no`: one extra sentence for each shot's kind of scene, read from its
  scene heading, lighting preset or prompt words). A name the app does not
  know is reported and left out, never guessed. A film look the project
  already has locked is not replaced by a file. The generator's checker (and the
  app's copy of it) reports the same findings as warnings before the import, worded as
  the importer words them. On a shot the optional key `filmLookOverride`
  (`off | flashback` or `strength 90 | night`; blank follows the project) is read the same way.
  `✅ filmLook: Amber` `✅ filmLookLayers: Mist; Light Leak`
- **midjourneyParams** — a literal flag string, space-separated, no
  prose. `✅ "--v 8.2 --style raw --stylize 250"`
- **productionFormat** — must match an existing template id/name
  exactly, not a description of one.

### §7 — Director / Creative DNA

- **directorMode / emotionalVector / pacingMode / characterEnergy /
  cameraBehavior / editRhythm / lightingIntent** — each must be one of
  the fixed enum values in §7's code block. Never free text in these
  seven fields — if nothing fits, pick the closest and put the nuance
  in `notes`.
- **notes** — 1–3 short imperative sentences, scene-type-specific
  exceptions to the default profile. `✅ "Treat deity shots with
  reverence — slow push-ins, no rapid cuts."`
- **creativeDNASceneOverrides** — only include the fields that actually
  change for that scene; omit the rest rather than repeating the
  project default.

### §9 — Storyboard shots

- **Title** (the per-scene/shot title your generator produces) — not a
  separate app field; fold it into the start of `description` or use it
  as the `shotLabel`'s human-readable companion. Same capitalization
  rule as a Project Title (§5a) but shorter: 2–6 words.
- **shotLabel** — `S{scene}-{shot}` zero-padded, e.g. `S01-01`.
- **prompt** (image-gen) — comma-separated clause list, not full
  sentences. Order: shot type → subject → setting → lighting/style
  tags. ≤40 words. `✅ "wide establishing shot, Indian village rooftop
  at dawn, families flying kites, golden morning light, warm saffron
  tones"`
- **description** — the dense multi-line block pattern (see the
  example after §8): location, scene budget, ACTION line, AUDIO line,
  target format, STATUS, continuity notes — not a one-line caption.
- **A card line** in `description` for a title, chapter or end card:
  `CARD: title | "The words" | drawn: video`. The kind is `title`,
  `chapter` or `end`; the words are in quotes. `drawn: video` means the
  picture has the words (keep them in the prompt); `drawn: app` means
  the app draws them over a plain picture (**Place text cards**) and the
  prompt must not contain them. The importer reads `drawn:` into
  `textCardMode` (`app` or `model`).
  With `drawn: video` the video model draws the lettering, and cards of the
  same film can come out in different typefaces (a serif on one chapter
  card, a plain sans on the next; seen in a 38-shot test). When one
  typeface matters across all the cards, write `drawn: app`.
- **leaveOut** — optional (APP-248). What the picture of this shot must not
  show, written as things, not rules: `text, a logo, a second person` (a
  leading "no" or "without" is dropped). The app adds it to the end of the
  shot's picture prompt as `Do not include: text, a logo, a second
  person.`, the same way as a prop's `leaveOut` (§5). Never write a
  "no ..." rule inside `prompt`: the image model draws what it is told about,
  even in a rule. A package line `leaveOut:` in the shot block fills it;
  title, chapter and end cards do not carry one.
- **musicCue / sfxCue / plannedTransition** — notes, not tracks. In a
  package, the shot lines `Sound — Music cue` and `Sound — SFX / ambience`
  fill `musicCue` and `sfxCue`; `transitionOut.type` (for example
  `CROSS_FADE`) with `transitionOut.duration`, or a "Planned transition
  out" line, fills `plannedTransition`. The Filming page counts them and
  offers "Build soundtrack from cues" and "Apply planned transitions".
- **STATUS** — a line `STATUS: Planned, unrendered.` in a shot's
  description is dropped on import (the app tracks the real status);
  other `STATUS:` lines are kept.
- **characters[] / products[]** — reference IDs only (§4/§5's
  `PREFIX-NAME` convention), never character/prop names spelled out.
- **environment** — a single reference ID, never a free-text location
  name.
- **cameraAngle** — a short cinematography term (`"wide establishing"`,
  `"ECU"`, `"OTS"`), not a sentence.
- **voiceoverText** — exact spoken words only; no stage directions
  inline (those go in `description`). Mark language if multilingual,
  e.g. a `[HI]`/`[EN]` note since the field itself carries no tag.
- **voiceCharacterId** — must match an existing character reference's
  id exactly.
- **speakerType** — exactly `narrator` or `character`, lowercase, no
  other values. If the speaker isn't on screen, it's `narrator`
  regardless of whether they're a named character elsewhere.
- **voiceoverDurationSeconds** — a plain number of seconds (e.g. `7.5`),
  not a timecode string. This is a *planned* value; once the shot is on
  the Timeline, `TimelineClip.duration` (§12) is authoritative and this
  field stops being read.
- **keyMessage** — one sentence, states the scene's point for a human
  reader planning the edit — never written as a prompt instruction and
  never sent to any generation model.
- **analysisNotes[]** — one short finding per entry, not a paragraph.
- **Voice Direction** (a performance note alongside Voiceover) — 2–4
  comma-separated descriptors, same style as a character's
  `speechStyle` (§4) — write it inline next to the voiceover text or as
  a one-off override of the character's `voiceNotes`, not as a separate
  app field.

### §10 — Filming (motion & camera)

- **motionPrompt** — imperative, present tense, one camera move per
  sentence, ≤2 sentences. `✅ "Camera slowly pushes in over the
  rooftops as kites rise into frame."` `❌ "there should be some kind
  of movement maybe zooming"`
- **cameraMovementPreset** — a preset from the table below, written as
  its id (`dolly-in`) or as the name shown in the editor (`Dolly In`);
  the app stores the id. Leave it unset to rely on `motionPrompt`
  alone — don't invent a preset.
- **cameraPresetId / lensPresetId** — a preset from the tables below, as
  its id (`arri-alexa35`, `24mm`) or its name (`ARRI Alexa 35`,
  `24mm Wide`), not descriptive text (`"a wide lens"`).
- A value that matches no preset is kept as written, but the editor
  then shows its default (Auto / No Movement). The import preview and
  `project_upsert_shots` report every such value under `warnings`.
  `project_list_presets` returns these tables to an agent.

Camera movement (`cameraMovementPreset`):

| id | Name in the editor |
|---|---|
| `none` | No Movement |
| `zoom-in` | Zoom In |
| `zoom-out` | Zoom Out |
| `pan-left` | Pan Left |
| `pan-right` | Pan Right |
| `pan-up` | Pan Up |
| `pan-down` | Pan Down |
| `tilt-up` | Tilt Up |
| `tilt-down` | Tilt Down |
| `dolly-in` | Dolly In |
| `dolly-out` | Dolly Out |
| `truck-left` | Truck Left |
| `truck-right` | Truck Right |
| `orbit` | Orbit |
| `handheld` | Handheld |
| `camera-shake` | Camera Shake |
| `crash-zoom` | Crash Zoom |
| `snap-zoom` | Snap Zoom |
| `whip-zoom` | Whip Zoom |
| `pull-back-reveal` | Pull Back Reveal |
| `whip-pan` | Whip Pan |
| `pan-reveal` | Pan Reveal |
| `tilt-reveal` | Tilt Reveal |
| `arc-left` | Arc Left |
| `arc-right` | Arc Right |
| `orbit-reveal` | Orbit Reveal |
| `orbit-clockwise` | Orbit Clockwise |
| `orbit-counter-clockwise` | Orbit Counter-Clockwise |
| `orbit-quarter` | Orbit Quarter Circle |
| `orbit-half` | Orbit Half Circle |
| `spiral-up` | Spiral Up |
| `spiral-in` | Spiral In |
| `parallax` | Parallax |
| `crane-up` | Crane Up |
| `crane-down` | Crane Down |
| `jib-up` | Jib Up |
| `jib-down` | Jib Down |
| `pedestal-up` | Pedestal Up |
| `pedestal-down` | Pedestal Down |
| `aerial-rise` | Aerial Rise |
| `aerial-descent` | Aerial Descent |
| `drone-top-down` | Drone Top-Down Tracking |
| `drone-flyover` | Drone Flyover |
| `low-angle-rise` | Low-Angle Rise |
| `fpv-drone` | FPV Drone |
| `fpv-dive` | FPV Dive |
| `fpv-gap-pass` | FPV Gap Pass |
| `fpv-close-pass` | FPV Close Pass |
| `shoulder-follow` | Shoulder Follow |
| `snorricam` | Snorricam |
| `side-tracking` | Side Tracking |
| `backward-tracking` | Backward Tracking |
| `forward-tracking` | Forward Tracking |
| `lead-shot` | Lead Shot |
| `follow-shot` | Follow Shot |
| `tracking-360` | 360 Tracking |
| `slow-motion` | Slow Motion |
| `speed-ramp` | Speed Ramp |
| `time-lapse` | Time-lapse |
| `hyperlapse` | Hyperlapse |
| `bullet-time` | Bullet Time |
| `pov-hands` | POV Hands in Frame |
| `pov-walking` | POV Walking |
| `pov-driving` | POV Driving |
| `pov-visor` | POV Through a Visor |
| `pov-swimming` | POV Swimming |
| `pov-handlebars` | POV Over the Handlebars |
| `pov-peephole` | POV Peephole |
| `pov-binoculars` | POV Binoculars |
| `pov-night-vision` | Night-Vision Look |
| `pov-thermal` | Thermal Look |
| `pov-bodycam` | Bodycam |
| `pov-dashcam` | Dashcam |

Camera (`cameraPresetId`):

| id | Name in the editor |
|---|---|
| `auto` | Auto (No Camera Hint) |
| `arri-alexa35` | ARRI Alexa 35 |
| `red-vraptor` | RED V-Raptor 8K |
| `sony-venice2` | Sony Venice 2 |
| `blackmagic-6k` | Blackmagic 6K |
| `film-35mm` | 35mm Film |
| `film-16mm` | 16mm Film |
| `imax-70mm` | IMAX 70mm |
| `iphone-15` | iPhone 15 Pro |

Lens (`lensPresetId`):

| id | Name in the editor |
|---|---|
| `auto` | Auto (No Lens Hint) |
| `14mm` | 14mm Ultra Wide |
| `20mm` | 20mm Wide |
| `24mm` | 24mm Wide |
| `28mm` | 28mm Wide |
| `35mm` | 35mm |
| `40mm` | 40mm |
| `50mm` | 50mm |
| `65mm` | 65mm |
| `70mm` | 70mm |
| `85mm` | 85mm Portrait |
| `macro-100` | 100mm Macro |
| `135mm` | 135mm Telephoto |
| `200mm` | 200mm Telephoto |
| `anamorphic-40` | 40mm Anamorphic 2x |
| `tilt-shift-45` | 45mm Tilt-Shift |
| `probe-24` | 24mm Probe Macro |
| `vintage-58` | 58mm Vintage |
| `fisheye-8` | 8mm Fisheye |

Shot type (`shotTypePresetId`, id only):

| id | Name in the editor |
|---|---|
| `closeup` | Close Up |
| `extreme_closeup` | Macro / Extreme Close Up |
| `medium` | Medium Shot |
| `full_body` | Full Body |
| `ots` | Over The Shoulder |
| `wide` | Wide Shot |
| `extreme_wide` | Extreme Wide |
| `low_angle` | Low Angle |
| `overhead` | Overhead |
| `b_roll` | Detail / B-Roll |
| `cowboy` | Cowboy Shot |
| `pov` | Point of View |
| `dutch` | Dutch Angle |
| `high_angle` | High Angle |
| `worms_eye` | Worm's Eye View |
| `rack_focus` | Rack Focus |
| `dolly_zoom` | Dolly Zoom |
| `tracking` | Tracking Shot |
| `panning` | Panning Shot |
| `tilt` | Tilt Shot |
| `establishing` | Establishing Shot |
| `medium_closeup` | Medium Close-Up |
| `big_closeup` | Big Close-Up |
| `medium_long` | Medium Long Shot |
| `two_shot` | Two-Shot |
| `group` | Group Shot |
| `profile` | Profile Shot |
| `insert` | Insert Shot |
| `reaction` | Reaction Shot |
| `environmental_portrait` | Environmental Portrait |
| `frame_within_frame` | Frame Within Frame |
| `dirty_single` | Dirty Single |
| `knee_level` | Knee-Level Camera |
| `waist_level` | Waist-Level Camera |

Lighting (`lightingPresetId`, id only):

| id | Name in the editor |
|---|---|
| `golden` | Golden Hour |
| `studio` | Studio |
| `cinematic` | Cinematic Warm |
| `neon` | Neon / Cyberpunk |
| `dramatic` | Dramatic / Low Key |
| `fantasy` | Fantasy / Ethereal |
| `natural` | Natural / Window |
| `rembrandt` | Rembrandt |
| `split` | Split Lighting |
| `butterfly` | Butterfly |
| `rim` | Rim Lighting |
| `silhouette` | Silhouette |
| `practical` | Practical |
| `volumetric` | Volumetric |
| `biolum` | Bioluminescence |
| `candle` | Candlelight |
| `hard` | Hard Light |
| `blue_hour` | Blue Hour |
| `chiaroscuro` | Chiaroscuro |
| `soft_mist` | Soft Mist |
| `even_daylight` | Even Daylight |
| `overcast` | Overcast Light |
| `sunrise` | Sunrise / Dawn |
| `sunset` | Sunset / Dusk |
| `moonlight` | Moonlight |
| `tungsten` | Tungsten Light |
| `fluorescent` | Fluorescent Light |
| `spotlight` | Spotlight |
| `high_key` | High-Key Lighting |
| `firelight` | Firelight |
| `color_gel` | Colored Gel Lighting |
| `loop` | Loop Lighting |
| `top` | Top Lighting |
| `underlight` | Underlighting |
| `bounce` | Bounce Lighting |
| `diffused` | Diffused Light |
| `direct_flash` | Direct Flash |
| `strobe` | Strobe Lighting |
| `laser` | Laser Lighting |

- **cameraYaw / cameraPitch** — numeric degrees only.

### §11 — Chapters / batches

- **reel name** — fixed pattern: `"Batch NN — Scenes X-Y"`.
- **sceneCode** — `PREFIX_SCENE_SHOT`, e.g. `CAF_101_0010` (project
  prefix, scene 101, shot 0010) — zero-padded, consistent width across
  the whole project.
- **vfxLabel** — a short tag only when the scene needs one (`"VFX:
  compositing"`), omitted otherwise — don't fill it with unrelated notes.

### §12 — Timeline / TimelineClip

- **transitionOut.type** — must be one of the fixed `TransitionType`
  enum values (§12's code block); don't invent new transition names.
- **transitionOut.duration / start / end / duration** — numeric seconds
  only.

### §12a — Scene Map (blocking)

- **set element labels** — use the app's own element names (Wall,
  Door, Table, …) rather than inventing new categories unless using a
  custom object.
- **scene duration** — numeric seconds matching the shot's planned
  length.

### §12c — Sound

- **music mood prompt** — comma-separated, in this exact order: style,
  tempo, mood, instruments — matching the field's own placeholder.
  `✅ "Warm Indian folk strings and flute, slow tempo, joyful and
  reverent, sitar and bansuri, sunrise feeling"`
- **voice "what should the voice say"** — exact spoken text, same rule
  as §9's `voiceoverText`.
- **duration** (music cue) — numeric seconds only.
- **Audio** (SFX/ambience) — a comma-separated clause list naming each
  sound element and when it happens, same style as a `prompt` field —
  not a sentence. `✅ "Wind, distant kite-string hum, no dialogue
  overlap"` `❌ "there's some wind and stuff in the background"`

### §12f — Research & sourcing

- **url** — a real, resolvable URL, not a placeholder or a guessed
  domain.
- **title** — 3–10 words, the source's own title or a short description
  of it, not the URL repeated.
- **tags[]** — short lowercase keywords (`history`, `costume`,
  `festival-accuracy`), for filtering by what the source supports, not
  a description of the source itself.

### §13 — Marketing / extra assets

- **category** — must be one of the fixed enum: `poster | thumbnail |
  social_media | promo | custom`.
- **name** — 3–8 words describing the specific deliverable, not the
  project title repeated. `✅ "Makar Sankranti — thumbnail v1"`
- **linkedConceptIds / linkedShotNumbers** — exact reference IDs / shot
  numbers only, never names or descriptions.
- **linkedScriptExcerpt** — a verbatim quote from the script, not a
  paraphrase.
- **aspectRatio** — a ratio string matching the project's format
  (`"9:16"`, `"16:9"`), not a description.

## 17. Worked example — one full scene, every layer filled in

Same domain as your script sample (Makar Sankranti), so this is a
direct template rather than an abstract one. Not every layer applies to
every project — devotional/educational content usually skips Map &
Factions entirely, which is normal, not a gap.

**Project basics** (Script page, Story Bible panel)
```
title: Makar Sankranti — The Sun's Northward Journey (Batch 01)
logline: As winter's grip loosens, Surya Dev begins his journey north —
  and across India, families fly kites to greet the returning light.
directorPersona: None (style carried by Visual Style + lookNotes instead)
selectedStyle: Warm Festival Miniature
```

**World / Universe** (`storyBible.worldbuilding`)
```
universeName: Sanatan Cosmos — The Solar Cycle
genre: Devotional / Educational Mythology
tone: Reverent, warm, wonder-filled
era: Vedic — timeless, cyclical cosmic time, not a fixed historical date
coreConflict: The yearly turn from Dakshinayana (sun's southward,
  introspective half) to Uttarayan (sun's northward, auspicious half) —
  darkness yielding to light
magicSystem: Rta (cosmic order) — the sun's path governs dharma,
  rituals, and seasonal blessings
rules: Rituals, charity (daan), and bathing (snan) are most potent
  during the Uttarayan transition window
history: [1-2 paragraphs on Makar Sankranti's origin — from your bible]
lookStyleIds: [traditional-indian-miniature, warm-golden-hour]
lookNotes: Warm gold/saffron palette, soft volumetric sunlight,
  Rajasthani/Pahari miniature painting influence, kites and ritual
  fire as recurring motifs
```

**Map & Factions** — skipped for this project (no in-universe geography
or political factions; purely devotional/explainer content).

**Places / Environments** (two layers, §3)
```
worldbuilding.environments[]:
  name: Village Rooftops at Dawn
  containerType: settlement
  biome: North Indian plains, winter
  mood: festive, communal, golden
  purpose: Where families gather to fly kites marking Uttarayan
  description: Terracotta rooftops crowded with families, kites
    rising as the sun breaks the horizon

references[] (type: environment):
  id: ENV-ROOFTOP-DAWN
  name: Village Rooftop — Dawn
  description: Terracotta rooftop, families flying colorful kites
    against a pale winter sky
  prompt: "wide shot, Indian village rooftop at dawn, families flying
    kites, golden morning light, warm saffron tones, traditional
    miniature painting style"
  environmentTimeOfDay: sunrise
```

**Characters** (`references[]`, `type: character`)
```
id: DV-SURYA
name: Surya Dev
description: The Sun God, personification of the sun's northward journey
backstory: [from your deity bible]
personalityNotes: radiant, benevolent, paternal
voiceNotes: deep, resonant, warm
prompt: "Surya Dev, golden-skinned deity, seven-horse chariot, crown
  of solar rays, traditional Indian iconography"

id: CH-DADI
name: Dadi (Grandmother) — narrator figure
description: Elderly woman explaining the festival's meaning to her
  grandchildren
speechStyle: warm, storytelling, gentle pacing, Hindi
elevenLabsVoiceId: [voice profile ID — this is where your "Voice
  Profile" field lives]
```

**Props** (`references[]`, `type: prop`)
```
id: PROP-KITE
name: Patang (Kite)
description: Colorful diamond kite, symbol of reaching toward the sun
propStatePrompt: "new, vibrant kite, red and yellow paper, taut
  string, mid-flight against blue sky"
```

**Branding / project-wide look** (`storyBible` top level)
```
selectedStyle: Warm Festival Miniature
styleReferences: [moodboard refs — Rajasthani miniature art, golden
  hour photography]
styleWeight: 650
midjourneyParams: "--v 8.2 --style raw --stylize 250"
productionFormat: vertical-short (9:16 explainer template)
```

**Director / camera style** (`creativeDNA`)
```
directorMode: documentary
emotionalVector: tender
pacingMode: measured
cameraBehavior: gliding
editRhythm: motivated
lightingIntent: golden
notes: Treat deity shots with reverence — slow push-ins, no rapid
  cuts. Treat kite/festival shots with light handheld energy.
```

**Chapter / batch** (`SceneWallReel`)
```
name: Batch 01 — Scenes 1-25
sceneRange: { start: 1, end: 25 }
sceneCode (per scene): CAF_101_0010
```

**Script** — plain text, slugline-based (unchanged, see
`SCRIPT_FORMAT_RULES.md`):
```
INT./EXT. VILLAGE ROOFTOP - DAWN

Families gather on terracotta rooftops. Kites rise one by one
against a pale winter sky as the sun breaks the horizon.

DADI (V.O.)
(warm, storytelling)
Jab Surya Dev apni yatra uttar ki disha mein shuru karte hain...
```

**Storyboard shot** (`ShotPrompt`) for that scene
```
shot: 1
sceneNumber: 1
description: Wide shot of village rooftops at dawn, families flying
  kites, golden light
environment: ENV-ROOFTOP-DAWN
characters: []
prompt: "wide establishing shot, Indian village rooftop at dawn,
  families flying kites, golden morning light, warm saffron tones"
cameraAngle: wide establishing
voiceoverText: "Jab Surya Dev apni yatra uttar ki disha mein shuru
  karte hain..."
voiceCharacterId: CH-DADI
speakerType: narrator
voiceoverDurationSeconds: 7.5
keyMessage: Uttarayan marks the sun's return and the start of
  auspicious rituals
creativeDNAOverride: { lightingIntent: golden }
filmLookOverride: off | flashback: no film look for this shot
```

**Filming / motion** (same `ShotPrompt`)
```
motionPrompt: Camera slowly pushes in over the rooftops as kites rise
  into frame, gentle parallax, soft morning haze
cameraMovementPreset: dolly-in
cameraPresetId / lensPresetId: arri-alexa35 / 24mm
```

**Scene Map — blocking** (optional; skip for simple wide establishing
shots like this one, use it for shots with multiple people/cameras to
coordinate)
```
Floor plan: rooftop edge, two charpais (cots), a water pot prop
Characters placed: 3-4 family figures, spread across the rooftop
Camera: placed at rooftop-edge, keyed to push in over 8s (matches
  motionPrompt above)
```

**Set Design** — skipped for this scene (plain outdoor rooftop; no
3D previs needed. Would be used for a recurring interior set, e.g. a
palace hall shot from many angles across scenes).

**Sound — Music** (Sound tool, Music tab)
```
prompt (Style, Tempo, Mood, Instruments): "Warm Indian folk strings
  and flute, slow tempo, joyful and reverent, sitar and bansuri,
  sunrise feeling"
duration: 20s
```
This is where "Background Music Mood" from your script actually gets
used — as the generation prompt for this cue, not stored on the shot.

**Avatar** — not used for this scene (Dadi is a voiced narrator via
`voiceCharacterId`, not an on-screen AI presenter. Would apply if you
wanted an on-camera host introducing the festival directly to camera).

**Review** — no bible data here; once Shot 1 is rendered, Continuity
Review checks it against the ENV-ROOFTOP-DAWN concept art and
moodboard automatically.

**Extra asset** (`ExtraAsset`, optional)
```
category: thumbnail
name: Makar Sankranti — The Sun's Northward Journey
linkedConceptIds: [DV-SURYA, ENV-ROOFTOP-DAWN]
linkedShotNumbers: [1]
```

That's one scene end-to-end, across every layer. Scale this pattern
across your 25 scenes per batch and it's a complete, structured bible —
ready either to type into the app's panels directly, or to push in
programmatically via the `ai-video-studio` MCP tools (§15) once you
confirm the field mapping against your real files.

## 18. Appendix — Microdrama Studio (a separate pipeline)

Found live in the left sidebar as its own tool, **not** part of the
7-step Project pipeline above. It's a complete alternate production
system for mobile-first 9:16 short-form drama (the Chinese "爆点" /
explosive-beat short-drama format), with its own vocabulary:

```
Screenplay (爆点): a fixed 90-second beat structure —
  Phase 1 "The Hook" (0-15s): immediate high crisis/betrayal
  Phase 2 "The Escalation" (15-60s): mini-conflicts + a 40s climax reversal
  Phase 3 "The Freeze" (60-90s): abrupt cliffhanger — one of 5 fixed
    types: DECISION FREEZE, IDENTITY FREEZE, THREAT FREEZE,
    BREAK FREEZE, POWER SHIFT (no resolution allowed)
  Genre presets: e.g. "Billionaire Drama", "Intense Enemies"
  A pacing checklist enforces: Peak-Conflict Hook, 40s Dopamine
    Jolt/Reversal, Cliffhanger Freeze (no closure)

Video Prompt Formula: engine-specific prompt builder for 9:16 —
  subgenre/visual-aesthetic preset (e.g. "Billionaire Romance"),
  target engine (Kling 2.6 for emotion/close-ups, Veo 3 for camera
  moves/landscapes, SeaDance for intimacy/skin), character archetype
  presets with built-in emotional triggers, character age, cinematic
  environment presets, "iPhone Pro Portrait Lens Crop" (48mm 2.0x —
  flattering mobile-sensor framing), lead character name/subject,
  shot action/narrative description, visual style spec (palette +
  lighting)

Mobile EQ & Audio: a full mastering console tuned for phone speakers —
  80Hz high-pass filter, dialogue/vocal-intimacy/high-shelf boosts
  (dB), target loudness (LUFS), and a "Cliffhanger Audio Design"
  chord-type picker (e.g. unresolved suspended chords) for freeze beats
```

**Does this apply to your content?** Your generator's 8-second-scene
granularity is structurally similar to this pipeline's beat-driven
style, but the genre presets (billionaire/werewolf romance, forced
cliffhangers) are built for commercial short-drama, not devotional/
educational content like Makar Sankranti. The **Hook/Escalation/
Freeze timing discipline** and the **portrait-lens/mobile-EQ
techniques** are reusable for any 9:16 vertical project regardless of
genre; the **genre archetype presets and forced-cliffhanger structure**
are not a fit for explainer/devotional content and should be skipped.
If you ever produce commercial vertical drama separately, this is the
pipeline for it — but for your current script format, stay on the main
7-step pipeline (§1–§13).
