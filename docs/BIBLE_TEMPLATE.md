<!-- guide: writers | title: Bible template | order: 3 | summary: The empty bible to fill in: universe, characters, places, props. -->

# Production Bible Template (fill once per project)

This is built from **the app's own schema** — the real fields on
`StoryBible`, `WorldbuildingState`, `ReferenceItem`, `CreativeDNAProfile`,
`SceneWallReel` and `ExtraAsset` in `src/types.ts` /
`src/data/worldbuildingTypes.ts` — not generic paraphrased labels. Every
field below shows its exact name in backticks next to the human label.

Fill this out **once**, before scene work starts. For per-scene data,
use `SCENE_TEMPLATE.md` instead — don't repeat anything from this file
per scene.

**Every section now states, up front:**
- **Where**: the exact screen/panel/tab to fill it in by hand.
- **Fill via**: whether an AI agent can set it through the
  `ai-video-studio` MCP tools, and which one — or "UI only" if there is
  no MCP path at all right now. This is verified against
  `src/services/projectAgentTools.ts`, not assumed. See
  `PRODUCTION_BIBLE_FORMAT.md` §15 for the full MCP coverage map.

Formatting rules for every field (length, casing, punctuation) are in
`PRODUCTION_BIBLE_FORMAT.md` §16 — check it before filling in anything
you're unsure how to phrase.

Skip a whole section only if it genuinely doesn't apply to this
project (e.g. a non-fiction/explainer project usually skips §2 Map &
Factions). Leave the heading in with "N/A — [why]" rather than
deleting it, so a reviewer can see it was considered, not missed.

---

## Project basics (`StoryBible` top level)

**Where**: Project tab → **Script** phase → right-hand "Story Bible"
panel (top of the panel, above World/Concept/Style sections).

- **Script Generator package fields** (all in the one `Project basics` block of `3_Production_Bible.md`): `projectType` (the Script page's length setting: `teaser | trailer | short | feature | commercial | micro-drama | reelshort | explainer | documentary-treatment | audiobook | series-pilot | social-short`; the generator starts it from the production format), `commercialSubject` (only for a commercial: `product | fashion | food | sports | automotive | real-estate`), `videoResolution` (optional: the size every shot is filmed at, `480p | 720p | 1080p | 1440p | 2160p`; empty means each engine's own size), `audienceAnalysis` (a few lines), `plotBeats` (filled from the chapters of the script unless written), `projectGroup` (starts from the niche) and `projectSubgroup`. The target audience comes from the brief's `audience`.
- **Title** (`title`) — a plain text box. **Fill via**:
  `project_update_story.title`.
- **Logline** (`logline`) — a plain textarea. **Fill via**:
  `project_update_story.logline`.
