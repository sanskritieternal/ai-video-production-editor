<!-- guide: writers | title: Shot (scene) template | order: 2 | summary: One shot written out: every field, where it shows in the app. -->

# Scene Template (fill once per scene/shot — repeat for every shot)

This is built from **the app's own schema** — the real fields on
`ShotPrompt` and `TimelineClip` in `src/types.ts` — not a generator's
custom field names. If you're bringing data from a script generator
that uses different field names (Title, Chapter, Voice Profile, etc.),
see the **equivalence table** at the end.

Full rules and examples for every field are in
`PRODUCTION_BIBLE_FORMAT.md` §9 (Storyboard), §10 (Filming), §12
(Timeline/TimelineClip), §15 (full MCP coverage map), and §16
(formatting guidelines).

**MCP column**: ✅ = settable via `project_upsert_shots`/
`project_list_shots`. UI = deliberately not scripted (see §15's
"Deliberately not scripted" — things like `motionControlMode` that are
niche per-provider settings, not core bible data). Verified against `src/services/projectAgentTools.ts`, not
assumed.

## ShotPrompt fields (fill per shot)

These are the fields you author directly — not runtime/generated state
(`imageUrl`, `isGenerating`, `continuityRefinedPrompt`, etc., which the
app fills in itself during generation and aren't listed here).

| Field | Type | Where (UI) | MCP | Notes |
|---|---|---|---|---|
| `shot` | number | Storyboard | ✅ | Sequential, 1-based, unique across the whole project |
| `sceneNumber` | number | Storyboard | ✅ | Which scene this shot belongs to |
| `sceneShotNumber` | number | Storyboard | ✅ | This shot's position within its scene |
| `shotLabel` | string | Storyboard | ✅ | `S{scene}-{shot}` zero-padded, e.g. `S01-01` |
| `sceneSlugline` | string | Storyboard | ✅ | Matches the script's scene heading exactly, e.g. `INT. ROOFTOP - DAWN` |
| `environment` | string (reference ID) | Storyboard, shot card | ✅ | Must match an environment ID from the Bible |
| `characters[]` | string[] (reference IDs) | Storyboard, shot card | ✅ | Full cast present in the scene |
| `products[]` | string[] (reference IDs) | Storyboard, shot card | ✅ | Props/products in frame |
| `prompt` | string | Storyboard → shot card → expand (pencil icon) → Image Prompt box | ✅ | Image-gen prompt: clause list, ≤40 words |
| `description` | string | Storyboard → shot card → expand → Action Description box | ✅ | Dense multi-line block (location, action, audio, status — see §8/§9 of the reference doc) |
| `cameraAngle` | string | Storyboard → shot card (free-text field, not a dropdown) | ✅ | Short cinematography term (`"wide establishing"`, `"ECU"`, `"OTS"`) |
| `shotTypePresetId` | string (preset id) | Storyboard | ✅ | Shot-type preset, e.g. wide/medium/close coverage |
| `lightingPresetId` | string (preset id) | Storyboard | ✅ | |
| `visualTriggers[]` | string[] | Storyboard | ✅ | Visual cues that must appear in the shot |
| `cameraPresetId` / `lensPresetId` | string (preset id) | Storyboard → shot card → Camera/Lens dropdowns (same fixed lists as the Bible's Persona Stacks — ARRI Alexa 35, RED V-Raptor 8K, etc. / 14mm Ultra Wide, 24mm Wide, etc.) | ✅ | Preset id (`arri-alexa35`, `24mm`) or its name in the editor; ids are listed in PRODUCTION_BIBLE_FORMAT.md §16 and by `project_list_presets` |
| `cameraYaw` / `cameraPitch` | number (degrees) | Storyboard | ✅ | `-180..180` / `-60..60` |
| `compositionPresetId` | string (preset id) | Storyboard → shot card | ✅ | How the frame is built (rule of thirds, leading lines, …); an id or word from `project_cinematic_vocabulary` (kind `composition`), e.g. `rule_of_thirds` |
| `weatherPresetId` | string (preset id) | Storyboard → shot card | ✅ | Weather or atmosphere in the shot; an id or word from `project_cinematic_vocabulary` (kind `weather`), e.g. `fog` |
| `focalLengthMm` | number (mm) | Storyboard → shot card | ✅ | Used in the picture prompt when no lens preset is chosen |
| `apertureStop` | number (f-stop, e.g. `1.8`) | Storyboard → shot card | ✅ | Adds a depth-of-field phrase to the picture prompt |
| `focusDistanceM` | number (metres, 0.1–1000) | Storyboard → shot card | ✅ | Distance to the point in focus; added to the picture prompt as words |
| `eyelinePresetId` | string (preset id) | Storyboard → shot card | ✅ | Where the subject looks; an id or word from `project_cinematic_vocabulary` (kind `eyeline`), e.g. `off_left` |
| `screenSideId` | string (preset id) | Storyboard → shot card | ✅ | Which side of the frame the subject is on; an id or word from `project_cinematic_vocabulary` (kind `screenSide`): `left`, `center` or `right` |
| `motionPrompt` | string | Filming → shot panel → Motion Prompt box | ✅ | Imperative, present tense, ≤2 sentences |
| `cameraMovementPreset` | string (preset id) | Filming → shot panel → Camera Movement Preset dropdown (default "No Movement"; open the dropdown in-app for the current full list) | ✅ | Preset id (`dolly-in`) or its name in the editor (`Dolly In`), or leave unset; ids are listed in PRODUCTION_BIBLE_FORMAT.md §16 |
| `voiceoverText` | string | Filming → shot panel → Voiceover (ElevenLabs) box | ✅ | Exact spoken words only, no stage directions |
| `voiceCharacterId` | string (reference ID) | Filming → shot panel → Voice Character dropdown | ✅ | Must match an existing character's id. In a script package the line is `voiceCharacterName` (the character's name); the import turns it into the id |
| `voiceChangerEnabled` | boolean | Storyboard → shot panel → "Use the character's voice" checkbox | ✅ | |
| `speakerType` | `'narrator' \| 'character'` | Filming → shot panel → Speaker Type dropdown | ✅ | Lowercase, no other values |
| `voiceoverDurationSeconds` | number | Filming → shot panel → Voiceover Duration box | ✅ | Planning value only — `TimelineClip.duration` takes over once timelined |
| `textCardMode` | `'app' \| 'model'` | Set from the `CARD:` line's `drawn:` value on import | ✅ | `app`: the app draws the card's words (Place text cards); `model`: the picture has them |
| `musicCue` / `sfxCue` / `plannedTransition` | string | Filming → counts and buttons (Build soundtrack from cues, Apply planned transitions) | ✅ | Notes, not tracks. In a package: `Sound — Music cue`, `Sound — SFX / ambience`, `transitionOut.type` and `.duration` |
| `keyMessage` | string | Storyboard → shot card → expand → Key Message box | ✅ | One sentence; a planning note, never rendered into a prompt |
| `directorPersonaOverride` | string | Shot panel's Director Persona override area | ✅ | Director persona id for this shot only |
| `cameraMovementPreset2` | string (preset id) | Filming → shot panel → second movement ("then ...") | ✅ | Only with a first movement other than `none` |
| `focusStyle` / `cameraStability` / `cameraPace` | string (ids from `src/data/cameraFeel.ts`) | Filming → shot panel → Focus, Camera stability, Camera pace | ✅ | Empty or `none` = Auto. Focus: `shallow \| deep \| soft \| rack-subject \| pull-between \| held`. Stability: `locked \| gimbal \| subtle-handheld \| strong-handheld \| found-footage`. Pace: `very-slow \| slow \| steady \| brisk \| fast \| very-fast` |
| `Continuity context` (package line; `usePreviousShotContext` in the app) | `Auto \| Force On \| Force Off` | Storyboard → shot card → Continuity Context | ✅ (`usePreviousShotContext`: true / false) | Written only for Force On / Force Off; Auto needs no line |
| `voiceSource` | `auto \| model \| provider \| none` | Storyboard → shot card → Voice Source | ✅ | Who speaks this shot's line; empty follows the project. Needs `voiceoverText` |
| `audioPolicy` | policy id (see `src/services/audioPolicy`) | Storyboard → shot card | UI | What sound this shot may have. Auto follows the scene, then the project. Not settable via MCP: `project_upsert_shots` accepts the call and ignores the field without a warning (checked 2026-12-06) |
| `videoResolution` | `480p`, `720p`, `1080p`, `1440p` or `2160p` | Filming → shot card; 5_Shots.md | UI, package | The size this shot is filmed at. It wins over the project's `videoResolution` (3_Production_Bible.md). Empty follows the project, then the engine's own. An engine that cannot make the size uses the nearest. |
| `leaveOut` | string | Storyboard → shot card | ✅ | What the picture of this shot must not show, written as things (`text, a logo`); added to the picture prompt as "Do not include: …" |
| `filmLookOverride` | `{ mode: 'off' \| 'strength' \| 'project', intensity? }` | Storyboard → shot card | ✅ | This shot leaves the project's film look or changes its strength; `null` or `mode: "project"` follows the project |
| `outfitSelections` (package line: `Meera = Festival wrap; Nora = Rooftop jacket`) | `{ characterId: outfitId }` | Storyboard → shot card → Wardrobe Override | ✅ (by id; a package writes names, the import turns them into ids) | Only outfits the character has (see the Outfits table in the bible template) |
| `creativeDNAOverride` | object | Reachable from the shot panel's Director Persona override area | ✅ | Merged (not replaced) into any existing override — only pass the sub-fields that differ from the Bible's project-wide Director DNA |
| `analysisNotes[]` | string[] | Mostly auto-populated by AI review features (Gemini Context, Continuity Review) | ✅ (appends, never replaces) | One short finding per entry, not a paragraph. Passing this via MCP adds to the array — it never overwrites the AI-generated notes already there |

## TimelineClip fields (fill only once the shot is placed on the Timeline)

**Where**: Project tab → **Edit**/Timeline workspace, after the shot's
video has been generated and dragged onto a track. **MCP**: none of
this is reachable via any MCP tool — deliberately: there's nothing
meaningful to script before footage exists to edit.

| Field | Type | Notes |
|---|---|---|
| `start` / `end` / `duration` | number (seconds) | Set by trimming the clip on the timeline |
| `transitionOut.type` | `TransitionType` enum | `CROSS_FADE \| FADE_TO_BLACK \| FADE_TO_WHITE \| DIP_TO_WHITE \| ZOOM_IN \| SWIPE_LEFT \| GLITCH_CUT \| WHIP_PAN \| WHIP_PAN_LEFT \| WHIP_PAN_RIGHT \| PUSH_UP \| PUSH_DOWN \| LIGHTNING_FLASH \| FILM_BURN` — picked from a transition picker between two clips |
| `transitionOut.duration` | number (seconds) | Set alongside the transition type |

## What's not on `ShotPrompt` at all

- **Chapter/batch grouping** → `SceneWallReel` (name, sceneRange) — set
  once per batch in the Bible via `project_upsert_reels`, not per shot.
  `sceneCode`/`vfxLabel` (per-scene, on `SceneWallSceneCard`) are still
  UI only, assigned in the Scene Wall tool.
- **Research/sourcing** → `ResearchSourceLink` (url, title, tags) — set
  once via `project_upsert_research_sources` in the Bible, referenced
  by title from `analysisNotes`/`description`. Running an Internal
  Research search itself is still UI only.
- **Background music mood, SFX/ambience** → the Sound tool's Music/SFX
  tabs — **UI only**, a generation-time prompt, not a stored
  `ShotPrompt` field.
- **Voice profile** (`elevenLabsVoiceId`/`ModelId`/`OutputFormat`) →
  set once on the character reference in the Bible via
  `project_upsert_reference`, not per shot.

## Fill-in block (copy this per shot)

```
### Shot [shotLabel] — Scene [sceneNumber]

sceneSlugline: 
environment: 
characters: 
products: 
prompt: 
description: 
cameraAngle: 
cameraPresetId / lensPresetId: 
cameraYaw / cameraPitch: 
motionPrompt: 
cameraMovementPreset: 
voiceoverText: 
voiceCharacterName: 
speakerType: 
voiceoverDurationSeconds: 
keyMessage: 
CARD: (title/chapter/end cards only, a line inside description: CARD: title | "The words" | drawn: video or app)
Sound — Music cue: 
Sound — SFX / ambience: 
transitionOut.type / .duration: 
cameraMovementPreset2 / focusStyle / cameraStability / cameraPace: (optional lines, written only when set)
Continuity context: (optional, Force On or Force Off)
voiceSource: (optional)
outfitSelections: (optional, Character = Outfit; ...)
creativeDNAOverride: 
analysisNotes: 
---
Sources: (url | title | tags — one per line, for anything cited in analysisNotes)
---
Once timelined:
start / end / duration: 
transitionOut.type: 
```

## Worked example

```
### Shot S01-01 — Scene 1

sceneSlugline: INT./EXT. VILLAGE ROOFTOP - DAWN
environment: ENV-ROOFTOP-DAWN
characters: CH-DADI, family (background)
products: 
prompt: "wide establishing shot, Indian village rooftop at dawn, families flying kites, golden morning light, warm saffron tones"
description: Wide shot of village rooftops at dawn, families flying kites, golden light. AUDIO: wind, distant kite-string hum, no dialogue overlap.
cameraAngle: wide establishing
cameraPresetId / lensPresetId: arri-alexa35 / 24mm
cameraYaw / cameraPitch: 0 / 0
motionPrompt: Camera slowly pushes in over the rooftops as kites rise into frame, gentle parallax, soft morning haze
cameraMovementPreset: dolly-in
voiceoverText: "Jab Surya Dev apni yatra uttar ki disha mein shuru karte hain..."
voiceCharacterName: Dadi
speakerType: narrator
voiceoverDurationSeconds: 7.5
keyMessage: Uttarayan marks the sun's return and the start of auspicious rituals
creativeDNAOverride: { lightingIntent: golden }
analysisNotes: Establishing shot; kite-flying custom accuracy sourced below
---
Sources: https://www.tourism.rajasthan.gov.in/... | Rajasthan Tourism — Makar Sankranti | festival-accuracy, costume
---
Once timelined:
start / end / duration: 00:00 / 00:08 / 8s
transitionOut.type: CROSS_FADE
```

## Optional per-scene extras

Only fill these in when the scene actually needs them — most scenes
won't need all four. See `PRODUCTION_BIBLE_FORMAT.md` §12a–§12d for
what each tool does.

```
Scene Map (blocking): (floor plan / character & camera placement —
  only for scenes with multiple people or cameras to coordinate)
Set Design (3D previs): (only for a recurring physical set shot from
  many angles across scenes)
Sound — Music cue: (style, tempo, mood, instruments — if different
  from a reusable project-level cue). In a package, the shot lines
  `Sound — Music cue` and `Sound — SFX / ambience` are read into the
  shot's `musicCue` and `sfxCue` notes.
Avatar (on-camera presenter): (only if this scene uses an on-screen AI
  presenter rather than a voiced-only narrator)
```

Worked example (same shot as above):

```
Scene Map (blocking): Rooftop edge, two charpais (cots), a water pot
  prop. 3-4 family figures spread across the rooftop. Camera placed at
  rooftop-edge, keyed to push in over 8s (matches motionPrompt above)
Set Design (3D previs): Not used — plain outdoor rooftop, no previs needed
Sound — Music cue: Warm Indian folk strings and flute, slow tempo,
  joyful and reverent, sitar and bansuri, sunrise feeling
Avatar (on-camera presenter): Not used — Dadi is a voiced narrator, not
  an on-screen AI presenter
```

## Equivalence table — if migrating from a generator with different field names

Your original script-generator field set, if different from the above,
maps like this (this was the original framing of this doc; kept here
for reference, not as the primary structure):

| Generator field | `ShotPrompt`/`TimelineClip` equivalent |
|---|---|
| Title | Not a separate field — fold into `description` or `shotLabel` |
| Chapter | `SceneWallReel` (Bible-level, not per-shot) |
| Duration | `TimelineClip.duration`, once timelined |
| Start Time / End Time | `TimelineClip.start` / `TimelineClip.end`, once timelined |
| Location ID | `environment` |
| Time of Day | The environment's `environmentTimeOfDay` (Bible-level) |
| Characters | `characters[]` |
| On-Screen Character IDs | `characters[]` (the in-frame subset) |
| Speaker ID | `voiceCharacterName` (the import turns the name into `voiceCharacterId`) |
| Speaker Type | `speakerType` |
| Voice Profile | The character's `elevenLabsVoiceId` (Bible-level) |
| Voiceover | `voiceoverText` |
| Voiceover Duration | `voiceoverDurationSeconds` |
| Visual Description | `description` / `prompt` |
| Camera Direction | `motionPrompt` / `cameraMovementPreset` |
| Background Music Mood | Sound tool's Music prompt (not a `ShotPrompt` field) |
| Storyboard Notes (+ sourcing) | `analysisNotes[]` + `ResearchSourceLink` |
| Voice Direction | Inline note, or a one-off override of the character's `voiceNotes` |
| Animation Notes | `description` / `motionPrompt` |
| Key Message | `keyMessage` |
| Audio | Sound tool's SFX/Ambience tracks (not a `ShotPrompt` field) |
| Color Grade/Mood | `creativeDNAOverride.lightingIntent` / `.notes` |
| Transition to Next Scene | `TimelineClip.transitionOut.type`, once timelined |
