/**
 * The film look library (APP-121, plan 32). A film look says HOW a picture is rendered (colour, tone, texture,
 * atmosphere, optics); the scene says WHAT is shown. Entries are typed so only compatible ones combine:
 * a complete look is the primary (and at most one secondary); the other types layer on top, one per type.
 *
 * Names that come from a film stock or a process ("Portra-inspired") are labels only. The prompt text is a
 * generic description and never contains the trademark, so a picture prompt never names a brand.
 */

export type FilmLookType = 'complete' | 'palette' | 'atmosphere' | 'film' | 'tonal' | 'optical';

export type FilmLookEntry = {
  id: string;
  label: string;
  type: FilmLookType;
  /** What the look does, written as picture-prompt text. No brand or trademark names. */
  prompt: string;
  /** What this look must not turn into. Joined into the prompt's "avoid" list. */
  avoid: string;
  /** Two colours for the tile (top-left to bottom-right). */
  tint: [string, string];
};

export const FILM_LOOK_TYPES: ReadonlyArray<{ id: FilmLookType; label: string; note: string }> = [
  { id: 'complete', label: 'Complete looks', note: 'A whole look. Pick one as the primary and, if you like, one lighter secondary.' },
  { id: 'palette', label: 'Palettes', note: 'A colour family, layered on top. One at a time.' },
  { id: 'atmosphere', label: 'Atmosphere', note: 'Air and weather, layered on top. One at a time.' },
  { id: 'film', label: 'Film and medium', note: 'Film stock and print character, layered on top. One at a time.' },
  { id: 'tonal', label: 'Tonal', note: 'Contrast and black level, layered on top. One at a time.' },
  { id: 'optical', label: 'Optical', note: 'Lens and post effects, layered on top. Up to three at once.' },
];

const entry = (type: FilmLookType, id: string, label: string, tintA: string, tintB: string, prompt: string, avoid: string): FilmLookEntry =>
  ({ id, label, type, prompt, avoid, tint: [tintA, tintB] });

