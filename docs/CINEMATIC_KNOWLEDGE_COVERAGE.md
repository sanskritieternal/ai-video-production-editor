# Cinematic knowledge coverage

Generated from `src/knowledge/registry.ts` by `node scripts/generate-knowledge-coverage.mjs`; do not edit by hand. A test fails when this file is out of date.

## What each kind does today

| Kind | Entries | With a prompt phrase | In the Director's vocabulary | Used by conflict rules | Prompt phrase from the registry | Note |
|---|---|---|---|---|---|---|
| shotType | 34 | 34 | yes | yes | yes | The prompt words live in data/promptPhrases.ts; the editor's shot-type library reads them from there. |
| lighting | 39 | 39 | yes | yes | yes | The prompt words live in data/promptPhrases.ts; the editor's lighting library reads them from there. |
| camera | 9 | 8 | no | no | yes | Camera bodies are set per shot or per project; no rule uses them yet. The words live in data/promptPhrases.ts. |
| lens | 19 | 18 | no | yes | yes | The words live in data/promptPhrases.ts; a typed focal length (focalLengthMm) is used when no lens preset is chosen. |
| movement | 73 | 72 | no | yes | yes | The Director maps a few words to a preset (directorMovementFields). |
| composition | 14 | 14 | yes | yes | yes | New in Release 2. Reaches the storyboard picture prompt. |
| weather | 14 | 14 | yes | yes | yes | New in Release 2. Reaches the storyboard picture prompt. |
| eyeline | 7 | 7 | no | yes | yes | New in Release 3. Where the subject looks; reaches the picture prompt. |
| screenSide | 3 | 3 | no | yes | yes | New in Release 3. Which side of the frame the subject is on; reaches the picture prompt. |
| costume | 16 | 16 | no | yes | yes | New. What a character wears, for character sheets and the agent tools; checked against the weather. |
| prop | 14 | 14 | no | no | yes | New. Held and hero objects, for prop sheets and the agent tools. |
| sound | 14 | 14 | no | no | yes | New. Cue text for the music and sound-effect lines of a shot. |
| cut | 12 | 12 | no | no | yes | New. Editing moves with a rule for each; the camera lint uses the jump-cut rule. |

## Conflict rules

| Rule | Severity | Between | Why |
|---|---|---|---|
| fisheye-closeup | avoid | lens: fisheye-8 + shotType: closeup / extreme_closeup / big_closeup / medium_closeup / profile / reaction | A fisheye lens stretches a face in a close-up. Use it for wide, environmental shots, or pick a normal lens for faces. |
| macro-wide | avoid | lens: macro-100 / probe-24 + shotType: wide / extreme_wide / establishing | A macro lens cannot make a wide or establishing shot; it frames very small things up close. |
| telephoto-two-shot | check | lens: 135mm / 200mm + shotType: group / two_shot / establishing | A long lens compresses a group or a place: people look stacked and the space looks shallow. Check that is the look you want. |
| wide-lens-big-closeup | check | lens: 14mm / 20mm + shotType: big_closeup / extreme_closeup | A very wide lens very close distorts what it frames. Fine for a deliberate look, unflattering for a face. |
| static-camera-dynamic-move | avoid | shotType: tracking / panning / tilt / dolly_zoom + movement: none | The shot type needs camera movement but the movement is set to none. Choose a movement or a still shot type. |
| rack-focus-deep-focus | avoid | shotType: rack_focus + composition: deep_focus | A rack focus needs a shallow field; deep focus keeps everything sharp, so nothing can shift. |
| silhouette-detail | check | lighting: silhouette + shotType: insert / extreme_closeup / b_roll | A silhouette hides detail; an insert or detail shot is usually about the detail. |
| night-light-clear-day | check | lighting: moonlight / candle / firelight / neon + weather: clear | This light implies night, and the weather says clear sky. A clear night works; check it is not meant to be daytime. |
| fog-hard-light | check | weather: fog / haze / smoke + lighting: hard / direct_flash / high_key | Fog and haze soften light; hard or flash light will look flat or glare. Soft or backlight shows fog best. |
| negative-space-tight | avoid | composition: negative_space + shotType: closeup / extreme_closeup / big_closeup | Negative space needs room around a small subject; a close-up fills the frame. |
| symmetry-dutch | avoid | composition: symmetrical + shotType: dutch | A tilted (Dutch) frame breaks symmetry on purpose; pick one of the two. |
| direct-eyeline-pov | avoid | eyeline: direct + shotType: pov / ots | A point-of-view or over-the-shoulder shot sees through someone; a subject looking into the lens breaks that. Pick one. |
| direct-eyeline-reaction | check | eyeline: direct + shotType: reaction | A reaction shot usually follows what the person looks at; a look straight into the lens reads as addressing the audience. |
| at-subject-wide | check | eyeline: at_subject + shotType: extreme_wide / establishing | In a very wide shot an eyeline to another character cannot be read; check that the other character is in frame or the shot is not meant to show it. |
| center-side-rule-of-thirds | check | screenSide: center + composition: rule_of_thirds | The subject in the centre of the frame does not follow the rule of thirds; pick a side or another composition. |
| winter-clothes-heat | check | costume: winter_layers + weather: heat_shimmer / clear | Heavy winter clothing in heat or a clear sunny sky looks wrong unless the scene is about it. Check the season. |
| linen-snow | avoid | costume: summer_linen + weather: snow / blizzard | Light summer clothing in snow reads as a mistake. Pick winter clothing or another weather. |
| evening-gown-rain-storm | check | costume: evening_gown + weather: storm / heavy_rain / blizzard | A satin evening gown in a storm will be ruined on screen; fine for a dramatic scene, check that it is meant. |
| crash-zoom-calm | check | movement: crash-zoom + lighting: soft_mist / candle | A crash zoom is abrupt; with soft, calm light it can feel out of place. |

