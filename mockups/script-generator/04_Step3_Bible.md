# 04 - Wizard, step 3: Production bible

Redrawn 2026-11-27. The bible is the app's own production bible: the sections and fields come from the app's
bible fields (universe, places, characters, props, look, Creative DNA, chapters, sources), not from a markdown
workbook. A new bible field added to the app is meant to appear here with the app change (to be confirmed when
built). The niche's bible rules (10a) are shown beside each section. Stored with the run.

```
+--------------------------------------------------------------------------------------+
| Wizard: Why kites fly on Makar Sankranti                        AI: App model v      |
| [1 Brief]--[2 Research]--[3 Bible]--[4 Script+Shots]--[5 Check]--[6 Extras]          |
+----------------+-----------------------------------------------+---------------------+
| SECTIONS       | CHARACTERS  (3)             [ + Add ]         | NICHE BIBLE RULES   |
|  Universe   ok |                                               | (Sanatan, section   |
|  Places     ok | +-------------------------------------------+ |  Characters)        |
|  > Characters  | | Pip  (boy, age 9)                    [..]  | | Deities use DV-     |
|  Props      ok | | baseAge 9    voice: boy                    | | codes; humans CH-.  |
|  Look       ok | | consistencyLocks: blue gem on left lapel;  | | consistencyLocks    |
|  Creative   ok | |   red scarf                                | | list what identi-   |
|    DNA         | | speechStyle: curious, quick (2 to 4 words) | | fies the deity.     |
|  Chapters   ok | | doDontRules: never long sentences          | | backstory says      |
|  Sources    ok | +-------------------------------------------+ | "traditional        |
|                | | Narrator (woman)                     [..]  | | figure; nothing     |
| Completeness   | +-------------------------------------------+ | invented".          |
|  7 of 8 done   | | Grandmother (woman, age 70)          [..]  | |                     |
+----------------+-----------------------------------------------+---------------------+
| Checks while you edit:                                                               |
|   ok  voice gender written for every character      ok  one age number everywhere    |
|   !   Pip: colours in prompt may drift to palette -> put exact colours in locks       |
+--------------------------------------------------------------------------------------+
|                    [ Redo section ]   [ Show as text ]   [ Approve -> 4 ]           |
+--------------------------------------------------------------------------------------+
```

Notes
- The look section starts from the style chosen in step 1 (10c), with its variation options applied.
- The checks on the left are the cheap ones from the checker (see page 06), run on the bible only.
- "Redo section" asks the AI to rewrite one section; the others are kept.
- Chapters in the bible follow the chosen structure's beats; chapter names stay about the content, not the beat.
