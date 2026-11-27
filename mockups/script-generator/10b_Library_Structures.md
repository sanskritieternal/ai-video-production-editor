# 10b - Library, Structures tab (managed in the app, no markdown)

Decided 2026-11-27:
- The niche-to-structure default is set once, on the niche page. The structure page shows the list read-only.
  A structure also keeps its own "also suggested for" list.
- The frame rules (cards and the 90-second threshold) are one editable page for all structures.
- A run keeps a copy of the structure as it was when the run started; editing a structure changes new runs only.
- The 22 structures on D: are imported once, then the app owns them.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Library > Structures            [ + New structure ] [ Import D: ] |
+----------------------+---------------------------------------------------------------+
| Search [_______]     | Story arc                    [ Duplicate ] [ Delete ] [ Save ]|
|  Story_Arc  (default)|                                                               |
|  Explainer  (default)| Name  [ Story arc ]   Id [ Story_Arc ]                        |
|  How_To     (default)| Describe [ A story told in order, with a turn in the middle ] |
|  Case_File  (default)|                                                               |
|  List       (default)| BEATS                                    [ + Add beat ]       |
|  Character_Story     | #  Beat                 Share %  Chapters  Card    Must do    |
|  Myth_vs_Fact        | 1  Hook                 4 - 5    1        none     [ ... ]    |
|  Comparison          | 2  Promise and context  6 - 8    1        title    [ ... ]    |
|  ...  (21)           | 3  Rising story         28 - 31  1+       banner   [ ... ]    |
|                      | 4  Re-hook or twist     3 - 4    1        none     [ ... ]    |
|                      | 5  Climax               13 - 15  1        banner   [ ... ]    |
|                      | 6  Deep dive            24 - 25  1        banner   [ ... ]    |
|                      | 7  Teaching             10 - 11  1        banner   [ ... ]    |
|                      | 8  Close                5 - 6    1        end      [ ... ]    |
|                      |    (drag a row to reorder; the up/down arrows work too)       |
|                      |                                                               |
|                      | Live checks:  ok shares can add to 100%   ok one "1+" beat    |
|                      |               ok 8 beats = at least 8 chapters                |
|                      |                                                               |
|                      | USED AS DEFAULT BY (set on the niche page, read-only here)    |
|                      |   Sanatan, History_Archaeology, Arts_Culture, Film_Media      |
|                      | ALSO SUGGESTED FOR     [ Biography x ] [ Festival x ] [ + ]   |
+----------------------+---------------------------------------------------------------+
```

Frame rules page (one set for all structures)

```
+--------------------------------------------------------------------------------------+
| Library > Structures > Frame rules                                                   |
|  Card value   What is added                              Where                       |
|  none         nothing                                                                |
|  title        title card showing the film's title        first shot after the hook   |
|  banner       chapter banner with the chapter's title    first shot of each chapter  |
|  end          calm end card, no text, clear space        last shot of the film       |
|  Applies to films of  [ 90 ] seconds or more         One card = [ 1 ] shot           |
|  (the four card values are fixed because the importer and checker depend on them;    |
|   their wording and the numbers are editable)                                        |
+--------------------------------------------------------------------------------------+
```

Notes
- Chapters: `1` is exactly one chapter, `1+` is one or more; a structure has at most one `1+` beat
  (the live check enforces it). Chapter names stay about the content, not the beat name.
- The checker (TypeScript, in the app) reads this saved table, the same rules `check_project.py` reads
  from the markdown table today: a beat more than two points outside its share range warns.
- A run's copy of the structure is stored with the run, so the checker judges it by the structure it used.