export const FILM_LOOKS: FilmLookEntry[] = [
  // ---- Complete looks (the primary and secondary) ----
  entry('complete', 'vivid', 'Vivid', '#e11d48', '#2563eb', 'vibrant cinematic look, rich controlled saturation, bold colour separation, clean highlights, detailed shadows, crisp environmental texture, natural skin tones', 'saturation clipping, neon foliage, colour bleeding, unnatural skin'),
  entry('complete', 'amber', 'Amber', '#d97706', '#7c2d12', 'warm amber cinematic look, honey-gold highlights, restrained burnt-orange undertones, gentle contrast, soft highlight roll-off, organic fine texture, preserved skin tones, warm shadows', 'excessive orange cast, yellow skin, muddy brown shadows, artificial glow'),
  entry('complete', 'charcoal', 'Charcoal', '#52525b', '#18181b', 'restrained charcoal cinematic look, graphite and slate tones, low saturation, controlled highlights, deep but detailed shadows, elegant tonal separation, fine texture', 'crushed blacks, grey skin, muddy shadows, unnecessary fog'),
  entry('complete', 'teal', 'Teal', '#0f766e', '#f59e0b', 'cool teal cinematic look, teal shadows with restrained warm highlights, modern colour separation, clean contrast, protected skin tones', 'cyan skin, an overall blue-green tint, over-graded colour'),
  entry('complete', 'natural', 'Natural', '#84a98c', '#d6c9a8', 'natural cinematic look, true-to-life colour, balanced contrast, gentle highlight roll-off, realistic materials, honest skin tones, plausible light', 'stylised colour, heavy grading, artificial effects'),
  entry('complete', 'neutral-clean', 'Neutral Clean', '#d4d4d8', '#a1a1aa', 'neutral clean cinematic look, accurate white balance, even tonal response, crisp detail, no colour cast, restrained contrast, clean surfaces', 'colour casts, heavy grain, bloom, stylisation'),
  entry('complete', 'divine-gold', 'Divine Gold', '#ca8a04', '#fde68a', 'sacred golden cinematic look, warm gold and cream highlights, deep stone shadows, restrained red accents, luminous but grounded light, tactile cloth, stone and metal', 'yellow clipping, excessive glow, generic fantasy rays, uncontrolled aura'),
  entry('complete', 'prestige-drama', 'Prestige Drama', '#44403c', '#a8a29e', 'prestige drama look, subtle desaturated palette, soft contrast, motivated naturalistic lighting, fine grain, restrained elegant colour, rich but quiet shadows', 'flashy colour, over-sharpening, fake HDR, stylised effects'),
  entry('complete', 'cinematic-documentary', 'Cinematic Documentary', '#78716c', '#a3b18a', 'cinematic documentary look, grounded natural colour, soft-medium contrast, available-light feel, fine organic grain, honest textures, plausible light', 'dramatic artificial effects, stylised props, impossible light, plastic skin'),
  entry('complete', 'botanical-cinema', 'Botanical Cinema', '#3f6212', '#d9f99d', 'botanical cinema look, fresh varied greens, warm natural light, tactile leaf and petal detail, soft-medium contrast, gentle depth, natural skin', 'uniform green grading, artificial green, random god rays, fantasy glow'),
  entry('complete', 'forest-cinema', 'Forest Cinema', '#14532d', '#a3a380', 'forest cinema look, deep layered greens and earth browns, filtered canopy light, soft atmospheric depth, natural foliage hue variation, quiet low-key mood', 'flat green grading, lifted murky shadows, fantasy glow'),
  entry('complete', 'monochrome', 'Monochrome', '#e5e5e5', '#171717', 'monochrome cinematic look, black and white with a full tonal range, deep blacks, clean highlights, preserved detail, rich midtone separation', 'flat grey, clipped whites, unreadable blacks'),
  entry('complete', 'pastel', 'Pastel', '#f9a8d4', '#a5f3fc', 'soft pastel cinematic look, light airy colours, low contrast, gentle highlights, clean surfaces, tender mood', 'washed-out detail, muddy pastels, harsh contrast'),
  entry('complete', 'muted', 'Muted', '#a8a29e', '#78716c', 'muted cinematic look, restrained desaturated colour, soft contrast, earthy undertones, calm quiet palette, preserved detail', 'dull grey cast, lifeless skin, flat light'),
  entry('complete', 'neon-night', 'Neon Night', '#c026d3', '#06b6d4', 'neon night look, saturated magenta, cyan and blue light against a dark neutral environment, wet reflective surfaces, high-contrast urban glow', 'colour bleeding, unreadable faces, excessive reflections, neon on every surface'),
  entry('complete', 'royal', 'Royal', '#4c1d95', '#b45309', 'royal jewel-tone look, deep sapphire, burgundy and gold, rich controlled saturation, polished highlights, ceremonial grandeur', 'garish colour, flat purple cast, plastic gloss'),
  entry('complete', 'obsidian', 'Obsidian', '#0a0a0a', '#334155', 'obsidian look, glossy near-black tones, cool steel highlights, deep shadow with fine detail kept, sleek restrained palette, sharp edge light', 'crushed blacks, loss of subject separation, murky noise'),
  entry('complete', 'ethereal', 'Ethereal', '#c4b5fd', '#fef3c7', 'ethereal look, soft luminous light, pale airy palette, gentle diffusion, floating atmosphere, serene low-contrast tones', 'excessive blur, washed-out detail, uncontrolled halos'),
  entry('complete', 'dreamlike', 'Dreamlike', '#818cf8', '#fbcfe8', 'dreamlike look, soft haze, gentle glow, shifting pastel colour, low contrast, slightly surreal softness while subjects stay clear', 'heavy blur, loss of subject detail, muddy colour'),
  entry('complete', 'melancholic', 'Melancholic', '#475569', '#94a3b8', 'melancholic look, cool desaturated blues and greys, soft overcast light, quiet low contrast, restrained warmth in skin, still mood', 'full darkness, crushed shadows, over-stylised gloom'),
  entry('complete', 'nostalgic', 'Nostalgic', '#d97706', '#fcd34d', 'nostalgic look, warm faded colour, soft highlights, gentle grain, lifted blacks, sunlit memory feeling, kind skin tones', 'heavy orange cast, muddy fade, damaged-film artefacts'),
  entry('complete', 'romantic-cinema', 'Romantic Cinema', '#e11d48', '#fda4af', 'romantic cinema look, warm rose and gold tones, soft glowing highlights, tender diffusion, flattering skin, gentle depth', 'pink cast, over-smoothed skin, excessive glow'),
  entry('complete', 'epic', 'Epic', '#7c2d12', '#38bdf8', 'epic cinematic look, grand scale, strong contrast, rich earth and sky colour, sweeping natural light, textured landscapes and materials, heroic depth', 'generic fantasy glow, oversaturated sky, flat haze'),
  entry('complete', 'horror', 'Horror', '#14532d', '#0c0a09', 'horror look, sickly desaturated colour, deep shadows hiding detail, cold uneasy light, grain, claustrophobic contrast, unsettling stillness', 'cartoonish red, constant fog, fully black frames, gore'),
  entry('complete', 'science-fiction', 'Science Fiction', '#0ea5e9', '#e2e8f0', 'science-fiction look, cool clean palette, crisp metallic highlights, controlled glow from lit panels and screens, sleek contrast, precise detail', 'cliche blue wash, lens-flare overload, plastic surfaces'),
  entry('complete', 'western', 'Western', '#b45309', '#fcd34d', 'western look, dusty warm earth tones, hard sun, sun-bleached highlights, tanned textures, wide open light, grit and grain', 'orange-teal grading, clean modern gloss, over-dramatic dust'),
  entry('complete', 'noir', 'Noir', '#262626', '#a3a3a3', 'noir look, high-contrast low-key lighting, deep black shadows, hard directional light, shafts and slatted shadow, wet streets, smoky air, restrained or black-and-white colour', 'flat lighting, crushed detail, colour pop, over-the-top fog'),
  entry('complete', 'luxury', 'Luxury', '#1c1917', '#d4af37', 'luxury look, rich deep blacks, polished gold and cream highlights, refined soft contrast, immaculate surfaces, elegant restraint', 'garish gold, plastic gloss, over-bright highlights'),
  entry('complete', 'premium-digital', 'Premium Digital', '#334155', '#e2e8f0', 'premium digital cinema look, very clean high-resolution image, wide dynamic range, accurate colour, smooth tonal gradation, fine controlled detail', 'over-sharpening, fake HDR, banding, plastic skin'),
  entry('complete', 'sacred-amber', 'Sacred Amber', '#b45309', '#fed7aa', 'sacred amber look, warm lamp and fire-lit tones, honey-gold light on stone and cloth, quiet reverent shadows, gentle smoke only when the scene has it', 'automatic divine rays, orange clipping, modern objects'),

  // ---- Palettes (layered; one at a time) ----
  entry('palette', 'palette-emerald', 'Emerald', '#047857', '#6ee7b7', 'emerald colour family, deep rich greens with cool jade highlights, other colours kept neutral', 'neon green, flat green cast'),
  entry('palette', 'palette-crimson', 'Crimson', '#991b1b', '#fca5a5', 'crimson colour family, deep reds with warm rose highlights, other colours restrained', 'red skin, saturation clipping'),
  entry('palette', 'palette-cobalt', 'Cobalt', '#1d4ed8', '#93c5fd', 'cobalt colour family, clear deep blues with pale sky highlights, other colours restrained', 'blue skin, flat blue cast'),
  entry('palette', 'palette-violet', 'Violet', '#6d28d9', '#c4b5fd', 'violet colour family, soft purples and lilac highlights, other colours restrained', 'purple skin, muddy mauve'),
  entry('palette', 'palette-rose', 'Rose', '#be185d', '#fbcfe8', 'rose colour family, dusty pinks with warm cream highlights, other colours restrained', 'pink skin cast, candy colour'),
  entry('palette', 'palette-gold', 'Gold', '#a16207', '#fde047', 'gold colour family, warm metallic yellows and cream highlights, other colours restrained', 'yellow clipping, tarnished mud'),
  entry('palette', 'palette-silver', 'Silver', '#9ca3af', '#f3f4f6', 'silver colour family, cool grey and platinum tones, bright clean highlights, other colours restrained', 'dull flat grey, lifeless skin'),
  entry('palette', 'palette-sepia', 'Sepia', '#78350f', '#fcd9a8', 'sepia colour family, warm brown monochrome tones with cream highlights', 'muddy brown, yellow skin'),
  entry('palette', 'palette-ivory', 'Ivory', '#e7e5e4', '#fef3c7', 'ivory colour family, soft creams and warm whites, gentle shadow, other colours restrained', 'yellowed whites, washed-out detail'),
  entry('palette', 'palette-earth', 'Earth', '#78350f', '#a3a380', 'earth colour family, clay, sand, moss and bark tones, natural materials, muted and grounded', 'dirty brown cast, flat khaki'),
  entry('palette', 'palette-ice', 'Ice', '#0e7490', '#e0f2fe', 'ice colour family, pale cold blues and white-cyan highlights, crisp clean air, other colours restrained', 'cyan skin, over-cooled shadows'),
  entry('palette', 'palette-tropical', 'Tropical', '#059669', '#f472b6', 'tropical colour family, lush greens, turquoise and warm coral accents, bright sunlit saturation', 'neon clipping, plastic colour'),

  // ---- Atmosphere (layered; one at a time) ----
  entry('atmosphere', 'atmosphere-mist', 'Mist', '#cbd5e1', '#f1f5f9', 'light mist in the air, soft depth layers, gentle diffusion in the distance', 'thick fog, loss of subject detail'),
  entry('atmosphere', 'atmosphere-haze', 'Haze', '#d6d3d1', '#fde68a', 'thin atmospheric haze, softened distance, gentle glow around light sources', 'milky washed-out image'),
  entry('atmosphere', 'atmosphere-rain', 'Rain', '#475569', '#94a3b8', 'falling rain, wet surfaces with reflections, damp air, muted sky', 'cartoon streaks, drenched lens'),
  entry('atmosphere', 'atmosphere-dust', 'Dust', '#a16207', '#fde68a', 'fine dust floating in the light, dry air, warm dry texture', 'dirty smog, murky air'),
  entry('atmosphere', 'atmosphere-smoke', 'Smoke', '#57534e', '#d6d3d1', 'thin drifting smoke, layered haze where the scene has a source of it, soft shafts of light', 'smoke on every shot, hidden subjects'),
  entry('atmosphere', 'atmosphere-particles', 'Particles', '#a5b4fc', '#fef9c3', 'sparse floating particles catching the light, calm air, subtle depth', 'noise-like speckle, constant sparkle'),

  // ---- Film and medium (layered; one at a time). Names with "-inspired" are labels only; the prompt is generic. ----
  entry('film', 'film-35mm-organic', '35mm Organic', '#a8a29e', '#d6d3d1', '35mm film character, organic fine grain, natural colour, soft highlight roll-off, gentle halation on bright edges', 'digital sharpness, plastic skin, heavy damage'),
  entry('film', 'film-16mm-documentary', '16mm Documentary', '#78716c', '#a8a29e', '16mm film character, visible grain, slightly soft detail, natural colour, handheld documentary feel', 'overly clean image, over-sharpening, visible film frame borders'),
  entry('film', 'film-super-8', 'Super 8 Memory', '#b45309', '#fcd34d', 'Super 8 home-movie character, coarse grain, soft detail, warm faded colour, gentle gate wobble feel, lifted blacks', 'modern sharpness, heavy scratches, visible film frame borders or sprocket holes'),
  entry('film', 'film-large-format', 'Large Format Film', '#57534e', '#e7e5e4', 'large-format film character, very fine grain, rich tonal gradation, deep clean detail, smooth shallow focus', 'digital over-sharpening, noise'),
  entry('film', 'film-fine-grain', 'Fine Grain Cinema', '#a1a1aa', '#e4e4e7', 'fine film grain, smooth tonal response, clean cinematic texture', 'heavy noise, plastic smoothing'),
  entry('film', 'film-heavy-grain', 'Heavy Grain Cinema', '#52525b', '#a1a1aa', 'heavy visible film grain, rough tactile texture, slightly lowered clarity, gritty tone', 'flickering grain, digital noise look'),
  entry('film', 'film-faded', 'Faded Film', '#a8a29e', '#e7e5e4', 'faded film print, lifted blacks, softened colours, gentle grain, aged warmth', 'dirty brown cast, heavy damage'),
  entry('film', 'film-archive-print', 'Archive Print', '#78716c', '#d6d3d1', 'archival print character, softened contrast, slight fade, fine dust and light wear, period feel', 'distracting scratches, flicker, visible borders'),
  entry('film', 'film-technicolor-inspired', 'Technicolor-inspired', '#dc2626', '#0891b2', 'three-strip saturated colour print character, rich reds, cyans and yellows, bold clean colour, bright theatrical light, soft glow in highlights', 'muddy colour, modern digital cleanliness'),
  entry('film', 'film-portra-inspired', 'Portra-inspired', '#f9a8d4', '#fcd9a8', 'soft colour-negative portrait film character, gentle contrast, creamy highlights, warm flattering skin tones, fine grain, pastel-leaning colour', 'strong colour cast, harsh contrast'),
  entry('film', 'film-ektar-inspired', 'Ektar-inspired', '#dc2626', '#16a34a', 'fine-grain high-saturation colour-negative film character, punchy clean colour, strong reds and greens, crisp detail', 'neon colour, skin turning red'),
  entry('film', 'film-ektachrome-inspired', 'Ektachrome-inspired', '#0284c7', '#fde68a', 'colour-reversal slide film character, clean bright colour, cool-leaning blues, crisp contrast, fine grain', 'over-contrasty clipping, harsh shadows'),
  entry('film', 'film-fuji-inspired', 'Fuji-inspired', '#16a34a', '#38bdf8', 'cool-green colour film character, fresh greens and soft blues, gentle contrast, clean fine grain, neutral skin', 'green skin, over-cooled shadows'),
  entry('film', 'film-cinestill-inspired', 'CineStill-inspired Night', '#ef4444', '#0ea5e9', 'tungsten-balanced night film character, cool blue shadows, red halation glowing around bright lights, fine grain', 'red cast over the whole frame, heavy bloom'),
  entry('film', 'film-bleach-bypass', 'Bleach Bypass', '#6b7280', '#d1d5db', 'bleach-bypass print character, desaturated colour, high contrast, silvery highlights, gritty texture', 'crushed blacks, grey skin'),
  entry('film', 'film-cross-process', 'Cross-Process', '#16a34a', '#f59e0b', 'cross-processed film character, shifted colour with green-cyan shadows and warm yellow highlights, punchy contrast', 'unreadable skin tones, noisy colour'),
  entry('film', 'film-polaroid', 'Polaroid Memory', '#fcd34d', '#fda4af', 'instant-photo character, soft focus, creamy faded colour, lifted blacks, gentle vignette, warm memory feel', 'a visible photo border or frame, heavy damage'),
  entry('film', 'film-vhs', 'VHS Retro', '#7c3aed', '#38bdf8', 'analogue video tape character, soft low-resolution detail, slight colour bleed, scanline softness, muted colour', 'flickering distortion, rolling bars'),

  // ---- Tonal (layered; one at a time) ----
  entry('tonal', 'tonal-high-contrast', 'High Contrast', '#171717', '#fafafa', 'high tonal contrast, deep blacks and bright highlights, strong separation, detail kept in both', 'crushed blacks, clipped whites'),
  entry('tonal', 'tonal-soft-contrast', 'Soft Contrast', '#a8a29e', '#e7e5e4', 'soft gentle contrast, smooth tonal transitions, lifted shadows, calm highlights', 'flat grey image, lost depth'),
  entry('tonal', 'tonal-matte', 'Matte', '#78716c', '#d6d3d1', 'matte tonal response, lifted black point, softened highlights, flat velvety finish', 'milky blacks, washed-out colour'),
  entry('tonal', 'tonal-low-key', 'Low Key', '#0a0a0a', '#525252', 'low-key tonal response, mostly dark frame, deep shadows, small controlled areas of light', 'fully black frames, hidden subjects'),
  entry('tonal', 'tonal-high-key', 'High Key', '#fafafa', '#e5e5e5', 'high-key tonal response, bright even frame, minimal shadows, open clean exposure', 'blown-out highlights, lost skin detail'),

  // ---- Optical (layered; up to three at once) ----
  entry('optical', 'optical-bloom', 'Bloom', '#fde68a', '#fef9c3', 'visible soft bloom: bright lights, neon signs and street lamps glow with a luminous halo that spreads into the surrounding darkness', 'overall haze, lost detail in highlights'),
  entry('optical', 'optical-halation', 'Halation', '#fb923c', '#fecaca', 'visible warm halation: a glowing orange-red fringe around every bright light and bright edge, like light scattering in the film', 'red glow on everything, an orange cast over the whole picture'),
  entry('optical', 'optical-lens-flare', 'Lens Flare', '#38bdf8', '#fef08a', 'natural lens flare from visible light sources, soft streaks and a gentle veiling glow', 'flare on every shot, unmotivated flare'),
  entry('optical', 'optical-anamorphic-flare', 'Anamorphic Flare', '#3b82f6', '#a5f3fc', 'horizontal anamorphic light streaks from bright sources, oval highlights, wide cinematic feel', 'streaks across faces, constant streaks'),
  entry('optical', 'optical-light-leak', 'Light Leak', '#f97316', '#fde047', 'a visible warm orange-red light leak washing over one side edge of the frame, like light getting into the film, the subject and the middle of the frame stay clear', 'covering the subject, strobing, leaks on every edge'),
  entry('optical', 'optical-soft-glow', 'Soft Glow', '#fde68a', '#f5d0fe', 'soft diffusion glow, gentle softening of highlights, dreamy skin', 'blur, lost detail'),
  entry('optical', 'optical-vignette', 'Vignette', '#171717', '#a3a3a3', 'gentle natural vignette, edges slightly darker, attention drawn to the centre', 'a heavy dark ring, random vignetting'),
  entry('optical', 'optical-bokeh', 'Bokeh', '#fbbf24', '#818cf8', 'shallow depth of field with smooth round bokeh in the background lights, subject sharp', 'busy swirling bokeh, soft subject'),
];

