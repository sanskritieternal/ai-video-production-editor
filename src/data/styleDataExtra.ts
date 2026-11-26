import type { StylePreset } from './styleData.ts';

/**
 * Looks added after the first 51 (see future-improvements/24-visual-look-library.md and 25-more-looks.md).
 * A look's picture is the file src/assets/styles/looks/<id>.jpg (or .webp or .png) when it exists;
 * until then a coloured gradient tile from `tint` stands in, so the library works without pictures.
 */

type ExtraLook = Omit<StylePreset, 'image'> & { group: string; tint: [string, string] };

export const STYLE_GROUPS = [
  'Cinematic and film',
  'Animation and illustration',
  'Horror and dark',
  'Sci-fi and neon',
  'Retro and lo-fi',
  'Dreamy and abstract',
  'Real-world and documentary',
  'Anime and manga',
  'Paper and craft',
  'Print and graphic',
  '3D and game',
  'Folk and traditional art',
] as const;

/** Group of each of the original 51 looks. */
export const BASE_STYLE_GROUP: Record<string, string> = {
  'historical-drama': 'Cinematic and film', 'urban-loneliness': 'Cinematic and film', 'classic-suspense': 'Cinematic and film', 'noir-bw': 'Cinematic and film',
  'symmetric-pastel': 'Cinematic and film', 'neon-brutalist': 'Cinematic and film', 'desert-epic': 'Cinematic and film', 'vintage-70s': 'Cinematic and film',
  technicolor: 'Cinematic and film', grindhouse: 'Cinematic and film',
  'hand-painted-animation': 'Animation and illustration', painterly: 'Animation and illustration', watercolor: 'Animation and illustration', 'anime-90s': 'Animation and illustration',
  'friendly-3d-animation': 'Animation and illustration', claymation: 'Animation and illustration', papercraft: 'Animation and illustration', origami: 'Animation and illustration',
  'pencil-sketch': 'Animation and illustration', 'friendly-3d-character': 'Animation and illustration', 'classic-cel-animation': 'Animation and illustration',
  'stop-motion': 'Animation and illustration', 'comic-book': 'Animation and illustration', 'graphic-noir': 'Animation and illustration', 'pop-art': 'Animation and illustration',
  'psychological-horror': 'Horror and dark', 'daylight-horror': 'Horror and dark', gothic: 'Horror and dark', 'dark-academia': 'Horror and dark',
  cyberpunk: 'Sci-fi and neon', 'green-cyber-noir': 'Sci-fi and neon', 'neon-grid-world': 'Sci-fi and neon', steampunk: 'Sci-fi and neon', vaporwave: 'Sci-fi and neon',
  retrofuturism: 'Sci-fi and neon', 'cyber-goth': 'Sci-fi and neon', biopunk: 'Sci-fi and neon', synthwave: 'Sci-fi and neon', 'neon-noir': 'Sci-fi and neon',
  polaroid: 'Retro and lo-fi', vhs: 'Retro and lo-fi', glitch: 'Retro and lo-fi', '8bit-retro': 'Retro and lo-fi', infrared: 'Retro and lo-fi',
  minimalist: 'Dreamy and abstract', surrealist: 'Dreamy and abstract', ethereal: 'Dreamy and abstract', 'pastel-dream': 'Dreamy and abstract', 'macro-miniature': 'Dreamy and abstract',
  documentary: 'Real-world and documentary', 'botanical-documentary': 'Real-world and documentary',
};

