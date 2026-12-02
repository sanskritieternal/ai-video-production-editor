# Film Look Bible

Every film look of the editor, what it must show and what it must not turn into. **This file is written from the look library by `node scripts/write-film-look-bible.mjs`; do not edit it by hand.** A test fails when it differs from the library.

## How the film look works

- The film look says **how** a picture is rendered (colour, tone, texture, air, lens). The scene says **what** is shown. It sits between the art style and the world look in the style text of every picture and video prompt.
- A **complete look** is the primary; at most one other complete look can be the secondary, as a lighter touch or with a stated share of the blend (10 to 50 percent). The other types layer on top, one per type, except optical effects: up to three.
- At most 5 layers in all.
- **Strength** (0 to 100, default 50): Subtle up to 20, Light up to 40, Balanced up to 60, Strong up to 80, Extreme up to 100. The strength words reach the primary look; layers are added as they are.
- **Lock:** a locked look keeps the exact text it had when it was locked, even if a later version changes the wording. Locking does not freeze the scene switch.
- **Per shot:** a shot can have no film look, or the project look at another strength, with a reason.
- **Scene adaptation (off until switched on):** one extra sentence for the shot's kind of scene (night, dusk, day, inside, outside), read from its scene heading, lighting preset or prompt words.
- **Names:** trademark-style names (Portra, Ektar, CineStill) are labels with "-inspired" in them and a generic description; a prompt never names a brand.

## What real pictures taught us

- Looks must say what has to be **visible**. "Gentle", "subtle" and "controlled" wording drew nothing in real pictures (Bloom, Halation, Light Leak); the wording of those three now asks for the effect plainly.
- **Test one look per picture, with one shot in the project.** A shot is anchored on the picture of the shot before it, so a look (or its absence) can carry from one shot to the next and hide or fake the effect of the look being tested.
- On real video clips (VEO Studio, one scene, eight seconds) Noir, Amber and Light Leak held from the first frame to the last; the clip keeps the grade of the picture it starts from.

## The style test set

Render every look on the same fixed scenes to compare them. Use `node scripts/look-tools/film-look-test-set.mjs --looks amber,noir --scenes night-street` (it needs the editor open and spends credits; `--dry-run` lists what it would make). Each picture is made as the only shot of a scratch project.

| Scene | Prompt | Why this scene |
|---|---|---|
| `night-street` | A man in a grey coat walks across a wet night street under neon signs and street lamps, medium wide shot, photorealistic | Bright lights in the dark: shows bloom, halation, flares, vignette and colour cast. |
| `day-interior` | A woman in a green sweater reads at a wooden table by a large sunny window in a plain white room, medium shot, photorealistic | Daylight and skin tones: shows tone, contrast, softness and grain without lamps to carry them. |
| `outdoor-wide` | A small boat on a calm lake with hills and a pale sky behind it, wide shot, photorealistic | Large smooth areas: shows haze, mist, palette and banding. |

## Complete looks (30)