export const FILM_LOOK_BY_ID: ReadonlyMap<string, FilmLookEntry> = new Map(FILM_LOOKS.map((look) => [look.id, look]));

export const filmLooksOfType = (type: FilmLookType): FilmLookEntry[] => FILM_LOOKS.filter((look) => look.type === type);

/** Pairs that pull in opposite directions. The editor warns about them and still allows them (creative intent). */
export const FILM_LOOK_CLASHES: ReadonlyArray<{ a: string; b: string; why: string }> = [
  { a: 'tonal-high-key', b: 'obsidian', why: 'High Key wants a bright open frame, Obsidian wants near-black tones.' },
  { a: 'tonal-high-key', b: 'noir', why: 'High Key wants a bright open frame, Noir wants deep shadow.' },
  { a: 'palette-ice', b: 'amber', why: 'Ice is cold and pale, Amber is warm and golden.' },
  { a: 'palette-ice', b: 'sacred-amber', why: 'Ice is cold and pale, Sacred Amber is warm and golden.' },
  { a: 'neutral-clean', b: 'film-heavy-grain', why: 'Neutral Clean wants a clean image, Heavy Grain wants a rough one.' },
  { a: 'premium-digital', b: 'film-vhs', why: 'Premium Digital is very clean, VHS Retro is soft and degraded.' },
  { a: 'premium-digital', b: 'film-heavy-grain', why: 'Premium Digital is very clean, Heavy Grain is rough.' },
  { a: 'cinematic-documentary', b: 'neon-night', why: 'Cinematic Documentary stays natural, Neon Night is strongly stylised.' },
  { a: 'tonal-high-contrast', b: 'tonal-soft-contrast', why: 'Two opposite contrast settings.' },
  { a: 'monochrome', b: 'vivid', why: 'Monochrome has no colour, Vivid is built on colour.' },
  { a: 'pastel', b: 'horror', why: 'Pastel is light and tender, Horror is dark and uneasy.' },
  { a: 'tonal-low-key', b: 'pastel', why: 'Low Key is mostly dark, Pastel is light and airy.' },
];
