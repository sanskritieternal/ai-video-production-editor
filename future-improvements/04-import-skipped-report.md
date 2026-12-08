# An import report that lists what was not read

Status: Built and completed in 3.2.31 (APP-055); unit-tested only.

Priority: Priority 3
Size: Small to medium.

## What was seen
Bug 1 cut multi-line values to their first line with no message, and it overwrote text typed by hand. Music cues and transitions were dropped silently until this round.

## Idea
- After the import preview, list lines that were skipped, shortened or not recognised.
- Show a before and after for any field the import will overwrite.
- Warn when an import shortens a value that is longer in the file.

## Done when
Importing a package never loses data without saying so.
