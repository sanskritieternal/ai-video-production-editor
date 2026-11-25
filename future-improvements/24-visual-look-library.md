# More visual looks (and the list we are adding)

Priority: Useful
Size: Medium. The writing is small (a name, a prompt and an "avoid" line per look); the bulk is one original thumbnail image per look.
Related: [19 World templates](19-more-world-templates.md) (templates pick their looks from this library), [21 Region presets](21-region-presets.md) (same grid-with-filter pattern).
Status: built in 3.2.90 except the pictures. The 49 new looks work, with group tabs and search, but show a gradient tile until a picture is added as `src/assets/styles/looks/<id>.jpg`; the prompts for the pictures are in [24-look-picture-prompts.md](24-look-picture-prompts.md). The existing thumbnails were not reviewed.

## What was seen
World > Look ("Visual look 0/4") shows a **Library of 51 looks** as picture tiles, plus a "Your looks" row with a "New look" button. Checked 2026-11-25:
- Pick **up to 4** looks (`MAX_LOOK_STYLES = 4`). They are added to every image prompt, after the project's Visual Style.
- The 51 built-in looks live in `src/data/styleData.ts`. Each has an id, a label, a prompt, a thumbnail image and an optional "avoid" line. The thumbnails are in `src/assets/styles/` (52 files, about 18.6 MB).
- **Your looks** already exist: "New look" lets you write a name, a prompt and an avoid list, optionally keep it in a personal library, and it can be baked into the built-in list with `scripts/bake-look-library.mjs`. So custom looks are covered and need no new work.
- The same 51 looks also feed the project's **Visual Style** picker (`StyleSelection.tsx`), the Image Generation workspace and the Project Hub. New looks added to the list will show up there too unless we decide otherwise (see open questions).
- The library is **one long scroll with no groups, no search and no filter**. On screen it takes four screenfuls to reach the end.
- The set leans toward cinematic, stylised and neon looks. There is little for documentary, nature, food or travel work, for old-photo and archive looks, or for flat explainer and diagram styles, which suits the documentary and how-to projects planned in plans 15 to 19.
- Several of the current thumbnails look like stills from well-known films, shows or artworks (for example the Symmetric Pastel, Desert Epic, Daylight Horror, 3D Animation, Claymation, Technicolor and Pop Art tiles). Check where each came from before a wider release.

## Idea
1. **49 new looks**, so the library holds **100**, in 7 groups (list below).
2. **Group tabs and a search box** above the library (All, Cinematic, Animation and illustration, Horror and dark, Sci-fi and neon, Retro and lo-fi, Dreamy and abstract, Real-world and documentary), with the count shown.
3. **Original thumbnails only** for the new looks: generated or drawn for this app, one per look, the same size and crop as the existing tiles.
4. **Keep the thumbnails small.** Convert to compressed JPG or WebP of about 150 KB or less each. The existing 52 files average about 360 KB; 49 more at that size would add about 18 MB to the installer.
5. **An "avoid" line where it helps** (for example Documentary-type looks keep out CGI and text overlays), using the field that already exists.
6. **Templates use the new looks.** Each template in plan 19 lists 2 to 3 looks; pick them from this library so a loaded template fits its world.
7. **Keep the limit at 4.** Optionally a hint under the counter ("Pairs well with…") for looks that clash, such as two heavy colour grades; not planned for the first build.

## Steps
1. Review and edit the list below.
2. Write the prompt (and avoid line where needed) for each new look. Test each prompt on a few image models so the look is recognisable before its thumbnail is made.
3. Generate one original thumbnail per look, compress, and add to `src/assets/styles/`.
4. Add the 49 entries to `BUILT_IN_STYLE_PRESETS` with unique ids. Keep the existing 51 unchanged.
5. Add a group field to all 100 looks and the tabs and search to the Look page. Decide where else the groups show (Visual Style picker, Image Generation).
6. Tests: every id is unique, every look has a label, a prompt and an existing image file, no two labels collide with a user's saved look (the existing "covered by built-in" check must still work), search finds by name and group.
7. Check in the live app in Light and Dark and at the compact width, including selecting 4 looks and the Clear button.