- **Director persona** (`directorPersona`) — **Fill via**:
  `project_update_story.directorPersona` (and `directorPersonaPrompt`
  for a custom prompt). A dropdown with fixed built-in options — `None`, `Large-Format
  Realist`, `Kinetic Dialogue`, `Symmetric Pastel`, `Classic Suspense`,
  `Warm Adventure`, `George Lucas`, `Custom` — plus any custom personas
  you've saved in this project. Selecting `Custom` reveals:
  - **Custom Persona Prompt** — a free-text box (placeholder example:
    *"minimalist framing, clinical lighting, slow push-ins, restrained
    color"*) for writing your own director-style prompt from scratch.
  - **Import Personas (JSON)** — upload a JSON file of personas instead
    of typing one.
  - **Persona Stacks** — click "› Persona import, stacks and custom
    prompt" to expand. A stack bundles a name + persona + camera preset
    + lens preset + lighting preset into one reusable saved combo:
    - Stack name (free text)
    - Persona dropdown (same list as above)
    - Camera dropdown — fixed list: `Auto (No Camera Hint)`, `ARRI
      Alexa 35`, `RED V-Raptor 8K`, `Sony Venice 2`, `Blackmagic 6K`,
      `35mm Film`, `16mm Film`, `IMAX 70mm`, `iPhone 15 Pro`.
    - Lens dropdown — fixed list: `Auto (No Lens Hint)`, `14mm Ultra
      Wide`, `24mm Wide`, `35mm`, `50mm`, `85mm Portrait`, `135mm
      Telephoto`, `40mm Anamorphic 2x`, `45mm Tilt-Shift`, `24mm Probe
      Macro`, `58mm Vintage`, and more below those.
    - Lighting dropdown — a long fixed list including `Golden Hour`,
      `Studio`, `Cinematic Warm`, `Neon/Cyberpunk`, `Dramatic/Low Key`,
      `Fantasy/Ethereal`, `Natural/Window`, `Rembrandt`, `Split
      Lighting`, `Butterfly`, `Rim Lighting`, `Silhouette`, `Practical`,
      `Volumetric`, `Bioluminescence`, `Candlelight`, `Hard Light`,
      `Blue Hour`, `Chiaroscuro`, and more — open the dropdown in-app
      to see the current full list.
    - "Save Stack" button saves it; a saved stack shows as a card
      (e.g. *"QA Dawn Cinema — Director: None · Camera: Auto (No Camera
      Hint) · Lens: Auto (No Lens Hint) · Light: Golden Hour"*) with
      **Apply to All Shots**, **Load**, and **Delete** actions.
  A saved Stack itself (the bundle + its Save/Load/Apply buttons) is a
  UI convenience with no MCP path — but the persona and prompt it
  bundles can be set directly via `directorPersona`/`directorPersonaPrompt`.
- **Selected style** (`selectedStyle`) — a free-text box labeled
  "Visual Style" with a "Presets" link (opens a library of dozens of
  named visual-style thumbnails you can pick to prefill the text, e.g.
  Documentary, Vintage 70s, 3D Animation, Grindhouse, Claymation,
  Synthwave — or just type your own). **Fill via**:
  `project_update_story.selectedStyle`.
- **Target audience** (`targetAudience`) — a plain text box (who the film is for). In a script package it comes from the brief's `audience`. **Fill via**: `project_update_story.targetAudience`.
- **Film look** (`filmLook`, `FilmLookSettings`) — the project-wide look, set next to the art style. **Where**: the editor's film look controls, beside the art style. **Fill via**: `project_update_film_look`, which changes only the fields you pass:
  - `primary`: the main complete look, by id or name (`"none"` clears it and the secondary).
  - `secondary`: an optional lighter second look; needs a primary. `secondaryShare` sets its share, 10 to 50 percent.
  - `layers`: other looks by id or name, one per type (up to three optical looks). `[]` clears them.
  - `intensity`: 0 to 100. 0 is off, 1–20 subtle, 21–40 light, 41–60 balanced (default 50), 61–80 strong, 81–100 extreme.
  - `locked`: keeps the look for the whole production; a locked look refuses changes until unlocked. The art style is not affected.
  - `sceneAdapt`: adds one sentence per shot for its kind of scene (night, dusk or day; inside or outside). Off by default.
  - `clear`: removes the primary, secondary and layers.
  A single shot can leave or change the project look with its own `filmLookOverride` (see `SCENE_TEMPLATE.md`). In a script package the generator writes the project look into `3_Production_Bible.md`.
- **Moodboard** (`categorizedMoodboard`) — **UI only, no MCP path**.
  Go to the **Moodboard** tool (left sidebar, separate from Script).
  Pick a board from the left list, then either click **Upload images**,
  drag-and-drop, paste from clipboard, or click **Import research**
  to pull from the Research tool's results. Double-click the canvas to
  add a text note instead of an image. File each reference under its
  own department board, don't lump them together:
  - Color Palette:
  - Lighting:
  - Composition:
  - Environment:
  - Set Design:
  - Architecture:
  - Character Design:
  - Costume:
  - Hair & Makeup:
  - Sound Design:
  - Music:
  - VFX:
  - Editing:
  - World Building:
  - Uncategorized: (only if it genuinely doesn't fit a board above)

## §1 — Universe (`storyBible.worldbuilding`, type `WorldbuildingState`)

**Writing tip: the look notes, genre, tone and rules can reach every picture.** The app adds the look notes and short genre, tone and era
labels to the picture prompts, and reads "no ..." sentences as things to keep out. So keep text rules ("no text except the title card") out of
`lookNotes`, and avoid the word "family" in `genre` and `lookNotes` (the model draws families; "gentle adventure" works). `rules` say how
the world works; a rule about what shots show ("No shot shows danger to the birds") does not belong there and is dropped from picture prompts.

**Where**: Project tab → **World** phase → **Universe** sub-tab.
**Fill via**: `project_update_world` (see field notes below for what
it does and doesn't cover).

- **Universe name** (`universeName`) — text box. MCP: ✅
- **Genre** (`genre`) — text box with clickable preset chips (Dark
  fantasy, High fantasy, Space opera, Cyberpunk, Post-apocalyptic,
  Solarpunk, Steampunk, Mythic antiquity, +10 more) that fill the box;
  typing your own is also fine. MCP: ✅
- **Sub-genre** (`subGenre`) — story blend chips (for example heist or slow-burn mystery); optional. MCP: ✅ (`project_update_world.subGenre`)
- **Tone** (`tone`) — same chip-or-type pattern (Melancholic, Epic,
  Dangerous, Hopeful, Playful, Grim, Mysterious, Romantic, +8 more).
  MCP: ✅
- **Era** (`era`) — chip-or-type (Bronze age, Late medieval, Age of
  sail, Pre-industrial, Industrial revolution, Interwar years, Near
  future, +6 more). MCP: ✅
- **Core conflict** (`coreConflict`) — textarea. MCP: ✅
- **Magic system / governing principle** (`magicSystem`) — under a
  collapsed "› World rules, magic and history" section; labeled "Magic
  or power logic" with chips (No magic only belief, Costly blood magic,
  Elemental binding, Ancestor spirits, Divine covenants, +5 more).
  MCP: ✅ (field name `magicSystem`)
- **Technology level** (`technologyLevel`) — chip-or-type (Pre-
  industrial, Clockwork and steam, Arcane machinery, Early electricity,
  Cybernetics and neural links, +4 more). MCP: ✅
- **Rules** (`rules`) — in the same collapsed section, labeled "Rules
  of the world". MCP: ✅
- **History** (`history`) — same section, labeled "History snapshot".
  MCP: ✅
- **Map legend** (`mapLegend`) — on the **Map** sub-tab, labeled "Map
  legend and travel rules". MCP: ✅
- **Factions summary** (`factionsSummary`) — back on Universe tab.
  MCP: ✅
- **Look style refs** (`lookStyleIds`) — on the **Look** sub-tab: pick
  up to 4 from a large library of named style thumbnails (Surrealist,
  Documentary, Vintage 70s, 90s Anime, 3D Animation, Polaroid, VHS,
  Technicolor, Grindhouse, Ethereal, Claymation, Papercraft, Infrared,
  Pop Art, Glitch Art, Retro-Futurism, Dark Academia, Cyber-Goth,
  Biopunk, Synthwave, Origami World, Neon Noir, Pencil Sketch, 8-Bit
  Retro, and more). MCP: ✅ (pass the preset ids as `lookStyleIds[]`).
- **Look notes** (`lookNotes`) — free-text box next to the Look
  picker, labeled "Art direction notes". MCP: ✅ (field name `lookNotes`)
- **Custom looks** (`customLooks[]`, `WorldbuildingCustomLook`) — looks
  defined in this project (`label`, `prompt`, `avoid`); a look you select
  is listed in `lookStyleIds` by its id. In a script package they are in
  section 9 of `3_Production_Bible.md`. (The package's section numbers,
  here and in §7, refer to that file, not to this template.)

### Lore glossary (`glossary[]`)

**Where**: World → **Lore** sub-tab. **Fill via**:
`project_update_world.glossary[]` (`term`, `meaning`). The UI also
offers one-click "Starter packs" (Ranks and titles, Magic terms, Tech
jargon, Faith and rites, Travel and trade, Creatures) that add 4–5
terms each — faster than typing from scratch if any pack fits.

| `term` | `meaning` | `category` | `details` | `visualCue` | `usage` |
|---|---|---|---|---|---|
| | | | | | |

`category` is one of `title | place | object | power | technology | faith | creature | concept | slang | event`; `details` (origin, who uses it), `visualCue` (how it looks on screen, for an image prompt) and `usage` (an example line) are optional. In a script package the last four columns are written only when one of them is filled.

## §2 — Map & Factions (`worldbuilding.mapRegions[]` / `worldbuilding.factions[]`)

*(N/A if this project has no in-universe geography or political
factions — common for explainer/documentary content.)*

### Regions (`WorldbuildingMapRegion`)

**Where**: World → **Map** sub-tab. Click "+" to add a region marker,
drag it to position on the map canvas, then fill its detail panel on
the right. **Fill via**: `project_update_world.mapRegions[]` — covers
`name`, `kind`, `climate`, `terrain`, `summary`, `notes`.

| `name` | `kind` | `climate` | `terrain` | `summary` ("Why it matters") | `factionIds` ("Controlled by", UI only) | `notes` |
|---|---|---|---|---|---|---|
| | | | | | | |

`kind` is a dropdown (the app shows capitalised names; in a script package write the lowercase value): `kingdom | continent | city | wildlands |
landmark | sea | route`. `factionIds` ("Controlled by") is set by
picking an existing faction from a dropdown in the app — via MCP it's
set from the other direction instead: pass this region's name as a
faction's `baseRegionId` in `project_update_world.factions[]`. (`x`,
`y`, `color` are the map pin's position and color — UI only, set
visually by dragging the pin; the app auto-places new regions in a
grid when added via MCP.)

### Factions (`WorldbuildingFaction`)

**Where**: World → **Factions** sub-tab. Click "+" to add one.
**Fill via**: `project_update_world.factions[]` — covers everything
below, including `baseRegionId` (pass the region's exact name or id;
it's resolved against the Regions table above, in this or an earlier
call).

| `name` | `archetype` | `influence` | `leader` | `baseRegionId` ("Base region") | `agenda` | `beliefs` | `allies` | `rivals` | `notes` ("Visual identity") |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

## §3 — Places / Environments (two separate types)

### World-level (`worldbuilding.environments[]`, type `WorldbuildingEnvironment`)

**Where**: World → **Places** sub-tab. Click "+" to add one. **Fill
via**: `project_update_world.environments[]` — covers everything below,
including `linkedRegionId` (pass the region's exact name or id).

| `name` | `containerType` | `linkedRegionId` | `biome` | `mood` | `purpose` ("Used for") | `description` ("What it feels like") | `hazards` | `resources` | `notes` ("Set design notes") |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

`containerType` is a dropdown (the app shows capitalised names; in a script package write the lowercase value): `city | region | dungeon | settlement |
frontier | sanctuary`. In a script package these rows are the table headed `World-level (lore):` in section 6 (the one without an `id` column); regions and factions are the tables headed `Regions:` and `Factions:` in section 5, and `linkedRegionId` / `baseRegionId` hold a region's name.

### Production-level (`storyBible.references[]`, `type: 'environment'`, the shootable visual asset — one row per environment your scenes actually use)

**Where**: Project tab → **Concept** phase → **Environments** area.
**Fill via**: `project_upsert_reference` (`type: 'environment'`) —
covers `id`, `name`, `description`, `prompt`, `environmentTimeOfDay`
(`auto | day | night | sunset | sunrise`; shown as a dropdown under the
Angles/Time of Day sub-tab). `environmentCoverageZones` (optional list of
the zones the camera covers in this place) is also a field of this type.

| `id` (`ENV-...`) | `name` | `description` | `prompt` | `environmentTimeOfDay` |
|---|---|---|---|---|
| | | | | |

## §4 — Characters (`storyBible.references[]`, `type: 'character'`, type `ReferenceItem`)

**Where**: Project tab → **Concept** phase → **Characters** area →
**Base Ref** sub-tab for most fields below; **Angles**/**Outfits**/
**Ages** sub-tabs for the fields noted as such.

**Fill via**: `project_upsert_reference` (`type: 'character'`) — covers
every field below. `ageVariants` need a picture per age, so the pictures
are made in the app, but a script package can write the labels and ages
(`Child = 8; Elder = 72`) and the import creates the variants.

One block per character/deity/narrator that appears anywhere in the
project (too many fields for a table — copy this block per character).
`id` prefix: `CH-` generic character, `DV-` deity/mythic character —
adjust prefixes to fit your own project if neither fits.

```
id:
name:
description:
prompt: (image-gen prompt for the reference image)
backstory:
characterGoals:
characterArc:
personalityNotes:
voiceNotes:
speechStyle:
gestureNotes:
doDontRules:
designNotes: (costume/materials that define the look)
consistencyNotes: (traits that must stay identical across every shot)
consistencyLocks: (specific visual details locked across shots, e.g. "emerald ring on gold chain"; separate locks with semicolons, not commas)
lockStates: (optional — MCP field name for the lock strictness, as `lock = state` separated by semicolons; states: locked (the default), flexible, scene-dependent, not applicable; each lock must be in consistencyLocks; settable via `project_upsert_reference`, checked 2026-12-06)
recognitionSignature: (what makes the character recognisable at a glance; put first among the identity details of every prompt; settable via `project_upsert_reference`)
relationships: (optional — who this character is to the others, as `Name: kind (optional note)` separated by semicolons, e.g. `Bolt: best friend (rides on her shoulder); Ana: student`; settable via `project_upsert_reference`, checked 2026-12-06)
baseAge:
ageVariants: (Ages sub-tab; "Label = age" separated by semicolons, e.g. Child = 8; Elder = 72 — the pictures are made in the app; only if the character appears at more than one age)
outfits: (Outfits sub-tab; "Name = what is worn | when: note" separated by semicolons, at most 3, only the clothes — see the Outfits table below)
baseReferenceMode: (auto / neutral / outfit — neutral for a person who changes costumes, outfit for a creature, uniform or armour)
scaleReferenceNote: (optional — height, proportions or a comparison object)
useNotesInPrompts: (optional — true or false; empty keeps the default of the editor, off)
characterPerspective: (sent as `perspective` — auto / close_up / full_body / side / profile_full / back)
characterBackground: (sent as `background` — auto / white / black / green / natural)
tags:
elevenLabsVoiceId: ("Fetch Voices" in the UI pulls your real ElevenLabs voice list; never invent an ID even though this field is scriptable)
elevenLabsModelId:
elevenLabsOutputFormat:
```

**Outfits** (`outfits[]`, type `CharacterOutfit` — only if a character
wears more than one outfit across the project). **Where**: Concept →
Characters → **Outfits** sub-tab. **Fill via**: `project_upsert_outfits`
(`referenceName` or `referenceId`, then `outfits[]`) — fully covered,
nothing UI-only here.

| `name` | `description` | `prompt` (clothes/hair/accessories only) |
|---|---|---|
| | | |

In a script package the outfits are one line in the character block: `outfits: Festival wrap = saffron cotton wrap, brass bracelets | when: the kite scene; Rooftop jacket = a blue quilted jacket` (`when:` is the description). A shot then names who wears what with `outfitSelections: Meera = Festival wrap`.

## §5 — Props & Products (`storyBible.references[]`, `type: 'prop' \| 'product'`)

**Where**: Project tab → **Concept** phase → **Props** or **Branding**
area (products live under Branding, props under Props).
**Fill via**: `project_upsert_reference` (`type: 'prop'` or
`'product'`) — covers every field below.

| `id` (`PR-...`) | `name` | `description` | `prompt` (the object only, 12–30 words) | `propStatePrompt` | `leaveOut` (optional) | `brandingColorNotes` | `brandingApplicationPrompt` |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

A prop's `prompt` describes the object only: what it is, material, colour, a detail or two. No style line (the app adds the look), no
people, no place, no words about text and no "no ..." rules; those made the image model draw families, birds and made-up titles around
the object. `leaveOut` lists things the picture must not show (`chains, a bird`); the app adds it as "Do not include: ...".

## §6 — Project-wide branding/look (`storyBible` top level)

**Where**: mostly the Script phase's Story Bible panel (Visual Style
box = `selectedStyle`, already covered in Project basics) plus
**Concept** phase → **Style** area for the rest. **Fill via**:
`project_update_story` — covers all four fields below.

- **Style references** (`styleReferences[]`): image URLs used as the
  generation style lock; pass URLs and the app stores each as an
  uploaded-source style reference.
- **Style weight** (`styleWeight`): a slider/number, 0–1000.
- **Model params string** (`midjourneyParams`): a text box (e.g.
  Midjourney flags).
- **Production format** (`productionFormat`): a dropdown — `feature |
  short | commercial | microdrama | music-video | documentary | social
  | explainer | audiobook | animated-series | podcast | corporate |
  game-trailer | arch-viz | travel | devotional`.

## §7 — Director / Creative DNA (`storyBible.creativeDNA`, type `CreativeDNAProfile`, default for the whole project)

**Where**: Project tab → **Storyboard** phase → **Director** tool, or
a dedicated Creative DNA panel reachable from there — sliders/dropdowns
for each of the 7 enum fields below. **Fill via**:
`project_update_creative_dna`.

- **Director mode** (`directorMode`): dropdown — `intimate | prestige |
  kinetic | dreamlike | documentary | comic | product_hero`
- **Emotional vector** (`emotionalVector`): dropdown — `restrained |
  tender | charged | anxious | triumphant`
- **Pacing mode** (`pacingMode`): dropdown — `slow_burn | measured |
  urgent | hyper_cut`
- **Character energy** (`characterEnergy`): dropdown — `stoic |
  playful | authoritative | chaotic | vulnerable | magnetic`
- **Camera behavior** (`cameraBehavior`): dropdown — `locked | gliding
  | handheld | aggressive`
- **Edit rhythm** (`editRhythm`): dropdown — `invisible | motivated |
  music_led | trailer`
- **Lighting intent** (`lightingIntent`): dropdown — `natural |
  contrast | golden | neon | studio`
- **Notes** (`notes`): free text (exceptions to the default — e.g.
  "treat X-type scenes differently")

In a script package the project's own director personas and persona presets are two tables under section 10, headed `Custom personas:` (`id`, `label`, `summary`, `prompt`) and `Persona presets:` (`label`, `directorPersonaId`, `cameraPresetId`, `lensPresetId`, `lightingPresetId`); the import merges them with the ones the project has (personas by id, presets by name).

## §8 — Script (`storyBible.script`)

**Where**: Project tab → **Script** phase → Editor mode (plain text).
**Fill via**: `project_update_story.script`. See
`SCRIPT_FORMAT_RULES.md` for slugline formatting. Not duplicated here.

**§9 (Storyboard) and §10 (Filming) are per-scene, not bible-level** —
fill those in `SCENE_TEMPLATE.md` instead, once per shot.

## §11 — Chapters / Batches (`SceneWallReel` for the batch itself; `sceneCode`/`vfxLabel` are per-scene fields on `SceneWallSceneCard`, not on the reel — listed here for convenience since they're set once per batch convention)

**Where**: Project tab → **Storyboard** phase → **Scene Wall** tool.
**Fill via**: `project_upsert_reels` — covers `name` and `sceneRange`
(as `sceneStart`/`sceneEnd`). `sceneCode`/`vfxLabel` are per-scene
fields on `SceneWallSceneCard`, not the reel — still UI only, assigned
when a scene is placed in a reel.

| `name` ("Batch NN — Scenes X-Y") | `sceneRange` | Scene-code prefix convention (applied to each scene's own `sceneCode`, UI only) |
|---|---|---|
| | | |

## §12e — Review

No bible data to fill in — this phase only analyzes what's already
built (continuity, pacing, visual consistency) once shots exist.
Nothing to prepare here ahead of time. (Reachable via
`project_review_continuity` for an agent to *trigger* a check — but
there's no data to author.)

## §12f — Research & sourcing (`ResearchSourceLink`)

**Where**: Project tab → **Research** tool → add a source URL/title/
tags manually, or run Internal Research to find them automatically.
**Fill via**: `project_upsert_research_sources` (matched by `url`).
Running an Internal Research search itself is still UI only — this
tool is for recording citations an agent already knows.

| `url` | `title` | `tags[]` |
|---|---|---|
| | | |

## §13 — Marketing / extra deliverables (`storyBible.extraAssets`, type `ExtraAsset`)

**Where**: Project tab → **Marketing** phase → pick a tab (Movie
Poster, Thumbnail, Social Media, Promo Material, Custom) and generate/
upload there. **Fill via**: `project_upsert_extra_assets` — covers the
metadata (`category`, `name`, `linkedConceptIds[]`,
`linkedShotNumbers[]`, `linkedScriptExcerpt`, `aspectRatio`), matched by
category + name. Generating the actual poster/thumbnail image is still
a UI action, same as how creating a reference doesn't render its
portrait on its own.

*(Usually filled in later, once scenes exist — leave blank for now or
note planned deliverables.)*

| `category` (poster/thumbnail/social_media/promo/custom) | `name` | `linkedConceptIds[]` | `linkedShotNumbers[]` | `linkedScriptExcerpt` | `aspectRatio` |
|---|---|---|---|---|---|
| | | | | | |

### Publish details and extra documents (script package only)

These are written by the script generator into the package's `Extras/`
folder. The app keeps them with the project, but no MCP tool sets them, so
fill them in the editor. Nothing in the bible table above depends on them.

- **Publish details** (`publishDetails`, `PublishDetails`): the title
  options (`titles`), the chosen title (`chosenTitle`) and why (`titleReason`),
  the description, `tags`, the thumbnail text and prompt (`thumbnailText`,
  `thumbnailPrompt`), and the shot the thumbnail is based on
  (`thumbnailBasedOnShot`). The generator writes them to
  `Extras/YouTube_Metadata.md`. **Fill via**: UI only.
- **Extra documents** (`extraDocuments[]`, `ExtraDocument`): other written
  extras (for example an Instagram caption). Each has an `id` (the file name
  without the folder and ending, in lower case, such as `instagram_caption`),
  a `name` (from the heading) and a `fileName` (such as
  `Extras/Instagram_caption.md`). A later import of the same file replaces
  it. **Fill via**: UI only.

## Reference ID registry

Keep this updated as you add entries across §3–§5 and across batches —
this is how you avoid ID collisions or duplicate entities with
different IDs later. (This table is your own bookkeeping, not an app
field — nowhere in the app to "fill" this, just keep it current here.)

| ID | Type | Name | First appears (batch/scene) |
|---|---|---|---|
| | | | |

## Optional/advanced layers — fill only if you use them

- **Scene Map (blocking)** (`SceneMapState`) — **Where**: left sidebar
  → Scene Map tool. Floor plan, character/camera placement, shot list,
  per scene with staging. **Fill via**: UI only. Not bible-level;
  per-scene use.
- **Set Design (3D previs)** — **Where**: left sidebar → Set Design
  tool (a Blender-style 3D editor: Layout/Camera/Lighting/Assets tabs).
  **Fill via**: UI only. Project-level if a set recurs across scenes.
- **Sound (voice/music/SFX/mix)** — **Where**: left sidebar → Sound
  tool (Voice/Music/SFX/Stems tabs, own timeline). **Fill via**: UI
  only, per music-cue and per-shot; see `SCENE_TEMPLATE.md`'s optional
  extras. Nothing project-level to fill in here beyond deciding your
  music/voice providers.
- **Avatar (presenter)** — **Where**: left sidebar → Avatar tool.
  **Fill via**: UI only. If the project uses an on-camera AI presenter/
  narrator rather than a voiced-only narrator.
- **Microdrama Studio** — a separate pipeline entirely; only relevant
  if producing commercial vertical short-drama. See
  `PRODUCTION_BIBLE_FORMAT.md` §18.
