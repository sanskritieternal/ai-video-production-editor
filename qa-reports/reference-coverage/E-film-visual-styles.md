# Report E: the AI Film Visual Styles master file against the app

Read-only comparison. App source: `F:\ai-video-look-pictures`, detached HEAD `c1b0897` (merge of PR #143, `package.json` 3.2.145, 2026-12-01), which is the same commit as `origin/main`. Nothing in any repository was changed. Nothing was run in the app: every statement below comes from reading source, the plan, the tracker and the changelog, or from small scripts that import the app's own film look modules (`node` on `src/data/filmLookData.ts` and `src/services/filmLook.ts`). Where something rests only on a plan or tracker note (for example a live render test), the row says so.

## 1. Source

| Item | Value |
|---|---|
| File | `F:\AI video improvement\AI_FILM_VISUAL_STYLES_MASTER_COVERAGE.md` |
| Size | 95,540 bytes, 3139 lines |
| Headings | 46 level-2 headings (the subtitle plus 45 numbered sections), 236 level-3 headings |
| Kinds of section | Guidance, rules or process: 24 sections; Dimensions and settings: 3 sections; Options (named looks): 17 sections; Seed list (repeats sections 5 to 21): 1 section |
| Seed list (section 23) | 259 numbered entries, counted by script (the file says 259) |
| Named items in sections 5 to 21 | 295 rows counted by script and by hand: 6 core, 18 colour families, 10 + 11 + 16 film (7.1, 7.2, 7.3), 13 tonal, 25 lighting, 19 mood, 13 nature, 15 documentary, 21 genre, 20 spiritual, 15 era, 12 modern, 26 optical, 17 lens, 13 time of day, 8 editorial, 16 experimental, plus VHS Retro which only the seed list names. Heading-based sections were counted from the `###` headings, table-based ones from the table rows; all agree with the rows below. |
| What the app side is | The Film look tab (Script step, Visual Style) and its code: `src/data/filmLookData.ts`, `src/services/filmLook.ts`, `src/components/FilmLookPanel.tsx`; plan `future-improvements/32-film-look-layer.md`; tracker rows APP-121 (Completed, 3.2.125) and APP-150 (Pending, "what the first version leaves out"); CHANGELOG entries for 3.2.125 and 3.2.127. For items the file also treats as looks (lighting, lens, time of day, art styles, chips, post effects) the matching option lists were read too. |

The file's own sections, with the line where each starts:

| No. | Title | Line | Kind |
|---|---|---|---|
| 1 | Purpose | 14 | Guidance, rules or process |
| 2 | Terminology | 82 | Guidance, rules or process |
| 3 | System Architecture: Style Layers | 139 | Dimensions and settings |
| 4 | Master Taxonomy | 207 | Guidance, rules or process |
| 5 | Core Cinematic Looks | 301 | Options (named looks) |
| 6 | Color-Family Looks | 414 | Options (named looks) |
| 7 | Film Stock & Analog Looks | 516 | Options (named looks) |
| 8 | Contrast & Tonal Looks | 630 | Options (named looks) |
| 9 | Lighting-Based Film Looks | 697 | Options (named looks) |
| 10 | Atmosphere & Emotional Mood | 783 | Options (named looks) |
| 11 | Nature & Environmental Looks | 877 | Options (named looks) |
| 12 | Documentary Film Looks | 947 | Options (named looks) |
| 13 | Genre Film Looks | 1004 | Options (named looks) |
| 14 | Spiritual, Sacred & Mythological Film Looks | 1113 | Options (named looks) |
| 15 | Vintage, Retro & Era Looks | 1227 | Options (named looks) |
| 16 | Modern, Premium & Digital Cinema Looks | 1288 | Options (named looks) |
| 17 | Optical & Image Effects | 1353 | Options (named looks) |
| 18 | Lens & Camera Character Looks | 1436 | Options (named looks) |
| 19 | Time-of-Day Looks | 1493 | Options (named looks) |
| 20 | Industry & Editorial Looks | 1519 | Options (named looks) |
| 21 | Experimental & Abstract Looks | 1562 | Options (named looks) |
| 22 | Cultural & Regional Cinema-Inspired Looks | 1616 | Guidance, rules or process |
| 23 | Master Preset Collection: Recommended Initial Library | 1651 | Seed list (repeats sections 5 to 21) |
| 24 | Preset Types & Compatibility | 1968 | Guidance, rules or process |
| 25 | Style Blending | 2048 | Guidance, rules or process |
| 26 | Style Intensity | 2126 | Dimensions and settings |
| 27 | Scene-Aware Adaptation | 2162 | Dimensions and settings |
| 28 | AI Prompt Generation Framework | 2237 | Guidance, rules or process |
| 29 | Negative Prompt / Avoidance Rules | 2331 | Guidance, rules or process |
| 30 | Film Look Bible | 2376 | Guidance, rules or process |
| 31 | Style Metadata Schema | 2436 | Guidance, rules or process |
| 32 | UI / UX Coverage | 2543 | Guidance, rules or process |
| 33 | Production Consistency Workflow | 2626 | Guidance, rules or process |
| 34 | AI Video Temporal Consistency | 2666 | Guidance, rules or process |
| 35 | Model-Agnostic and Model-Specific Prompt Output | 2696 | Guidance, rules or process |
| 36 | Style Governance & Versioning | 2726 | Guidance, rules or process |
| 37 | Accessibility, Performance & Practical Controls | 2758 | Guidance, rules or process |
| 38 | Recommended Product Navigation | 2787 | Guidance, rules or process |
| 39 | Suggested Database Entities | 2819 | Guidance, rules or process |
| 40 | API / System Operations (Conceptual) | 2922 | Guidance, rules or process |
| 41 | Quality Assurance Checklist | 2954 | Guidance, rules or process |
| 42 | Recommended Defaults | 3012 | Guidance, rules or process |
| 43 | Final System Rules | 3039 | Guidance, rules or process |
| 44 | Recommended Build Order | 3071 | Guidance, rules or process |
| 45 | Final Recommendation | 3114 | Guidance, rules or process |

Two things about the file itself that matter for reading the numbers:
- Section 6 names 18 colour families, but the taxonomy in section 4 lists only 17 of them (Obsidian is in neither FS02 nor FS03). Section 8 (13 tonal looks) is not in the seed list at all, and the seed list leaves out Underlight, Practical Light, Bounce Light, Studio Softbox and Mixed Lighting, which section 9 has.
- Plan 32 says that only the first 2,000 lines (to section 24) were read. The sections about blending, intensity controls, scene adaptation, the Look Bible, governance and the interface (25 to 45) were not read when the design was made. APP-150 later lists several of them as open (per-shot override, Look Bible, style test set, scene adaptation, blend ratios, drift check), so someone did read them afterwards, but the plan text itself was never updated.

## 2. Summary numbers

How the rows were counted. Part A is every named look or effect in sections 5 to 21 (one row per appearance in a section, plus VHS Retro, which only the seed list names): 295 rows. Part B is the file's dimensions: the 12 style layers, the intensity bands and controls, the 10 scene-adaptation conditions: 36 rows. Part C is guidance, rules, process and interface lists: 293 rows. Total 624 rows. For Part C, "Covered" means the app follows the rule or has the feature.

| Group | Covered | Covered differently | Not covered by decision | Not covered, no reason recorded | Total |
|---|---|---|---|---|---|
| Part A named looks and effects (sections 5 to 21 and VHS Retro) | 142 | 108 | 0 | 45 | 295 |
| Part B dimensions (sections 3, 26, 27) | 10 | 11 | 15 | 0 | 36 |
| Part C guidance, rules, process, interface | 88 | 89 | 29 | 87 | 293 |
| **All rows** | 240 | 208 | 44 | 132 | 624 |

Part A in plain terms: 250 of 295 (85 percent) have a named option or another way in the app; 142 (48 percent) have a named option with the same meaning; 45 have none. None of the 45 gaps has a recorded decision behind it (APP-150 lists no named look; one row has a partial reason).

### Part A by section

| Section | Covered | Covered differently | Not covered by decision | Not covered, no reason | Total |
|---|---|---|---|---|---|
| §5 Core cinematic looks (FS01) | 6 | 0 | 0 | 0 | 6 |
| §6 Colour-family looks (FS02, FS03) | 18 | 0 | 0 | 0 | 18 |
| §7.1 Film stock and analog: format and era character (FS04) | 7 | 2 | 0 | 1 | 10 |
| §7.2 Film stock and analog: stock-inspired profiles (FS04) | 10 | 1 | 0 | 0 | 11 |
| §7.3 Analog artifacts (independent toggles, off by default in clean looks) | 6 | 9 | 0 | 1 | 16 |
| §8 Contrast and tonal looks (FS05) | 5 | 5 | 0 | 3 | 13 |
| §9 Lighting-based film looks (FS06) | 22 | 2 | 0 | 1 | 25 |
| §10 Atmosphere and emotional mood (FS07) | 6 | 8 | 0 | 5 | 19 |
| §11 Nature and environmental looks (FS08) | 6 | 3 | 0 | 4 | 13 |
| §12 Documentary film looks (FS09) | 2 | 12 | 0 | 1 | 15 |
| §13 Genre film looks (FS10) | 5 | 15 | 0 | 1 | 21 |
| §14 Spiritual, sacred and mythological film looks (FS11) | 2 | 9 | 0 | 9 | 20 |
| §15 Vintage, retro and era looks (FS12) | 3 | 10 | 0 | 2 | 15 |
| §16 Modern, premium and digital cinema looks (FS13) | 5 | 4 | 0 | 3 | 12 |
| §17 Optical and image effects (FS14) | 13 | 7 | 0 | 6 | 26 |
| §18 Lens and camera character looks (FS15) | 10 | 6 | 0 | 1 | 17 |
| §19 Time-of-day looks (FS16) | 8 | 3 | 0 | 2 | 13 |
| §20 Industry and editorial looks (FS17) | 1 | 6 | 0 | 1 | 8 |
| §21 Experimental and abstract looks (FS18) | 6 | 6 | 0 | 4 | 16 |
| §23 Seed list entries that have no table of their own | 1 | 0 | 0 | 0 | 1 |
| **Part A total** | 142 | 108 | 0 | 45 | 295 |

### The file's own count: the 259-entry seed list (section 23)

The seed list repeats names from sections 5 to 21. Each of its 259 entries was matched to the row of the same name (VHS Retro has its own row). Sections 8 (tonal, 13 items), 22, the analog toggles in 7.3 (except Fine Grain), Underlight, Practical Light, Bounce Light, Studio Softbox and Mixed Lighting are not in the seed list.

| Seed list | Covered | Covered differently | Not covered by decision | Not covered, no reason | Total |
|---|---|---|---|---|---|
| 259 seed entries | 127 | 92 | 0 | 40 | 259 |
| Part A rows that are not seed entries | 15 | 16 | 0 | 5 | 36 |

Reading the seed numbers: the app's film look library has 79 entries, but a seed entry counts as Covered when any option in the app has the same meaning (film look, lighting preset, lens preset, art style, camera preset). That is why 127 of 259 are Covered although the film look library is smaller. Entries that only a chip, an art style or a combination can approximate are Covered differently.

### Part A by the file's own categories (FS01 to FS20)

| Category | Covered | Covered differently | Not covered by decision | Not covered, no reason | Total |
|---|---|---|---|---|---|
| FS01 Core Cinematic Looks | 6 | 0 | 0 | 0 | 6 |
| FS02 Color-Family Looks (9 named in taxonomy) | 9 | 0 | 0 | 0 | 9 |
| FS03 Palette and Color Science (8 named in taxonomy) | 8 | 0 | 0 | 0 | 8 |
| (Obsidian: in section 6, in neither FS02 nor FS03) | 1 | 0 | 0 | 0 | 1 |
| FS04 Film Stock and Analog | 23 | 12 | 0 | 2 | 37 |
| FS05 Contrast and Tonality | 5 | 5 | 0 | 3 | 13 |
| FS06 Lighting Looks | 22 | 2 | 0 | 1 | 25 |
| FS07 Atmosphere and Mood | 6 | 8 | 0 | 5 | 19 |
| FS08 Nature and Environment | 6 | 3 | 0 | 4 | 13 |
| FS09 Documentary | 2 | 12 | 0 | 1 | 15 |
| FS10 Genre Cinema | 5 | 15 | 0 | 1 | 21 |
| FS11 Spiritual and Sacred | 2 | 9 | 0 | 9 | 20 |
| FS12 Historical and Retro | 3 | 10 | 0 | 2 | 15 |
| FS13 Modern and Premium Cinema | 5 | 4 | 0 | 3 | 12 |
| FS14 Optical and Image Effects | 13 | 7 | 0 | 6 | 26 |
| FS15 Lens Character | 10 | 6 | 0 | 1 | 17 |
| FS16 Time-of-Day Looks | 8 | 3 | 0 | 2 | 13 |
| FS17 Industry and Editorial | 1 | 6 | 0 | 1 | 8 |
| FS18 Experimental and Abstract | 6 | 6 | 0 | 4 | 16 |
| FS19 Cultural and Regional Cinema | 0 | 0 | 0 | 0 | 0 (no named items; see Part C section 22) |
| FS20 Custom and Hybrid Looks | 0 | 0 | 0 | 0 | 0 (no named items; see Part C sections 24, 36) |

### Part B and Part C by section

| Section | Covered | Covered differently | Not covered by decision | Not covered, no reason | Total |
|---|---|---|---|---|---|
| §3 The 12 style layers (what a look is made of) | 3 | 8 | 1 | 0 | 12 |
| §26 Style intensity | 7 | 0 | 7 | 0 | 14 |
| §27 Scene-aware adaptation | 0 | 3 | 7 | 0 | 10 |
| §1 Purpose, core principle, outcomes (§1, §1.1, §1.2) | 4 | 5 | 1 | 2 | 12 |
| §2 Terminology (15 terms) | 1 | 2 | 0 | 1 | 4 |
| §4 Master taxonomy (FS01 to FS20) | 0 | 0 | 0 | 1 | 1 |
| §22 Cultural and regional cinema-inspired looks (FS19) | 0 | 2 | 0 | 2 | 4 |
| §24 Preset types and compatibility | 11 | 7 | 0 | 2 | 20 |
| §25 Style blending | 15 | 8 | 2 | 2 | 27 |
| §28 AI prompt generation framework | 2 | 3 | 0 | 0 | 5 |
| §29 Negative prompt and avoidance rules | 2 | 1 | 0 | 0 | 3 |
| §30 Film Look Bible | 1 | 2 | 1 | 0 | 4 |
| §31 Style metadata schema | 2 | 3 | 2 | 6 | 13 |
| §32 UI and UX coverage: Film Styles library (14) | 1 | 4 | 1 | 8 | 14 |
| §32 Style editor (19) | 7 | 7 | 2 | 3 | 19 |
| §32 Preview modes (8) | 0 | 0 | 0 | 8 | 8 |
| §32 Production controls (11) | 2 | 0 | 3 | 6 | 11 |
| §32 States (12) | 4 | 0 | 0 | 8 | 12 |
| §33 Production consistency workflow (17 steps and test matrix) | 7 | 3 | 7 | 1 | 18 |
| §34 AI video temporal consistency | 0 | 2 | 1 | 1 | 4 |
| §35 Model-agnostic and model-specific output | 0 | 3 | 0 | 0 | 3 |
| §36 Style governance and versioning | 1 | 0 | 0 | 10 | 11 |
| §37 Accessibility, performance and practical controls | 7 | 3 | 0 | 3 | 13 |
| §38 Recommended product navigation | 0 | 1 | 0 | 0 | 1 |
| §39 Suggested database entities (9) | 0 | 2 | 1 | 6 | 9 |
| §40 API and system operations (25) | 5 | 4 | 3 | 13 | 25 |
| §41 Quality assurance checklist (33 boxes, 7 groups) | 0 | 5 | 2 | 0 | 7 |
| §42 Recommended defaults (16) | 10 | 4 | 1 | 1 | 16 |
| §43 Final system rules (20) | 5 | 11 | 2 | 2 | 20 |
| §44 Recommended build order (4 phases) | 0 | 3 | 0 | 1 | 4 |
| §45 Final recommendation (4 levels and the seed library note) | 1 | 4 | 0 | 0 | 5 |

### What the app has (so the numbers can be read)

All counts below are from source or from importing the modules with `node`.

- **Film look (the part built from this file, APP-121, 3.2.125).** 79 entries in six types: 30 complete looks, 12 palettes, 6 atmospheres, 18 film and medium, 5 tonal, 8 optical (`src/data/filmLookData.ts`, unit-tested in `filmLook.test.ts`). A project holds one primary, at most one lighter secondary, and one layer per other type (so at most one palette, one atmosphere, one film entry, one tonal entry and one optical entry), a strength from 0 to 100 in the file's six bands (default 50), and a lock that covers the film look only. Stored in `storyBible.filmLook`; added to the project style of every picture and video prompt in the Project hub. 12 advisory clash pairs. Two agent tools (`project_get_film_look`, `project_update_film_look`, added in 3.2.127). Trademark-style names are labels only; the prompts are generic (unit-tested).
- **What the film look leaves out on purpose.** Lighting types and lens types are left to the lighting and lens presets (plan 32: "Lighting types are left to the lighting presets (plan 28) and lens types to the lens presets"). One slider "not the spec's per-attribute controls". Entries are "type, name, one-line prompt, avoid list" with "tinted tiles".
- **Open list.** APP-150 (Pending, "Later (plan 32)"): "Per-shot override with a reason; fields in the project package and the generator's production bible; the style test set and the Film Look Bible; scene adaptation (day and night, interior and exterior); blend ratios and per-attribute strengths; a lock check that compares generated frames for drift; a test of the film look on video clips."
- **Other places where the file's items live.**
  - Art styles: 150 looks in 12 groups (51 in `styleData.ts` plus 99 in `styleDataExtra.ts` by id count; the plan says 151), including Technicolor, Polaroid, VHS, Noir, Cyberpunk, Documentary, Glitch Art, Double Exposure, Surrealist, Minimalist and a folk-art group. A separate tab from Film look.
  - Shot lighting presets: 39 (`LIGHTING_PRESET_OPTIONS`, APP-117, 3.2.125), per shot.
  - Lens presets: 18 plus Auto; camera presets: 8 plus Auto; focus options in Camera feel (shallow, deep, soft, rack, pull, held).
  - World page chips: genre, tone and era (with decades 1920s to 2020s, APP-119), which reach prompts as short labels through World > Look (`buildWorldLook`); World > Look also has the project's custom looks, look notes and a never-show list.
  - Timeline post tools: clip filters (grain, halation, bloom, vignette, 7 film LUTs and custom .cube), effects such as Sepia, VHS Texture and Glitch Distortion, transitions such as Film Burn, and the effect engine with Film Emulation, Lens Physics, Optics Lab, Color correction node, AI Photorealizer and Deband. These work on finished clips, not in prompts.

## 3. All items

Status words: Covered = the app has a named option with the same meaning, wherever it sits (film look, art style, lighting, lens, chip, post effect). Covered differently = no option with that name or meaning, but the look can be reached through another option, a combination or a post effect (the Where column says which). Not covered by decision = left out and the plan or tracker says so (quoted). Not covered, no reason recorded = absent, and nothing written explains it; the note gives a likely reason, marked as a guess.

### Part A. Named looks and effects (sections 5 to 21)

#### §5 Core cinematic looks (FS01)

6 items: 6 Covered, 0 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Vivid | Covered | Film look `vivid` (complete) | Prompt and avoid list follow the file ("saturation clipping, neon foliage, colour bleeding, unnatural skin"). |
| Amber | Covered | Film look `amber` (complete) | Matches the file's Amber block almost word for word. Render-tested live (3.2.125, VEO Studio, 70%): warm and golden. |
| Charcoal | Covered | Film look `charcoal` (complete) | Avoid list: crushed blacks, grey skin, muddy shadows, unnecessary fog. |
| Teal | Covered | Film look `teal` (complete) | Teal shadows with restrained warm highlights; avoid list "cyan skin, an overall blue-green tint, over-graded colour". The file also says avoid "formulaic teal-orange separation"; Teal itself is built on teal plus warm, while the app's Western look avoids "orange-teal grading". |
| Natural | Covered | Film look `natural` (complete) | Suited to realistic work. |
| Neutral / Clean | Covered | Film look `neutral-clean` (complete) | The file makes this the default for a new project; the app has no default film look (see section 42 rows). |

#### §6 Colour-family looks (FS02, FS03)

18 items: 18 Covered, 0 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Emerald | Covered | Film look `palette-emerald` (palette layer) | One palette layer at a time. |
| Crimson | Covered | Film look `palette-crimson` (palette layer) |  |
| Cobalt | Covered | Film look `palette-cobalt` (palette layer) |  |
| Violet | Covered | Film look `palette-violet` (palette layer) |  |
| Rose | Covered | Film look `palette-rose` (palette layer) |  |
| Gold | Covered | Film look `palette-gold` (palette layer) |  |
| Silver | Covered | Film look `palette-silver` (palette layer) |  |
| Sepia | Covered | Film look `palette-sepia` (palette layer) | The file's caution (do not imply documentary authenticity by sepia alone) is not in the entry; the entry only avoids "muddy brown, yellow skin". |
| Ivory | Covered | Film look `palette-ivory` (palette layer) |  |
| Earth | Covered | Film look `palette-earth` (palette layer) |  |
| Ice | Covered | Film look `palette-ice` (palette layer) | Clash warning with Amber and Sacred Amber. |
| Neon | Covered | Film look `neon-night` (complete look, named "Neon Night"); lighting preset `neon` | The file types Neon as a palette; the app makes it a complete look. |
| Pastel | Covered | Film look `pastel` (complete look) | The file types Pastel as a palette; the app makes it a complete look. |
| Muted | Covered | Film look `muted` (complete look) | Complete look, not palette. |
| Monochrome | Covered | Film look `monochrome` (complete look) | Complete look, not palette. The file asks to say whether it is neutral, warm, cool or tinted; the app has one black-and-white entry plus the Sepia palette. |
| Tropical | Covered | Film look `palette-tropical` (palette layer) |  |
| Royal | Covered | Film look `royal` (complete look) | Complete look, not palette. |
| Obsidian | Covered | Film look `obsidian` (complete look) | Complete look, not palette. The file lists Obsidian in section 6 but in neither FS02 nor FS03 of its own taxonomy. |

#### §7.1 Film stock and analog: format and era character (FS04)

10 items: 7 Covered, 2 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| 35mm Film | Covered | Film look `film-35mm-organic` (film layer); camera preset `film-35mm` | Organic fine grain, gentle halation. |
| 16mm Film | Covered | Film look `film-16mm-documentary` (film layer); camera preset `film-16mm` |  |
| 8mm / Super 8 | Covered | Film look `film-super-8` ("Super 8 Memory") | A live render drew a visible film-frame border, so "visible film frame borders or sprocket holes" is in its avoid list. |
| Large-format film | Covered | Film look `film-large-format`; camera preset `imax-70mm` |  |
| Vintage film | Covered differently | Era chips (World, Era row, 1920s to 2020s); art styles "Vintage 70s", "Sepia Antique Photograph"; film looks `film-faded`, `film-archive-print` | No generic "Vintage film" entry; era is carried by chips and the faded and archive looks. |
| Clean film | Covered differently | Film looks `film-fine-grain`, `film-35mm-organic`, `premium-digital` | No entry named Clean Film (the file's seed list has one, number 44). |
| Grainy cinema | Covered | Film look `film-heavy-grain` ("Heavy Grain Cinema") | The file's seed list calls it Heavy Grain Cinema. |
| Faded film | Covered | Film look `film-faded` |  |
| Expired film | Not covered, no reason recorded | none | Likely reason (guess): unpredictable colour shifts conflict with the "same palette across every shot" rule. Not named in APP-150. |
| Archive print | Covered | Film look `film-archive-print` | Avoid list "distracting scratches, flicker, visible borders". |

#### §7.2 Film stock and analog: stock-inspired profiles (FS04)

11 items: 10 Covered, 1 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Kodak Vision-inspired | Covered differently | Post effect "Film Emulation" stock "35mm Clean Negative" (timeline, not in the prompt); film look `film-35mm-organic` | No "Vision" entry. It is also missing from the file's own seed list (numbers 25 to 44), which the app followed. |
| Kodak Portra-inspired | Covered | Film look `film-portra-inspired` (label only; prompt is generic) | Brand not in the prompt (unit-tested). Clip filter LUT `kodak-portra-400` exists as a post step. |
| Kodak Ektar-inspired | Covered | Film look `film-ektar-inspired` | Label only, generic prompt. |
| Ektachrome-inspired | Covered | Film look `film-ektachrome-inspired` | Label only, generic prompt. |
| Fujifilm-inspired | Covered | Film look `film-fuji-inspired` | Label only, generic prompt. |
| Fuji 400-inspired | Covered | Film look `film-fuji-inspired` (merged); clip LUT `fuji-400h` | The file's seed list has one "Fuji-Inspired", so the two rows share one entry. |
| CineStill-inspired | Covered | Film look `film-cinestill-inspired` ("CineStill-inspired Night"); clip LUT `cinestill-800t` |  |
| Polaroid-inspired | Covered | Film look `film-polaroid` ("Polaroid Memory"); art style "Polaroid" | Avoid "a visible photo border or frame". |
| Technicolor-inspired | Covered | Film look `film-technicolor-inspired`; art style "Technicolor" |  |
| Bleach-bypass-inspired | Covered | Film look `film-bleach-bypass`; clip LUT `bleach-bypass` |  |
| Cross-process-inspired | Covered | Film look `film-cross-process` |  |

#### §7.3 Analog artifacts (independent toggles, off by default in clean looks)

16 items: 6 Covered, 9 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Fine grain | Covered | Film look `film-fine-grain`; clip filter "grain" slider |  |
| Medium grain | Covered differently | Clip filter "grain" slider (post); Film Emulation effect "Grain Amount" and grain profiles | No medium step in the film look: only Fine Grain Cinema and Heavy Grain Cinema. |
| Coarse grain | Covered | Film look `film-heavy-grain` |  |
| Gate weave | Covered differently | Film Emulation effect "Gate Weave" (post); prompt text of `film-super-8` ("gentle gate wobble feel") | No toggle in the film look. |
| Flicker | Covered differently | Film Emulation effect "Exposure Flicker" (post) | The film look prompt asks for the opposite on purpose ("stable and without flicker"), as the file's temporal rule says. |
| Dust | Covered differently | Film Emulation effect "Dust / Specks" (post); `film-archive-print` ("fine dust and light wear") | The atmosphere entry "Dust" is dust in the air, not film dust. |
| Scratches | Covered differently | Film Emulation effect "Scratches" (post) | Looks list heavy and distracting scratches as things to avoid. |
| Film burn | Covered differently | Transition "Film Burn" (timeline) | No film look entry. |
| Light leaks | Covered | Film look `optical-light-leak` |  |
| Halation | Covered | Film look `optical-halation`; clip filter "halation"; Film Emulation halation profiles |  |
| Print fading | Covered | Film look `film-faded` |  |
| Color shift | Covered differently | Film look `film-cross-process`; Film Emulation printer lights (post) |  |
| Vignetting | Covered | Film look `optical-vignette`; clip filter "vignette" |  |
| Frame-edge imperfections | Not covered, no reason recorded | none | Partial reason on record, not an explicit exclusion: after a live render, "Super 8 drew a visible film-frame border, so 'visible film frame borders' was added to its avoid list" (plan 32); the app asks models not to draw frame borders. |
| Softness | Covered differently | Film looks `optical-soft-glow`, `tonal-soft-contrast`; Camera feel "Soft focus" | No plain "softness" entry. |
| Exposure fluctuation | Covered differently | Film Emulation effect "Exposure Flicker" (post only) |  |

#### §8 Contrast and tonal looks (FS05)

13 items: 5 Covered, 5 Covered differently, 0 Not covered by decision, 3 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| High Contrast | Covered | Film look `tonal-high-contrast` (tonal layer) |  |
| Low Contrast | Covered | Film look `tonal-soft-contrast` ("Soft Contrast") | Name differs. |
| High Key | Covered | Film look `tonal-high-key`; lighting preset `high_key` |  |
| Low Key | Covered | Film look `tonal-low-key`; lighting preset `dramatic` |  |
| Matte | Covered | Film look `tonal-matte` |  |
| Punchy | Covered differently | Film looks `vivid`, `film-ektar-inspired` ("punchy clean colour"); World tone chip "High-contrast" | No tonal entry named Punchy. |
| Flat | Not covered, no reason recorded | none | Likely reason (guess): the first version kept five tonal entries; Flat is a grading base, and Neutral Clean gives a plain start. |
| Crushed Blacks | Not covered, no reason recorded | none (appears only in avoid lists of Charcoal, Obsidian, Noir and others) | Likely reason (guess): deliberately avoided; the file itself says "use sparingly". |
| Soft Blacks | Not covered, no reason recorded | none; closest `tonal-matte`, `prestige-drama` | Likely reason (guess): five tonal entries only. |
| Washed Out | Covered differently | World tone chip "Washed-out"; film looks `film-faded`, `pastel` | No tonal entry. |
| Bleached | Covered differently | Film look `film-bleach-bypass` | Same character (desaturated, strong tonal structure). |
| Clean Crisp | Covered differently | Film looks `neutral-clean`, `premium-digital` |  |
| Soft Diffused | Covered differently | Film looks `optical-soft-glow`, `ethereal`, `dreamlike`; lighting preset `diffused` |  |

#### §9 Lighting-based film looks (FS06)

25 items: 22 Covered, 2 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Golden Hour | Covered | Lighting preset `golden` (per shot) | By design the film look has no lighting type: "Lighting types are left to the lighting presets (plan 28)" (plan 32). |
| Blue Hour | Covered | Lighting preset `blue_hour` |  |
| Sunrise | Covered | Lighting preset `sunrise` ("Sunrise / Dawn") |  |
| Sunset | Covered | Lighting preset `sunset` ("Sunset / Dusk") |  |
| Moonlight | Covered | Lighting preset `moonlight` |  |
| Candlelight | Covered | Lighting preset `candle` |  |
| Firelight | Covered | Lighting preset `firelight` |  |
| Soft Window Light | Covered | Lighting preset `natural` ("Natural / Window") |  |
| Overcast | Covered | Lighting preset `overcast` |  |
| Hard Sun | Covered | Lighting preset `hard` ("Hard Light", prompt "harsh sun, noon daylight") |  |
| Rembrandt | Covered | Lighting preset `rembrandt` |  |
| Chiaroscuro | Covered | Lighting preset `chiaroscuro` |  |
| Rim Light | Covered | Lighting preset `rim` |  |
| Backlight | Covered differently | Lighting presets `rim` (prompt says "backlight, halo effect"), `silhouette` | No separate Backlight preset. |
| Silhouette | Covered | Lighting preset `silhouette` |  |
| Top Light | Covered | Lighting preset `top` |  |
| Underlight | Covered | Lighting preset `underlight` |  |
| Neon | Covered | Lighting preset `neon`; film look `neon-night` |  |
| Practical Light | Covered | Lighting preset `practical` |  |
| Volumetric | Covered | Lighting preset `volumetric` | The file's rule "no rays unless requested" holds: rays only come in when this preset is picked. |
| Bounce Light | Covered | Lighting preset `bounce` |  |
| Haze Light | Covered differently | Lighting presets `soft_mist`, `volumetric`; film look `atmosphere-haze` | No preset by this name. |
| Bioluminescent | Covered | Lighting preset `biolum` |  |
| Studio Softbox | Covered | Lighting preset `studio` ("softbox illumination") |  |
| Mixed Lighting | Not covered, no reason recorded | none | Likely reason (guess): not on the 20-light list that plan 28 took from a different file (36 lighting styles). |

#### §10 Atmosphere and emotional mood (FS07)

19 items: 6 Covered, 8 Covered differently, 0 Not covered by decision, 5 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Dreamlike | Covered | Film look `dreamlike` |  |
| Ethereal | Covered | Film look `ethereal` |  |
| Mystical | Not covered, no reason recorded | none (only a Microdrama template uses the word) | Likely reason (guess): outside the first 30 complete looks. |
| Enchanted | Not covered, no reason recorded | none | Likely reason (guess): the file says use with explicit fantasy context; left out of the first version. |
| Haunting | Covered differently | World tone chip "Haunted"; film look `horror` | No look named Haunting. |
| Melancholic | Covered | Film look `melancholic`; World tone chip "Melancholic" |  |
| Nostalgic | Covered | Film look `nostalgic`; World tone chip "Nostalgic" |  |
| Romantic | Covered | Film look `romantic-cinema`; World tone chip "Romantic" |  |
| Tranquil | Covered differently | World tone chips "Calm and grounded", "Meditative"; genre chip "Meditation and relaxation" | No look. |
| Hypnotic | Not covered, no reason recorded | none | Likely reason (guess): outside the first 30 complete looks. |
| Epic | Covered | Film look `epic`; World tone chip "Epic" |  |
| Intimate | Covered differently | World tone chip "Intimate" (narrative voice row); lens preset `85mm` | No look. |
| Tense | Covered differently | World tone chip "Tense" | No look. |
| Apocalyptic | Covered differently | World genre chip "Post-apocalyptic"; art style "Post-Apocalyptic Wasteland" | No look. |
| Hopeful | Covered differently | World tone chip "Hopeful" | No look. |
| Liminal | Not covered, no reason recorded | none | Likely reason (guess): outside the first 30 complete looks. |
| Brutalist | Covered differently | Art styles "Neon Brutalist", "Dystopian Concrete" | No look. |
| Minimalist | Covered differently | Art style "Minimalist" | No film look. |
| Maximalist | Not covered, no reason recorded | none | Likely reason (guess): outside the first 30 complete looks. |

#### §11 Nature and environmental looks (FS08)

13 items: 6 Covered, 3 Covered differently, 0 Not covered by decision, 4 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Botanical Cinema | Covered | Film look `botanical-cinema` | Avoid "uniform green grading, artificial green, random god rays". |
| Forest Cinema | Covered | Film look `forest-cinema` |  |
| Rain Cinema | Covered | Film look `atmosphere-rain` (atmosphere layer) | The file's rule (no rain in a dry scene) holds because it is an optional layer. |
| Mist & Fog | Covered | Film looks `atmosphere-mist`, `atmosphere-haze`; lighting preset `soft_mist` |  |
| Oceanic | Not covered, no reason recorded | none | Likely reason (guess): outside the first 30 complete looks. |
| Desert Cinema | Covered differently | Film look `western`; art styles "Desert Epic", "Sun-Bleached Western"; lighting `hard` | No Desert look. |
| Himalayan / Alpine | Not covered, no reason recorded | none (palette `palette-ice` and art style "Cold Nordic Drama" come near) | Likely reason (guess): outside the first 30 complete looks. |
| Tropical | Covered | Film look `palette-tropical` |  |
| Earth / Soil | Covered | Film look `palette-earth` |  |
| Wildlife Documentary | Covered differently | Art style "Nature Documentary Wide"; genre chip "Wildlife documentary"; film look `cinematic-documentary` | No film look of that name. |
| Macro Nature | Covered differently | Lens preset `macro-100`; art style "Macro Miniature"; genre chip "Botanical macro" |  |
| Sacred Nature | Not covered, no reason recorded | none | Likely reason (guess): needs the reverent restraint the file asks for; not attempted in the first version. |
| Slow Nature | Not covered, no reason recorded | none (camera speed "Very slow" in camera feel is separate) | Likely reason (guess): outside the first 30 complete looks. |

#### §12 Documentary film looks (FS09)

15 items: 2 Covered, 12 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Cinematic Documentary | Covered | Film look `cinematic-documentary`; art style "Documentary" |  |
| Natural History | Covered differently | Art style "Nature Documentary Wide"; genre chip "Nature documentary" | No film look. |
| Investigative | Covered differently | Genre chips "Investigative documentary", "True crime documentary" |  |
| Observational | Covered differently | Genre chip "Observational documentary"; film look `natural` |  |
| Historical | Covered differently | Genre chip "History documentary"; art styles "Historical Drama", "Archive Newsreel" |  |
| Archival | Covered | Film look `film-archive-print`; art style "Archive Newsreel" |  |
| Biographical | Covered differently | Genre chip "Biography" |  |
| Scientific | Covered differently | Genre chips "Science documentary", "Science explainer" |  |
| Ethnographic | Covered differently | Genre chip "Ethnographic documentary" |  |
| Travel | Covered differently | Genre chip "Travel and culture"; art style "Travel Magazine Photography" |  |
| Social | Covered differently | Genre chip "Social documentary" |  |
| Editorial | Covered differently | Film looks `prestige-drama`, `luxury` | No documentary-editorial look. |
| Reconstruction | Not covered, no reason recorded | none (only a World template mentions the word) | Likely reason (guess): this is a labelling rule, not a look; no flag marks footage as a recreation. |
| Mystery | Covered differently | Genre chips "Mystery", "True crime documentary" |  |
| Minimalist | Covered differently | Art style "Minimalist" |  |

#### §13 Genre film looks (FS10)

21 items: 5 Covered, 15 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Horror | Covered | Film look `horror` |  |
| Folk Horror | Covered differently | Genre chip "Folk horror"; art style "Folk Horror Pastoral" | No film look. |
| Psychological Thriller | Covered differently | Genre chip "Psychological thriller"; art style "Psychological Horror" |  |
| Crime | Covered differently | Genre chips "Noir crime", "Detective mystery", "Police procedural" |  |
| Noir | Covered | Film look `noir`; art style "Black and White" |  |
| Neo-Noir | Covered differently | Genre chip "Neo-noir"; art style "Neon Noir"; film looks `noir` plus `neon-night` |  |
| Science Fiction | Covered | Film look `science-fiction` |  |
| Cyberpunk | Covered differently | Art style "Cyberpunk"; genre chip "Cyberpunk"; lighting `neon`; film look `neon-night` | No film look named Cyberpunk. |
| High Fantasy | Covered differently | Genre chip "High fantasy"; art style "Hand-Painted Game Fantasy" |  |
| Dark Fantasy | Covered differently | Genre chip "Dark fantasy"; art style "Dark Fairy Tale" |  |
| Epic Fantasy | Covered differently | Film look `epic`; genre chip "High fantasy" |  |
| Adventure | Covered differently | Genre chips "Survival adventure", "Expedition"; film look `vivid` (the file lists adventure as best use) |  |
| Western | Covered | Film look `western`; art style "Sun-Bleached Western" |  |
| Neo-Western | Not covered, no reason recorded | none (no chip either) | Likely reason (guess): one Western look was judged enough. |
| Historical Drama | Covered differently | Art style "Historical Drama"; genre chip "Period drama" |  |
| War Cinema | Covered differently | Art style "Gritty War Realism"; genre chip "War drama" |  |
| Romantic Cinema | Covered | Film look `romantic-cinema` |  |
| Coming-of-Age | Covered differently | Genre chip "Coming-of-age" |  |
| Sports Cinema | Covered differently | Genre chip "Sports drama"; art style "Sports Anime Energy" |  |
| Gangster / Mafia | Covered differently | Genre chip "Gangster" |  |
| Comedy | Covered differently | Genre chips "Romantic comedy", "Black comedy" and others (row "Comedy and satire") |  |

#### §14 Spiritual, sacred and mythological film looks (FS11)

20 items: 2 Covered, 9 Covered differently, 0 Not covered by decision, 9 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Divine Gold | Covered | Film look `divine-gold` | Avoid list carries the file's cautions (no generic fantasy rays, no uncontrolled aura). |
| Sacred Amber | Covered | Film look `sacred-amber` | Avoid "automatic divine rays, orange clipping, modern objects". |
| Temple Noir | Not covered, no reason recorded | none | Likely reason (guess): the file asks for research-led, non-clichéd treatment; the first version took two sacred looks. |
| Celestial | Not covered, no reason recorded | none | Likely reason (guess): the file asks for research-led, non-clichéd treatment; the first version took two sacred looks. |
| Cosmic Divine | Not covered, no reason recorded | none | Likely reason (guess): the file asks for research-led, non-clichéd treatment; the first version took two sacred looks. |
| Himalayan Mysticism | Not covered, no reason recorded | none | Likely reason (guess): the file asks for research-led, non-clichéd treatment; the first version took two sacred looks. |
| Vedic Fire | Covered differently | Lighting `firelight`; film looks `sacred-amber` plus `atmosphere-smoke` | Combination only, not render-tested. The file says do not invent ritual actions. |
| Lotus Serenity | Not covered, no reason recorded | none | Combination only, not render-tested. The file says do not invent ritual actions. |
| Bhakti Cinema | Covered differently | Genre chip "Devotional film" (APP-191); film look `sacred-amber` | Combination only. |
| Epic Puranic | Covered differently | Film looks `epic` plus `divine-gold`; art styles "Indian Miniature Painting", "Tanjore Gold-Leaf Painting"; genre chip "Mythology retelling" | The file requires iconography accuracy, which a look cannot give. |
| Ancient Bharatiya | Covered differently | Film looks `palette-earth`, `muted`; era chip "Ancient world" | Combination only. |
| Mystical India | Not covered, no reason recorded | none | Likely reason (guess): the file warns against "stereotyped props and unsupported cultural symbols". |
| Krishna Blue | Covered differently | Film looks `palette-cobalt` plus `divine-gold` (secondary) | Combination only. Skin colour belongs to the character sheet. |
| Shiva Ash | Covered differently | Film looks `charcoal` plus `atmosphere-smoke` | Combination only. |
| Devi Radiance | Covered differently | Film looks `palette-crimson` plus `divine-gold` (secondary) | Combination only. |
| Ramayana Epic | Not covered, no reason recorded | none | Likely reason (guess): needs character and setting continuity, which is a bible matter, not a look. |
| Spiritual Minimalism | Covered differently | Art style "Minimalist"; film looks `natural`, `palette-ivory` |  |
| Mandala Cosmic | Not covered, no reason recorded | none | Likely reason (guess): outside the first 30 complete looks. |
| Aura Cinema | Not covered, no reason recorded | none | Likely reason (guess): the file says aura only on explicit request; the film look instead avoids "uncontrolled aura". |
| Divine Dreamscape | Covered differently | Film looks `dreamlike`, `ethereal`, `pastel` | Combination only. |

#### §15 Vintage, retro and era looks (FS12)

15 items: 3 Covered, 10 Covered differently, 0 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| 1920s Silent Film | Covered differently | Era chip "1920s"; art style "Silent Film Era"; film looks `monochrome`, `film-archive-print` |  |
| 1930s Classic | Covered differently | Era chip "1930s"; film looks `monochrome`, `tonal-soft-contrast` |  |
| 1940s Noir | Covered differently | Era chip "1940s"; film look `noir`; art style "Black and White" |  |
| 1950s Technicolor-inspired | Covered | Film look `film-technicolor-inspired`; art style "Technicolor"; era chip "1950s" |  |
| 1960s European-inspired | Covered differently | Era chip "1960s"; film look `natural` |  |
| 1970s Grit | Covered differently | Era chip "1970s"; art style "Vintage 70s"; film look `film-16mm-documentary` |  |
| 1980s Cinema | Covered differently | Era chip "1980s"; art styles "Slasher 80s Neon", "Synthwave" |  |
| 1990s Film | Covered differently | Era chip "1990s"; film looks `film-35mm-organic`, `nostalgic` |  |
| 2000s Digital | Covered differently | Era chip "2000s"; film look `premium-digital` |  |
| Retro Futurism | Covered | Art style "Retro-Futurism" (id `retrofuturism`) | Art style, not film look. |
| Vintage Bollywood-inspired | Not covered, no reason recorded | none | Likely reason (guess): needs the research-led profile the file asks for in section 22 before it is a look. |
| Classic Indian Cinema-inspired | Not covered, no reason recorded | none | Likely reason (guess): needs the research-led profile the file asks for in section 22 before it is a look. |
| Old TV | Covered differently | Film look `film-vhs`; art styles "VHS", "CRT Screen Glow"; effect "VHS Texture" |  |
| Super 8 Memory | Covered | Film look `film-super-8` |  |
| Archive Restoration | Covered differently | Film looks `film-archive-print`, `film-faded` | No "restored" entry. |

#### §16 Modern, premium and digital cinema looks (FS13)

12 items: 5 Covered, 4 Covered differently, 0 Not covered by decision, 3 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Large Format | Covered | Film look `film-large-format`; camera preset `imax-70mm` |  |
| IMAX-Inspired | Covered | Camera preset `imax-70mm` ("IMAX 70mm") | Camera preset, not a film look. The file says not to treat IMAX as a colour preset, and the app does not. |
| Anamorphic | Covered | Lens preset `anamorphic-40`; film look `optical-anamorphic-flare`; production format "feature" suffix "anamorphic 2.39:1" |  |
| Premium Digital | Covered | Film look `premium-digital` |  |
| HDR-Inspired | Covered differently | Film look `premium-digital` ("wide dynamic range") | No entry; the avoid lists name "fake HDR". |
| Photoreal Cinema | Covered differently | Film look `natural`; the app's Photoreal check | No entry by this name. |
| Hyperreal | Not covered, no reason recorded | none | Likely reason (guess): conflicts with the app's plastic-skin guards; not on the first list. |
| Glossy Cinema | Covered differently | Film look `luxury`; World tone chip "Glossy" |  |
| Prestige Drama | Covered | Film look `prestige-drama` |  |
| Editorial Modern | Not covered, no reason recorded | none (genre chip "Fashion film" and format suffixes only) | Likely reason (guess): outside the first 30 complete looks. |
| Minimal Cinema | Covered differently | Art style "Minimalist" |  |
| Immersive Cinema | Not covered, no reason recorded | none | Likely reason (guess): about layered depth, which is camera and composition, not colour or tone. |

#### §17 Optical and image effects (FS14)

26 items: 13 Covered, 7 Covered differently, 0 Not covered by decision, 6 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Bloom | Covered | Film look `optical-bloom`; clip filter "bloom" |  |
| Halation | Covered | Film look `optical-halation`; clip filter "halation" |  |
| Lens Flare | Covered | Film look `optical-lens-flare` |  |
| Anamorphic Flare | Covered | Film look `optical-anamorphic-flare` |  |
| Chromatic Aberration | Covered differently | Post effects "Lens Physics" and "Optics Lab" (Chromatic Aberration, Lateral CA, Axial CA) | No film look entry; off by default as the file wants. |
| Light Leak | Covered | Film look `optical-light-leak` |  |
| Soft Glow | Covered | Film look `optical-soft-glow` |  |
| Dream Blur | Covered differently | Film look `dreamlike`; post effect "Optics Lab" preset "Dream Diffusion" | No selective-blur entry. |
| Motion Blur | Not covered, no reason recorded | none | Likely reason (guess): a camera or video-model matter; "motion blur transition" was also kept out of the movement list (plan 29). |
| Long Exposure | Not covered, no reason recorded | none | Likely reason (guess): not stable across video frames. |
| Double Exposure | Covered | Art style "Double Exposure" | Art style, not film look. |
| Film Burn | Covered differently | Transition "Film Burn" |  |
| Dust & Scratches | Covered differently | Post effect "Film Emulation" (Dust / Specks, Scratches) |  |
| Optical Distortion | Covered differently | Lens preset `fisheye-8`; post effects "Lens Physics", "Optics Lab" (Distortion Trim) |  |
| Vignette | Covered | Film look `optical-vignette`; clip filter "vignette" |  |
| Atmospheric Haze | Covered | Film look `atmosphere-haze` |  |
| Volumetric Dust | Covered | Film look `atmosphere-dust`; lighting preset `volumetric` |  |
| Particle Cinema | Covered | Film look `atmosphere-particles` |  |
| Heat Distortion | Not covered, no reason recorded | none | Likely reason (guess): hard for a picture model to draw stably. |
| Water Refraction | Not covered, no reason recorded | none | Likely reason (guess): hard for a picture model to draw stably. |
| Caustics | Not covered, no reason recorded | none | Likely reason (guess): hard for a picture model to draw stably. |
| Bokeh | Covered | Film look `optical-bokeh`; Camera feel "Shallow depth of field" |  |
| Grain | Covered | Film looks `film-fine-grain`, `film-heavy-grain`; clip filter "grain" |  |
| Sharpening | Covered differently | Post effect "Color correction node" (Sharpen) | No look entry; looks list over-sharpening as a thing to avoid. |
| Softening | Covered differently | Camera feel "Soft focus"; film look `optical-soft-glow`; effect "Blur" |  |
| Edge Glow | Not covered, no reason recorded | none | Likely reason (guess): the file itself warns "avoid bright outline effects by default" (Aura Cinema). |

#### §18 Lens and camera character looks (FS15)

17 items: 10 Covered, 6 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Wide Cinema | Covered | Lens presets `20mm`, `24mm`, `28mm` |  |
| Ultra-Wide | Covered | Lens preset `14mm` |  |
| Telephoto Compression | Covered | Lens presets `135mm`, `200mm` |  |
| Macro Cinema | Covered | Lens presets `macro-100`, `probe-24` |  |
| Anamorphic | Covered | Lens preset `anamorphic-40` |  |
| Vintage Lens | Covered | Lens preset `vintage-58` |  |
| Clean Modern Lens | Covered differently | Film look `premium-digital`; post effect "Optics Lab" preset "Clean Modern" | No lens preset by this name. |
| Soft Lens | Covered differently | Camera feel "Soft focus"; film look `optical-soft-glow` |  |
| Dream Lens | Covered differently | Post effect "Optics Lab" preset "Dream Diffusion"; film look `dreamlike` |  |
| Tilt-Shift | Covered | Lens preset `tilt-shift-45` |  |
| Fisheye | Covered | Lens preset `fisheye-8` |  |
| Shallow DOF | Covered | Camera feel "Shallow depth of field" |  |
| Deep Focus | Covered | Camera feel "Deep focus" |  |
| Swirly Bokeh | Covered differently | Lens preset `vintage-58` (prompt "swirly bokeh"); post effect "Lens Physics" preset "Petzval Swirl" |  |
| Creamy Bokeh | Covered differently | Film look `optical-bokeh` ("smooth round bokeh") |  |
| Split Diopter | Not covered, no reason recorded | none | Partial reason on record: plan 29 keeps it "out of the movement list" as a lens or effect setting; it was then never added as a lens or focus option. |
| Close Focus | Covered differently | Lens preset `macro-100` ("extreme close focus") |  |

#### §19 Time-of-day looks (FS16)

13 items: 8 Covered, 3 Covered differently, 0 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Dawn | Covered | Lighting preset `sunrise` ("Sunrise / Dawn") |  |
| Sunrise | Covered | Lighting preset `sunrise`; environment time of day "sunrise" |  |
| Early Morning | Not covered, no reason recorded | none | Likely reason (guess): not on the lighting list the app used. |
| Morning | Covered differently | Lighting preset `even_daylight` |  |
| Midday | Covered differently | Lighting preset `hard` ("noon daylight") |  |
| Afternoon | Covered differently | Lighting presets `even_daylight`, `natural` |  |
| Golden Hour | Covered | Lighting preset `golden` |  |
| Sunset | Covered | Lighting preset `sunset`; environment time of day "sunset" |  |
| Twilight | Covered | Lighting preset `blue_hour` (prompt "twilight") |  |
| Blue Hour | Covered | Lighting preset `blue_hour` |  |
| Night | Covered | Environment time of day "night"; lighting preset `moonlight` |  |
| Moonlit | Covered | Lighting preset `moonlight` |  |
| Midnight | Not covered, no reason recorded | none | Likely reason (guess): not on the lighting list the app used. |

#### §20 Industry and editorial looks (FS17)

8 items: 1 Covered, 6 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Fashion Editorial | Covered differently | Genre chip "Fashion film"; commercial subject "Fashion and beauty"; lighting `butterfly` |  |
| Luxury | Covered | Film look `luxury` |  |
| Beauty | Not covered, no reason recorded | none (lighting preset `butterfly` is "beauty lighting") | Likely reason (guess): outside the first 30; "Fashion and beauty" is a commercial subject, not a look. |
| Commercial | Covered differently | Production format "commercial"; genre chip "Commercial and advertisement" |  |
| Product Cinema | Covered differently | Commercial subject "Product"; art style "Clean Studio Product" |  |
| Music Video | Covered differently | Production format "music-video"; genre chip "Music video" |  |
| Editorial Documentary | Covered differently | Film looks `prestige-drama`, `cinematic-documentary` |  |
| Corporate Premium | Covered differently | Production format "corporate"; film look `neutral-clean` |  |

#### §21 Experimental and abstract looks (FS18)

16 items: 6 Covered, 6 Covered differently, 0 Not covered by decision, 4 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Surreal | Covered | Art style "Surrealist" | Art style, not film look. The file wants these marked as stylized; the Art style tab is where stylized looks live. |
| Abstract | Covered differently | Genre chip "Abstract visual"; art style "Liquid Chrome Abstract" |  |
| Glitch | Covered | Art style "Glitch Art"; clip effect "Glitch Distortion" |  |
| Double Exposure | Covered | Art style "Double Exposure" |  |
| Dream Logic | Not covered, no reason recorded | none (genre chip "Magical realism" is near) | Likely reason (guess): not a visual treatment a still look can carry. |
| Liquid | Covered differently | Art style "Liquid Chrome Abstract" |  |
| Fractal | Not covered, no reason recorded | none | Likely reason (guess): not a film look; art styles hold stylized looks. |
| Geometric | Covered differently | Art style "Bauhaus Geometric" |  |
| Kaleidoscopic | Covered | Art style "Psychedelic Kaleidoscope" |  |
| Psychedelic | Covered | Art style "Psychedelic Kaleidoscope" |  |
| Minimal Abstract | Covered differently | Art style "Minimalist" |  |
| Maximal Abstract | Not covered, no reason recorded | none | Likely reason (guess): not a film look; art styles hold stylized looks. |
| Light Painting | Not covered, no reason recorded | none | Likely reason (guess): needs long-exposure rendering, unstable in video. |
| Data Visual Cinema | Covered differently | Art style "Holographic Interface" |  |
| Analog Glitch | Covered differently | Film look `film-vhs`; art style "VHS"; effect "VHS Texture" |  |
| Digital Glitch | Covered | Art style "Glitch Art"; clip effect "Glitch Distortion" |  |

#### §23 Seed list entries that have no table of their own

1 items: 1 Covered, 0 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| VHS Retro (seed no. 43) | Covered | Film look `film-vhs` | Listed only in the seed list (and as an example of preset type E in section 24). |

### Part B. Dimensions (sections 3, 26, 27)

#### §3 The 12 style layers (what a look is made of)

12 items: 3 Covered, 8 Covered differently, 1 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Layer 01 Style Identity | Covered differently | Entry fields: id, label, type, one-line prompt, avoid list, tile colours (`FilmLookEntry`) | No family, intended genre, reference imagery or use cases. |
| Layer 02 Color Science | Covered differently | Palette layer entries and the colour words inside each complete look's prompt | Not structured: no saturation, temperature or colour-separation fields; skin protection is wording ("natural skin tones", "preserved skin tones"). |
| Layer 03 Tonal Response | Covered | Tonal layer (5 entries) plus tone words in complete looks | Five of the file's 13 tonal looks. |
| Layer 04 Lighting Character | Covered differently | Per-shot lighting presets (39), not part of the film look | Decision: "Lighting types are left to the lighting presets (plan 28)". |
| Layer 05 Atmosphere | Covered | Atmosphere layer (6 entries: mist, haze, rain, dust, smoke, particles) |  |
| Layer 06 Optical / Lens Character | Covered differently | Lens presets (18 plus Auto), Camera feel focus options, Optical layer (8 entries) | Decision: lens types are left to the lens presets (plan 32 "Built" notes). |
| Layer 07 Texture & Surface | Covered | Film and medium layer (18) and Optical layer | Grain, halation, bloom, softness exist as entries, not as sliders. |
| Layer 08 Composition Tendencies | Covered differently | Shot type presets and camera feel in the shot settings | The film look has no composition field; the file says these are tendencies, not camera rules. |
| Layer 09 Emotion & Narrative Tone | Covered differently | Mood complete looks (6 of 19) and World tone chips | Tone chips reach prompts only as short labels through World look (`buildWorldLook`, `styleLock.ts`). |
| Layer 10 Scene Adaptation | Not covered by decision | none | APP-150: "scene adaptation (day and night, interior and exterior)". |
| Layer 11 Motion Compatibility | Covered differently | One fixed phrase in every film look prompt: "stable and without flicker" | No per-entry grain stability, highlight stability or style-pulsing settings; no check on video clips (APP-150: "a test of the film look on video clips"). |
| Layer 12 Consistency Rules | Covered differently | Fixed phrase "the same palette, tonal response, texture and grain across every shot"; the lock | No list of what must stay stable; no drift check (APP-150: "a lock check that compares generated frames for drift"). |

#### §26 Style intensity

14 items: 7 Covered, 0 Covered differently, 7 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Band Off (0%) | Covered | `FILM_LOOK_BANDS` in `src/services/filmLook.ts` | Strength 0 adds nothing to prompts (`isFilmLookEmpty`). Checked by script. |
| Band Subtle (1-20%) | Covered | `FILM_LOOK_BANDS`, phrase "a subtle hint of" |  |
| Band Light (21-40%) | Covered | `FILM_LOOK_BANDS`, phrase "a light, restrained" |  |
| Band Balanced (41-60%) | Covered | `FILM_LOOK_BANDS`, phrase "a clearly visible" |  |
| Band Strong (61-80%) | Covered | `FILM_LOOK_BANDS`, phrase "a strong, dominant" |  |
| Band Extreme (81-100%) | Covered | `FILM_LOOK_BANDS`, phrase "a highly stylised, extreme"; an advisory warning appears from 81% | Matches the file's "risk of artifacts" note. |
| Control Overall Style Strength | Covered | One strength slider (0 to 100, step 5, default 50) |  |
| Control Color Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Contrast Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Texture Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Atmosphere Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Optical Effects Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Stylization Strength | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths". Plan 32: "One slider, not the spec's per-attribute controls." |
| Control Scene Adaptation | Not covered by decision | none | APP-150: "blend ratios and per-attribute strengths" and scene adaptation. |

#### §27 Scene-aware adaptation

10 items: 0 Covered, 3 Covered differently, 7 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Interior | Not covered by decision | none | APP-150 "scene adaptation (day and night, interior and exterior)". The look is the same for every shot. |
| Exterior Day | Not covered by decision | none | APP-150 "scene adaptation (day and night, interior and exterior)". The look is the same for every shot. |
| Exterior Night | Not covered by decision | none | APP-150 "scene adaptation (day and night, interior and exterior)". The look is the same for every shot. |
| Forest | Covered differently | Film looks `forest-cinema`, `botanical-cinema` carry "natural foliage hue variation" and avoid "uniform green grading" | A property of those two looks, not an adaptation of any look. |
| Temple / Sacred Interior | Covered differently | Avoid lists of `divine-gold` ("generic fantasy rays") and `sacred-amber` ("automatic divine rays") | A property of those two looks only, not an adaptation. |
| Water | Not covered by decision | none | APP-150: "scene adaptation (day and night, interior and exterior)". |
| Snow | Not covered by decision | none | APP-150: "scene adaptation (day and night, interior and exterior)". |
| Fire | Not covered by decision | none | APP-150: "scene adaptation (day and night, interior and exterior)". |
| Skin | Covered differently | Skin words in many look prompts and avoid lists ("natural skin tones", "plastic skin", "yellow skin") | No switch and no stylized-world exception. |
| Mixed-light environments | Not covered by decision | none | APP-150: "scene adaptation (day and night, interior and exterior)". |

### Part C. Guidance, rules, process and interface lists

#### §1 Purpose, core principle, outcomes (§1, §1.1, §1.2)

12 items: 4 Covered, 5 Covered differently, 1 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Core principle: the scene says what, the film style says how; a style must not change subject, setting, period or action | Covered | `buildFilmLookPrompt` ends with "scene facts, subjects, period and action unchanged"; the film look is its own setting (`storyBible.filmLook`), apart from the art style | It is a request to the model, not something the app can enforce. |
| Film Style as a dedicated subsystem that works alongside (13 other systems: art style, shots, angles, movements, lens, lighting, character, environment, weather, animation, motion, colour grading, genre tone) | Covered | Film look tab next to Art style; all the others exist as separate settings or panels | Weather has no separate setting; rain and mist are film look atmosphere layers. |
| Outcome 1: select a named look quickly | Covered | Tiles, type filter, search box; tab opens on "Complete looks" |  |
| Outcome 2: understand a look before applying it | Covered differently | Tinted gradient tile, tooltip with the prompt text (`title={look.prompt}`) | No preview picture (see section 32 rows). |
| Outcome 3: adjust intensity | Covered | Strength slider |  |
| Outcome 4: combine compatible looks with controlled blend rules | Covered differently | Primary plus one lighter secondary plus one layer per type; 12 advisory clash pairs | No blend ratio, no blend modes (see section 25 rows). |
| Outcome 5: adapt a style to different scenes | Not covered by decision | none | APP-150: scene adaptation. |
| Outcome 6: generate prompts consistently across image and video models | Covered differently | One text block added to project picture and video prompts (`projectStyle` in `ProjectHubWorkspace.tsx` line 5419) | The same text goes to every model; it works only inside the Project hub (see gap 2). |
| Outcome 7: keep a film, episode or sequence cohesive | Covered differently | Lock plus the "same across every shot" phrase | No drift check (APP-150). |
| Outcome 8: save custom looks and share reusable presets | Not covered, no reason recorded | none (World > Look has "custom looks" for art looks only, see `buildWorldLook`) | Likely reason (guess): first version was a fixed library; "My movements" (APP-189) and "My lenses" (APP-195) came later for other lists. |
| Outcome 9: compare variants and preview before/after | Not covered, no reason recorded | none | Likely reason (guess): no preview render path was built; the only render test was done by hand. |
| Outcome 10: lock a look for production and keep the exact settings | Covered differently | `locked` stores ids, strength; the prompt text is read live from the library | The text itself is not frozen (see gap 3). |

#### §2 Terminology (15 terms)

4 items: 1 Covered, 2 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Terms the app uses as the file does: Film Look, Primary, Secondary, Strength (intensity), Lock | Covered | `FilmLookSettings` (`primaryId`, `secondaryId`, `layerIds`, `intensity`, `locked`) | The app also has an older "style lock" (`styleLock.ts`) that means something else: keeping photo wording out of painted or animated styles. Same words, different feature. |
| Terms with no counterpart: Style Family, Style Variant, Style Blend (as a saved object), Scene Adaptation, Look Bible, Look Preset as a saved bundle | Not covered, no reason recorded | none | Covered by the rows for the matching sections. |
| Color Grade and LUT | Covered differently | Clip filters (brightness, contrast, saturation, grain, halation, bloom, vignette, LUT with 7 film LUTs and custom .cube), "Color correction node", Film Emulation | Post-production tools on the timeline, separate from the film look. |
| Reference Frame | Covered differently | Project style references (first one is the style frame, `makeStyleFrame`, `styleFrameUrl`) | Not tied to the film look. |

#### §4 Master taxonomy (FS01 to FS20)

1 items: 0 Covered, 0 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Stable category IDs FS01 to FS20 as library identifiers | Not covered, no reason recorded | none: the app uses six types (`complete`, `palette`, `atmosphere`, `film`, `tonal`, `optical`) | Likely reason (guess): the design talk chose a type filter; no category tree. Coverage per category is in the summary section. |

#### §22 Cultural and regional cinema-inspired looks (FS19)

4 items: 0 Covered, 2 Covered differently, 0 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Principle: research-led, no reduction of a culture to a palette or props | Covered differently | Two sacred film looks only; the Sanatan niche rules in the script generator are stricter than the file (plan 41) | No research metadata anywhere in the film look. |
| Components of a regional look (10: production design, landscape, wardrobe, architecture, lighting conventions, colour, framing traditions, period texture, genre conventions, research references) | Not covered, no reason recorded | none | Likely reason (guess): needs a per-region profile object, which first version did not build. |
| Recommended metadata (7 fields: region, period, research source, visual characteristics, what to avoid stereotyping, iconography notes, confidence) | Not covered, no reason recorded | none | Likely reason (guess): needs a per-region profile object, which first version did not build. |
| Use broad labels only as starting points; build region, era, genre and production profiles | Covered differently | World era, genre and tone chips; folk art styles (Indian Miniature, Madhubani, Tanjore, Kalamkari, Temple Fresco) | Art styles, not film looks. |

#### §24 Preset types and compatibility

20 items: 11 Covered, 7 Covered differently, 0 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Type A Complete Look | Covered | Film look type `complete` (30) |  |
| Type B Palette | Covered | Film look type `palette` (12) |  |
| Type C Lighting | Covered differently | Lighting presets (39), outside the film look | Decision in plan 32. |
| Type D Atmosphere | Covered | Film look type `atmosphere` (6) |  |
| Type E Film / Medium | Covered | Film look type `film` (18) |  |
| Type F Tonal | Covered | Film look type `tonal` (5) |  |
| Type G Optical / Effect | Covered | Film look type `optical` (8) |  |
| Type H Genre Look | Covered differently | Four genre looks sit among the complete looks (Horror, Noir, Science Fiction, Western) | No separate type. |
| Type I Lens Character | Covered differently | Lens presets and camera feel | Outside the film look. |
| Type J Time / Environment | Covered differently | Lighting presets and environment time of day (auto, day, night, sunset, sunrise) | Outside the film look. |
| Type K Hybrid Look | Not covered, no reason recorded | none | Likely reason (guess): needs the saved-blend object the first version did not build. |
| Type L Custom | Not covered, no reason recorded | none | Likely reason (guess): fixed library in first version. |
| Rule: one complete look is the default primary | Covered | `primaryId`; `chooseFilmLook` |  |
| Rule: one optional secondary complete look | Covered | `secondaryId` |  |
| Rule: palette, lighting, atmosphere, tonal, texture and optical controls may be layered | Covered differently | `layerIds`: at most one per type, so one optical effect and one film entry at a time (checked by script: bloom + halation + vignette keeps only bloom) | Lighting is not a film look layer. See gap 1. |
| Rule: avoid contradictory settings unless a deliberate hybrid is supported | Covered | `FILM_LOOK_CLASHES` (12 pairs), shown as advice |  |
| Rule: warn about High Key + Obsidian, Ice + Amber, Clean Digital + Heavy VHS, Natural Documentary + extreme Neon | Covered | All four are in the clash table; checked by script, each gives a warning (Premium Digital stands in for "Clean Digital") |  |
| Rule: warnings are advisory, overrides allowed | Covered | "These are advice only. You can keep the combination" in `FilmLookPanel.tsx` |  |
| Rule: priority user scene requirements, then production lock, primary, secondary, effects, model formatting | Covered differently | Prompt order is art style, film look, world look; a closing phrase says scene facts win | No engine that resolves conflicts. |
| Rule: a lower-priority preset must not overwrite explicit scene facts | Covered differently | Closing phrase only |  |

#### §25 Style blending

27 items: 15 Covered, 8 Covered differently, 2 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Role Primary | Covered | `primaryId` |  |
| Role Secondary | Covered | `secondaryId` ("with a lighter secondary touch of ...") |  |
| Role Accent (palette or effect emphasis) | Covered differently | Layer entries |  |
| Role Scene condition (lighting, time, weather from the scene) | Covered differently | Per-shot lighting presets, environment time of day | Not part of the film look. |
| Role Intensity | Covered | Strength slider |  |
| Blend mode Balanced blend | Not covered by decision | none | APP-150: "blend ratios". The secondary is always lighter. |
| Blend mode Primary dominant (70-90 / 10-30) | Covered differently | The secondary is always a "lighter secondary touch" | No ratio set. |
| Blend mode Accent only (one or two traits) | Covered differently | Layer entries act as accents | The secondary cannot be limited to one or two traits. |
| Blend mode Custom layer (pick the inherited attributes) | Not covered, no reason recorded | none | Likely reason (guess): needs structured attributes the entries do not have. |
| Example Amber + Emerald | Covered | Amber primary + `palette-emerald` | Checked by script: both kept, no warning. |
| Example Charcoal + Divine Gold | Covered | Primary Charcoal, secondary Divine Gold | Checked by script: both kept, no warning. |
| Example Vivid + Royal | Covered | Primary Vivid, secondary Royal | Checked by script: both kept, no warning. |
| Example Ethereal + Ice | Covered | Ethereal + `palette-ice` | Checked by script: both kept, no warning. |
| Example Earth + Documentary | Covered | `cinematic-documentary` + `palette-earth` | Checked by script: both kept, no warning. |
| Example Monochrome + Charcoal | Covered | Primary Monochrome, secondary Charcoal | Checked by script: both kept, no warning. |
| Example Teal + Amber | Covered | Primary Teal, secondary Amber | Checked by script: both kept, no warning. |
| Example Rose + Pastel | Covered | Pastel + `palette-rose` | Checked by script: both kept, no warning. |
| Example Neon + Charcoal | Covered | Primary Neon Night, secondary Charcoal | Checked by script: both kept, no warning. |
| Example Sepia + 16mm | Covered | `palette-sepia` + `film-16mm-documentary` | Checked by script: both kept, no warning. |
| Example Emerald + Mist | Covered | `palette-emerald` + `atmosphere-mist` | Checked by script: both kept, no warning. |
| Example Gold + High Key | Covered | `palette-gold` + `tonal-high-key` | Checked by script: both kept, no warning. |
| Safeguard: avoid averaging contradictory palettes into mud | Covered differently | Advisory clash table only | No automatic handling. |
| Safeguard: protect skin tones unless stylization is asked for | Covered differently | Skin words in the look prompts and avoid lists |  |
| Safeguard: maintain white balance logic | Not covered, no reason recorded | none | Likely reason (guess): no white balance field exists. |
| Safeguard: avoid double-applying grain, glow, flare or contrast | Covered differently | One film entry and one optical entry at most | Looks like Prestige Drama already say "fine grain", and a film layer can add grain again; nothing removes the repeat. |
| Safeguard: preserve exposure and subject readability | Covered differently | Warning from 81% strength; avoid lists |  |
| Safeguard: record the blend ratio and attribute inheritance | Not covered by decision | none | APP-150: "blend ratios". |

#### §28 AI prompt generation framework

5 items: 2 Covered, 3 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Construction order (13 steps: subject, setting, period, composition, camera, lighting, look, palette, texture, atmosphere, emotion, temporal, negatives) | Covered differently | Style text is built as art style, film look, world look, then added to shot text by the prompt writers | No fixed 13-step order; the camera and lighting parts come from shot settings. |
| Labelled template (FILM LOOK, COLOR, TONAL RESPONSE, TEXTURE, ATMOSPHERE, MOOD, STYLE CONSISTENCY, AVOID) | Covered differently | One comma-joined sentence: look phrase, secondary, layer prompts, consistency phrase, "avoid ..." list | No labelled sections. |
| Style consistency sentence | Covered | "the same palette, tonal response, texture and grain across every shot, stable and without flicker, scene facts, subjects, period and action unchanged" | Shorter than the file's. |
| Example blocks Amber, Charcoal, Vivid | Covered | Prompts of `amber`, `charcoal`, `vivid` | Close to the file's wording. |
| Prompt generated from structured attributes; model-specific final wording | Covered differently | Selection is structured (ids), entries are prose; the picture prompt goes through `adaptPromptForModel` | The film look text itself is not adapted per model. |

#### §29 Negative prompt and avoidance rules

3 items: 2 Covered, 1 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Specific to style and scene, not one universal list | Covered | Every one of the 79 entries has its own avoid list (unit-tested: longer than 5 characters) | Joined into the positive prompt as "avoid ..."; no separate negative field is filled by the film look. |
| Common visual defects (19) | Covered differently | Covered by the avoid lists of the entries (cast, oversaturation, muddy shadows, clipping, plastic skin, over-sharpening, fake HDR, excess bloom, flare, haze) | Texture crawling, flickering grain, banding and white-balance drift appear only in the general consistency phrase. |
| Style-specific examples (Amber, Vivid, Charcoal, Teal, Ethereal, Divine Gold, Monochrome, Documentary Natural, Neon) | Covered | The avoid lists of `amber`, `vivid`, `charcoal`, `teal`, `ethereal`, `divine-gold`, `monochrome`, `cinematic-documentary`, `neon-night` | Compared by eye with the file's list. |

#### §30 Film Look Bible

4 items: 1 Covered, 2 Covered differently, 1 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Look Bible object with 18 sections | Not covered by decision | none | APP-150: "the style test set and the Film Look Bible". |
| Pieces that exist: story bible look notes ("Palette, light and what is never shown"), World > Look never-show list, style reference pictures, film look settings | Covered differently | `bibleFields.ts` (lookNotes), `buildWorldLook`, `storyBible.filmLook` | Scattered, not one bible. |
| Example Botanical Documentary (Amber, Emerald low influence) | Covered differently | Amber + `palette-emerald` + `botanical-cinema` possible | "Low influence" for the second look cannot be set. |
| Example Sacred Epic (Divine Gold, Charcoal or Earth) | Covered | Primary Divine Gold, secondary Charcoal, or layer `palette-earth` |  |

#### §31 Style metadata schema

13 items: 2 Covered, 3 Covered differently, 2 Not covered by decision, 6 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Stable style_id (FILM_AMBER_001) | Covered differently | Stable kebab-case ids (`amber`) | No number, no version in the id. |
| name, slug | Covered | `label`, `id` |  |
| version, status (draft, active, deprecated, archived) | Not covered, no reason recorded | none | Likely reason (guess): first version has no editing or update flow. |
| preset_type | Covered differently | `type` with 6 of the file's 12 values | See section 24 rows. |
| category_id | Not covered, no reason recorded | none | See section 4 row. |
| description, tags | Not covered, no reason recorded | none (search runs on label and prompt text) | Likely reason (guess): one-line prompt was enough for a first version. |
| visual_identity (mood, palette, color, tonality, lighting, atmosphere, texture, lens, scene adaptation, motion, constraints as structured data) | Not covered by decision | none | Plan 32 step 2: "Build the data (type, name, one-line prompt, avoid list)". |
| prompt_block, negative_prompt | Covered | `prompt`, `avoid` |  |
| preview_asset | Not covered by decision | tinted gradient tile (`tint`) | Plan 32 step 2: "tinted tiles like the existing ones". |
| reference_assets | Not covered, no reason recorded | none | Likely reason (guess): no reference images per look; fixed library. |
| compatible_styles, incompatible_warnings | Covered differently | One global table `FILM_LOOK_CLASHES` (12 pairs); no per-entry list of good partners |  |
| created_by, updated_at | Not covered, no reason recorded | none | Likely reason (guess): no custom looks. |
| Recommended enumerations (status, preset type, intensity, temperature, saturation, contrast, grain, highlight rolloff, shadow behaviour, skin protection, scene adaptation) | Not covered, no reason recorded | none (only intensity 0 to 100) | Likely reason (guess): follows from prose entries. |

#### §32 UI and UX coverage: Film Styles library (14)

14 items: 1 Covered, 4 Covered differently, 1 Not covered by decision, 8 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Search by name, tag, mood, palette, genre, use case | Covered differently | Search box on label and prompt text | No tags or use cases. |
| Category navigation | Covered differently | Type filter (Complete looks, Palettes, Atmosphere, Film and medium, Tonal, Optical, All) | Six types, not 20 categories. |
| Thumbnail gallery | Covered differently | Tinted tiles | No thumbnails. |
| Preview images | Not covered by decision | none | "tinted tiles like the existing ones" (plan 32 step 2). |
| Preset detail view | Covered differently | Tooltip with the prompt text | No detail page. |
| Favorites | Not covered, no reason recorded | none | Likely reason (guess): fixed small library. |
| Recently used | Not covered, no reason recorded | none | Likely reason (guess): fixed small library. |
| Trending / recommended (optional) | Not covered, no reason recorded | none | Likely reason (guess): fixed small library. |
| User-created looks | Not covered, no reason recorded | none | Likely reason (guess): fixed library in the first version; custom looks were not built (outcome 8). |
| System looks | Covered | 79 built-in entries |  |
| Version history | Not covered, no reason recorded | none |  |
| Import / export | Not covered, no reason recorded | none (project package does not carry the film look: APP-150) | APP-150: "fields in the project package". |
| Duplicate preset | Not covered, no reason recorded | none | APP-150: "fields in the project package". |
| Compare presets | Not covered, no reason recorded | none | APP-150: "fields in the project package". |

#### §32 Style editor (19)

19 items: 7 Covered, 7 Covered differently, 2 Not covered by decision, 3 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Preset selection | Covered | Tiles |  |
| Intensity slider | Covered | Strength slider |  |
| Primary style | Covered | Chip "Primary" |  |
| Secondary style | Covered | "2nd" button on a tile |  |
| Blend amount | Not covered by decision | none | APP-150: "blend ratios". |
| Palette controls | Covered differently | Palette layer pick (12) | No tuning. |
| Contrast controls | Covered differently | Tonal layer pick (5) | No tuning. |
| Temperature | Not covered, no reason recorded | none | Likely reason (guess): colour is chosen by palette and look, not by slider. |
| Lighting modifiers | Covered differently | Per-shot lighting presets | Not in the film look tab. |
| Atmosphere controls | Covered differently | Atmosphere layer pick (6) | No density control. |
| Texture controls | Covered differently | Film layer pick | No grain size or strength control. |
| Optical effects | Covered differently | Optical layer pick, one at a time | See gap 1. |
| Scene adaptation | Not covered by decision | none | APP-150. |
| Negative constraints | Not covered, no reason recorded | none (avoid lists are fixed per entry) | Likely reason (guess): no custom looks. |
| Prompt preview | Covered | "Prompt preview" details block in the panel |  |
| Reference image slots | Covered differently | Project style references, not per look |  |
| Save as new preset | Not covered, no reason recorded | none | Likely reason (guess): fixed library in the first version; custom looks were not built (outcome 8). |
| Reset to default | Covered | "Clear" button (disabled while locked) | There is no undo. |
| Lock look | Covered | "Lock film look" checkbox |  |

#### §32 Preview modes (8)

8 items: 0 Covered, 0 Covered differently, 0 Not covered by decision, 8 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Single image | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Split before / after | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Side-by-side style comparison | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Scene preview | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Multi-scene consistency board | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Thumbnail strip | Not covered, no reason recorded | none | Likely reason (guess): no preview render path; the only render test (VEO Studio, 4 looks) was done by hand. |
| Video preview | Not covered, no reason recorded | none | APP-150 lists only "a test of the film look on video clips". |
| Reference image comparison | Not covered, no reason recorded | none | Likely reason (guess): no preview render path. |

#### §32 Production controls (11)

11 items: 2 Covered, 0 Covered differently, 3 Not covered by decision, 6 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Apply to selected shot | Not covered by decision | none | APP-150: "Per-shot override with a reason". |
| Apply to selected scene | Not covered, no reason recorded | none | Likely reason (guess): project-wide only in first version. |
| Apply to sequence | Not covered, no reason recorded | none | Likely reason (guess): project-wide only in first version. |
| Apply to project | Covered | `storyBible.filmLook` applies to every shot |  |
| Copy style | Not covered, no reason recorded | none |  |
| Paste style | Not covered, no reason recorded | none |  |
| Save style snapshot | Not covered, no reason recorded | none |  |
| Lock style | Covered | `locked` |  |
| Override for shot | Not covered by decision | none | APP-150. |
| Revert override | Not covered by decision | none | APP-150. |
| Batch apply | Not covered, no reason recorded | none | APP-150. |

#### §32 States (12)

12 items: 4 Covered, 0 Covered differently, 0 Not covered by decision, 8 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Empty library | Covered | "No film look matches." |  |
| Loading | Not covered, no reason recorded | none | No loading, since the library is built in. |
| Preview generation | Not covered, no reason recorded | none | No previews. |
| Applied | Covered | Chips "Primary", "Secondary", "Layer"; summary line `describeFilmLook` |  |
| Unsaved changes | Not covered, no reason recorded | none | Changes are saved straight into the project. |
| Incompatible blend warning | Covered | Warning block |  |
| Unsupported model parameters | Not covered, no reason recorded | none | No per-model parameters. |
| Generation failed | Not covered, no reason recorded | none | Not specific to the film look. |
| Preview failed | Not covered, no reason recorded | none | No previews. |
| Style deprecated | Not covered, no reason recorded | none | No status field. |
| Locked | Covered | Lock text and disabled controls |  |
| Custom style | Not covered, no reason recorded | none | No custom looks. |

#### §33 Production consistency workflow (17 steps and test matrix)

18 items: 7 Covered, 3 Covered differently, 7 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Step 1 choose genre and visual goals | Covered differently | Genre chips in World, art style in Visual Style | Not part of the film look tab. |
| Step 2 select one primary film look | Covered | Primary tile |  |
| Step 3 add at most one secondary look | Covered | Secondary tile |  |
| Step 4 set overall intensity | Covered | Strength |  |
| Step 5 define palette and tonal behaviour | Covered | Palette and tonal layers |  |
| Step 6 confirm lighting rules | Covered differently | Per-shot lighting presets |  |
| Step 7 select atmosphere and texture controls | Covered | Atmosphere, film and optical layers |  |
| Step 8 review scene adaptation rules | Not covered by decision | none | APP-150. |
| Step 9 generate a small style test set (close-up, wide, interior, exterior, day, night) | Not covered by decision | none | APP-150: "the style test set". |
| Step 10 approve reference frames | Covered differently | Style reference pictures (first is the style frame) | No approval step. |
| Step 11 create the Film Look Bible | Not covered by decision | none | APP-150. |
| Step 12 lock the style for production | Covered | Lock |  |
| Step 13 generate scenes with the locked style | Covered | The look is added to every project prompt |  |
| Step 14 allow shot overrides only with a reason | Not covered by decision | none | APP-150. |
| Step 15 compare generated frames for drift | Not covered by decision | none | APP-150: "a lock check that compares generated frames for drift". |
| Step 16 correct deviations | Not covered by decision | none | APP-150: "a lock check that compares generated frames for drift". |
| Step 17 record the final preset version and model settings | Not covered, no reason recorded | none | Likely reason (guess): no preset versions exist. |
| Style test matrix (10 test scenes: close-up, wide landscape, interior, exterior day, night, macro, water, foliage, fire or candle, motion frame) | Not covered by decision | none (one by-hand render of four looks on one character, 3.2.125) | APP-150: "the style test set". |

#### §34 AI video temporal consistency

4 items: 0 Covered, 2 Covered differently, 1 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Temporal goals (13: stable palette, contrast, grain, no flicker, stable skin, bloom, distortion, particles, atmosphere, motion blur, no style shift in motion, no object changes, no character change) | Covered differently | Phrase "stable and without flicker" plus "the same palette, tonal response, texture and grain across every shot" | Prompt wording only. |
| Temporal constraint text block | Covered differently | The same phrase, shorter than the file's block |  |
| Per-look motion settings (grain stability, flicker, style pulsing) | Not covered, no reason recorded | none | Likely reason (guess): one fixed phrase was used. |
| Testing the look on video clips | Not covered by decision | none | APP-150: "a test of the film look on video clips". The 3.2.125 render test was on pictures. |

#### §35 Model-agnostic and model-specific output

3 items: 0 Covered, 3 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Keep a model-agnostic style definition | Covered differently | Selection stored as ids; entries are prose | Palette, tone and the rest are not separate fields. |
| Model-specific adapter (wording, order, weights, negative format, references, parameters) | Covered differently | General `adaptPromptForModel` exists for pictures; the film look block is not changed per model |  |
| Do not store a preset only as a prompt string | Covered differently | Project stores ids, not strings; the library entry itself is a string | See gap 3. |

#### §36 Style governance and versioning

11 items: 1 Covered, 0 Covered differently, 0 Not covered by decision, 10 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Statuses draft, review, active, deprecated, archived | Not covered, no reason recorded | none | Likely reason (guess): fixed library. |
| Versioning rules patch, minor, major | Not covered, no reason recorded | none | Likely reason (guess): fixed library. |
| Every system preset has a stable ID | Covered | `FILM_LOOK_BY_ID` ids; unit test requires unique ids |  |
| Presets are versioned | Not covered, no reason recorded | none |  |
| Projects record the version they applied | Not covered, no reason recorded | none |  |
| Updating a system preset must not silently alter a locked project | Not covered, no reason recorded | none: the lock keeps ids and the text is read live from `FILM_LOOKS` | Likely reason (guess): not thought of in first version. See gap 3. |
| Deprecated presets remain available to existing projects | Not covered, no reason recorded | none | No deprecation. |
| Users may duplicate system presets before customising | Not covered, no reason recorded | none | No custom looks. |
| Changes are logged | Not covered, no reason recorded | none | Likely reason (guess): no edit or update flow for looks. |
| Custom presets are not overwritten by system updates | Not covered, no reason recorded | none | No custom looks. |
| Reference images and licensing notes recorded | Not covered, no reason recorded | none | No reference images per look. |

#### §37 Accessibility, performance and practical controls

13 items: 7 Covered, 3 Covered differently, 0 Not covered by decision, 3 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Never communicate style only through colour labels | Covered | Tiles carry text labels |  |
| Readable names, descriptions, tags and thumbnails | Covered differently | Names yes; descriptions only as tooltip; no tags; no thumbnails |  |
| Contrast and intensity controls | Covered differently | Strength slider; no interface-contrast control specific to the library |  |
| Keyboard navigation in the library | Covered | Tiles are `<button>` elements with `aria-pressed` (source only, not tried with a keyboard) |  |
| Avoid unnecessary animated previews | Covered | No animation |  |
| Performance: cache metadata, lazy-load previews, low-res preview first, no needless preview regeneration | Covered | Built-in static data, no previews, so not needed |  |
| Performance: deterministic prompt serialisation | Covered | `buildFilmLookPrompt` is a pure function with fixed order and de-duplicated avoid terms |  |
| Performance: track style changes so only affected scenes are reprocessed | Not covered, no reason recorded | none | Likely reason (guess): a change updates the project style; existing pictures are not marked as outdated. |
| Practicality: default users to complete looks | Covered | Panel opens on "Complete looks" |  |
| Practicality: advanced editor for experienced users | Not covered, no reason recorded | none | Likely reason (guess): no per-attribute controls (APP-150). |
| Practicality: offer reset and undo | Covered differently | Clear and unlock; no undo |  |
| Practicality: show which parameters the selected model supports | Not covered, no reason recorded | none | Likely reason (guess): no model adapters for the film look. |
| Practicality: warn when settings conflict | Covered | Clash warnings |  |

#### §38 Recommended product navigation

1 items: 0 Covered, 1 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Tree "Visual Look Development > Film Styles" with 20 children (Featured, Core, Color, Film, Lighting, Mood, Nature, Documentary, Genre, Spiritual, Vintage, Modern, Optical, Lens, Time, Editorial, Experimental, Cultural, Hybrid, My Styles) | Covered differently | Script step > Visual Style > "Film look" tab, with a six-type filter | No tree; Featured, Hybrid and My Styles do not exist. |

#### §39 Suggested database entities (9)

9 items: 0 Covered, 2 Covered differently, 1 Not covered by decision, 6 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| FilmStyle | Covered differently | `FILM_LOOKS` as static data in code |  |
| FilmStyleCategory | Not covered, no reason recorded | none | Likely reason (guess): six types are a type field. |
| FilmStyleVariant | Not covered, no reason recorded | none | No variants. |
| FilmStyleReference | Not covered, no reason recorded | none | No references per look. |
| FilmStyleProjectAssignment | Covered differently | `storyBible.filmLook` (ids, intensity, lock) | No version, blend settings or applied date. |
| FilmStyleShotOverride | Not covered by decision | none | APP-150. |
| FilmStyleVersion | Not covered, no reason recorded | none | No versions. |
| FilmStyleFavorite | Not covered, no reason recorded | none | No favourites. |
| FilmStylePresetBlend | Not covered, no reason recorded | none | No saved blends. |

#### §40 API and system operations (25)

25 items: 5 Covered, 4 Covered differently, 3 Not covered by decision, 13 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| List film styles | Covered | `project_get_film_look` returns the library by type |  |
| Search film styles | Covered differently | Panel search; tool resolves names with `resolveFilmLookId` |  |
| Get style details | Covered differently | Tool returns id and label only; the prompt comes with the whole combination |  |
| Get style variants | Not covered, no reason recorded | none | No variants. |
| Preview style | Not covered, no reason recorded | none | No previews. |
| Compare styles | Not covered, no reason recorded | none | No previews. |
| Create custom style | Not covered, no reason recorded | none | No custom looks. |
| Duplicate style | Not covered, no reason recorded | none | No custom looks. |
| Update custom style | Not covered, no reason recorded | none | No custom looks. |
| Archive custom style | Not covered, no reason recorded | none | No custom looks. |
| Apply style to shot | Not covered by decision | none | APP-150. |
| Apply style to scene | Not covered, no reason recorded | none | Project-wide only. |
| Apply style to sequence | Not covered, no reason recorded | none | Project-wide only. |
| Apply style to project | Covered | `project_update_film_look`; panel |  |
| Lock project style | Covered | `project_update_film_look` with `locked: true`; the checkbox |  |
| Unlock style | Covered | `project_update_film_look` with `locked: false`; the checkbox |  |
| Create style blend | Covered differently | `project_update_film_look` with `secondaryId`; not a saved blend |  |
| Validate compatibility | Covered | Warnings returned by both tools |  |
| Export style profile | Not covered, no reason recorded | none | APP-150 (package fields). |
| Import style profile | Not covered, no reason recorded | none | APP-150 (package fields). |
| Create style version | Not covered, no reason recorded | none | No versions. |
| Restore previous version | Not covered, no reason recorded | none | No versions. |
| Generate model-specific style prompt | Covered differently | Tools return the film look prompt text; not model-specific |  |
| Detect style drift | Not covered by decision | none | APP-150. |
| Generate consistency report | Not covered by decision | none | APP-150. |

#### §41 Quality assurance checklist (33 boxes, 7 groups)

7 items: 0 Covered, 5 Covered differently, 2 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Style identity (5: name accurate, preview matches, distinct, type right, tags right) | Covered differently | Unit tests check unique ids and labels, prompt length, avoid lists, no brand names, tile colours; four looks render-tested by hand | No preview or tags to check. |
| Color (6) | Covered differently | Avoid lists carry the checks as wording | Not measured. |
| Lighting (4) | Covered differently | Per-shot lighting presets, outside the film look |  |
| Texture (4) | Covered differently | Avoid lists; one effect per type limits stacking |  |
| Scene adaptation (4) | Not covered by decision | none | APP-150. |
| Video consistency (5) | Not covered by decision | none | APP-150: test on video clips and drift check. |
| Production controls (5: version recorded, lock works, overrides visible, undo, exported prompt matches) | Covered differently | Lock works (live-checked in 3.2.125); prompt preview matches the prompt (same function) | No version, overrides or undo. |

#### §42 Recommended defaults (16)

16 items: 10 Covered, 4 Covered differently, 1 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Default preset Natural / Clean | Not covered, no reason recorded | none: a new project has no film look | Likely reason (guess): optional layer, so empty by default; "Natural" was added as a choice only. |
| Primary look: one complete preset | Covered |  |  |
| Secondary look optional | Covered |  |  |
| Blend disabled until selected | Covered | Secondary is empty until picked |  |
| Intensity 60% stylized, 35-50% subtle | Covered differently | Default 50 for every look | No per-look default. |
| Grain off or fine | Covered | No grain unless an entry is picked |  |
| Bloom off or subtle | Covered | No bloom unless the entry is picked |  |
| Halation off or subtle | Covered | No halation unless the entry is picked |  |
| Vignette off | Covered | No vignette unless the entry is picked |  |
| Chromatic aberration off | Covered | No such entry |  |
| Atmospheric effects scene-motivated, not automatic | Covered differently | Smoke says "where the scene has a source of it"; mist, haze and rain do not | Others are always on once picked. |
| Skin protection on for realistic human scenes | Covered differently | Skin words inside look prompts | No switch. |
| Temporal consistency on | Covered | Fixed phrase is in every film look prompt |  |
| Style lock optional | Covered | Lock checkbox |  |
| Prompt preview visible before generation | Covered differently | "Prompt preview" is a collapsed details block | Closed by default. |
| Shot overrides enabled but tracked | Not covered by decision | none | APP-150. |

#### §43 Final system rules (20)

20 items: 5 Covered, 11 Covered differently, 2 Not covered by decision, 2 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| 1 Film Style is a complete treatment, not just a colour filter | Covered | Looks carry colour, tone, texture, air, optics |  |
| 2 Separate from Image Style, Camera, Lens, Lighting and Character | Covered | Own setting and own tab; lock applies to the film look only |  |
| 3 Every preset has stable ID, category, type, description, profile, version | Covered differently | id, type, prompt only | See section 31 rows. |
| 4 Named styles have distinctive identities | Covered differently | Four entries render-tested by hand (Amber, Noir, Pastel, Super 8) | 75 of 79 not render-tested. |
| 5 Styles must not alter story facts, subject identity, setting or culture | Covered differently | Closing phrase in the prompt | Not enforced. |
| 6 Scene-aware adaptation preserves the primary look | Not covered by decision | none | APP-150. |
| 7 Effects independently adjustable | Covered differently | Picked one at a time per type, no sliders | See gap 1. |
| 8 Blending controlled and validated | Covered differently | Advisory clash table; no ratio |  |
| 9 A preset must be previewable before application | Covered differently | Tile and prompt preview; no picture |  |
| 10 Style intensity adjustable | Covered | Strength |  |
| 11 Production styles lockable | Covered | Lock |  |
| 12 Shot overrides visible and traceable | Not covered by decision | none | APP-150. |
| 13 Prompt generation uses structured parameters | Covered differently | Settings are structured; entries are prose |  |
| 14 Model adapters change wording, not identity | Covered differently | The film look is not adapted per model |  |
| 15 AI video prioritises temporal consistency | Covered differently | Prompt phrase only; not tested on video |  |
| 16 Documentary looks must not compromise credibility | Covered differently | Avoid lists of `cinematic-documentary` ("dramatic artificial effects, stylised props, impossible light") |  |
| 17 Sacred and cultural looks respectful and research-informed | Covered differently | Two sacred looks with avoid lists; Sanatan niche rules in the script generator |  |
| 18 Film stock names are aesthetic references, not capture claims | Covered | "-inspired" labels, brand-free prompts, unit-tested |  |
| 19 Preset updates must not silently change locked productions | Not covered, no reason recorded | none | See gap 3. |
| 20 Custom styles, variants, blends, references and version history | Not covered, no reason recorded | none | Likely reason (guess): fixed library in the first version; custom looks were not built (outcome 8). |

#### §44 Recommended build order (4 phases)

4 items: 0 Covered, 3 Covered differently, 0 Not covered by decision, 1 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Phase 1 Core look library (complete looks, palettes, basic metadata, preview thumbnails, intensity, prompt generation) | Covered differently | All built except preview thumbnails; metadata is minimal |  |
| Phase 2 Advanced look development (tonal, lighting, atmosphere, texture, optical, blending, compatibility) | Covered differently | Tonal, atmosphere, texture, optical, secondary blend and warnings built; lighting stays in shot presets; no blend ratios |  |
| Phase 3 Production consistency (Look Bible, reference frames, project/sequence/scene/shot application, lock, overrides, QA) | Covered differently | Project-wide application and lock only | Rest is APP-150. |
| Phase 4 Preset platform (custom presets, variants, import/export, version history, shared library, approvals, model adapters, drift analysis) | Not covered, no reason recorded | none | Likely reason (guess): later phase; not in APP-150. |

#### §45 Final recommendation (4 levels and the seed library note)

5 items: 1 Covered, 4 Covered differently, 0 Not covered by decision, 0 Not covered with no reason recorded.

| Item | Status | Where in app | Reason or note |
|---|---|---|---|
| Level 1 Quick Looks | Covered | Complete looks tab |  |
| Level 2 Look Customization (palette, contrast, temperature, texture, intensity) | Covered differently | Palette and tonal layers, strength | No temperature or texture slider. |
| Level 3 Advanced Look Development (lighting, atmosphere, optical, blend rules, scene adaptation, model-specific output) | Covered differently | Atmosphere, optical, lighting presets exist; no blend rules, adaptation or model-specific output |  |
| Level 4 Production Look Management (bible, reference frames, lock, overrides, versions, consistency review) | Covered differently | Lock only | Rest is APP-150. |
| Seed library of 259 entries curated into distinct preset types, full looks apart from modifiers | Covered differently | 79 entries in six types | See summary. |

## 4. Guidance and process in the file, and whether the app follows it

Of the 45 numbered sections, 17 hold options (sections 5 to 21), 3 hold dimensions (3, 26, 27), 1 is the seed list (23), and 24 hold guidance, rules, process or interface lists. The rows for those are in Part C above. In short:

| File section | What it is | Does the app follow it? |
|---|---|---|
| 1.1 Core principle (scene says what, style says how) | Rule | Yes in wording: the film look prompt ends with "scene facts, subjects, period and action unchanged", and the film look is a separate setting from the art style. It is a request to the model; nothing checks it. |
| 1.2 Ten outcomes | Goals | 2 met (quick select, strength), 5 partly (understand before applying, blend, same prompt for all models, cohesion, lock with exact settings), 3 not met (scene adaptation, custom and shared looks, compare and before/after). |
| 2 Terminology | Vocabulary | Primary, secondary, strength and lock are used the same way. The app also has an unrelated "style lock" (keeps photo wording out of painted styles), so the same words mean two things. |
| 4 Taxonomy FS01 to FS20 | Library structure | No. The app uses six types and a type filter, not 20 categories with stable ids. |
| 7.3, 9, 17, 18, 19 (rules inside the option sections) | Rules | Yes for "no rays or flare unless asked" (only the Volumetric and Lens Flare entries bring them in) and for stability in video (fixed phrase). Effects are meant to be independent and off by default: off by default yes, independent only partly (one optical effect at a time). |
| 15 Era authenticity rule | Rule | Partly: era is a separate chip (World, decades) from the grade; nothing warns that a retro grade is not historical research. |
| 22 Cultural and regional | Guidance | Mostly no: two sacred looks, no research metadata, no regional profiles. The script generator's Sanatan niche rules are stricter than the file (plan 41). |
| 24 Preset types and compatibility rules | Rules | Mostly yes: one primary, optional secondary, layering, advisory clash warnings (all four example combinations warn), overrides allowed. No priority engine. |
| 25 Blending | Rules and examples | The 12 example combinations all work (checked by script, none triggers a warning). Blend ratios, blend modes and the "record the ratio" rule are not built (APP-150). |
| 26 Intensity | Rules | The six bands are exactly the file's (checked by script). The eight separate controls are not built (APP-150). |
| 27 Scene adaptation | Rules | No (APP-150). Only a few looks carry skin, foliage and sacred-light cautions in their text. |
| 28 Prompt framework | Template | Partly: structured selection, but one comma-joined sentence instead of labelled blocks; the consistency sentence and the avoid list match. |
| 29 Avoidance rules | Rules | Yes: every entry has its own avoid list, and the nine style-specific examples match. |
| 30 Look Bible | Process | No (APP-150). |
| 31 Metadata schema | Data design | Minimal: id, label, type, prompt, avoid, tint. Decision on record: "Build the data (type, name, one-line prompt, avoid list)". |
| 32 UI and UX | Interface | The core is there (library with filter and search, strength, primary and secondary, prompt preview, reset, lock, warnings). Previews, favourites, compare, custom looks, import and export, version history, shot, scene and sequence application are not. |
| 33 Production workflow | Process | Steps 2 to 5, 7, 12 and 13 yes; test set, reference approval, bible, overrides with reason, drift comparison and version record no (APP-150). |
| 34 Temporal consistency | Rules | In the prompt only; no check on video clips (APP-150). |
| 35 Model adapters | Architecture | The film look text is the same for every model. |
| 36 Governance and versioning | Rules | No. One consequence is gap 3 below: a locked look is not frozen. |
| 37 Accessibility, performance, practicality | Rules | Mostly yes for a small built-in library (text labels, buttons with `aria-pressed`, static data, deterministic prompt, conflict warnings); no advanced editor, no undo. |
| 38 Navigation, 39 entities, 40 operations | Design | Different: one tab, one project field, two agent tools. |
| 41 QA checklist | Checklist | Partly covered by the unit tests and one hand render of four looks (Amber, Noir, Pastel, Super 8). |
| 42 Defaults | Defaults | Mostly yes (nothing on by default, one primary, secondary off, lock optional, temporal phrase on). Two differences: the file's default is Natural / Clean (the app has no default film look) and strength is 50 for every look (the file says 60 for stylized, 35 to 50 for subtle). |
| 43 Final rules (20) | Rules | Followed or mostly followed: 1, 2, 10, 11, 18 (five); partly 3, 4, 5, 7, 8, 9, 13, 14, 15, 16, 17 (eleven); not followed 6, 12, 19, 20 (four). Counted from the rows above. |
| 44 Build order, 45 Final recommendation | Roadmap | Phases 1 and 2 are mostly done (no thumbnails, no blend ratios); phases 3 and 4 are open apart from the lock. |

## 5. Gaps worth a decision (8)

Ordered by value for the effort. Each says what was seen, why it matters, and a recommendation. None has been started.

1. **Only one optical effect (and one film entry) at a time.** `normalizeFilmLook` keeps one layer per type (`src/services/filmLook.ts` lines 54 to 61). Checked by script: asking for Bloom, Halation, Vignette, Fine Grain and Heavy Grain keeps only Bloom and Fine Grain, and clicking a second optical tile replaces the first without a message. The file says effects are "independent controls" (section 17), "individually controllable" (7.3) and final rule 7 "Effects must be independently adjustable". Halation plus light leak plus vignette is the file's own typical film stack. Recommendation: allow up to three optical layers (keep one film entry), keep the clash table, add a test, and change the panel note "One at a time". Small change.

2. **The film look only works inside the Project hub.** The only users of `buildFilmLookPrompt` are `ProjectHubWorkspace.tsx` (lines 5418 to 5422), the panel and the two agent tools. The standalone Image generation page builds its own style text (`ImageGenerationWorkspace.tsx` lines 1052 to 1108) and the Video generation page does the same (around line 1237); neither reads `storyBible.filmLook`. The two continuity refinement calls in the hub (lines 12703 and 14024) are given `storyBible.selectedStyle`, not the film look; what they do with the text already in the prompt was not checked. Also APP-150: the project package and the generator's production bible do not carry the film look. Recommendation: decide whether the standalone pages should offer the project's film look (a toggle), and run one live draft-then-refine test to see whether the film look text survives refinement.

3. **A locked film look is not frozen.** `locked` stores ids and strength only; the prompt text is looked up in the built-in table every time (`buildFilmLookPrompt`, line 81). If a later version edits a look's text or avoid list, locked projects change silently. That breaks final rule 19 and section 36 ("Updating a system preset must not silently alter a locked project"), and no preset version is recorded (workflow step 17 asks for it). Recommendation: when the user locks, store the generated film look block (and the app version) in the project, use that text while locked, and say "library changed since lock" in the panel. Small change and the lock then means what the file says.

4. **Per-shot override, scene adaptation and the video test (APP-150, the top of the open list).** Today one look applies to every shot, day or night, inside or out, and nobody has tested it on a video clip ("a test of the film look on video clips"). Recommendation: first run the video-clip test on three or four looks (the only way to know whether the "stable and without flicker" phrase works in video models); then add the smallest useful pair: a per-shot "film look off or lighter" override with a reason, and a scene condition (interior, exterior, day, night) that adds one clause to the block. Leave the Look Bible, the style test set screen and the drift check for later.

5. **Cheap named additions in the gaps the file shows.** Tonal: Flat, Soft Blacks, Punchy and Washed Out have no entry (the tonal layer has 5 of 13). Light: Mixed Lighting, Early Morning and Midnight have no lighting preset. Mood: Mystical, Enchanted, Hypnotic, Liminal and Maximalist have no look. Recommendation: add about ten entries (four tonal, two lights, four moods), each with an avoid list and, where needed, a clash pair; skip Crushed Blacks (it only appears in avoid lists on purpose) and the effects a picture model cannot hold steady (Heat Distortion, Water Refraction, Caustics, Long Exposure, Light Painting).

6. **No custom or saved film looks.** The file treats user-created looks, duplication and import and export as basic (outcome 8, type L, section 32). The app already built the same idea for movements ("My movements", APP-189) and lenses ("My lenses", APP-195), and World > Look already has custom looks for art styles. Recommendation: a "My film looks" list on the same pattern (name, prompt text, avoid text, type), saved with the project package; this also gives a home for the regional and sacred looks that need project-specific research.

7. **The sacred and mythological family has 2 of 20.** Divine Gold and Sacred Amber exist; 9 more can be approximated by combining looks (Vedic Fire, Krishna Blue, Shiva Ash and others, not render-tested); 9 have nothing. The file itself says these need research and iconography accuracy, and the script generator's Sanatan niche rules are stricter than the file. Recommendation: add only those with no iconography in them (Temple Noir, Celestial, Lotus Serenity, Himalayan Mysticism) and leave Krishna Blue, Shiva Ash, Devi Radiance and Ramayana Epic to the character sheet and the Sanatan niche. This is your call, since it touches sacred subjects.

8. **75 of the 79 looks have never been rendered, and the tiles are plain gradients.** The only render test (3.2.125, VEO Studio, one character) covered no look, Amber, Noir, Pastel plus Super 8; the Super 8 border fix was "not re-rendered". The art styles have look pictures (APP-068); the film looks do not, so the file's "previewable before application" (rule 9) is only met by colour and a prompt tooltip. Recommendation: render the 30 complete looks once on one fixed test scene with the picture model, keep the pictures as tile images, and treat the set as the first version of the file's "style test set". Costs picture credits; do it after gap 4 so the video test and the picture set use the same scene.

## 6. Evidence

All paths are in `F:\ai-video-look-pictures` (commit `c1b0897`, version 3.2.145) unless another drive is given.

**The master file.** `F:\AI video improvement\AI_FILM_VISUAL_STYLES_MASTER_COVERAGE.md`, read in full in four chunks. A script counted headings (46 level-2, 236 level-3), the 259 numbered seed entries (section 23), the `###` headings of the heading-based sections (5, 6, 8, 10, 11, 13, 14, 16, 20) and the blank-line-separated rows of the seven table-based sections (7.1: 10, 7.2: 11, 9: 25, 12: 15, 15: 15, 17: 26, 18: 17, 21: 16); section 19 has 13 rows and 7.3 has 16 bullets. These counts equal the row counts in Part A.

**Film look code and data.**
- `src/data/filmLookData.ts`: the 79 entries (lines 36 to 127), the six types (lines 24 to 31), 12 clash pairs (lines 134 to 147). A script (`node` importing the file) printed 79 entries and per-type counts 30, 12, 6, 18, 5, 8, and found no brand name in any prompt.
- `src/services/filmLook.ts`: bands (lines 25 to 32), `normalizeFilmLook` with one layer per type (lines 51 to 69), `buildFilmLookPrompt` (lines 81 to 97), lock handling (lines 104, 120, 129, 137), warnings (lines 141 to 155).
- `src/components/FilmLookPanel.tsx`: opens on "Complete looks" (line 17), tile tooltip with prompt text (line 104), advice-only warnings (line 129), collapsed "Prompt preview" (line 134).
- `src/services/filmLook.test.ts`: 79 entries, unique ids and labels, prompt length, avoid lists, tile colours, brand-free prompts.
- `src/types.ts` line 1297: `filmLook` on the story bible. `src/services/projectAgentTools.ts` lines 770 and 775 (the two tools) and 1407 to 1450.
- `src/workspaces/ProjectHubWorkspace.tsx`: `filmLookPrompt` and `projectStyle` (lines 5418 to 5422), the tab (lines 16260 to 16266), refinement calls with `storyBible.selectedStyle` (lines 12703 and 14024). `grep` for `filmLook` or `buildFilmLookPrompt` in `src` finds only this workspace, the panel, the data and service files, `types.ts` and the agent tools; none in `ImageGenerationWorkspace.tsx`, `VideoGenerationWorkspace.tsx`, `projectPackage.ts` or `src/scriptgen`.

**Scripted checks of behaviour** (a throw-away script in the session scratch folder, importing the two modules above; not saved in the repository):
- All 12 example blends of section 25 can be set and keep every part, and none gives a warning.
- The four combinations the file says to warn about (High Key + Obsidian, Ice + Amber, Clean Digital + Heavy VHS, Natural Documentary + Neon) each give a warning in the app, plus Neutral Clean + Heavy Grain.
- Bloom, Halation, Vignette, Fine Grain and Heavy Grain together keep only Bloom and Fine Grain.
- Strength bands: 0 Off, 1 to 20 Subtle, 21 to 40 Light, 41 to 60 Balanced, 61 to 80 Strong, 81 to 100 Extreme.
- Amber at 70 percent locked gives a prompt built from the live table (no stored text).

**Other option lists read.** `src/data/styleData.ts`, `styleDataExtra.ts` (art styles and groups), `shotPresetIds.ts` lines 157 to 197 (39 lighting presets), `lightingData.ts` (prompts), `cameraData.ts` lines 52 to 92 (camera and lens presets), `cameraFeel.ts` lines 21 to 26 (focus options), `worldChipLists.ts` lines 36 to 76 (genre, tone, era chips), `styleLock.ts` lines 244 to 275 (`buildWorldLook`: preset looks, custom looks, look notes, genre, tone and era labels), `productionFormats.ts`, `commercialSubjects.ts`, `src/types.ts` lines 104 to 137 (clip filters and LUTs) and 513 to 530 (effect types), `src/constants.tsx` (effects, transitions), `src/fx/registry.ts` lines 160 to 166 and the effect folders under `src/fx/effects` (Film Emulation, Lens Physics, Optics Lab, Color correction node, AI Photorealizer, Deband; stock, grain, halation, bloom and lens preset lists printed by script).

**Plan, tracker, changelog.**
- `future-improvements/32-film-look-layer.md`: line 5 ("Only the first 2,000 lines ... were read"), line 17 (step 2 "type, name, one-line prompt, avoid list ... tinted tiles"), lines 33 to 40 (built notes and "Still open from the spec").
- `tracker/APP.md` line 129 (APP-121, Completed, 3.2.125, checked live in the desktop app and with a VEO Studio render of four looks) and line 158 (APP-150, Pending). Also APP-117 (39 lights), APP-119 (decade chips), APP-191 (new genre chips), APP-068 (look pictures for art styles).
- `CHANGELOG.md` lines 323 to 330 (3.2.125, film look) and 287 to 295 (3.2.127, agent tools).
- `future-improvements/29-more-camera-movements.md` line 13 (Split Diopter and other lens settings kept out of the movement list).

**Not checked.**
- Nothing was run in the app and no picture or video was rendered; "Covered" means the option exists in source, not that the look reads well.
- Rows marked "combination only" (several sacred looks, Ancient Bharatiya, Spiritual Minimalism, most era rows) are my reading of which existing entries come closest; none was render-tested.
- Whether the genre, tone and era chips change a picture visibly was not tested; source shows they enter the World > Look text as short labels.
- What the continuity refinement calls do with the project style was not read.
- Keyboard use of the library was not tried; `aria-pressed` buttons were seen in source only.
- "Likely reason (guess)" notes are guesses; the plan and tracker say nothing about those items except where a quote is given.
- The 150 art styles are counted by id from source (51 + 99); the plan text says 151.

