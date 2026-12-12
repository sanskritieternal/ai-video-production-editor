# Guide sync

The guide sync keeps the Guide in step with the source code. It reads the app's TypeScript with a regex and bracket
parser and writes two kinds of output:

- **Reference pages** in `docs/reference/`: one page per app area (37 of them), a master field list and an areas index.
  They show in the Guide under **Reference**.
- **Generated blocks** inside four guide documents (`PRODUCTION_BIBLE_FORMAT.md`, `BIBLE_TEMPLATE.md`,
  `SCENE_TEMPLATE.md`, `SCRIPT_FORMAT_RULES.md`). A block sits between `<!-- BEGIN GENERATED: name -->` and
  `<!-- END GENERATED: name -->`. Text outside the markers is hand-written and is left alone.

Screen-only facts (fields that exist only on screen) are kept by hand in `scripts/docs-gen/ui_overlay.json`.

## How to run it

| What | Command | Use it when |
|---|---|---|
| Sync | `npm run docs:build` | You changed a field, option, preset or agent tool. This is the normal way. |
| Check only | `npm run docs:check` | Writes nothing. Exits with 1 when the generated files are out of date. Pull requests run it. |
| Report only | `node scripts/build-docs.mjs --dry-run` | You want to see what would change. |
| Run button | **Reference** group in the Guide, **Run guide sync** | Development builds only (`npm run dev`, `npm run electron:dev`). |
| Release build | `npm run docs:sync:build` | Runs by itself inside `npm run electron:build`, so a packaged app carries current pages. A failure stops the release. |
| Dev button, from the command line | `npm run docs:sync:dev` | The Run button or the dev server does not work. Does the same thing and is labelled **Run button** in the Timeline. |
| Source tree | `npm run docs:sync:src` or `node scripts/build-docs.mjs --repo <folder> --trigger source-tree` | You want to sync another checkout, for example a scratch copy. |

An installed (packaged) app cannot sync: it has no `src/` folder and its guide is built into it. Its guide is as current
as the release build that made it. The Run button, the badge and the first-launch question exist only in development builds.

## What a sync does

1. Builds every output file in memory. If this fails, nothing on disk changes.
2. Compares them with the files on disk. Line endings are ignored.
3. If nothing differs it reports **no changes** and records nothing. Running it twice in a row changes nothing.
4. Otherwise it copies the old version of every changed file to `docs/history/<date_time>/before/`, writes the new files,
   saves a copy of the new ones in `.../after/` and adds an entry to `docs/history/index.json`.
5. The report of the last sync that changed something is in `docs/reference/SYNC_REPORT.md`. The field list it compares
   with is `docs/reference/field_snapshot.json`. Do not edit either by hand.

A sync refuses to write when it finds fewer than half of the items the last one found. That almost always means the
source layout changed and the parser needs a look. The attempt is recorded as failed.

## The Timeline

**Guide → Reference → Timeline** lists every attempt, newest first: time, app version, who started it (Run button,
command line, release build, source tree), the counts of new, removed and changed items, and the files it rewrote.
Choose **View snapshot** to open the sync report and to read the **Before** and **After** copy of each file.

A **Failed** entry has the reason. A failed or skipped sync never removes anything: the Guide keeps showing the last
good version, and the Timeline says it is showing the sync of that time.

## First launch of a new build (development only)

When the generated files are out of date, the first launch of each new app version asks **Run guide sync now** or
**Later**. It asks once per version. After **Later**, the **Reference** group shows a *sync needed* badge until a sync
succeeds. If the files are current, nothing is asked.

## Getting hand-written text back

A sync rewrites the Reference pages completely, and rewrites the generated blocks of the four guide documents. If you
had written text *inside* a generated block or in a Reference page, the sync replaced it. To get it back:

1. Open **Guide → Reference → Timeline**, choose **View snapshot** on the sync that overwrote it, then **Before** next
   to the file. Or open `docs/history/<date_time>/before/docs/...` in the repository.
2. Copy the text you want.
3. Put it **outside** the `BEGIN GENERATED` and `END GENERATED` markers, or in `ui_overlay.json` when it is a screen-only
   fact, so the next sync keeps it.

The first sync of the four guide documents is kept the same way: their hand-written versions are in the oldest
`before/` folder.

## Adding things

- A new screen: add an entry to `AREAS` in `scripts/docs-gen/generator.mjs`. The areas index lists screens that are not linked yet.
- A new guide document with generated blocks: add its block list to `DOC_BLOCKS` in the same file.
- A source file the parser should read: see `TYPE_FILES`, `CATALOG_FILES_EXPLICIT` and the other lists at the top of the generator.

The parser reads source text, not running code. Options built by function calls are not found. The sync report lists
warnings when a source file cannot be read.

## Notes for the maintainer

- The history is committed. Each sync adds the changed files twice (before and after), so keep an eye on the size of
  `docs/history/`. A sync that changes nothing adds nothing.
- The generator is a Node port of the Production Bible kit's `build_docs.mjs`. The parsing rules are unchanged. The
  differences are listed at the top of `scripts/docs-gen/generator.mjs`.
- Tests: `scripts/docs-gen/*.test.mjs`, `scripts/guide-sync-plugin.test.mjs`, `src/services/guideHistory.test.ts` and
  `src/services/guideSync.test.ts`.
