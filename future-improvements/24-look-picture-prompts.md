# Picture prompts for the 49 new visual looks

Status: Built and completed in 3.2.90, 3.2.93 and 3.2.94 (APP-068).

Used on 2026-11-25: generated with the editor's `veo-studio-image` model (16:9, 1K), one picture per row below, then cut to a 480 by 300 JPEG tile (16:10 crop, 70 KB at most). All 49 were reviewed by eye on one contact sheet: original scenes, no text, no logos and no recognisable characters.

For plan [24](24-visual-look-library.md). Each new look needs one thumbnail, saved as `src/assets/styles/looks/<id>.jpg` (about 480 px wide, compressed to roughly 150 KB or less). Until a file exists the Look page shows a gradient tile, so the library works without them.

How each picture is made: the prompt is `<subject>, <look prompt from styleDataExtra.ts>`, followed by the common ending below. Subjects are original scenes with no recognisable people, no characters from any film, show or game, and no text or logos, so the tiles are safe to ship.

Common ending: `wide 16:10 frame, original scene, no text, no logos, no watermark, no recognisable real person or franchise character`

| Look id | Subject |
|---|---|
| golden-hour-romance | two figures walking along a quiet beach at sunset, seen from behind |
| teal-orange-blockbuster | a lone driver beside a car on an empty desert highway, dust in the air |
| gritty-war-realism | soldiers silhouetted in a muddy trench with smoke drifting over |
| sun-bleached-western | a dusty main street with a single rider and wooden storefronts at noon |
| cold-nordic-drama | a small wooden house beside a still grey fjord under heavy cloud |
| 16mm-indie-grain | a young woman at a kitchen window with morning light, shallow focus |
| wuxia-epic | a swordsman on a stone ledge above a sea of mist and pine peaks |
| candlelit-chiaroscuro | an old scholar at a table lit by one candle, everything else in shadow |
| cold-war-spy-grain | a man in a long coat under a streetlamp on a rainy cobbled street |
| sunlit-slice-of-life | a cosy apartment table with tea, a plant and morning light through curtains |
| ink-wash | a lone pine and a fisherman's boat on a misty river, empty paper around |
| woodcut-print | a village by the sea with a lighthouse, carved black lines on cream |
| storybook-illustration | a small cottage in a forest clearing with a fox at the door |
| flat-vector-explainer | a simple city skyline with a sun, clouds and a road, flat shapes |
| isometric-diorama | a tiny island scene with a house, trees and a winding path |
| low-poly-3d | a faceted mountain landscape with a lake and a small tent |
| modern-anime-film | a girl on a hillside looking at a huge cloud-filled sky, a train far below |
| rubber-hose-cartoon | a cheerful round-limbed character dancing beside a lamppost |
| gouache-picture-book | a bear sitting under a big red tree with a picnic basket |
| whiteboard-sketch-explainer | a whiteboard sketch of a water cycle with arrows and small labels shown as plain marks |
| found-footage-horror | a dark corridor in a house seen through a night-vision camera with a faint figure far away, a clean frame with no camera interface, no recording label and no date |
| folk-horror-pastoral | a field of tall wheat with a ring of stones and a scarecrow at dusk |
| cosmic-dread | a tiny figure on a barren plain under an enormous dim shape in the sky |
| dark-fairy-tale | a twisted forest path with lanterns and a small red-hooded silhouette |
| slasher-80s-neon | a suburban street at night with fog, red and blue light and a lone house |
| hard-sci-fi-clean | a spacecraft near a ringed planet in hard sunlight against black sky |
| solarpunk-garden-city | green towers covered in plants and glass bridges under a bright sky |
| dieselpunk | a riveted steel locomotive-airship in a sooty hangar with amber light |
| post-apocalyptic-wasteland | a rusted truck crossing a bleached desert road past collapsed pylons |
| alien-bioluminescent-world | glowing blue and teal plants and floating creatures in a dark alien valley |
| industrial-spaceship | a narrow metal corridor with steam, pipes and amber warning lights |
| holographic-interface | translucent floating blue panels in a dark control room, one hand reaching |
| dystopian-concrete | enormous grey brutalist blocks in fog with tiny figures on a wide stair |
| super-8-home-movie | a family picnic on a lawn with warm faded colour and light leaks |
| sepia-antique-photograph | a formal studio portrait pose of two people in old-fashioned clothes, seen from a distance |
| silent-film-era | a black and white street scene with a hurried crowd and a lone figure on a ladder |
| disposable-camera-flash | friends on a night street lit by hard flash with a dark background |
| crt-screen-glow | an old television in a dark room showing a glowing landscape with scanlines |
| photocopy-zine-collage | cut-and-paste black and white collage of a city, hands and stars |
| double-exposure | a silhouetted head profile filled with a misty forest and mountains |
| soft-focus-memory | a child's hand reaching toward a sunlit curtain, hazy and warm |
| psychedelic-kaleidoscope | mirrored swirling flowers and eyes in saturated pink and blue |
| liquid-chrome-abstract | flowing mirror-chrome shapes reflecting a blue sky |
| nature-documentary-wide | a herd of antelope crossing open grassland at dawn |
| aerial-landscape-cinematography | a winding river through green hills seen from a drone in morning light |
| food-close-up-photography | a steaming bowl of noodles with herbs on a wooden table by a window |
| travel-magazine-photography | a colourful old-town street with a market stall and balconies |
| archive-newsreel | a grainy black and white crowd and a passing tram in an old city square |
| clean-studio-product | a single ceramic mug on a seamless white backdrop with a soft shadow |