A whole look. Pick one as the primary and, if you like, one lighter secondary.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| Vivid | `vivid` | vibrant cinematic look, rich controlled saturation, bold colour separation, clean highlights, detailed shadows, crisp environmental texture, natural skin tones | saturation clipping, neon foliage, colour bleeding, unnatural skin |
| Amber | `amber` | warm amber cinematic look, honey-gold highlights, restrained burnt-orange undertones, gentle contrast, soft highlight roll-off, organic fine texture, preserved skin tones, warm shadows | excessive orange cast, yellow skin, muddy brown shadows, artificial glow |
| Charcoal | `charcoal` | restrained charcoal cinematic look, graphite and slate tones, low saturation, controlled highlights, deep but detailed shadows, elegant tonal separation, fine texture | crushed blacks, grey skin, muddy shadows, unnecessary fog |
| Teal | `teal` | cool teal cinematic look, teal shadows with restrained warm highlights, modern colour separation, clean contrast, protected skin tones | cyan skin, an overall blue-green tint, over-graded colour |
| Natural | `natural` | natural cinematic look, true-to-life colour, balanced contrast, gentle highlight roll-off, realistic materials, honest skin tones, plausible light | stylised colour, heavy grading, artificial effects |
| Neutral Clean | `neutral-clean` | neutral clean cinematic look, accurate white balance, even tonal response, crisp detail, no colour cast, restrained contrast, clean surfaces | colour casts, heavy grain, bloom, stylisation |
| Divine Gold | `divine-gold` | sacred golden cinematic look, warm gold and cream highlights, deep stone shadows, restrained red accents, luminous but grounded light, tactile cloth, stone and metal | yellow clipping, excessive glow, generic fantasy rays, uncontrolled aura |
| Prestige Drama | `prestige-drama` | prestige drama look, subtle desaturated palette, soft contrast, motivated naturalistic lighting, fine grain, restrained elegant colour, rich but quiet shadows | flashy colour, over-sharpening, fake HDR, stylised effects |
| Cinematic Documentary | `cinematic-documentary` | cinematic documentary look, grounded natural colour, soft-medium contrast, available-light feel, fine organic grain, honest textures, plausible light | dramatic artificial effects, stylised props, impossible light, plastic skin |
| Botanical Cinema | `botanical-cinema` | botanical cinema look, fresh varied greens, warm natural light, tactile leaf and petal detail, soft-medium contrast, gentle depth, natural skin | uniform green grading, artificial green, random god rays, fantasy glow |
| Forest Cinema | `forest-cinema` | forest cinema look, deep layered greens and earth browns, filtered canopy light, soft atmospheric depth, natural foliage hue variation, quiet low-key mood | flat green grading, lifted murky shadows, fantasy glow |
| Monochrome | `monochrome` | monochrome cinematic look, black and white with a full tonal range, deep blacks, clean highlights, preserved detail, rich midtone separation | flat grey, clipped whites, unreadable blacks |
| Pastel | `pastel` | soft pastel cinematic look, light airy colours, low contrast, gentle highlights, clean surfaces, tender mood | washed-out detail, muddy pastels, harsh contrast |
| Muted | `muted` | muted cinematic look, restrained desaturated colour, soft contrast, earthy undertones, calm quiet palette, preserved detail | dull grey cast, lifeless skin, flat light |
| Neon Night | `neon-night` | neon night look, saturated magenta, cyan and blue light against a dark neutral environment, wet reflective surfaces, high-contrast urban glow | colour bleeding, unreadable faces, excessive reflections, neon on every surface |
| Royal | `royal` | royal jewel-tone look, deep sapphire, burgundy and gold, rich controlled saturation, polished highlights, ceremonial grandeur | garish colour, flat purple cast, plastic gloss |
| Obsidian | `obsidian` | obsidian look, glossy near-black tones, cool steel highlights, deep shadow with fine detail kept, sleek restrained palette, sharp edge light | crushed blacks, loss of subject separation, murky noise |
| Ethereal | `ethereal` | ethereal look, soft luminous light, pale airy palette, gentle diffusion, floating atmosphere, serene low-contrast tones | excessive blur, washed-out detail, uncontrolled halos |
| Dreamlike | `dreamlike` | dreamlike look, soft haze, gentle glow, shifting pastel colour, low contrast, slightly surreal softness while subjects stay clear | heavy blur, loss of subject detail, muddy colour |
| Melancholic | `melancholic` | melancholic look, cool desaturated blues and greys, soft overcast light, quiet low contrast, restrained warmth in skin, still mood | full darkness, crushed shadows, over-stylised gloom |
| Nostalgic | `nostalgic` | nostalgic look, warm faded colour, soft highlights, gentle grain, lifted blacks, sunlit memory feeling, kind skin tones | heavy orange cast, muddy fade, damaged-film artefacts |
| Romantic Cinema | `romantic-cinema` | romantic cinema look, warm rose and gold tones, soft glowing highlights, tender diffusion, flattering skin, gentle depth | pink cast, over-smoothed skin, excessive glow |
| Epic | `epic` | epic cinematic look, grand scale, strong contrast, rich earth and sky colour, sweeping natural light, textured landscapes and materials, heroic depth | generic fantasy glow, oversaturated sky, flat haze |
| Horror | `horror` | horror look, sickly desaturated colour, deep shadows hiding detail, cold uneasy light, grain, claustrophobic contrast, unsettling stillness | cartoonish red, constant fog, fully black frames, gore |
| Science Fiction | `science-fiction` | science-fiction look, cool clean palette, crisp metallic highlights, controlled glow from lit panels and screens, sleek contrast, precise detail | cliche blue wash, lens-flare overload, plastic surfaces |
| Western | `western` | western look, dusty warm earth tones, hard sun, sun-bleached highlights, tanned textures, wide open light, grit and grain | orange-teal grading, clean modern gloss, over-dramatic dust |
| Noir | `noir` | noir look, high-contrast low-key lighting, deep black shadows, hard directional light, shafts and slatted shadow, wet streets, smoky air, restrained or black-and-white colour | flat lighting, crushed detail, colour pop, over-the-top fog |
| Luxury | `luxury` | luxury look, rich deep blacks, polished gold and cream highlights, refined soft contrast, immaculate surfaces, elegant restraint | garish gold, plastic gloss, over-bright highlights |
| Premium Digital | `premium-digital` | premium digital cinema look, very clean high-resolution image, wide dynamic range, accurate colour, smooth tonal gradation, fine controlled detail | over-sharpening, fake HDR, banding, plastic skin |
| Sacred Amber | `sacred-amber` | sacred amber look, warm lamp and fire-lit tones, honey-gold light on stone and cloth, quiet reverent shadows, gentle smoke only when the scene has it | automatic divine rays, orange clipping, modern objects |

