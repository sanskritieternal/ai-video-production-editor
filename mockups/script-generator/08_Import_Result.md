# 08 - Import into a project

Redrawn 2026-11-27. The run is stored in the app, so the wizard hands it to the existing importer
(`src/services/projectPackage.ts`) without any folder. The importer itself is unchanged in the first version.

```
+--------------------------------------------------------------------------------------+
| Import: Run 06 Why_Kites_Fly                                                         |
+--------------------------------------------------------------------------------------+
| Target    (o) New project   ( ) Update project [ Ekadashi v ]                        |
| Scene Wall must be on before import:  [x] it is on                                   |
|                                                                                      |
| The importer will bring in:                                                          |
|   Story and brief .......... yes        Characters ....... 3                         |
|   Places ................... 4          Props ............ 6                         |
|   Chapters ................. 2          Shots ............ 14                        |
|   Sound notes .............. 9 cues, 15 SFX, 3 transitions                           |
|   Moodboard notes .......... 14         Extras ........... YouTube -> Publishing tab |
|                                                                                      |
| Importer warnings (same as today, if any)                                            |
+--------------------------------------------------------------------------------------+
|                                   [ Cancel ]            [ Import and open project ]  |
+--------------------------------------------------------------------------------------+
```

After the import

```
+--------------------------------------------------------------------------------------+
| Imported "Why kites fly on Makar Sankranti" as a new project.                        |
|   [ Open Project work ]  [ Open Storyboard ]  [ Open Publishing ]  [ Back to Runs ]  |
| Runs list now shows:  06 Why_Kites_Fly   Check 0 err 3 w   Imported: Yes (v1)        |
+--------------------------------------------------------------------------------------+
```

Notes
- "Update project" re-imports over an existing project and keeps its pictures (as the importer does today).
- The run stays in the app after import. Export as folder is available from the Runs list and step 5.
- Whether the wizard builds the importer's input in memory or writes a temporary export folder first is a build
  detail, not decided; either way the importer's behaviour is the same.