const EXTRA_LOOKS: ExtraLook[] = [
  /* Cinematic and film */
  { id: 'golden-hour-romance', label: 'Golden Hour Romance', group: 'Cinematic and film', tint: ['#f6b25a', '#f9dfa8'], prompt: 'golden hour cinematography, warm low sun, soft backlight, gentle lens flare, glowing skin tones, shallow depth of field, romantic mood' },
  { id: 'teal-orange-blockbuster', label: 'Teal and Orange Blockbuster', group: 'Cinematic and film', tint: ['#0e5a66', '#e8884a'], prompt: 'big-budget blockbuster grade, teal shadows and orange skin tones, high contrast, glossy anamorphic look, dramatic backlight' },
  { id: 'gritty-war-realism', label: 'Gritty War Realism', group: 'Cinematic and film', tint: ['#4a4a38', '#8a8570'], prompt: 'gritty war film realism, desaturated earth tones, handheld camera feel, smoke and mud, shaky wide lenses, grain', avoid: 'glamour lighting, bright saturated colors' },
  { id: 'sun-bleached-western', label: 'Sun-Bleached Western', group: 'Cinematic and film', tint: ['#c28a4a', '#f0d9a0'], prompt: 'sun-bleached western cinematography, dust and amber haze, wide lenses, vast skies, squinting faces, hard noon light' },
  { id: 'cold-nordic-drama', label: 'Cold Nordic Drama', group: 'Cinematic and film', tint: ['#5a6e7f', '#c8d4dc'], prompt: 'cold nordic drama, muted blue-grey palette, overcast soft light, spare composition, long silences, natural interiors' },
  { id: '16mm-indie-grain', label: '16mm Indie Grain', group: 'Cinematic and film', tint: ['#7a6a4a', '#c9b88a'], prompt: '16mm indie film look, heavy visible film grain across the whole frame, slightly soft low-contrast colour, natural light, shallow focus, halation around highlights, handheld intimacy, lived-in locations' },
  { id: 'wuxia-epic', label: 'Wuxia Epic', group: 'Cinematic and film', tint: ['#2f4a45', '#a4c4b8'], prompt: 'wuxia epic cinematography, misty mountains, flowing fabric, painterly colour, slow motion grace, bamboo and stone' },
  { id: 'candlelit-chiaroscuro', label: 'Candlelit Chiaroscuro', group: 'Cinematic and film', tint: ['#1a0f08', '#c88a4a'], prompt: 'candlelit chiaroscuro, deep darkness with one warm light source, old-master contrast, rich shadows, period interiors' },
  { id: 'cold-war-spy-grain', label: 'Cold War Spy Grain', group: 'Cinematic and film', tint: ['#3a4a5a', '#9aa8b4'], prompt: 'cold war spy thriller look, desaturated blue-grey, long lenses, surveillance-style framing, 1960s film grain, rain on glass' },
  { id: 'sunlit-slice-of-life', label: 'Sunlit Slice of Life', group: 'Cinematic and film', tint: ['#f2d49a', '#f8ece0'], prompt: 'sunlit slice of life, soft daylight through windows, pastel interiors, everyday objects, small gestures, calm natural colours' },
  /* Animation and illustration */
  { id: 'ink-wash', label: 'Ink Wash', group: 'Animation and illustration', tint: ['#2a2a2a', '#d8d4c8'], prompt: 'ink wash painting, brush and black ink on rice paper, soft grey gradients, generous empty space, calligraphic strokes', avoid: 'photographic detail, saturated colour' },
  { id: 'woodcut-print', label: 'Woodcut Print', group: 'Animation and illustration', tint: ['#3a2418', '#d8c4a0'], prompt: 'woodcut print, bold carved lines, limited ink colours on cream paper, rough texture, strong black shapes' },
  { id: 'storybook-illustration', label: 'Storybook Illustration', group: 'Animation and illustration', tint: ['#e8a45a', '#f4e4b8'], prompt: "storybook illustration, warm detailed hand-drawn pictures, children's book feel, soft colour pencil texture, cosy scenes" },
  { id: 'flat-vector-explainer', label: 'Flat Vector Explainer', group: 'Animation and illustration', tint: ['#3a7ad8', '#f4c84a'], prompt: 'flat vector explainer style, clean flat shapes, simple bright palette, icon-like characters, no gradients, clear diagrams' },
  { id: 'isometric-diorama', label: 'Isometric Diorama', group: 'Animation and illustration', tint: ['#5ab88a', '#e8e0c0'], prompt: 'isometric diorama, a small tidy 3D scene seen from above at an angle, bright soft lighting, clean miniature details' },
  { id: 'low-poly-3d', label: 'Low-Poly 3D', group: 'Animation and illustration', tint: ['#4a8ad8', '#e8a0b8'], prompt: 'low-poly 3D render, faceted geometric shapes, simple soft lighting, clean colour planes, minimal textures' },
  { id: 'modern-anime-film', label: 'Modern Anime Film', group: 'Animation and illustration', tint: ['#4a8ad8', '#f4c8d8'], prompt: 'modern anime film look, painted skies, crisp clean lines, soft cinematic light, richly detailed backgrounds, gentle colour' },
  { id: 'rubber-hose-cartoon', label: 'Rubber Hose Cartoon', group: 'Animation and illustration', tint: ['#4a4038', '#e8dcc0'], prompt: '1930s rubber hose cartoon, bouncy round limbs, black and white or sepia, vintage film scratches, expressive faces' },
  { id: 'gouache-picture-book', label: 'Gouache Picture Book', group: 'Animation and illustration', tint: ['#d86a4a', '#f2d8a8'], prompt: 'gouache picture book illustration, opaque matte paint, flat colour shapes, gentle handmade texture, simple warm palette' },
  { id: 'whiteboard-sketch-explainer', label: 'Whiteboard Sketch Explainer', group: 'Animation and illustration', tint: ['#f8f8f4', '#3a7ad8'], prompt: 'whiteboard sketch explainer, hand-drawn marker lines on white, simple diagrams and wordless arrows, minimal colour accents', avoid: 'photographic textures, shading, readable text, labels, captions, lettering' },
  /* Horror and dark */
  { id: 'found-footage-horror', label: 'Found-Footage Horror', group: 'Horror and dark', tint: ['#1a2a1a', '#6a8a6a'], prompt: 'found-footage horror, shaky handheld camera, night vision green tint, flat flash lighting, digital noise and dropouts, low resolution', avoid: 'on-screen text, timestamp, REC label, date stamp, interface overlays' },
  { id: 'folk-horror-pastoral', label: 'Folk Horror Pastoral', group: 'Horror and dark', tint: ['#6a7a3a', '#d8d0a0'], prompt: 'folk horror pastoral, rural fields, pale daylight, handmade ritual objects, quiet dread, muted greens and ochre' },
  { id: 'cosmic-dread', label: 'Cosmic Dread', group: 'Horror and dark', tint: ['#10182a', '#6a8a6a'], prompt: 'cosmic dread, vast empty spaces, tiny human figures, sickly teal and violet tones, something enormous barely visible, fog' },
  { id: 'dark-fairy-tale', label: 'Dark Fairy Tale', group: 'Horror and dark', tint: ['#2a1a3a', '#8a5a7a'], prompt: 'dark fairy tale, twisted forests, storybook framing, beautiful and unsettling mood, deep purples and moonlit silver' },
  { id: 'slasher-80s-neon', label: 'Slasher 80s Neon', group: 'Horror and dark', tint: ['#7a1a2a', '#2a3a8a'], prompt: '1980s slasher look, suburban night, red and blue gel lighting, fog, synth-era film grain, long shadows' },
  /* Sci-fi and neon */
  { id: 'hard-sci-fi-clean', label: 'Hard Sci-Fi Clean', group: 'Sci-fi and neon', tint: ['#1a2230', '#c8d4e0'], prompt: 'hard science fiction, realistic spacecraft, harsh unfiltered sunlight, black sky, uncluttered industrial design, accurate scale' },
  { id: 'solarpunk-garden-city', label: 'Solarpunk Garden City', group: 'Sci-fi and neon', tint: ['#4ab86a', '#f4e8a0'], prompt: 'solarpunk garden city, green towers, glass and plants everywhere, bright sunlight, optimistic future, soft warm colours' },
  { id: 'dieselpunk', label: 'Dieselpunk', group: 'Sci-fi and neon', tint: ['#3a3028', '#b8884a'], prompt: 'dieselpunk, riveted steel, oil and grime, heavy engines, 1940s industrial grit, sooty amber light' },
  { id: 'post-apocalyptic-wasteland', label: 'Post-Apocalyptic Wasteland', group: 'Sci-fi and neon', tint: ['#8a6a3a', '#d8c090'], prompt: 'post-apocalyptic wasteland, bleached sky, rust and dust, improvised vehicles, sun-baked ruins, desaturated warm tones' },
  { id: 'alien-bioluminescent-world', label: 'Alien Bioluminescent World', group: 'Sci-fi and neon', tint: ['#0a1a3a', '#2ac8b8'], prompt: 'alien bioluminescent world, glowing plants and creatures in a dark wet landscape, deep blues and teal, otherworldly scale' },
  { id: 'industrial-spaceship', label: 'Industrial Spaceship', group: 'Sci-fi and neon', tint: ['#3a3a3a', '#d8a04a'], prompt: 'industrial spaceship interior, worn metal corridors, steam vents, amber warning lights, cramped lived-in spaces' },
  { id: 'holographic-interface', label: 'Holographic Interface', group: 'Sci-fi and neon', tint: ['#06142a', '#4ab8f0'], prompt: 'holographic interface look, glowing translucent blue hologram panels, graphs and fine glowing lines floating in the air around the subject, cool cyan light on faces and surfaces, dark surroundings', avoid: 'readable text' },
  { id: 'dystopian-concrete', label: 'Dystopian Concrete', group: 'Sci-fi and neon', tint: ['#5a5e62', '#a8acb0'], prompt: 'dystopian concrete architecture, vast grey structures, cold fog, tiny people, flat overcast light, oppressive symmetry' },
  /* Retro and lo-fi */
  { id: 'super-8-home-movie', label: 'Super 8 Home Movie', group: 'Retro and lo-fi', tint: ['#c8884a', '#f0d8a8'], prompt: 'Super 8 home movie, warm faded colour, light leaks, flicker, soft focus, 1970s family footage' },
  { id: 'sepia-antique-photograph', label: 'Sepia Antique Photograph', group: 'Retro and lo-fi', tint: ['#6a4a2a', '#d8c098'], prompt: 'sepia antique photograph, brown toning, soft edges, cracked and aged print, studio portrait posing' },
  { id: 'silent-film-era', label: 'Silent Film Era', group: 'Retro and lo-fi', tint: ['#2a2a2a', '#e0e0d8'], prompt: 'silent film era, black and white, high contrast, jerky motion look, film scratches, flickering exposure, vintage costumes', avoid: 'title cards, intertitles, captions, readable text' },
  { id: 'disposable-camera-flash', label: 'Disposable Camera Flash', group: 'Retro and lo-fi', tint: ['#2a2a38', '#e8d8c0'], prompt: 'disposable camera snapshot, harsh direct flash, red eyes, grainy night scenes, casual crooked framing' },
  { id: 'crt-screen-glow', label: 'CRT Screen Glow', group: 'Retro and lo-fi', tint: ['#0a2a1a', '#6ae8a0'], prompt: 'photographed off a CRT television screen, clearly visible horizontal scanlines, red green blue phosphor dots, curved glass edges with dark vignette corners, soft bloom glow, slight colour fringing, low resolution broadcast look' },
  { id: 'photocopy-zine-collage', label: 'Photocopy Zine Collage', group: 'Retro and lo-fi', tint: ['#e8e4d8', '#2a2a2a'], prompt: 'photocopy zine collage, cut-and-paste black and white, toner grain, scribbled marks and doodles, torn paper edges', avoid: 'smooth gradients, photoreal colour, handwriting, readable text, lettering' },
  /* Dreamy and abstract */
  { id: 'double-exposure', label: 'Double Exposure', group: 'Dreamy and abstract', tint: ['#2a3a5a', '#d8c8b8'], prompt: 'double exposure, two images blended, a silhouette filled with a landscape, soft dreamlike overlap' },
  { id: 'soft-focus-memory', label: 'Soft-Focus Memory', group: 'Dreamy and abstract', tint: ['#e8c898', '#f8ece0'], prompt: 'soft-focus memory, hazy edges, warm bloom, half-remembered details, faded gentle colour' },
  { id: 'psychedelic-kaleidoscope', label: 'Psychedelic Kaleidoscope', group: 'Dreamy and abstract', tint: ['#e84a9a', '#4a6ae8'], prompt: 'psychedelic kaleidoscope, mirrored patterns, saturated flowing colour, swirling shapes, 1960s poster energy' },
  { id: 'liquid-chrome-abstract', label: 'Liquid Chrome Abstract', group: 'Dreamy and abstract', tint: ['#4a5a7a', '#d8e0f0'], prompt: 'liquid chrome abstract, flowing reflective metal, smooth curves, deep mirror reflections, cool silver and blue' },
  /* Real-world and documentary */
  { id: 'nature-documentary-wide', label: 'Nature Documentary Wide', group: 'Real-world and documentary', tint: ['#3a6a3a', '#d8d0a0'], prompt: 'nature documentary cinematography, patient long lenses, natural colour, animals in their habitat, soft daylight, observational', avoid: 'text overlays, staged poses' },
  { id: 'aerial-landscape-cinematography', label: 'Aerial Landscape Cinematography', group: 'Real-world and documentary', tint: ['#4a7a8a', '#d8e4d0'], prompt: 'aerial landscape cinematography, high drone view, sweeping terrain, crisp morning light, natural colour, wide establishing shot' },
  { id: 'food-close-up-photography', label: 'Food Close-Up Photography', group: 'Real-world and documentary', tint: ['#c8682a', '#f4e0b8'], prompt: 'food close-up photography, shallow depth of field, steam, glossy detail, warm window light, natural wooden surfaces' },
  { id: 'travel-magazine-photography', label: 'Travel Magazine Photography', group: 'Real-world and documentary', tint: ['#2a8ab8', '#f4d890'], prompt: 'travel magazine photography, clean natural colour, balanced framing, local people and places, golden light, authentic scenes' },
  { id: 'archive-newsreel', label: 'Archive Newsreel', group: 'Real-world and documentary', tint: ['#3a3a3a', '#d0d0c8'], prompt: 'archive newsreel footage, grainy black and white, scratches and dust, mid-century broadcast look, slightly jittery frame' },
  { id: 'clean-studio-product', label: 'Clean Studio Product', group: 'Real-world and documentary', tint: ['#f4f4f4', '#b8c0c8'], prompt: 'clean studio product photography, subject isolated on a seamless pure white backdrop with no environment, soft even light, sharp edges, subtle contact shadow', avoid: 'clutter, harsh shadows, buildings, street, outdoor background' },
  /* Anime and manga, paper and craft, print and graphic, 3D and game, folk and traditional art (plan 25) */
  { id: 'gentle-pastoral-anime', label: 'Gentle Pastoral Anime', group: 'Anime and manga', tint: ['#7ab8e8', '#f4e8b8'], prompt: 'gentle pastoral anime film, soft hand-painted skies and towering clouds, warm countryside light, wind in tall grass, nostalgic wonder, painterly backgrounds with clean character lines' },
  { id: 'spirit-forest-anime', label: 'Spirit Forest Anime', group: 'Anime and manga', tint: ['#2f6a4a', '#a8d8a0'], prompt: 'spirit forest fantasy anime, lush mossy ancient trees, glowing forest spirits, lantern light, hand-painted depth and mist, gentle mysterious mood' },
  { id: 'sunlit-summer-anime', label: 'Sunlit Summer Anime', group: 'Anime and manga', tint: ['#2a9ae8', '#f8f0d0'], prompt: 'sunlit summer anime film, vivid blue sky with towering clouds, sparkling sea light, crisp clean linework, luminous colour, the feeling of one perfect afternoon' },
  { id: 'rainy-day-anime', label: 'Rainy Day Anime', group: 'Anime and manga', tint: ['#3a4a7a', '#e8a8c8'], prompt: 'rainy day anime romance, rain streaks and puddle reflections, soft bokeh city lights, glowing umbrellas, delicate cinematic colour' },
  { id: 'shonen-action-anime', label: 'Shonen Action Anime', group: 'Anime and manga', tint: ['#e8502a', '#f8d84a'], prompt: 'shonen action anime, dynamic speed lines, bold ink outlines, high-energy poses, saturated colours, dramatic low angles, impact flashes' },
  { id: 'shojo-romance-anime', label: 'Shojo Romance Anime', group: 'Anime and manga', tint: ['#f4a8c8', '#fff0f4'], prompt: 'shojo romance anime, sparkling large eyes, soft pastel gradients, falling flower petals, delicate thin lines, dreamy highlights' },
  { id: 'mecha-anime', label: 'Mecha Anime', group: 'Anime and manga', tint: ['#3a5a8a', '#c8d4e0'], prompt: 'retro mecha anime style, hard-edged cel shading, mechanical panel lines and decals, dramatic skies, heroic scale' },
  { id: 'retro-80s-anime', label: 'Retro 80s Anime', group: 'Anime and manga', tint: ['#d84a8a', '#2a2a6a'], prompt: '1980s retro anime, heavy visible film grain and dust specks across the whole frame, soft halation glow, airbrushed highlights, faded cel colours, hand-painted backgrounds, neon accents, VHS-era look', avoid: 'readable text, lettering on signs' },
  { id: 'magical-girl-anime', label: 'Magical Girl Anime', group: 'Anime and manga', tint: ['#f86ac8', '#6ac8f8'], prompt: 'magical girl anime, sparkles and ribbons, bright candy colours, transformation light, starry backgrounds, glossy highlights' },
  { id: 'dark-fantasy-manga-ink', label: 'Dark Fantasy Manga Ink', group: 'Anime and manga', tint: ['#1a1a1a', '#d8d8d8'], prompt: 'dark fantasy manga ink, black and white, heavy cross-hatching, screentone shading, dramatic panel composition, deep blacks', avoid: 'colour, photographic detail' },
  { id: 'seinen-crime-anime', label: 'Seinen Crime Anime', group: 'Anime and manga', tint: ['#2a3a3a', '#8a9a8a'], prompt: 'seinen crime anime, gritty muted palette, realistic proportions, moody low-key lighting, rain-slick streets, detailed grown-up tone' },
  { id: 'chibi-cute-anime', label: 'Chibi Cute Anime', group: 'Anime and manga', tint: ['#f8c8e8', '#a8e8f8'], prompt: 'chibi cute anime, super-deformed characters with big heads, pastel candy colours, simple round shapes, playful expressions' },
  { id: 'sports-anime-energy', label: 'Sports Anime Energy', group: 'Anime and manga', tint: ['#e86a2a', '#2a8ae8'], prompt: 'sports anime energy, motion blur and speed, dramatic angles, sweat and sunlight, intense focused faces, vivid stadium colours' },
  { id: 'slice-of-life-anime', label: 'Slice of Life Anime', group: 'Anime and manga', tint: ['#e8c898', '#a8c8b8'], prompt: 'slice of life anime, soft everyday scenes, school corridors and cafes, warm afternoon light, gentle muted colours, quiet detail' },
  { id: 'webtoon-vertical-comic', label: 'Webtoon Vertical Comic', group: 'Anime and manga', tint: ['#8a6ae8', '#f8d8f0'], prompt: 'webtoon digital comic style, clean digital colouring, soft cell shading, expressive characters, glossy highlights, one wide comic frame', avoid: 'speech bubbles, readable text, multiple panels' },
  { id: 'paper-cut-out-layers', label: 'Paper Cut-Out Layers', group: 'Paper and craft', tint: ['#e8884a', '#f8e8c8'], prompt: 'paper cut-out layers, flat coloured paper shapes stacked for depth, soft drop shadows between layers, handmade scissor-cut edges, visible paper grain', avoid: 'photographic realism, gradients' },
  { id: 'shadow-puppet-silhouette', label: 'Shadow Puppet Silhouette', group: 'Paper and craft', tint: ['#f0a838', '#2a1a0a'], prompt: 'shadow puppet silhouette, black cut-out figures against a glowing backlit paper screen, warm amber glow, intricate cut details, theatrical stillness' },
  { id: 'cut-out-collage-animation', label: 'Cut-Out Collage Animation', group: 'Paper and craft', tint: ['#d8684a', '#f0e0b8'], prompt: 'cut-out collage animation, flat cut-paper characters with jointed limbs, visible torn edges, mixed paper textures, simple stop-frame motion look' },
  { id: 'kirigami-pop-up-book', label: 'Kirigami Pop-Up Book', group: 'Paper and craft', tint: ['#f8f4ec', '#a8c8e8'], prompt: 'kirigami pop-up book, folded and cut paper architecture, standing paper layers, soft studio light, crisp white and pastel paper' },
  { id: 'felt-and-yarn-craft', label: 'Felt and Yarn Craft', group: 'Paper and craft', tint: ['#e86a6a', '#f8d8a8'], prompt: 'felt and yarn craft, soft felt textures, stitched edges, fuzzy yarn details, cosy handmade colours, tactile fibres' },
  { id: 'quilled-paper-art', label: 'Quilled Paper Art', group: 'Paper and craft', tint: ['#e8a8c8', '#a8d8e8'], prompt: 'quilled paper art, rolled paper strips forming flowing patterns, delicate coils, layered colour, soft side light' },
  { id: 'embroidery-thread-art', label: 'Embroidery Thread Art', group: 'Paper and craft', tint: ['#c84a6a', '#f0e4c8'], prompt: 'embroidery thread art, stitched thread textures on linen fabric, visible stitches, rich colour, hand-made folk detail' },
  { id: 'stained-glass-window', label: 'Stained Glass Window', group: 'Paper and craft', tint: ['#2a4ac8', '#e8c83a'], prompt: 'stained glass window, bold black lead lines, jewel-toned glass, strong backlight, geometric segments, luminous colour' },
  { id: 'mosaic-tiles', label: 'Mosaic Tiles', group: 'Paper and craft', tint: ['#c8883a', '#4a8ac8'], prompt: 'mosaic tile art, small coloured tesserae, visible grout lines, ancient floor and wall pattern, warm Mediterranean colours' },
  { id: 'chalkboard-chalk-drawing', label: 'Chalkboard Chalk Drawing', group: 'Paper and craft', tint: ['#2a3a32', '#e8f0e8'], prompt: 'chalkboard chalk drawing, white and coloured chalk on dark slate, smudged edges, hand-drawn lines, classroom texture' },
  { id: 'crayon-childs-drawing', label: "Crayon Child's Drawing", group: 'Paper and craft', tint: ['#f8d83a', '#e84a4a'], prompt: "crayon child's drawing, waxy crayon strokes, uneven colouring, naive shapes, bright primary colours, paper texture" },
  { id: 'ukiyo-e-woodblock', label: 'Ukiyo-e Woodblock Print', group: 'Print and graphic', tint: ['#2a5a8a', '#f0e0c0'], prompt: 'ukiyo-e woodblock print, flat colour areas, bold outlines, wave and cloud patterns, washi paper texture, restrained palette' },
  { id: 'art-nouveau-poster', label: 'Art Nouveau Poster', group: 'Print and graphic', tint: ['#6a8a5a', '#e8d8a8'], prompt: 'art nouveau poster, flowing organic lines, ornamental floral borders, elegant muted palette, decorative frame', avoid: 'readable text' },
  { id: 'art-deco-glamour', label: 'Art Deco Glamour', group: 'Print and graphic', tint: ['#d8b24a', '#1a1a1a'], prompt: 'art deco glamour, gold and black geometric patterns, symmetrical composition, polished metallic highlights, 1920s elegance' },
  { id: 'bauhaus-geometric', label: 'Bauhaus Geometric', group: 'Print and graphic', tint: ['#e8382a', '#2a4ac8'], prompt: 'bauhaus geometric design, primary colours, circles squares and triangles, clean modernist composition, flat shapes' },
  { id: 'risograph-print', label: 'Risograph Print', group: 'Print and graphic', tint: ['#f8508a', '#2a8ae8'], prompt: 'risograph print, two or three overprinted spot colours, grainy ink texture, slight misregistration, bright fluorescent pink and blue' },
  { id: 'blueprint-technical-drawing', label: 'Blueprint Technical Drawing', group: 'Print and graphic', tint: ['#1a3a8a', '#e8f0ff'], prompt: 'blueprint technical drawing, white lines on deep blue, precise construction lines and measurement marks, engineering grid', avoid: 'readable text' },
  { id: 'cross-hatch-etching', label: 'Cross-Hatch Etching', group: 'Print and graphic', tint: ['#3a3028', '#f0e8d0'], prompt: 'cross-hatch etching, fine engraved lines, dense hatching for shadow, antique ink on cream paper' },
  { id: 'vintage-travel-poster', label: 'Vintage Travel Poster', group: 'Print and graphic', tint: ['#f8884a', '#2a9ac8'], prompt: 'vintage travel poster, flat bold shapes, sunny limited palette, simplified landscape, mid-century illustration, space left for a title', avoid: 'readable text' },
  { id: 'mid-century-modern-illustration', label: 'Mid-Century Modern Illustration', group: 'Print and graphic', tint: ['#2a8a8a', '#e8a83a'], prompt: 'mid-century modern illustration, simple geometric figures, muted teal orange and mustard, textured flat colour, 1950s editorial style' },
  { id: 'constructivist-poster', label: 'Constructivist Poster', group: 'Print and graphic', tint: ['#d82a2a', '#1a1a1a'], prompt: 'constructivist poster, strong diagonals, red black and cream, bold geometric shapes, photomontage energy, graphic layout', avoid: 'readable text' },
  { id: 'halftone-newsprint', label: 'Halftone Newsprint', group: 'Print and graphic', tint: ['#e8e0c8', '#2a2a2a'], prompt: 'halftone newsprint, coarse dot pattern, off-white newspaper paper, limited ink colours, slight misprint', avoid: 'readable text' },
  { id: 'screenprint-gig-poster', label: 'Screenprint Gig Poster', group: 'Print and graphic', tint: ['#e8582a', '#6a2ac8'], prompt: 'screenprint gig poster, limited layered ink colours, bold flat shapes, textured paper, dramatic psychedelic composition', avoid: 'readable text' },
  { id: 'pixel-art-16-bit', label: '16-Bit Pixel Art', group: '3D and game', tint: ['#3a8ae8', '#58c858'], prompt: '16-bit pixel art, crisp pixels, limited colour palette, dithering, side-scrolling game scene, nostalgic console look', avoid: 'interface text, HUD, readable text' },
  { id: 'voxel-block-world', label: 'Voxel Block World', group: '3D and game', tint: ['#58b858', '#a8d8f8'], prompt: 'voxel block world, cubic voxel shapes, bright blocky landscape, simple shading, toy-like game scene' },
  { id: 'cel-shaded-3d', label: 'Cel-Shaded 3D', group: '3D and game', tint: ['#f86a3a', '#3aa8f8'], prompt: 'cel-shaded 3D, flat toon shading with bold outlines, bright colours, stylised 3D animation look, clean shapes' },
  { id: 'vinyl-toy-figure', label: 'Vinyl Toy Figure', group: '3D and game', tint: ['#f84a8a', '#f8f8f0'], prompt: 'vinyl toy figure, glossy plastic surfaces, rounded designer toy shapes, studio product lighting, bright solid colours' },
  { id: 'matte-clay-3d', label: 'Matte Clay 3D', group: '3D and game', tint: ['#f8c8a8', '#a8d8e8'], prompt: 'matte clay 3D render, soft rounded forms, smooth matte surfaces, pastel colours, soft studio lighting, tactile feel' },
  { id: 'retro-console-3d', label: 'Retro Console 3D', group: '3D and game', tint: ['#5a6a9a', '#a8a8c8'], prompt: 'retro console 3D, low-polygon models, 1990s game look, simple textures, affine warping, limited draw distance haze' },
  { id: 'hand-painted-game-fantasy', label: 'Hand-Painted Game Fantasy', group: '3D and game', tint: ['#c8683a', '#58a8c8'], prompt: 'hand-painted stylised 3D game fantasy, painted textures, exaggerated shapes, warm saturated colour, adventure world, soft rim light' },
  { id: 'indian-miniature-painting', label: 'Indian Miniature Painting', group: 'Folk and traditional art', tint: ['#c8284a', '#e8c83a'], prompt: 'Indian miniature painting, flat jewel colours, fine detailed linework, ornate borders, gold highlights, courtly garden scenes, no perspective depth' },
  { id: 'madhubani-folk-art', label: 'Madhubani Folk Art', group: 'Folk and traditional art', tint: ['#c8482a', '#f0d890'], prompt: 'Madhubani folk art, bold double-line outlines, dense geometric fills, floral and fish motifs, natural earthy pigments, handmade paper texture' },
  { id: 'tanjore-gold-leaf-painting', label: 'Tanjore Gold-Leaf Painting', group: 'Folk and traditional art', tint: ['#c8982a', '#8a1a2a'], prompt: 'Tanjore painting style, gold leaf relief, rich saturated reds and blues, glass beads and gems, ornate arch, glowing decorative detail' },
  { id: 'kalamkari-textile-art', label: 'Kalamkari Textile Art', group: 'Folk and traditional art', tint: ['#8a3a2a', '#2a3a6a'], prompt: 'Kalamkari hand-painted textile art, natural dye colours on cotton, flowing tree of life patterns, fine pen outlines, earthy reds and indigo' },
  { id: 'temple-fresco-mural', label: 'Temple Fresco Mural', group: 'Folk and traditional art', tint: ['#b8782a', '#6a3a2a'], prompt: 'temple fresco mural, mineral pigments on plaster, flat stylised figures, cracked ancient surface, warm ochre and deep reds, narrative frieze' },
];

/** A soft diagonal gradient stands in for a look's picture until its file is added. */
const placeholderTile = ([from, to]: [string, string]): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** Pictures under src/assets/styles/looks/, by look id (the file name without its extension). They also replace the pictures of older looks. */
export const LOOK_PICTURES: Record<string, string> = (() => {
  const files = import.meta.glob('../assets/styles/looks/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) out[path.split('/').pop()!.replace(/\.[a-z]+$/i, '')] = url;
  return out;
})();

export const EXTRA_STYLE_PRESETS: StylePreset[] = EXTRA_LOOKS.map(({ tint, ...look }) => ({ ...look, image: LOOK_PICTURES[look.id] || placeholderTile(tint) }));

/** Ids of the looks that still show a gradient instead of a picture. */
export const EXTRA_LOOKS_WITHOUT_PICTURE = EXTRA_LOOKS.filter((look) => !LOOK_PICTURES[look.id]).map((look) => look.id);
