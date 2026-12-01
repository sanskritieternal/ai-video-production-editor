# A - Lighting: reference file vs the app

Checked 2026-12-01. App source: `F:\ai-video-look-pictures`, detached HEAD `c1b0897` = local `origin/main` (no fetch was run, so "main" means the last fetched origin/main). Nothing was edited in the repo.

## Source

- File: `F:\AI video improvement\Lighting Style\36_lighting_styles_names_and_details.md`, 12,665 bytes, 225 lines.
- Entries: **36** (a Python regex over the table rows counted 36; the file's own "Collection Summary" says 36 = 12 + 12 + 12, and the script confirmed 12 rows under each of the three headings).
- Each entry holds only: a number, a name, and a one-sentence description. There is **no** prompt text, no negative prompt, no notes, no tags.
- Groups in the file: 1 Natural & Environmental (nos. 1-12), 2 Artificial & Studio (13-24), 3 Advanced Cinematic & Portrait (25-36).
- Sibling files in `Lighting Style\`:
  - `lighting\` - 36 `.webp` pictures, one per style (named e.g. `golden-hour.webp`, `hard-practical.webp`).
  - `lighting-all-36-animated-webp\` - 36 numbered animated `.webp` plus `README.txt`, which says they are "visual UI assets, not lighting presets for a video rendering model" and follow the order of the .md file.
  - `lighting-all-36-preview.webp` - one contact sheet.
- Does the app use these files at run time? **No.** `grep` for `36_lighting`, `Lighting Style`, `lighting-all-36` over the repo (excluding node_modules/.git/dist) finds only `future-improvements/28-more-lighting-presets.md` (the plan) and an unrelated string in `MicrodramaWorkspace.tsx` ("Lighting Style:" inside a prompt template). The list was used once, as a reference, to write the presets (APP-117). The app's thumbnails are its own images (`src/assets/visuals/light-*.jpg`, made with the VEO Studio image model per APP-117), not the `.webp` files. The descriptions were paraphrased into prompt text, not copied word for word.

## Summary numbers

| Status | Count |
|---|---|
| Covered as an app preset (same name) | 29 |
| Covered under another name | 7 |
| Not covered, with a reason recorded in the plan | 0 |
| Not covered, no reason recorded | 0 |
| **Total** | **36** (29 + 7 + 0 + 0) |

Of the 29 same-name entries, 3 carry the app's "May not work well" badge (Direct Flash, Strobe, Laser). The app has 39 lighting presets; the 36 reference entries map onto 35 distinct app ids (Rim serves both Rim Light and Backlighting). 4 app presets match nothing in the reference: Cinematic Warm (`cinematic`), Fantasy / Ethereal (`fantasy`), Bioluminescence (`biolum`), Chiaroscuro (`chiaroscuro`); they predate APP-117 (the original 19).

## All 36 entries

Ref group: N = Natural & Environmental, A = Artificial & Studio, C = Advanced Cinematic & Portrait. Every id below was confirmed by `grep "id: '<id>'"` in both `src/data/shotPresetIds.ts` and `src/data/lightingData.ts` (1 hit each).

| Entry | Status | App preset id | Reason or note |
|---|---|---|---|
| 1 Golden Hour (N) | Covered | `golden` "Golden Hour" | Original preset. |
| 2 Soft Mist (N) | Covered | `soft_mist` "Soft Mist" | Added in APP-117. |
| 3 Hard Practical (N) | Covered under another name | `practical` "Practical" (+ `hard` "Hard Light") | The app splits it in two: Practical = visible light sources, Hard Light = crisp shadows. Plan 28 does not list it as missing. Group differs: app puts Practical in Artificial and studio, the file in Natural. |
| 4 Even Daylight (N) | Covered | `even_daylight` "Even Daylight" | APP-117. |
| 5 Night Neon (N) | Covered under another name | `neon` "Neon / Cyberpunk" | Plan 28 does not list it as missing. Group differs (app: Artificial and studio; file: Natural). |
| 6 Candlelight (N) | Covered | `candle` "Candlelight" | Original preset. |
| 7 Blue Hour (N) | Covered | `blue_hour` "Blue Hour" | Original preset. |
| 8 Overcast Light (N) | Covered | `overcast` "Overcast Light" | APP-117. |
| 9 Harsh Sunlight (N) | Covered under another name | `hard` "Hard Light" | Prompt is "harsh sun, noon daylight". Plan 28 does not list it as missing. |
| 10 Sunrise / Dawn (N) | Covered | `sunrise` "Sunrise / Dawn" | APP-117; tried live on a shot, read clearly. |
| 11 Sunset / Dusk (N) | Covered | `sunset` "Sunset / Dusk" | APP-117; not tried on a shot. |
| 12 Moonlight (N) | Covered | `moonlight` "Moonlight" | APP-117; tried live, read clearly. |
| 13 Tungsten Light (A) | Covered | `tungsten` "Tungsten Light" | APP-117; tried live. |
| 14 Fluorescent Light (A) | Covered | `fluorescent` "Fluorescent Light" | APP-117; not tried on a shot. |
| 15 Softbox Lighting (A) | Covered under another name | `studio` "Studio" | Plan 28 says it directly: "Softbox = Studio". The Studio prompt contains "softbox illumination". |
| 16 Spotlight (A) | Covered | `spotlight` "Spotlight" | APP-117; tried live. |
| 17 Rim Light (A) | Covered | `rim` "Rim Lighting" | Original preset. |
| 18 Backlighting (A) | Covered under another name | `rim` "Rim Lighting" | Plan 28 says it directly: "Backlighting = Rim". Rim prompt contains "backlight". |
| 19 Volumetric Light (A) | Covered | `volumetric` "Volumetric" | Original preset (label lacks the word "Light"). |
| 20 Low-Key Lighting (A) | Covered under another name | `dramatic` "Dramatic / Low Key" | Original preset; plan 28 adds High-Key but treats Low-Key as present. |
| 21 High-Key Lighting (A) | Covered | `high_key` "High-Key Lighting" | APP-117. |
| 22 Firelight (A) | Covered | `firelight` "Firelight" | APP-117; tried live. |
| 23 Colored Gel Lighting (A) | Covered | `color_gel` "Colored Gel Lighting" | APP-117; tried live. |
| 24 Window Light (A) | Covered under another name | `natural` "Natural / Window" | Original preset. Group differs (app: Natural and environmental; file: Artificial). |
| 25 Silhouette Lighting (C) | Covered | `silhouette` "Silhouette" | Original preset. |
| 26 Split Lighting (C) | Covered | `split` "Split Lighting" | Original preset. |
| 27 Rembrandt Lighting (C) | Covered | `rembrandt` "Rembrandt" | Original preset. |
| 28 Butterfly Lighting (C) | Covered | `butterfly` "Butterfly" | Original preset. |
| 29 Loop Lighting (C) | Covered | `loop` "Loop Lighting" | APP-117. |
| 30 Top Lighting (C) | Covered | `top` "Top Lighting" | APP-117. |
| 31 Underlighting (C) | Covered | `underlight` "Underlighting" | APP-117; tried live but could not be judged on a face (frames came out without the woman). |
| 32 Bounce Lighting (C) | Covered | `bounce` "Bounce Lighting" | APP-117. |
| 33 Diffused Light (C) | Covered | `diffused` "Diffused Light" | APP-117. |
| 34 Direct Flash (C) | Covered | `direct_flash` "Direct Flash" | APP-117; badge "May not work well: a flash look is hard to get from a prompt." |
| 35 Strobe Lighting (C) | Covered | `strobe` "Strobe Lighting" | APP-117; badge "May not work well: pulsed light shows poorly in a still or short clip." |
| 36 Laser Lighting (C) | Covered | `laser` "Laser Lighting" | APP-117; badge "May not work well: thin beams are often drawn thick or wrong." Tried live, read clearly. |

Why nothing is "not covered": plan 28 says the missing lights were found "matched by name, with a few near-synonyms treated as present, for example Softbox = Studio and Backlighting = Rim". Its open question ("Take all 20, or only the ones that read clearly in a still picture (Strobe, Laser and Direct Flash may not)?") was answered by building all 20 and flagging those three (APP-117). So there are no "not covered by decision" rows. Only Softbox and Backlighting have the near-synonym reason written down; for the other five "other name" entries (Hard Practical, Night Neon, Harsh Sunlight, Low-Key, Window Light) the plan gives no stated reason, only that they are absent from its missing list; my guess is the same near-synonym rule. Other lighting-related tracker rows: APP-121 (film look layer) and APP-189 (My movements, which also lets a user save own lighting); neither adds reference entries.

## Gaps worth a decision (max 8)

There are no missing styles. The gaps are in how the 7 "other name" entries are matched and in what was not carried over:

1. **Hard Practical is two app presets, not one.** Recommendation: leave as is; the split gives two clearer choices. Optionally put the reference name into the label text.
2. **Night Neon sits under "Artificial and studio" in the app, "Natural" in the file.** Recommendation: leave; neon is artificial light and the file's grouping looks like a slip.
3. **Window Light sits under "Natural" in the app, "Artificial" in the file.** Same reasoning; leave.
4. **No preset named Backlighting, Softbox, Low-Key or Harsh Sunlight.** They resolve to Rim / Studio / Dramatic / Hard Light, so a user looking for those words in the picker will not find them. Recommendation: add alias words to those labels or to the picker search rather than four duplicate thumbnails. Decision needed: aliases or separate presets.
5. **Labels Volumetric, Rembrandt, Butterfly, Silhouette omit "Light/Lighting".** `resolvePresetId` folds case and punctuation but does not turn "Volumetric Light" into `volumetric`, so a script that writes the reference name literally would not resolve (my reading of the code, not tested). Recommendation: accept the reference names as aliases in `resolvePresetId` (small, low risk).
6. **12 of the 20 new lights were never tried on a real shot** (APP-117): soft mist, even daylight, overcast, sunset, fluorescent, high-key, loop, top, bounce, diffused, direct flash, strobe. Underlighting was tried but could not be judged. Recommendation: one short live test batch, then keep the "May not work" badge only where it still fails.
7. **The 36 reference pictures (static and animated) are not used;** the app has its own VEO-made thumbnails and the README calls the reference pictures UI assets. Recommendation: no action unless you prefer them over the generated ones.
8. **4 app lights have no reference entry** (Cinematic Warm, Fantasy / Ethereal, Bioluminescence, Chiaroscuro). Not a coverage gap; recommendation: keep.

## Evidence

- `ls -la` of `Lighting Style\` and `lighting\`; `wc -c` and `wc -l` of the .md.
- Python regex over the .md: 36 rows, 12 per heading.
- Read in full: the .md; `F:\ai-video-look-pictures\src\data\lightingData.ts` (39 presets with prompt, group, note); `src\data\shotPresetIds.ts` lines 157-197 (`LIGHTING_PRESET_OPTIONS`, 39 ids); `future-improvements\28-more-lighting-presets.md`.
- `tracker/APP.md` row APP-117 (Completed 3.2.125, 20 lights, 39 in all, three flagged, 8 tried live); `grep -i light tracker/APP.md` for later rows (APP-121, APP-189 only relevant).
- Loop of `grep -c "id: '<id>'"` over all 35 mapped ids in both data files: 1 hit each.
- `grep -rln "36_lighting|Lighting Style|lighting-all-36"` over the repo: only the plan and one unrelated string.
- `git rev-parse HEAD origin/main` (both `c1b08976...`); `git log -- src/data/lightingData.ts` shows `a0c29bf` (APP-117).
- `lighting-all-36-animated-webp\README.txt` for the "UI assets" statement.
