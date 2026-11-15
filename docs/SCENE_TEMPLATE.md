# Scene Template (fill once per scene — repeat for every scene)

This is the per-scene counterpart to `BIBLE_TEMPLATE.md`. Fill one
block per scene; don't repeat project-level facts here (character
backstory, world rules, branding, etc.) — those live in the Bible.

Each field below keeps your original generator's field set exactly,
with where it lands in the app noted inline. Full rules and examples
are in `PRODUCTION_BIBLE_FORMAT.md`.

## Field reference

| # | Field | Where it goes | Notes |
|---|---|---|---|
| 1 | **Title** | Shot label / scene heading in `description` | Not a separate app field — part of the shot's text block |
| 2 | **Chapter** | `SceneWallReel` name + `sceneCode` | Set once per batch in the Bible's §11 table, referenced per scene |
| 3 | **Duration** | `Clip.duration` once timelined | No slot before that — keep here as the *plan* value |
| 4 | **Start Time / End Time** | `Clip.start` / `Clip.end` once timelined | Same caveat as Duration — plan value only until placed |
| 5 | **Location ID** | `ShotPrompt.environment` | Must match an environment ID from the Bible's §3 table |
| 6 | **Time of Day** | Environment's `environmentTimeOfDay` (set once on that environment) or a note here if it varies by scene | |
| 7 | **Characters** | `ShotPrompt.characters[]` | Full list of who's in the scene |
| 8 | **On-Screen Character IDs** | Same as above — the subset actually visible in frame | |
| 9 | **Speaker ID** | `ShotPrompt.voiceCharacterId` | Must match a character ID from the Bible |
| 10 | **Speaker Type** (narrator/character) | `ShotPrompt.speakerType` (`'narrator' \| 'character'`) | UI: dropdown in the Filming panel, next to Voice Character |
| 11 | **Voice Profile** | Set once on the character (`elevenLabsVoiceId`) in the Bible, not per scene | Only note here if this scene needs a one-off override |
| 12 | **Voiceover** (spoken text) | `ShotPrompt.voiceoverText` | Exact spoken words only, no stage directions |
| 13 | **Voiceover Duration** | `ShotPrompt.voiceoverDurationSeconds` | Planning value only — `Clip.duration` (§12 of the reference doc) takes over once the shot is on the Timeline |
| 14 | **Visual Description** | `ShotPrompt.description` / `prompt` | Use the dense multi-line block style (§8/§9 of the reference doc) |
| 15 | **Camera Direction** | `ShotPrompt.motionPrompt` / `cameraMovementPreset` | |
| 16 | **Background Music Mood** | Sound tool → Music tab prompt | Per music cue, not stored per-shot — write it here, apply it when you generate that cue |
| 17 | **Storyboard Notes** (+ sourcing) | `ShotPrompt.analysisNotes[]` for notes; citations go in `ResearchSourceLink` entries (Bible §12f), referenced by title here | |
| 18 | **Voice Direction** | A performance note inline with Voiceover, or a one-off override of the character's `voiceNotes` | |
| 19 | **Animation Notes** | `description` / `motionPrompt` | Fold into whichever is more specific |
| 20 | **Key Message** | `ShotPrompt.keyMessage` | UI: field in the Storyboard "Action Description" editor — a planning note, never rendered into a generation prompt |
| 21 | **Audio** (SFX/ambience) | Sound tool → SFX/Ambience tracks | |
| 22 | **Color Grade/Mood** | `ShotPrompt.creativeDNAOverride.lightingIntent` / `.notes` | Only if this scene deviates from the Bible's project-wide Director DNA |
| 23 | **Transition to Next Scene** | `Clip.transitionOut.type` once timelined | Plan value only until placed; pick the closest `TransitionType` or leave as a free note |

## Fill-in block (copy this per scene)

```
### Scene [N] — [Title]

Chapter: 
Duration: 
Start Time – End Time: 
Location ID: 
Time of Day: 
Characters: 
On-Screen Character IDs: 
Speaker ID: 
Speaker Type: 
Voice Profile: (only if overriding the character's default)
Voiceover: 
Voiceover Duration: 
Visual Description: 
Camera Direction: 
Background Music Mood: 
Storyboard Notes: 
Voice Direction: 
Animation Notes: 
Key Message: 
Audio: 
Color Grade/Mood: 
Transition to Next Scene: 
```

## Worked example

```
### Scene 1 — The Land Remembers

Chapter: Batch 01 — Scenes 1-25
Duration: 8s
Start Time – End Time: 00:00–00:08
Location ID: ENV-ROOFTOP-DAWN
Time of Day: sunrise
Characters: Dadi, family (background)
On-Screen Character IDs: CH-DADI
Speaker ID: CH-DADI
Speaker Type: narrator
Voice Profile: (uses CH-DADI's default)
Voiceover: "Jab Surya Dev apni yatra uttar ki disha mein shuru karte hain..."
Voiceover Duration: 7.5s
Visual Description: Wide shot of village rooftops at dawn, families flying kites, golden light
Camera Direction: Camera slowly pushes in over the rooftops as kites rise into frame
Background Music Mood: Warm Indian folk strings and flute, slow tempo, joyful and reverent, sitar and bansuri, sunrise feeling
Storyboard Notes: Establishing shot; see rajasthan-tourism source for kite-flying custom accuracy
Voice Direction: Warm, storytelling, gentle pacing
Animation Notes: Kites rise gradually, don't all appear at once
Key Message: Uttarayan marks the sun's return and the start of auspicious rituals
Audio: Wind, distant kite-string hum, no dialogue overlap
Color Grade/Mood: Golden, warm — matches project default, no override needed
Transition to Next Scene: Cross fade
```
