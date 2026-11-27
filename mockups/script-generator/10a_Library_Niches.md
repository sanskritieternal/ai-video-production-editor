# 10a - Library, Niches tab (managed in the app, no markdown)

Decided 2026-11-27: a form with one box per section; the 27 niches on D: are imported once, then the app
owns them; saved in the app's data on this PC. Editing a niche changes new runs only: each run keeps a copy
of the rules it started with.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Library > Niches                  [ + New niche ] [ Import from D: ]|
+----------------------+---------------------------------------------------------------+
| Search [_______]     | Sanatan                       [ Duplicate ] [ Delete ] [ Save ]|
|  AI_Software_Tech    |                                                               |
|  Arts_Culture        | Name            [ Sanatan                               ]     |
|  Ayurveda            | Default structure [ Festival                            v ]   |
|  Cartoon             | Use this when   [ Topic is Sanatan Dharma: deities,   ]       |
|  ...                 |                 [ scriptures, temples, festivals ...  ]       |
| > Sanatan            |                                                               |
|                      | MUST (one rule per line)            [ + add rule ]            |
|  27 niches           |  - Treat every deity, text, place and practice with reverence |
|                      |  - Name the source text for every scriptural claim            |
|                      | NEVER                               [ + add rule ]            |
|                      |  - No mockery or comedy at a deity's expense                  |
|                      | RESEARCH RULES      [ text box ]                              |
|                      | BIBLE RULES         [ text box, per bible section ]           |
|                      | Used by runs: 01 Makar Sankranti, 02 Ekadashi                 |
+----------------------+---------------------------------------------------------------+
```

Notes
- Source file for the import: `Niches/*.md` (sections: Use this file when, Must, Never, Research, Bible, Script and shots).
- "Default structure" is the single place where a niche's default is set (decision 2026-11-27).
- Import from D: asks before overwriting a niche you have edited in the app.
- Open for later: the AI can draft a new niche from a one-line description (not decided).