## Done when
- The library shows 100 looks with working group tabs and search, each with its own thumbnail.
- Choosing a look still adds it to image prompts after the Visual Style, and the limit of 4 still holds.
- Old projects and their saved look ids open unchanged, and "Your looks" still works.
- The installer grows by a known, small amount, and the existing tests plus the new ones pass.

## Totals

| Group | Today | Proposed | New |
|---|---|---|---|
| Cinematic and film | 10 | 20 | 10 |
| Animation and illustration | 15 | 25 | 10 |
| Horror and dark | 4 | 9 | 5 |
| Sci-fi and neon | 10 | 18 | 8 |
| Retro and lo-fi | 5 | 11 | 6 |
| Dreamy and abstract | 5 | 9 | 4 |
| Real-world and documentary | 2 | 8 | 6 |
| **All** | **51** | **100** | **49** |

## Existing looks (51, stay as they are)

**Cinematic and film (10):** Historical Drama, Urban Loneliness, Classic Suspense, Black and White, Symmetric Pastel, Neon Brutalist, Desert Epic, Vintage 70s, Technicolor, Grindhouse.
**Animation and illustration (15):** Hand-Painted Animation, Painterly, Watercolor, 90s Anime, 3D Animation, Claymation, Papercraft, Origami World, Pencil Sketch, Friendly 3D Character, Classic Cel Animation, Stop Motion, Comic Book, Graphic Noir, Pop Art.
**Horror and dark (4):** Psychological Horror, Daylight Horror, Gothic, Dark Academia.
**Sci-fi and neon (10):** Cyberpunk, Green Cyber Noir, Neon Grid World, Steampunk, Vaporwave, Retro-Futurism, Cyber-Goth, Biopunk, Synthwave, Neon Noir.
**Retro and lo-fi (5):** Polaroid, VHS, Glitch Art, 8-Bit Retro, Infrared.
**Dreamy and abstract (5):** Minimalist, Surrealist, Ethereal, Pastel Dreamscape, Macro Miniature.
**Real-world and documentary (2):** Documentary, Cinematic Botanical Documentary.

## New looks (49)

**Cinematic and film (10)**

| Name | What it looks like |
|---|---|
| Golden Hour Romance | Warm low sun, soft backlight, gentle lens flare, glowing skin tones. |
| Teal and Orange Blockbuster | Teal shadows, orange skin, glossy high-contrast action grade. |
| Gritty War Realism | Desaturated, handheld, smoke, mud and shaky wide lenses. |
| Sun-Bleached Western | Dust, amber haze, wide skies and squinting faces. |
| Cold Nordic Drama | Muted blue-grey, overcast light, spare frames and long silences. |
| 16mm Indie Grain | Natural light, visible film grain, shallow focus, a lived-in feel. |
| Wuxia Epic | Misty mountains, flowing fabric, painterly colour and slow motion. |
| Candlelit Chiaroscuro | Deep darkness with one warm light source, old-master contrast. |
| Cold War Spy Grain | Desaturated blue-grey, long lenses, surveillance-style framing. |
| Sunlit Slice of Life | Soft daylight, pastel interiors, everyday objects and small gestures. |

**Animation and illustration (10)**

| Name | What it looks like |
|---|---|
| Ink Wash | Brush and ink on paper, soft grey gradients, empty space. |
| Woodcut Print | Bold carved lines, limited ink colours, rough texture. |
| Storybook Illustration | Warm detailed pictures with a hand-drawn children's-book feel. |
| Flat Vector Explainer | Clean flat shapes, simple palette and icon-like characters. |
| Isometric Diorama | A small 3D scene seen from above at an angle, tidy and bright. |
| Low-Poly 3D | Faceted geometric shapes with simple soft lighting. |
| Modern Anime Film | Painted skies, crisp lines, soft light and detailed backgrounds. |
| Rubber Hose Cartoon | 1930s bouncy cartoon style, round limbs, black-and-white or sepia. |
| Gouache Picture Book | Opaque matte paint, flat colour and a gentle handmade look. |
| Whiteboard Sketch Explainer | Marker drawings on white, simple diagrams and arrows. |

