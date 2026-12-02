# Film look leftovers, checked live (APP-239, items 3 to 5)

Checked live on 2026-12-02 (late evening) with real VEO Studio Nano Banana Pro pictures. Plan 47 left six things open in APP-239; this report covers the three that a picture test can answer: the scene sentence (item 3), the blend share (item 4) and the drift hint with its thresholds (item 5). Items 1 (generator section) and 2 (per-attribute strengths) are decisions, not tests; item 6 is the method used here.

## How

- 37 pictures, 16:9, one picture per project state: before every picture the shot list was replaced with that one shot and the film look was cleared and set again, because a shot is anchored on the picture before it (see `project_film_look_picture_tests` in the notes). Scratch project "FX Export QA"; its art style (a miniature painting) was replaced by "Realistic cinematic photography" for the run and put back afterwards, so the pictures are photographs. No auto-refine.
- Scenes: the three fixed scenes of the Film Look Bible (`FILM_LOOK_TEST_SCENES`): a wet night street, a bright interior, a lake. Each shot carries a scene heading (`EXT. WET STREET - NIGHT`, `INT. WHITE ROOM - DAY`, `EXT. LAKE - DAY`) so the scene sentence has something to read.
- Look: Amber at strength 70; for the blend Amber with Noir as the secondary look.
- Measured with the app's own functions (`frameStats` and `findLookDrift` of `src/services/filmLookDrift.ts`), on pictures scaled to 320 px wide. Two renders with identical settings differ a lot (composition changes), so every question was asked with replicates and the spread of the identical renders is the yardstick.
- The editor was the installed QA build 3.2.181 for the first 20 pictures and another session's 3.2.184 package, on the same profile and project, for the rest (the film look code is the same). The drift button was pressed in an isolated copy of the 3.2.181 package, with its own profile.
- Scripts and pictures are scratch, not in git: `F:\ai-video-build-temp\film239\` (`round239.mjs`, `analyze239b.mjs`, `pics\`, the montages), `F:\ai-video-qa-reel\drift239.cjs`.

## Item 3: the scene sentence (night, day, inside, outside)

Per scene: 3 renders with the switch off, 2 with it on. An effect counts only when both "on" renders lie outside the whole range of the "off" renders.

| Scene | What the pictures show | Beyond the off range |
|---|---|---|
| Lake (exterior, day) | the sky is paler and bluer in both "on" renders, the golden wash is gone from the sky; colour cast (red minus blue) 18 against 46 off, saturation 0.275 against 0.354 | colour cast and saturation, both lower |
| Bright interior | one of two "on" renders has a lamp lit at the side, the other does not; brightness 115 against 130 | nothing |
| Night street | "on" renders look a little cooler with more blue in the sky; the numbers sit inside the spread of the off renders | nothing |

2 of 12 scene and metric pairs are beyond the off range (both on the lake). **Result: the exterior sentence visibly changes the lake (less golden sky); the night and interior sentences cannot be told apart from the render-to-render spread with 2 and 3 renders.** The sentence is off by default and costs nothing, so there is no reason to remove it, but it should not be described as more than "a small effect, seen on one of three scenes". Not checked: whether the sentence reached the model in the prompt (the tools do not show the final per-shot prompt); only the pictures were compared.

## Item 4: the blend share

Each picture minus the mean of the Amber-alone renders of its own scene, pooled over the three scenes (n = renders):

| Setting | n | Colour cast (red minus blue) | Saturation | Near-grey pixels |
|---|---|---|---|---|
| Amber alone | 9 | 0 | 0 | 0 |
| Amber + Noir, no share (the old lighter touch) | 3 | -6 | +0.020 | -3 points |
| Noir 10 percent | 5 | -12 | -0.044 | +1 point |
| Noir 30 percent | 5 | -28 | -0.078 | +12 points |
| Noir 50 percent | 5 | -26 | -0.094 | +6 points |
| Noir alone | 3 | -43 | -0.358 | +73 points |

In the pictures the share shows as mist and smoke, cooler shadows and darker tones before it shows as less colour: at 50 percent the picture still has warm highlights and colour. **Result: the share is followed in direction (saturation falls at every step; the colour cast moves from -12 to about -27), but 30 and 50 percent cannot be told apart, and 0 (lighter touch) is close to 10.** In practice the slider has about three levels: light (0 to 10), middle (30 to 50) and Noir alone. At 50 percent the picture is much closer to Amber than to Noir.

## Item 5: the drift hint

- **The button works in the packaged app.** Opened My Project, set a film look, Film look tab: "Check the pictures for look drift" shows "12 pictures checked: 2 stand out. Shot 5: much more colourful than the rest. Shot 11: much cooler than the rest, much less colourful than the rest." The text is identical to the tool `project_check_film_look_drift` and to the offline numbers above, for sets of 9 and 12 pictures. The drift widget only appears with a film look set and the Film look tab open (`ProjectHubWorkspace.tsx`, `styleTab === 'film' && !isFilmLookEmpty`).
- **False hints** (same look, honestly different pictures). All 15 Amber pictures of the three scenes together: 1 stands out, a neon-heavy night render, "much more colourful" (saturation 0.648 against a median of 0.386, a difference of 0.26; the threshold is 0.25). Pictures of one scene only (5 each): none stands out, three scenes out of three.
- **True hints.** A Noir picture among 15 Amber ones: flagged for the night street and for the lake; **not** flagged for the bright interior (colour cast 6.1 against a median of 39.2, a difference of 33 where more than 35 is needed; saturation 0.177 against 0.379, a difference of 0.20 where more than 0.25 is needed). Half-strength blends are mostly not flagged (Noir 30 percent: 1 of 5, 50 percent: 0 of 5). A picture with no film look at all is not flagged among Amber ones.
- **Thresholds** (warmth 35, saturation 0.25, against the median of the set): in the right range for what the hint is for (a black-and-white picture among colour ones), with one false hint in 15 pictures and one miss at the edge in 3 Noir pictures (33 against 35, and 0.20 against 0.25). The evidence is too thin to move them; if they are changed, the two edge cases above are the ones to test.

## Side observation

Amber at strength 70 changes a bright daylight interior only a little against no look at all (one no-look render: colour cast 34 against 37 to 46 for the three Amber renders, saturation 0.331 against 0.345 to 0.388). One picture, so only a note, but the look may be weaker on bright scenes than its name suggests.

## Not checked

- One look pair (Amber and Noir) and one picture model (VEO Studio Nano Banana Pro); other models are APP-103.
- 2 or 3 renders per setting: enough to see the lake, not to settle the night street or the interior.
- The final prompt text sent to the model for the scene sentence.
- Video clips (part 5 of plan 47 is in `film-look-video-clips-2026-12-02.md`).