## Ids

### shotType (34)

`closeup`, `extreme_closeup`, `medium`, `full_body`, `ots`, `wide`, `extreme_wide`, `low_angle`, `overhead`, `b_roll`, `cowboy`, `pov`, `dutch`, `high_angle`, `worms_eye`, `rack_focus`, `dolly_zoom`, `tracking`, `panning`, `tilt`, `establishing`, `medium_closeup`, `big_closeup`, `medium_long`, `two_shot`, `group`, `profile`, `insert`, `reaction`, `environmental_portrait`, `frame_within_frame`, `dirty_single`, `knee_level`, `waist_level`

### lighting (39)

`golden`, `studio`, `cinematic`, `neon`, `dramatic`, `fantasy`, `natural`, `rembrandt`, `split`, `butterfly`, `rim`, `silhouette`, `practical`, `volumetric`, `biolum`, `candle`, `hard`, `blue_hour`, `chiaroscuro`, `soft_mist`, `even_daylight`, `overcast`, `sunrise`, `sunset`, `moonlight`, `tungsten`, `fluorescent`, `spotlight`, `high_key`, `firelight`, `color_gel`, `loop`, `top`, `underlight`, `bounce`, `diffused`, `direct_flash`, `strobe`, `laser`

### camera (9)

`auto`, `arri-alexa35`, `red-vraptor`, `sony-venice2`, `blackmagic-6k`, `film-35mm`, `film-16mm`, `imax-70mm`, `iphone-15`

### lens (19)

`auto`, `14mm`, `20mm`, `24mm`, `28mm`, `35mm`, `40mm`, `50mm`, `65mm`, `70mm`, `85mm`, `macro-100`, `135mm`, `200mm`, `anamorphic-40`, `tilt-shift-45`, `probe-24`, `vintage-58`, `fisheye-8`

### movement (73)

`none`, `zoom-in`, `zoom-out`, `dolly-in`, `dolly-out`, `crash-zoom`, `snap-zoom`, `whip-zoom`, `pull-back-reveal`, `pan-left`, `pan-right`, `pan-up`, `pan-down`, `tilt-up`, `tilt-down`, `whip-pan`, `pan-reveal`, `tilt-reveal`, `truck-left`, `truck-right`, `orbit`, `arc-left`, `arc-right`, `orbit-reveal`, `orbit-clockwise`, `orbit-counter-clockwise`, `orbit-quarter`, `orbit-half`, `spiral-up`, `spiral-in`, `parallax`, `crane-up`, `crane-down`, `jib-up`, `jib-down`, `pedestal-up`, `pedestal-down`, `aerial-rise`, `aerial-descent`, `drone-top-down`, `drone-flyover`, `low-angle-rise`, `handheld`, `camera-shake`, `fpv-drone`, `fpv-dive`, `fpv-gap-pass`, `fpv-close-pass`, `shoulder-follow`, `snorricam`, `side-tracking`, `backward-tracking`, `forward-tracking`, `lead-shot`, `follow-shot`, `tracking-360`, `slow-motion`, `speed-ramp`, `time-lapse`, `hyperlapse`, `bullet-time`, `pov-hands`, `pov-walking`, `pov-driving`, `pov-visor`, `pov-swimming`, `pov-handlebars`, `pov-peephole`, `pov-binoculars`, `pov-night-vision`, `pov-thermal`, `pov-bodycam`, `pov-dashcam`

### composition (14)

`rule_of_thirds`, `centered`, `symmetrical`, `golden_ratio`, `leading_lines`, `layered_depth`, `deep_focus`, `frame_within_frame`, `over_shoulder_foreground`, `negative_space`, `headroom_tight`, `looking_room`, `low_horizon`, `high_horizon`

### weather (14)

`clear`, `overcast`, `light_rain`, `heavy_rain`, `storm`, `fog`, `haze`, `snow`, `blizzard`, `wind`, `dust`, `heat_shimmer`, `after_rain`, `smoke`

### eyeline (7)

`direct`, `off_left`, `off_right`, `up`, `down`, `away`, `at_subject`

### screenSide (3)

`left`, `center`, `right`

### costume (16)

`trench_coat`, `business_suit`, `work_overalls`, `evening_gown`, `leather_jacket`, `hospital_scrubs`, `military_uniform`, `period_victorian`, `period_1920s`, `period_1970s`, `streetwear`, `winter_layers`, `summer_linen`, `robes_ceremonial`, `armour_plate`, `sci_fi_jumpsuit`

### prop (14)

`pocket_watch`, `old_letter`, `revolver`, `lantern`, `smartphone`, `briefcase`, `map_scroll`, `teacup`, `camera_vintage`, `key_ring`, `photograph`, `sword`, `book_ledger`, `radio`

### sound (14)

`room_tone_quiet`, `city_traffic`, `rain_window`, `forest_birds`, `crowd_murmur`, `heartbeat_tension`, `footsteps_hall`, `machinery_hum`, `ocean_waves`, `wind_open`, `score_warm_piano`, `score_epic_orchestra`, `score_minimal_synth`, `silence_sudden`

### cut (12)

`hard_cut`, `match_cut`, `jump_cut`, `j_cut`, `l_cut`, `cutaway`, `cross_cut`, `smash_cut`, `montage`, `dissolve`, `fade_black`, `whip_pan`