**Horror and dark (5)**

| Name | What it looks like |
|---|---|
| Found-Footage Horror | Shaky handheld camera, night vision, flat flash lighting and dropouts. |
| Folk Horror Pastoral | Rural fields, pale daylight, handmade ritual objects and quiet dread. |
| Cosmic Dread | Vast empty spaces, tiny figures, sickly colours and something enormous. |
| Dark Fairy Tale | Twisted forests, storybook framing and a beautiful, unsettling mood. |
| Slasher 80s Neon | Suburban night, red and blue gels, fog and synth-era film grain. |

**Sci-fi and neon (8)**

| Name | What it looks like |
|---|---|
| Hard Sci-Fi Clean | Realistic spacecraft, harsh sun, black sky and uncluttered design. |
| Solarpunk Garden City | Green towers, glass, sunlight, plants everywhere and bright optimism. |
| Dieselpunk | Riveted steel, oil, grimy engines and 1940s industrial grit. |
| Post-Apocalyptic Wasteland | Bleached sky, rust, dust and improvised vehicles. |
| Alien Bioluminescent World | Glowing plants and creatures in a dark, wet, strange landscape. |
| Industrial Spaceship | Worn metal corridors, steam, warning lights and cramped spaces. |
| Holographic Interface | Translucent floating screens, clean blue light, dark rooms. |
| Dystopian Concrete | Vast grey architecture, cold fog, tiny people and flat light. |

**Retro and lo-fi (6)**

| Name | What it looks like |
|---|---|
| Super 8 Home Movie | Warm faded colour, flicker, soft focus and light leaks. |
| Sepia Antique Photograph | Brown-toned, soft edges, cracked and aged print. |
| Silent Film Era | Black and white, high contrast, jerky motion and painted-on title cards. |
| Disposable Camera Flash | Harsh direct flash, red eyes, grainy night snapshots. |
| CRT Screen Glow | Curved glass, scanlines, soft bloom and phosphor colours. |
| Photocopy Zine Collage | Cut-and-paste black and white, toner grain and handwritten marks. |

**Dreamy and abstract (4)**

| Name | What it looks like |
|---|---|
| Double Exposure | Two images blended, a silhouette filled with a landscape. |
| Soft-Focus Memory | Hazy edges, warm bloom and half-remembered details. |
| Psychedelic Kaleidoscope | Mirrored patterns, saturated colour and flowing shapes. |
| Liquid Chrome Abstract | Flowing reflective metal, smooth curves and deep reflections. |

**Real-world and documentary (6)**

| Name | What it looks like |
|---|---|
| Nature Documentary Wide | Patient long lenses, natural colour, animals in their habitat. |
| Aerial Landscape Cinematography | High drone views, sweeping terrain and crisp morning light. |
| Food Close-Up Photography | Shallow focus, steam, glossy detail and warm window light. |
| Travel Magazine Photography | Clean colour, balanced framing, local people and places. |
| Archive Newsreel | Grainy black and white, scratches, mid-century broadcast feel. |
| Clean Studio Product | Seamless white backdrop, soft even light and sharp edges. |

## Open questions
- Names and descriptions are first drafts. Anything to rename or remove?
- The existing thumbnails: where did they come from, and should any be replaced with original images? The new ones are planned as original.
- Should all 100 looks also appear in the project's Visual Style picker and the Image Generation workspace (the default, since they share one list), or only on the World > Look page?
- Is about 18 MB more in the installer acceptable, or should thumbnails be downloaded on demand instead of bundled?
