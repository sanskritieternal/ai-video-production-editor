# Style Preset Candidates (for future addition)

Candidate additions to `STYLE_PRESETS` in `src/data/styleData.ts`. Not
implemented yet — this is a holding list to pick from later.

Each entry needs, per the existing `StylePreset` type: `id`, `label`,
`prompt` (the image-gen style prompt), and `image` (a real thumbnail
file imported from `src/assets/styles/` — this is the main blocker for
implementation; see the note at the bottom).

The current library (`src/data/styleData.ts`) has 51 presets, listed at
the bottom of this file for reference — check there before adding a
near-duplicate.

## Indian / devotional-specific

Particularly relevant since nothing in the current 51 presets is
culturally specific to Sanatan Dharma / Indian devotional-mythology
content — everything today is Western-genre or generic animation/photo
styles.

- **Indian Miniature Painting** — Rajasthani/Pahari/Mughal court-
  painting style; flat jewel-tone color fields, fine linework, gold
  detailing.
- **Pattachitra** — Odisha cloth-scroll painting; bold linework,
  natural pigments, dense narrative framing.
- **Madhubani / Mithila Folk Art** — intricate line patterns, flat
  vivid color fields, double-outlined figures.
- **Warli Tribal Art** — minimalist white geometric figures on an
  earth-tone ground.
- **Pichwai** — Nathdwara temple-cloth painting; rich detail, lotus and
  cow motifs, devotional iconography centered on Krishna.
- **Tanjore Gold-Leaf** — South Indian classical painting, gilded
  relief work, gemstone inlay look, deity-focused.
- **Kerala Mural** — temple fresco style; earthy reds/ochres/greens,
  bold black outlines, flame-like ornamentation.
- **Kalamkari** — hand-painted or block-printed narrative textile art,
  natural dyes, fine pen-line detail.
- **Phad Painting** — Rajasthani narrative scroll art; bold reds and
  yellows, epic battle/procession framing.
- **Gond Art** — Madhya Pradesh tribal dot-and-line patterning, dense
  decorative fill.
- **Mysore Painting** — gesso relief + gold leaf, classical South
  Indian deity portraiture, glossy finish.
- **Thangka** — Tibetan Buddhist scroll painting; symmetrical
  composition, mandala framing. (Useful if ever covering Buddhist
  content.)
- **Ajanta/Ellora Fresco** — ancient cave-temple mural aesthetic;
  earthy pigments on stone, weathered texture.
- **Sanskrit Manuscript Illumination** — palm-leaf manuscript
  illustration style, narrow horizontal framing, border ornamentation.
- **Kalighat Painting** — Bengal folk "pat" painting; bold confident
  brush strokes, flat color, satirical/devotional subjects.
- **Basohli Painting** — Pahari school; bold primary colors, distinctive
  beetle-wing-green accents, intense facial expression.
- **Kangra Painting** — Pahari school; delicate, lyrical, naturalistic
  romantic/devotional scenes, soft palette.
- **Raja Ravi Varma Calendar Art** — the classical Indian "god poster"
  realism style that defined most modern devotional imagery; oil-
  painting realism with idealized, luminous deity figures.

## General-purpose gaps

Not Indian-specific, but missing from the current 51 and broadly
useful for any future project.

- **Oil Painting Classical** — Renaissance/Baroque realism; distinct
  from the existing looser "Painterly" preset.
- **Sumi-e / Ink Wash** — Japanese brush-and-ink minimalism; distinct
  from the existing "Pencil Sketch" and "Watercolor".
- **Color Film Noir** — noir lighting and composition, but in color;
  the existing noir options are B&W or neon-tinted.
- **Low-Poly 3D** — faceted geometric 3D rendering.
- **Solarpunk** — green futurism, optimistic eco-tech; the visual
  opposite of the existing Cyberpunk/Neon Grid World.
- **Analog Horror** — VHS found-footage dread, broadcast glitches;
  distinct from the existing nostalgic (non-horror) "VHS" preset.
- **Woodblock Print (Ukiyo-e)** — Japanese woodblock print style, flat
  color planes, bold outline, wave/landscape motifs.
- **Stained Glass** — leaded-glass segmented color panels, luminous
  backlit look.
- **Art Deco** — geometric symmetry, metallic gold/black, 1920s-30s
  luxury styling.
- **Felted Stop Motion** — yarn/wool/felt texture; distinct from the
  existing smoother "Claymation" and "Stop Motion" presets.
- **Diorama Tilt-Shift** — miniature-world tilt-shift photography look;
  distinct from the existing "Macro Miniature".
- **Blueprint / Technical Schematic** — monochrome line-drawing
  schematic style, white-on-blue or white-on-black.

## Implementation note (for later)

Adding any of these requires an actual thumbnail image file in
`src/assets/styles/`, imported and wired into the `STYLE_PRESETS` array
alongside its `id`/`label`/`prompt` — not just a text entry. Options
when the time comes:
1. Generate a thumbnail for each via the app's own image-gen tools
   (Gemini/Imagen/etc.) while the app is open.
2. Source/commission reference images with clear usage rights — not
   arbitrary web images, since these ship bundled in the app.

## Current library, for reference (51 presets already in `styleData.ts`)

Historical Drama, Hand-Painted Animation, Urban Loneliness, Classic
Suspense, Black and White, Painterly, Cyberpunk, Watercolor, Symmetric
Pastel, Neon Brutalist, Green Cyber Noir, Desert Epic, Psychological
Horror, Daylight Horror, Neon Grid World, Graphic Noir, Steampunk,
Vaporwave, Gothic, Minimalist, Surrealist, Documentary, Vintage 70s,
90s Anime, 3D Animation, Polaroid, VHS, Technicolor, Grindhouse,
Ethereal, Claymation, Papercraft, Infrared, Pop Art, Glitch Art,
Retro-Futurism, Dark Academia, Cyber-Goth, Biopunk, Synthwave, Origami
World, Neon Noir, Pencil Sketch, 8-Bit Retro, Macro Miniature, Pastel
Dreamscape, Friendly 3D Character, Classic Cel Animation, Stop Motion,
Comic Book.
