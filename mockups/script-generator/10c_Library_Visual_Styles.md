# 10c - Library, Visual styles tab (one list for the app and the wizard)

Decided 2026-11-27:
- One list. The generator's styles are imported once into the app's style list (`src/data/styleData.ts` shape:
  id, label, prompt, image, avoid, group). The Look page and the wizard read the same list.
- 100 base styles plus variation options. The 900 variations (VS-101 to VS-1000: time of day, weather, colour
  scheme, amount of detail, framing) become options on each base style; the app builds the look line.
- No sample pictures at first. A Generate button makes one with the app's image tool on demand.

Corrected 2026-11-27 after reading the real data (built in phase 1): the variations are not five option types
(time of day, weather, colour, detail, framing). There are **20 named variations** (Dawn Pastel, Golden Dusk,
Monsoon Rain, Sepia Tone ...), each with the words it adds to the look line, and each base style offers **nine** of
them. The built page therefore has a "Variation types" list of the 20 and, on each style, tick boxes for the nine
it offers plus a preview of the look line with one variation added. The five dropdowns drawn below were a guess
and are not built.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Library > Visual styles          [ + New style ] [ Import from D: ]|
+----------------------+---------------------------------------------------------------+
| Search [_______]     | Indian Miniature                [ Duplicate ] [ Delete ] [Save]|
| Group [All        v] |                                                               |
| Show  (o) All styles | Name   [ Indian Miniature ]        Id  [ VS-01 ]              |
|       ( ) Mine only  | Group  [ Indian traditional v ]                               |
|                      | Look line (goes into the brief, the bible and every shot)     |
| Indian traditional   |  [ classical Indian miniature painting look, fine ink      ]  |
|  > VS-01 Indian Min. |  [ outlines, flat jewel colours, saffron, deep blue, gold  ]  |
|    VS-02 Temple Sc.  | Keep out of the picture [ photo, 3D render, modern text   ]   |
|    VS-03 Tanjore     | Works well for  [ scripture, festivals, history ]            |
|    ...               | Fails for       [ modern tech, close-up faces ]               |
| World traditional    | Sample picture  [ none yet ]   [ Generate ]  [ Upload ]       |
|    VS-33 ...         |                                                               |
| Anime / cartoon      | VARIATION OPTIONS (pick when you use the style)               |
|    ...               |  Time of day [ any v ]   Weather [ any v ]                    |
|                      |  Colour scheme [ original v ]   Detail [ normal v ]           |
|                      |  Framing [ any v ]                                            |
|                      |  Result: look line + "at dusk, light rain"  (preview below)   |
|                      | Suggested for niches: Sanatan, History_Archaeology            |
|                      | Used by runs: 01 Makar Sankranti, 02 Ekadashi                 |
+----------------------+---------------------------------------------------------------+
| The style picker in the wizard and the Look page both read this same list.           |
+--------------------------------------------------------------------------------------+
```

Variation types (edited once, apply to every style)

```
+--------------------------------------------------------------------------------------+
| Library > Visual styles > Variation types                          [ + New type ]    |
|  Time of day     dawn, midday, dusk, night           words added to the look line    |
|  Weather         clear, rain, fog, snow, storm       ...                             |
|  Colour scheme   original, warm, cool, monochrome    ...                             |
|  Detail          minimal, normal, rich               ...                             |
|  Framing         wide, close, symmetrical            ...                             |
+--------------------------------------------------------------------------------------+
```

Notes
- Source for the import: `Visual_Styles/MASTER_VISUAL_STYLES.md` (100 base styles with notes) and
  `STYLE_INDEX_1000.md`. The 900 variations are not imported as styles; their types and wording seed the
  variation options. Exact mapping to be checked on import (not yet verified).
- A project stores the style it used (id plus chosen variation options and the final look line), so editing a
  style later does not change old runs.
- Rules kept from the generator: the look line names no studio, artist, film, game or brand; one style per project.
- Open question: the app's existing styles (Historical Drama, Noir and so on) and the imported VS styles will sit
  in the same list; they can be separated by group tabs.
