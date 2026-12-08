# Look render test: do the new looks shape a project's images?

Status: Built and completed: render test run 2026-11-26, eight looks fixed in 3.2.102 (APP-051, APP-098, APP-099).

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

## Second round (2026-11-26): the other 35 looks of the 3.2.94 groups
- **First attempt, discarded.** Rendering the 35 looks as consecutive shots of one project was not a fair test: each frame is anchored by the previous one. The giant robot from the Mecha Anime look appeared in every later shot, and the same woman, dog and tower repeated. The looks still changed the rendering style on top (quilled paper, mosaic, chalkboard, crayon, art nouveau, art deco, constructivist), so they do take effect, but the frames were not independent.
- **Method for a clean test.** Put each look in as the only shot of the project (`project_upsert_shots` with `replace: true`), render, save the project and copy the frame out, then do the next look. 35 of 35 rendered.
- **Result.** All 35 follow their look: 12 anime and manga, 7 paper and craft, 9 print and graphic, 5 3D and game, 2 folk art. Three had weak spots:

| Look | Problem | Change | Result after the change |
|---|---|---|---|
| Mecha Anime | the prompt named a subject ("giant robots"), so a giant robot dominated every frame | now "retro mecha anime style, hard-edged cel shading, mechanical panel lines and decals, dramatic skies, heroic scale" | mecha-style dress and industry, only small robots far away |
| Webtoon Vertical Comic | "vertical-scroll panel composition" gave narrow comic strips with speech bubbles and text in a 16:9 frame | "one wide comic frame", and avoid "speech bubbles, readable text, multiple panels" | one clean wide frame, no bubbles |
| Retro 80s Anime | came out clean and modern, no grain | "visible film grain, soft halation glow, airbrushed highlights, slightly faded cel colours, hand-painted backgrounds, neon accents, VHS-era look" | warmer, faded and more 80s in clothing and colour; film grain still not clearly visible |

- The picture tiles for Retro 80s Anime and Webtoon Vertical Comic were generated again from the new prompts. The Mecha tile keeps its robot, since it is an illustration of the look.
- **Not yet tested in a project:** the 47 older looks from 3.2.90 (only Nature Documentary Wide and Cold War Spy Grain were rendered).

The scripts used for the pictures and these render tests are in `scripts/look-tools/` (see its README).

## Third test: the 47 older looks of 3.2.90 (2026-11-26)
Each look rendered as the only shot of its own project (same market-square scene, Veo Studio, installed 3.2.101): all 47 rendered, all clearly different from one another, 43 followed their description.
- **Weak** (looked like a normal photo): 16mm Indie Grain (no visible grain), CRT Screen Glow (no scanlines or phosphor), Holographic Interface (faint panels), Clean Studio Product (only brightened the square).
- **Readable text drawn into the picture**: Silent Film Era (a painted title card), Found-Footage Horror (REC label and a date stamp), Whiteboard Sketch Explainer (labels such as "CLOCK TOWER"), Photocopy Zine Collage (handwriting). The text repeats in every shot made with the look.
- **Fixed in 3.2.102**: the eight prompts were reworded and tried as overrides first (`--overrides`); all eight improved and none got worse. Silent Film, Found-Footage, Whiteboard, Zine and Holographic now have avoid lists for the text; 16mm asks for "heavy visible film grain"; CRT asks for a picture "photographed off a CRT television screen"; Clean Studio asks for the subject isolated on a pure white backdrop with no environment. The eight tile pictures were made again; the Found-Footage tile needed an explicit "no camera interface, recording label or date" in its subject, and the subject in plan 24 was changed to match.
- **Not fixed**: the neutral scene is a market square, so aerial and food looks show the person tiny or blurred, which is what those looks do.

## Retro 80s Anime grain (2026-11-26, 3.2.103)
The grain was still faint after 3.2.99, and the render also drew a large neon sign with readable lettering. Four new wordings were rendered in real projects against the old prompt. "Heavy visible film grain and dust specks across the whole frame" with an avoid line for readable text and sign lettering gave clearly visible grain and kept the 80s anime character. A film-print wording ("scanned from an old film print with dust and scratches") gave strong grain but lost the anime feel; adding "faint film scratches" added black bars down the sides. The tile was made again.
