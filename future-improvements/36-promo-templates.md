# Promo templates: pick a template, add brand and content, export an MP4

Priority: Useful
Size: Large. A template engine, six starter templates, a form editor, a live preview, export.
Status: Built and completed (APP-156): the promo module `src/promo/` with its templates, twelve more templates and the Hindi export fix in 3.2.186, the bundled Noto Sans Devanagari font in 3.2.188; checked live in the packaged app. Written 2026-11-27. Tracker: APP-156. Master plan: [34](34-studio-tools-master-plan.md).

## What the reference has
A gallery filtered by category (Agency and Portfolio, Business and Services, E-commerce, Mobile Apps, Personal Brand and YouTube, SaaS and Software), with Favourites and Recent. Cards show length and shape (14 to 44 s; 9:16 or 16:9) and a one-line scene list. Examples: Product Drop, 15 s: hero photo with price tag, three benefits, a customer quote, a shop-now button. Free Tool Launch, 44 s: pain, free alternative, logo reveal, social proof, three feature demos, big number, devices, comment-to-get-the-link call to action. "Use template" opens a form for brand and content, a live preview and MP4 export. Hover shows a preview.

## What we have
Brand kits (`brandKits.ts`: logo, corners, colours), ffmpeg export, caption timing, music, the Export workspace. No template engine.

## Design
1. **A template is data plus a time-driven scene list.** `PromoTemplate = { id, name, category, aspect, durationSec, fields[], scenes[] }`. `fields` are typed inputs (text, long text, image, colour, list of three benefits, price, link text). `scenes` are ordered `{ start, end, layers[] }`; layers are text, image, shape, logo, device frame, counter, with enter and exit animations (fade, slide, scale, wipe).
2. **One renderer** drawn on an `OffscreenCanvas` and driven by time, used for the live preview and for export (frames piped to ffmpeg, audio muxed after). The same code path means the preview matches the export.
3. **Brand.** A brand kit fills colours, fonts and logo; the user can override per project. Colour pairs must pass the 4.5:1 contrast rule from DESIGN.md before export.
4. **Voice and captions are optional.** When on, the voice-over comes from the Voice services and the captions from plan 35; otherwise the template is music-only.
5. **Six starter templates** with our names and art: Product Drop, App Launch, Creator Intro, Agency Showreel, Local Business, Free Tool Launch (long form). Each is a JSON file in `src/promo/templates/`, so more can be added without code.
6. **Gallery UI:** category chips, favourites and recent (kept in app settings), a card with a cheap looping preview, "Use template".

## Files
`src/promo/` (types, renderer, `templates/`, `PromoGallery.tsx`, `PromoEditor.tsx`, tests); `electron/studio-render.js` (shared with plan 33: frames in, MP4 out); one registry line.

## Steps
1. Types and renderer with two layer kinds and one animation; frame-hash tests (same input, same frame).
2. Template JSON schema with validation and a loader test.
3. Product Drop end to end (form, preview, export), checked on a real MP4.
4. Gallery, favourites, recent.
5. The other five templates.
6. Voice and captions hook, after plans 33 and 35.

## Done when
A user picks a template, fills the form, sees a live preview and exports a 9:16 MP4 that matches the preview; six templates exist; tests pass.

## Risks
Preview and export drifting apart (one code path prevents it); fonts for non-Latin text; export time; template artwork that looks too close to the reference.
