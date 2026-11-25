import type { StylePreset } from './styleData.ts';

/**
 * Looks added after the first 51 (see future-improvements/24-visual-look-library.md).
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
  { id: '16mm-indie-grain', label: '16mm Indie Grain', group: 'Cinematic and film', tint: ['#7a6a4a', '#c9b88a'], prompt: '16mm indie film look, natural light, visible film grain, shallow focus, handheld intimacy, lived-in locations' },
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
  { id: 'whiteboard-sketch-explainer', label: 'Whiteboard Sketch Explainer', group: 'Animation and illustration', tint: ['#f8f8f4', '#3a7ad8'], prompt: 'whiteboard sketch explainer, hand-drawn marker lines on white, simple diagrams and arrows, minimal colour accents', avoid: 'photographic textures, shading' },
  /* Horror and dark */
  { id: 'found-footage-horror', label: 'Found-Footage Horror', group: 'Horror and dark', tint: ['#1a2a1a', '#6a8a6a'], prompt: 'found-footage horror, shaky handheld camera, night vision green tint, flat flash lighting, digital dropouts, low resolution' },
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
  { id: 'holographic-interface', label: 'Holographic Interface', group: 'Sci-fi and neon', tint: ['#06142a', '#4ab8f0'], prompt: 'holographic interface, translucent floating screens, clean cool blue light, dark rooms, fine glowing lines' },
  { id: 'dystopian-concrete', label: 'Dystopian Concrete', group: 'Sci-fi and neon', tint: ['#5a5e62', '#a8acb0'], prompt: 'dystopian concrete architecture, vast grey structures, cold fog, tiny people, flat overcast light, oppressive symmetry' },
  /* Retro and lo-fi */
  { id: 'super-8-home-movie', label: 'Super 8 Home Movie', group: 'Retro and lo-fi', tint: ['#c8884a', '#f0d8a8'], prompt: 'Super 8 home movie, warm faded colour, light leaks, flicker, soft focus, 1970s family footage' },
  { id: 'sepia-antique-photograph', label: 'Sepia Antique Photograph', group: 'Retro and lo-fi', tint: ['#6a4a2a', '#d8c098'], prompt: 'sepia antique photograph, brown toning, soft edges, cracked and aged print, studio portrait posing' },
  { id: 'silent-film-era', label: 'Silent Film Era', group: 'Retro and lo-fi', tint: ['#2a2a2a', '#e0e0d8'], prompt: 'silent film era, black and white, high contrast, jerky motion look, film scratches, painted-on title card style' },
  { id: 'disposable-camera-flash', label: 'Disposable Camera Flash', group: 'Retro and lo-fi', tint: ['#2a2a38', '#e8d8c0'], prompt: 'disposable camera snapshot, harsh direct flash, red eyes, grainy night scenes, casual crooked framing' },
  { id: 'crt-screen-glow', label: 'CRT Screen Glow', group: 'Retro and lo-fi', tint: ['#0a2a1a', '#6ae8a0'], prompt: 'CRT screen glow, curved glass, scanlines, soft bloom, phosphor colours, low resolution broadcast look' },
  { id: 'photocopy-zine-collage', label: 'Photocopy Zine Collage', group: 'Retro and lo-fi', tint: ['#e8e4d8', '#2a2a2a'], prompt: 'photocopy zine collage, cut-and-paste black and white, toner grain, handwritten marks, torn paper edges', avoid: 'smooth gradients, photoreal colour' },
  /* Dreamy and abstract */
  { id: 'double-exposure', label: 'Double Exposure', group: 'Dreamy and abstract', tint: ['#2a3a5a', '#d8c8b8'], prompt: 'double exposure, two images blended, a silhouette filled with a landscape, soft dreamlike overlap' },
  { id: 'soft-focus-memory', label: 'Soft-Focus Memory', group: 'Dreamy and abstract', tint: ['#e8c898', '#f8ece0'], prompt: 'soft-focus memory, hazy edges, warm bloom, half-remembered details, faded gentle colour' },
  { id: 'psychedelic-kaleidoscope', label: 'Psychedelic Kaleidoscope', group: 'Dreamy and abstract', tint: ['#e84a9a', '#4a6ae8'], prompt: 'psychedelic kaleidoscope, mirrored patterns, saturated flowing colour, swirling shapes, 1960s poster energy' },
  { id: 'liquid-chrome-abstract', label: 'Liquid Chrome Abstract', group: 'Dreamy and abstract', tint: ['#4a5a7a', '#d8e0f0'], prompt: 'liquid chrome abstract, flowing reflective metal, smooth curves, deep mirror reflections, cool silver and blue' },
  /* Real-world and documentary */
  { id: 'nature-documentary-wide', label: 'Nature Documentary Wide', group: 'Real-world and documentary', tint: ['#3a6a3a', '#d8d0a0'], prompt: 'nature documentary cinematography, patient long lenses, natural colour, animals in their habitat, soft daylight, observational', avoid: 'people, text overlays, staged poses' },
  { id: 'aerial-landscape-cinematography', label: 'Aerial Landscape Cinematography', group: 'Real-world and documentary', tint: ['#4a7a8a', '#d8e4d0'], prompt: 'aerial landscape cinematography, high drone view, sweeping terrain, crisp morning light, natural colour, wide establishing shot' },
  { id: 'food-close-up-photography', label: 'Food Close-Up Photography', group: 'Real-world and documentary', tint: ['#c8682a', '#f4e0b8'], prompt: 'food close-up photography, shallow depth of field, steam, glossy detail, warm window light, natural wooden surfaces' },
  { id: 'travel-magazine-photography', label: 'Travel Magazine Photography', group: 'Real-world and documentary', tint: ['#2a8ab8', '#f4d890'], prompt: 'travel magazine photography, clean natural colour, balanced framing, local people and places, golden light, authentic scenes' },
  { id: 'archive-newsreel', label: 'Archive Newsreel', group: 'Real-world and documentary', tint: ['#3a3a3a', '#d0d0c8'], prompt: 'archive newsreel footage, grainy black and white, scratches and dust, mid-century broadcast look, slightly jittery frame' },
  { id: 'clean-studio-product', label: 'Clean Studio Product', group: 'Real-world and documentary', tint: ['#f4f4f4', '#b8c0c8'], prompt: 'clean studio product photography, seamless white backdrop, soft even light, sharp edges, subtle shadow', avoid: 'clutter, harsh shadows' },
];

/** A soft diagonal gradient stands in for a look's picture until its file is added. */
const placeholderTile = ([from, to]: [string, string]): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** Pictures added under src/assets/styles/looks/, by look id (the file name without its extension). */
const LOOK_PICTURES: Record<string, string> = (() => {
  const files = import.meta.glob('../assets/styles/looks/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [path, url] of Object.entries(files)) out[path.split('/').pop()!.replace(/\.[a-z]+$/i, '')] = url;
  return out;
})();

export const EXTRA_STYLE_PRESETS: StylePreset[] = EXTRA_LOOKS.map(({ tint, ...look }) => ({ ...look, image: LOOK_PICTURES[look.id] || placeholderTile(tint) }));

/** Ids of the looks that still show a gradient instead of a picture. */
export const EXTRA_LOOKS_WITHOUT_PICTURE = EXTRA_LOOKS.filter((look) => !LOOK_PICTURES[look.id]).map((look) => look.id);
