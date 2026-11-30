# Future improvements

Ideas from the full QA of `03_Ayurveda_Beyond_Herbs` (2026-11-20). Nothing here is built unless its file says so. Each file says what was seen, the idea, what done looks like and the rough size.

| # | Idea | Priority |
|---|---|---|
| 01 | [Music, sound-effect and transition fields on the shot card](01-shot-card-cue-fields.md) | Priority 1 (small, safe first step) |
| 02 | [Title and chapter cards drawn by the app, not the image model](02-text-cards-drawn-by-app.md) | Priority 2 |
| 03 | [One narrator voice across every clip](03-single-narrator-voice.md) | Priority 2 |
| 04 | [An import report that lists what was not read](04-import-skipped-report.md) | Priority 3 |
| 05 | [Automatic checks after each render](05-post-render-auto-checks.md) | Priority 3 |
| 06 | [A job page with a thumbnail per shot](06-job-page.md) | Useful |
| 07 | [Cost and time estimate before a big batch](07-cost-time-estimate.md) | Useful |
| 08 | [Disk-space warning before long renders](08-disk-space-warning.md) | Useful |
| 09 | [Contact-sheet view and frame-versus-video compare](09-contact-sheet-view.md) | Useful |
| 10 | [Per-clip audio switch and a loudness limiter](10-per-clip-audio-and-limiter.md) | Useful |
| 11 | [Text fields for the moodboard](11-moodboard-text-fields.md) | Gap |
| 12 | [A page for YouTube upload details](12-youtube-metadata-page.md) | Gap |
| 13 | [Keep the editor awake during batches](13-keep-awake-during-batches.md) | Useful |
| 14 | [Voice from clips: one locked voice per character](14-voice-from-clips-character-voices.md) | On hold (user's choice) |
| 15 | [Deeper Genre chips on the World page](15-deeper-world-genre-chips.md) | Useful |
| 16 | [Deeper Tone chips on the World page](16-deeper-world-tone-chips.md) | Useful |
| 17 | [Deeper Era and Technology chips on the World page](17-deeper-world-era-technology-chips.md) | Useful |
| 18 | [The chip lists themselves: genre, blend, tone, era, technology (reference for 15 to 17)](18-world-chip-lists.md) | Reference |
| 19 | [More world templates, with categories and search, on "Start with a world"](19-more-world-templates.md) | Useful |
| 20 | [The template and preset lists themselves (reference for 19)](20-world-template-lists.md) | Reference |
| 21 | [More region presets, with a kind filter, and the list we are adding](21-region-presets.md) | Useful |
| 22 | [More faction archetypes, with a group filter, and the list we are adding](22-faction-presets.md) | Useful |
| 23 | [More place presets, with a group filter, and the list we are adding](23-place-presets.md) | Useful |
| 24 | [More visual looks, with groups and search, and the list we are adding](24-visual-look-library.md) | Useful |
| 25 | [More looks: anime, paper cut-out, print, 3D and folk art (and replacing older thumbnails)](25-more-looks.md) | Useful |
| 26 | [Look render test: do the new looks shape a project's images? (results and fixes)](26-look-render-test.md) | Reference |
| 27 | [Generate buttons for the character sheet's Look tab (turnaround, expressions, swatches, scale)](27-character-sheet-generate-buttons.md) | Useful |
| 28 | [More lighting presets (about 20 new, from the 36 lighting styles list)](28-more-lighting-presets.md) | Useful |
| 29 | [More camera movements (about 30 new, from the camera motion library)](29-more-camera-movements.md) | Useful |
| 30 | [More Genre and Era chips (from the genre and era reference lists)](30-genre-era-chips-from-reference-lists.md) | Useful |
| 31 | [Character sheet: more expressions, pose sheet, relationships, lock states](31-character-sheet-framework.md) | Useful |
| 32 | [A film look layer next to the art style (large, needs a design talk)](32-film-look-layer.md) | Useful |
| 33 | [Reel Maker: voiced vertical reel or product ad (large, 4 phases)](33-reel-maker.md) | Useful |
| 34 | [Studio Tools master plan and conflict map](34-studio-tools-master-plan.md) | Useful |
| 35 | [Caption style library (build first)](35-caption-style-library.md) | Useful |
| 36 | [Promo templates (large)](36-promo-templates.md) | Useful |
| 37 | [Explainer videos: whiteboard and stickman (large, later)](37-explainer-videos.md) | Useful |
| 38 | [Analysis tools: image to prompt, master prompt, breakdown (small)](38-analysis-tools.md) | Useful |
| 39 | [Design system decision (decided: keep ours)](39-design-system-decision.md) | Decided |
| 40 | [Camera shots and movements: where to add, from the camera library (12 additions, 6 faults found in our app)](40-camera-library-where-to-add.md) | Useful |
| 41 | [Genre chips and genre camera starters, from the Genre-Specific Cinematography Expansion](41-genre-cinematography-expansion.md) | Useful |

Suggested order: 01, then 02, then 04.

Related reports: `../qa-reports/1_APP_SYSTEM_QA.md` (bugs) and `../qa-reports/2_SCRIPT_CONTENT_QA.md` (script side).

## Build and check status (2026-11-21, installed 3.2.32)

Built in the app (3.2.31 and 3.2.32). Checked by hand in the installed app means opened and used on the QA project.

| # | Idea | Checked in the installed app |
|---|---|---|
| 01 | Cue fields and buttons | Fields typed on a shot card, counts update; Apply planned transitions set a transition on the Timeline; Build soundtrack asks first, then fails clearly with no Replicate key. Real music and sound effects not made (needs a key). |
| 02 | Text cards | Place text cards put 6 text clips on the Timeline above the picture; a second press says they are already there. Re-rendering a card frame not tried. |
| 03 | Single narrator voice | Panel and warning shown. Recording not tried (needs a voice key). |
| 04 | Import report | Unit-tested only (the import has no screen). |
| 05 | Post-render checks | Check sound ran on all 38 clips and flagged 26, saved with the project. Check frames not tried (needs a vision key). |
| 06 | Job page | Review grid shows progress and flags; compare view works. Running batch states not seen. |
| 07 | Cost and time estimate | Price box opens. Start-dialog estimate not seen (nothing left to run). |
| 08 | Disk-space warning | Unit-tested only. |
| 09 | Contact-sheet view | Works with the Review grid. |
| 10 | Audio switch and limiter | Run for real on copies of real clips: Remove sound dropped the audio track and kept the original as .with-audio (picture untouched); the limiter filter cut a 0.0 dB peak to -0.4 dB with the average level unchanged. The in-app button and the Export checkbox were not reached: the shot card would not scroll that far on this screen. |
| 11 | Moodboard text | Unit-tested only. |
| 12 | Publish details | Panel opens; Rebuild chapter times gave the right times. Import from the metadata file not run in the app. |
| 13 | Keep awake | Unit-tested only. |
| 14 | Voice from clips | On hold. |