## Palettes (12)

A colour family, layered on top. One at a time.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| Emerald | `palette-emerald` | emerald colour family, deep rich greens with cool jade highlights, other colours kept neutral | neon green, flat green cast |
| Crimson | `palette-crimson` | crimson colour family, deep reds with warm rose highlights, other colours restrained | red skin, saturation clipping |
| Cobalt | `palette-cobalt` | cobalt colour family, clear deep blues with pale sky highlights, other colours restrained | blue skin, flat blue cast |
| Violet | `palette-violet` | violet colour family, soft purples and lilac highlights, other colours restrained | purple skin, muddy mauve |
| Rose | `palette-rose` | rose colour family, dusty pinks with warm cream highlights, other colours restrained | pink skin cast, candy colour |
| Gold | `palette-gold` | gold colour family, warm metallic yellows and cream highlights, other colours restrained | yellow clipping, tarnished mud |
| Silver | `palette-silver` | silver colour family, cool grey and platinum tones, bright clean highlights, other colours restrained | dull flat grey, lifeless skin |
| Sepia | `palette-sepia` | sepia colour family, warm brown monochrome tones with cream highlights | muddy brown, yellow skin |
| Ivory | `palette-ivory` | ivory colour family, soft creams and warm whites, gentle shadow, other colours restrained | yellowed whites, washed-out detail |
| Earth | `palette-earth` | earth colour family, clay, sand, moss and bark tones, natural materials, muted and grounded | dirty brown cast, flat khaki |
| Ice | `palette-ice` | ice colour family, pale cold blues and white-cyan highlights, crisp clean air, other colours restrained | cyan skin, over-cooled shadows |
| Tropical | `palette-tropical` | tropical colour family, lush greens, turquoise and warm coral accents, bright sunlit saturation | neon clipping, plastic colour |

## Atmosphere (6)

Air and weather, layered on top. One at a time.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| Mist | `atmosphere-mist` | light mist in the air, soft depth layers, gentle diffusion in the distance | thick fog, loss of subject detail |
| Haze | `atmosphere-haze` | thin atmospheric haze, softened distance, gentle glow around light sources | milky washed-out image |
| Rain | `atmosphere-rain` | falling rain, wet surfaces with reflections, damp air, muted sky | cartoon streaks, drenched lens |
| Dust | `atmosphere-dust` | fine dust floating in the light, dry air, warm dry texture | dirty smog, murky air |
| Smoke | `atmosphere-smoke` | thin drifting smoke, layered haze where the scene has a source of it, soft shafts of light | smoke on every shot, hidden subjects |
| Particles | `atmosphere-particles` | sparse floating particles catching the light, calm air, subtle depth | noise-like speckle, constant sparkle |

## Film and medium (18)

