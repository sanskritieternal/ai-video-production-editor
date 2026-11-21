# V4 Playful Studio — full HTML colour proposal

Open **layout-playful-review.html** directly in Chrome. The header must say **V4 Playful Studio**. Select **V4 playful · new** under Layout. The initial page is Microdrama so the changed action, preset and phase colours are immediately visible.

This separate version covers the existing 28 workspace entries and 159 captured views. Current production markup, navigation and workflow remain the basis. No production files were changed. The previous HTML previews are preserved.

## Comparison modes

- **V4 playful · new:** the new overall palette, readable status/action pairs and full pro-tool surface overrides, plus the existing Video/Assistant proposal.
- **V3 previous colours:** the earlier theme proposal.
- **Layout only:** the earlier scrolling/layout corrections with existing colours.
- **Current app CSS:** the same source-derived snapshot using the current application stylesheet.

## Colour roles

| Role | Foreground | Background | Planned contrast ratio |
| --- | --- | --- | --- |
| Main text | #20273e | #f4f3fb | 13.41 |
| Secondary text | #536078 | #ffffff | 6.34 |
| Primary action | #ffffff | #6236c9 | 7.27 |
| Primary hover | #ffffff | #4c25a6 | 9.89 |
| Selected | #48228e | #ebe4ff | 9.01 |
| Teal accent | #08635f | #e0f3f1 | 6.17 |
| Warning | #754600 | #fff4d6 | 7.28 |
| Error/destructive | #a4263d | #fff0f1 | 6.50 |
| Success | #176240 | #e5f6ee | 6.56 |
| Disabled | #5d6577 | #e7e9f0 | 4.82 |

Ratios are calculated for the defined foreground/background pairs. They do not establish the contrast of every final composited pixel, image overlay, chart or browser state.

The new proposal uses cool lavender surfaces, white panels, deep navy text, violet primary actions and teal accents. Warnings, errors and success messages have matched backgrounds and dark foregrounds. Icons and nested text inherit their control's semantic colour. Disabled controls remain legible and use opaque muted colours rather than reducing the opacity of the whole button.

Workspace-specific palette overrides include Sound, Trim, Scene Map, Timeline, Photo, Color, Set Design, Composite, Import, Export and Upscale. The rule matcher now includes bare root selectors and the Scene Map prefix, which the earlier transformation missed. Existing graph/data colours are retained unless they are part of a neutral surface or control role.

## Interactions and limits

The Video layout and capability demonstrations, project/thread Assistant demo and searchable existing documentation remain available. Conversations and replies are fictional, temporary and reset on reload. No provider, real project, settings save, installation, import or export is connected.

The documentation panel contains six existing source guides. It is not a completed manual for every control. Canvas/WebGL contents and media playback remain static in these source-rendered snapshots.

## Checks

`node future-improve/verify-layout-playful.mjs` verifies construction of all 159 captured views, embedded script syntax, correct Assistant markup embedding, original-comparison isolation and the ten palette contrast pairs. `build-layout-playful.mjs` checks 464 production source hashes against the earlier baseline.

These are programmatic artifact checks, not a claim that all views have been visually reviewed. Native computer-use file-browser windows were minimized during this delivery, so no V4 browser screenshot verification is recorded.

Rebuild: `node future-improve/build-layout-playful.mjs`.

**Integration status: preview only; not applied to Electron.**
