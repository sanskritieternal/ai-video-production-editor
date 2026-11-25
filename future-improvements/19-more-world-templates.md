# More world templates on the "Start with a world" page

Priority: Useful
Size: Large in writing, small in code. Each template is hand-written content; the app code barely changes.
Related: [20 The template and preset lists](20-world-template-lists.md) (the names we are adding), [18 Chip lists](18-world-chip-lists.md) (genre, tone, era and technology chips the templates should use), [17 Era and Technology](17-deeper-world-era-technology-chips.md).

## What was seen
World > "Start with a world" (and the "Browse templates" button) shows template cards. Checked 2026-11-24:
- **11 templates**: Ashen Realms, Helix City, The Long Drift, After the Fall, Verdant Accord, Brass Empire, Tidewater, Hearthwood, Lantern City, Ember Age, Real-World Documentary (`WORLD_TEMPLATES` in `src/data/worldbuildingPresets.ts`).
- A template fills the universe core (name, genre, tone, era, core conflict, magic, technology, rules, history, map legend, factions summary), 0 to 5 map regions, 0 to 4 factions, 2 to 4 places, a few glossary terms and 2 to 3 look styles. Cards show the counts ("5 regions, 4 factions, 4 places").
- Picking one **replaces** the current world after a confirmation ("Replace the current world…"). On an empty world it applies at once. Everything stays editable afterwards.
- Only one template is for real-world or documentary work (Real-World Documentary: 0 regions, 0 factions, 2 places), while the Genre list in plan 15 has many documentary kinds.
- All 11 cards sit in one grid with no category, no search and no filter. That is fine for 11, but not for 40.
- Separate preset libraries feed the "Add" sheets on the Map, Factions, Places and Lore pages: 18 region presets, 15 faction presets, 18 place presets and 6 glossary packs. They are small too.
- Templates write genre, tone, era and technology as free text. Technology is a sentence, so no chip lights up after loading (see plan 17 item 4).

## Idea
1. **More templates**: 31 new ones, taking the total from 11 to 42, grouped as Fantasy, Sci-fi, Horror and thriller, Crime and spy, Historical and period, Drama, Real-world and documentary, and Comedy and family. Names, taglines and core settings are in plan 20.
2. **Category tabs, search and a count on the page and in the Browse sheet**, so 42 cards stay easy to scan. Keep the current grid for the "All" tab.
3. **A "Blank" card** at the front for people who want to start empty without scrolling to the form.
4. **Template chips match the chip lists.** Write each template's genre, tone, era and technology using the exact chip names from plan 18, so the right chips light up after loading.
5. **Real-world templates need no fantasy fields.** Documentary and how-to templates keep regions and factions empty and fill only places, rules ("nothing is invented") and the look, like the existing Real-World Documentary.
6. **More presets for the Add sheets** (optional, second step): regions (50 new, see [21](21-region-presets.md)), factions (47 new, see [22](22-faction-presets.md)), places (50 new, see [23](23-place-presets.md)) and 4 glossary packs, listed in plan 20.
7. **Your own templates (later).** "Save this world as a template" would keep it in the app and show it under a "Mine" tab. Not part of the first build.

## Steps
1. Agree the final template list and wording in plan 20.
2. Add a category field to the template type and set it on the 11 existing ones.
3. Write the templates in batches. Suggested order: Real-world and documentary first (smallest, and closest to how this app is used), then Fantasy and Sci-fi, then the rest.
4. Add category tabs, search and the Blank card to the page and the Browse sheet. Keep it working at the compact width in Light and Dark.
5. For each new template check: look style ids exist in `styleData.ts` (new templates can use the new looks from [24](24-visual-look-library.md)); every faction `baseRegion` and every place `region` name matches a region in that template (a typo silently links nothing); region positions (x and y from 4 to 96) do not overlap on the map; colours are readable in both themes.
6. Add the optional presets from plan 20 as a second batch.
7. Tests: every template id is unique, every name reference resolves, counts on the card match the data, applying a template to an empty world and to a world with content (with the confirmation) works, and an old project still opens.
8. Check in the live app by loading at least one template from each category and opening Map, Factions, Places and Lore.

## Done when
- The page offers 42 templates in categories with search, plus a Blank card.
- Every new template loads, shows correct counts, has working links between regions, factions and places, and lights the matching chips.
- Old projects and their saved template ids open unchanged.
- Existing tests plus the new ones pass.

## Open questions
- Names and settings in plan 20 are first drafts. Anything that should be removed or renamed?
- Should real places and periods be used (for example a real city in 1962) or only invented ones? The draft list uses invented names to avoid wrong facts.
- Is "Save this world as a template" wanted now or later?

Status: built in 3.2.89 (31 new templates, category tabs, Blank card, chip names in templates). "Save this world as a template" is not built.
