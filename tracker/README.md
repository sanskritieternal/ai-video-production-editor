# Tracker: bugs, issues, improvements and suggestions

One place to see everything that is wrong, could be better, or was suggested, old and new, with whether it is done.

| File | What it is |
|---|---|
| [MASTER.md](MASTER.md) | Every item from every area in one list: open first, then completed, then closed. **Generated; do not edit by hand.** |
| [APP.md](APP.md) | Items for the editor app, with the detail (what, version, evidence). |
| [SCRIPT_GENERATOR.md](SCRIPT_GENERATOR.md) | Items for the script generator and the scripts it writes. |
| [OWNER_TODO.md](OWNER_TODO.md) | Decisions, checks and saved-for-later work that need the owner. Hand-edited; not part of MASTER.md. |
| `build_master.py` | Builds MASTER.md from the area files. `--check` reports whether MASTER.md is out of date. |

## When something new turns up

1. Add one row at the bottom of the right area file. Take the next free number (`APP-073`, `GEN-026`); never reuse or renumber an ID.
2. Run `python tracker/build_master.py`. That writes MASTER.md.
3. Commit the area file and MASTER.md together.

## When an item changes

Change its **Status** (and **Done in / Needs**) in the area file, run the script, commit both. When an item is fixed, write the version in "Done in / Needs" and say whether it was checked live or only unit-tested in "Detail".

## Columns

`ID | Type | Title | Status | Done in / Needs | Source | Detail`

- **Type**: Bug, Issue, Improvement, Suggestion.
- **Status**: Pending (open, nobody blocked), Blocked (key) (needs an API key), Needs you (the user has to do or decide it), On hold, Completed, Closed (not a bug, model behaviour, or left as is on purpose).
- **Source**: the report or plan the item came from (`qa-reports/…`, `future-improvements/…`), so the evidence can be found.

## A new area

Create another area file with the same table, and add it to `AREAS` in `build_master.py`.

## Where the history is

The QA reports in `../qa-reports/` and the plans in `../future-improvements/` stay as written; they are the evidence. This tracker is the status list.