Film stock and print character, layered on top. One at a time.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| 35mm Organic | `film-35mm-organic` | 35mm film character, organic fine grain, natural colour, soft highlight roll-off, gentle halation on bright edges | digital sharpness, plastic skin, heavy damage |
| 16mm Documentary | `film-16mm-documentary` | 16mm film character, visible grain, slightly soft detail, natural colour, handheld documentary feel | overly clean image, over-sharpening, visible film frame borders |
| Super 8 Memory | `film-super-8` | Super 8 home-movie character, coarse grain, soft detail, warm faded colour, gentle gate wobble feel, lifted blacks | modern sharpness, heavy scratches, visible film frame borders or sprocket holes |
| Large Format Film | `film-large-format` | large-format film character, very fine grain, rich tonal gradation, deep clean detail, smooth shallow focus | digital over-sharpening, noise |
| Fine Grain Cinema | `film-fine-grain` | fine film grain, smooth tonal response, clean cinematic texture | heavy noise, plastic smoothing |
| Heavy Grain Cinema | `film-heavy-grain` | heavy visible film grain, rough tactile texture, slightly lowered clarity, gritty tone | flickering grain, digital noise look |
| Faded Film | `film-faded` | faded film print, lifted blacks, softened colours, gentle grain, aged warmth | dirty brown cast, heavy damage |
| Archive Print | `film-archive-print` | archival print character, softened contrast, slight fade, fine dust and light wear, period feel | distracting scratches, flicker, visible borders |
| Technicolor-inspired | `film-technicolor-inspired` | three-strip saturated colour print character, rich reds, cyans and yellows, bold clean colour, bright theatrical light, soft glow in highlights | muddy colour, modern digital cleanliness |
| Portra-inspired | `film-portra-inspired` | soft colour-negative portrait film character, gentle contrast, creamy highlights, warm flattering skin tones, fine grain, pastel-leaning colour | strong colour cast, harsh contrast |
| Ektar-inspired | `film-ektar-inspired` | fine-grain high-saturation colour-negative film character, punchy clean colour, strong reds and greens, crisp detail | neon colour, skin turning red |
| Ektachrome-inspired | `film-ektachrome-inspired` | colour-reversal slide film character, clean bright colour, cool-leaning blues, crisp contrast, fine grain | over-contrasty clipping, harsh shadows |
| Fuji-inspired | `film-fuji-inspired` | cool-green colour film character, fresh greens and soft blues, gentle contrast, clean fine grain, neutral skin | green skin, over-cooled shadows |
| CineStill-inspired Night | `film-cinestill-inspired` | tungsten-balanced night film character, cool blue shadows, red halation glowing around bright lights, fine grain | red cast over the whole frame, heavy bloom |
| Bleach Bypass | `film-bleach-bypass` | bleach-bypass print character, desaturated colour, high contrast, silvery highlights, gritty texture | crushed blacks, grey skin |
| Cross-Process | `film-cross-process` | cross-processed film character, shifted colour with green-cyan shadows and warm yellow highlights, punchy contrast | unreadable skin tones, noisy colour |
| Polaroid Memory | `film-polaroid` | instant-photo character, soft focus, creamy faded colour, lifted blacks, gentle vignette, warm memory feel | a visible photo border or frame, heavy damage |
| VHS Retro | `film-vhs` | analogue video tape character, soft low-resolution detail, slight colour bleed, scanline softness, muted colour | flickering distortion, rolling bars |

## Tonal (5)

Contrast and black level, layered on top. One at a time.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| High Contrast | `tonal-high-contrast` | high tonal contrast, deep blacks and bright highlights, strong separation, detail kept in both | crushed blacks, clipped whites |
| Soft Contrast | `tonal-soft-contrast` | soft gentle contrast, smooth tonal transitions, lifted shadows, calm highlights | flat grey image, lost depth |
| Matte | `tonal-matte` | matte tonal response, lifted black point, softened highlights, flat velvety finish | milky blacks, washed-out colour |
| Low Key | `tonal-low-key` | low-key tonal response, mostly dark frame, deep shadows, small controlled areas of light | fully black frames, hidden subjects |
| High Key | `tonal-high-key` | high-key tonal response, bright even frame, minimal shadows, open clean exposure | blown-out highlights, lost skin detail |

## Optical (8)

Lens and post effects, layered on top. Up to three at once. Up to 3 at once.

| Look | Id | What it must show | What it must not turn into |
|---|---|---|---|
| Bloom | `optical-bloom` | visible soft bloom: bright lights, neon signs and street lamps glow with a luminous halo that spreads into the surrounding darkness | overall haze, lost detail in highlights |
| Halation | `optical-halation` | visible warm halation: a glowing orange-red fringe around every bright light and bright edge, like light scattering in the film | red glow on everything, an orange cast over the whole picture |
| Lens Flare | `optical-lens-flare` | natural lens flare from visible light sources, soft streaks and a gentle veiling glow | flare on every shot, unmotivated flare |
| Anamorphic Flare | `optical-anamorphic-flare` | horizontal anamorphic light streaks from bright sources, oval highlights, wide cinematic feel | streaks across faces, constant streaks |
| Light Leak | `optical-light-leak` | a visible warm orange-red light leak washing over one side edge of the frame, like light getting into the film, the subject and the middle of the frame stay clear | covering the subject, strobing, leaks on every edge |
| Soft Glow | `optical-soft-glow` | soft diffusion glow, gentle softening of highlights, dreamy skin | blur, lost detail |
| Vignette | `optical-vignette` | gentle natural vignette, edges slightly darker, attention drawn to the centre | a heavy dark ring, random vignetting |
| Bokeh | `optical-bokeh` | shallow depth of field with smooth round bokeh in the background lights, subject sharp | busy swirling bokeh, soft subject |
