# Look render test: do the new looks shape a project's images?

Run on 2026-11-25 to answer the last open question of plans 24 and 25 ("how each new look's prompt renders in an image model inside a project"). Fixes are in 3.2.95.

## Method
- A scratch project; one neutral subject for every shot: "A young woman and her small dog walk across a market square, a clock tower and a few market stalls behind them, wide shot, daytime".
- For each sample look: set it as the project's World look, render one storyboard shot through the project's own path (`project_generate_shot_images`, the project's image model "VEO Studio Nano Banana Pro"), then look at the frame next to the plain-photo baseline.
- The running editor was 3.2.92, which does not know the 3.2.94 look ids, so the new looks were added to the project as custom looks with their exact prompt text. Built-in looks were used as a control.

## Results (21 shots, 20 rendered with a clear look)
| Shot | Look | Result |
|---|---|---|
| 1 | none (unknown id given) | plain photo: the unknown look id was dropped without a warning |
| 2 | Gentle Pastoral Anime | soft hand-painted countryside, big clouds, wind in the grass |
| 3 | Shonen Action Anime | speed lines, impact flashes, running pose |
| 4 | Dark Fantasy Manga Ink | black and white cross-hatching |
| 5 | Paper Cut-Out Layers | flat layered paper shapes with soft shadows |
| 6 | Shadow Puppet Silhouette | black cut-outs on a glowing amber paper screen |
| 7 | Felt and Yarn Craft | felt and yarn figures and stalls |
| 8 | Ukiyo-e Woodblock Print | woodblock print with flat colour and seal marks |
| 9 | Risograph Print | two-colour overprint with misregistration |
| 10 | Blueprint Technical Drawing | white lines on blue with measurement marks |
| 11 | 16-Bit Pixel Art | side-scroller scene, but with invented garbled interface text |
| 12 | Matte Clay 3D | soft pastel clay scene (the tool reported "No new frame was produced" although the frame was saved) |
| 13 | Indian Miniature Painting | flat jewel colours with an ornate border |
| 14 | Madhubani Folk Art | double-line outlines and dense pattern fills |
| 15 | Tanjore Gold-Leaf Painting | gold arch and jewels, but the woman was left out (its avoid list kept out human figures) |
| 16 | Stained Glass Window | lead lines and jewel colours |
| 17 to 21 | Ink Wash, Nature Documentary Wide, Cold War Spy Grain, Cyberpunk, Symmetric Pastel (built in) | all follow the look; Nature Documentary kept the woman although its avoid list said "people" |
| 22 | Gentle Pastoral Anime + Paper Cut-Out Layers | a hand-painted, layered-paper blend |

## Problems found, and the fix in 3.2.95
1. A look id the editor does not have was dropped silently. Now World > Look shows a notice with a Remove button, and `project_update_world` answers with `unknownLookIds` and a warning.
2. Tanjore's avoid list ("human figures") removed the people, and Nature Documentary's ("people") clashed with any shot with people. Tanjore now has no avoid list; Nature Documentary keeps "text overlays, staged poses".
3. Pixel art invented garbled game interface text. It now avoids "interface text, HUD, readable text".
4. `project_generate_shot_images` could report "No new frame was produced" while the frame was being saved. It now waits up to 6 seconds for the new frame before reporting a failure.
