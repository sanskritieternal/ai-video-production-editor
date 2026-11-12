# P0-02 project backup and recovery

Status: **complete and production-ready for the P0-02 scope** as of 10 November 2026.

## Outcome

Project recovery is now an explicit, non-destructive workflow. If `project.json` is missing or damaged and `project.backup.json` is valid, Studio opens the backup in recovery mode without writing either file. Autosave remains paused until the user chooses an outcome.

The recovery banner and alert explain the situation and provide two actions:

- **Save recovered copy** writes the recovered project to a different folder and preserves both originals.
- **Repair primary file** asks for confirmation, replaces the damaged primary, and preserves the known-good backup.

Normal saves validate their payload and temporary file. A later save retains the previous valid primary as the backup. A damaged primary is never allowed to replace an existing valid backup.

## Implemented safeguards

- JSON must parse to an object; arrays, primitives, truncated JSON and malformed JSON are rejected.
- Loading is read-only, including fallback to the backup.
- A missing or corrupt primary falls back only to a valid backup.
- A valid primary remains authoritative when a backup is damaged.
- Failure messages include separate primary and backup reasons when neither copy is usable.
- Temporary interrupted-write files do not supersede a committed primary.
- Recovery mode blocks background autosave.
- Explicit repair retains the only known-good backup.
- An isolated `STUDIO_USER_DATA_DIR` profile is supported for packaged release checks without touching the user's live Studio profile.

## Verification evidence

### Focused recovery matrix

`electron/project-file-recovery.test.js` covers:

1. first save creates valid primary and backup copies;
2. later save retains the previous known-good generation;
3. corrupt primary plus valid backup recovers without modifying either file;
4. missing primary plus valid backup recovers without creating a primary;
5. valid primary plus corrupt backup opens the primary;
6. an interrupted temporary write is ignored;
7. corrupt primary plus corrupt backup reports both causes;
8. explicit repair preserves the only good backup.

### Full repository gates

- TypeScript check: passed.
- Production renderer and Electron build: passed.
- Full automated suite: **985 tests, 984 passed, 0 failed, 1 intentional native OFX-host skip**.
- Windows unpacked packaging: passed.

### Packaged Electron walkthrough

`scripts/test-project-recovery-packaged.mjs` launches the packaged `app.asar` using an isolated profile and a disposable damaged-project copy. It verified:

- the backup was selected and its media path resolved to a `file:///` URL;
- opening from backup left both original JSON files byte-identical;
- the recovery alert and persistent banner were visible;
- **Save recovered copy** and **Repair primary file** were each clicked in separate isolated runs;
- autosave stayed paused beyond the minimum debounce interval;
- **Save recovered copy** created a new project and copied media while both original JSON files remained byte-identical;
- repair required a confirmation;
- repair created a valid primary without changing the only good backup;
- reopening used the repaired primary normally; and
- the project media reference remained valid after reopen.

### Installed-app Computer Use walkthrough

The final installed QA app was also exercised visibly with Computer Use on 10 November 2026, using fresh disposable copies of the damaged fixture. This independent walkthrough confirmed:

- the native folder picker opened the damaged project and Studio displayed the recovery explanation;
- the persistent banner exposed **Save recovered copy** and **Repair primary file**;
- the damaged primary and known-good backup retained their original hashes and timestamps while recovery mode was open;
- **Save recovered copy** created valid primary and backup JSON files, copied the referenced media, preserved both source files byte-for-byte, and reopened without recovery mode;
- **Repair primary file** displayed the destructive-scope confirmation, replaced only the damaged primary with valid JSON, preserved the known-good backup byte-for-byte, and returned the project to the normal saved state.

The disposable evidence folders are under `F:\ai-video-production-editor-qa\p0-02-cua-20261110-*`. The user's active project was not opened or modified.

## Scope boundary

This gate proves local `project.json` backup, damage detection, recovery choices, repair safety, messaging and media-reference reopen behavior. Cloud version history and collaborative conflict resolution remain separate synchronization features.
