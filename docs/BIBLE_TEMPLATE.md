# Production Bible Template (fill once per project)

Fill this out **once**, before scene work starts. For per-scene data,
use `SCENE_TEMPLATE.md` instead — don't repeat anything from this file
per scene.

Field meanings, app mapping, and formatting rules are in
`PRODUCTION_BIBLE_FORMAT.md` — this file is the blank form; that one is
the reference. Section numbers below match that doc's numbering.

Skip a whole section only if it genuinely doesn't apply to this
project (e.g. a non-fiction/explainer project usually skips §2 Map &
Factions). Leave the heading in with "N/A — [why]" rather than
deleting it, so a reviewer can see it was considered, not missed.

---

## Project basics

- **Title:**
- **Logline:**
- **Director persona:** (name of a saved persona, or "None")
- **Selected style:**
- **Moodboard references:** (list images/links and what each is for)

## §1 — Universe

- **Universe name:**
- **Genre:**
- **Tone:**
- **Era:**
- **Core conflict:**
- **Magic system / governing principle:** (magic, cosmic order, physics
  — whatever rules the world; "N/A" if nothing plays this role)
- **Technology level:**
- **Rules:** (social rules, taboos, travel limits)
- **History:** (key past events, chronological)
- **Map legend:** (how travel/connectivity works on the map; "N/A" if
  no map)
- **Factions summary:** (one line per faction, or "N/A")
- **Look style refs:** (selected style presets)
- **Look notes:** (palette, light quality, period/material details,
  explicit exclusions)

### Lore glossary

| Term | Meaning |
|---|---|
| | |

## §2 — Map & Factions

*(N/A if this project has no in-universe geography or political
factions — common for explainer/documentary content.)*

### Regions

| Name | Kind | Climate | Terrain | Why it matters | Controlled by |
|---|---|---|---|---|---|
| | | | | | |

### Factions

| Name | Archetype | Influence | Leader | Base region | Agenda | Beliefs | Allies | Rivals | Visual identity |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

## §3 — Places / Environments

### World-level (lore — narrative description of the place)

| Name | Container type | Linked region | Biome | Mood | Purpose | Description | Hazards | Resources | Notes |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |

### Production-level (the shootable visual asset — one row per
environment your scenes actually use)

| ID (`ENV-...`) | Name | Description | Image prompt | Time of day |
|---|---|---|---|---|
| | | | | |

## §4 — Characters

One row per character/deity/narrator that appears anywhere in the
project. `ID` prefix: `CH-` generic character, `DV-` deity/mythic
character — adjust prefixes to fit your own project if neither fits.

| ID | Name | Description | Backstory | Goals | Arc | Personality | Voice notes | Speech style | Design/continuity notes | Voice profile (provider voice ID) |
|---|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | | |

**Outfits** (only if a character wears more than one outfit across the
project):

| Character ID | Outfit name | Outfit description |
|---|---|---|
| | | |

## §5 — Props & Products

| ID (`PR-...`) | Name | Description | Image prompt | State notes | Branding color notes | Branding application notes |
|---|---|---|---|---|---|---|
| | | | | | | |

## §6 — Project-wide branding/look

- **Style references:** (image refs used as the generation style lock)
- **Style weight:** (0–1000)
- **Model params string:** (e.g. Midjourney flags)
- **Production format:** (aspect ratio / look / casting template id)

## §7 — Director / Creative DNA (default for the whole project)

- **Director mode:**
- **Emotional vector:**
- **Pacing mode:**
- **Character energy:**
- **Camera behavior:**
- **Edit rhythm:**
- **Lighting intent:**
- **Notes:** (exceptions to the default — e.g. "treat X-type scenes
  differently")

## §8 — Script

Plain-text screenplay goes in the app's Script phase directly — see
`SCRIPT_FORMAT_RULES.md`. Not duplicated here.

## §11 — Chapters / Batches

| Reel name (`"Batch NN — Scenes X-Y"`) | Scene range | Scene-code prefix |
|---|---|---|
| | | |

## §12f — Research & sourcing

| Source URL | Title | Tags |
|---|---|---|
| | | |

## §13 — Marketing / extra deliverables

*(Usually filled in later, once scenes exist — leave blank for now or
note planned deliverables.)*

| Category (poster/thumbnail/social_media/promo/custom) | Name | Linked reference IDs | Aspect ratio |
|---|---|---|---|
| | | | |

## Reference ID registry

Keep this updated as you add entries across §3–§5 and across batches —
this is how you avoid ID collisions or duplicate entities with
different IDs later.

| ID | Type | Name | First appears (batch/scene) |
|---|---|---|---|
| | | | |

## Optional/advanced layers — fill only if you use them

- **Scene Map (blocking)** — floor plan, character/camera placement,
  shot list, per scene with staging. Not bible-level; per-scene use.
- **Set Design (3D previs)** — full 3D camera/lighting setup for a
  recurring physical set. Project-level if a set recurs across scenes.
- **Avatar (presenter)** — if the project uses an on-camera AI
  presenter/narrator rather than a voiced-only narrator.
- **Microdrama Studio** — a separate pipeline entirely; only relevant
  if producing commercial vertical short-drama. See
  `PRODUCTION_BIBLE_FORMAT.md` §18.
