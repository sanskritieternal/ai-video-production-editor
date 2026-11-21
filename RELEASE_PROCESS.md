# Release process and changelog

This checkout contains application source. The current version is whatever
`package.json` says; the top versioned section of [CHANGELOG.md](CHANGELOG.md)
matches it. Every packaged build gets its own patch version and a matching
`vX.Y.Z` tag, so the version the app reports identifies the build. Those tags are
kept local unless a release is meant: pushing a `v*` tag triggers the Desktop
Release workflow.

Keep [CHANGELOG.md](CHANGELOG.md) as the user-facing record of **verified,
shipped** changes. Keep proposals in [future-improve/README.md](future-improve/README.md)
and detailed live UI before/after evidence under the
[UI improvement plan](docs/live-studio-ui-improvement-plan.md).

## Looks from the Library become built in

Before the version bump of a build made on the computer where the app is used, run:

```
npm run bake-looks
```

It reads the Library of looks the user added in the app (World → Look → "Add to my
Library"), which the app keeps in `look-library.json` in its data folder, and adds
each look that is not built in yet: the thumbnail goes to `src/assets/styles/user/`,
the entry to `src/data/userStylePresets.json`, and
`src/data/userStylePresets.generated.ts` is regenerated. Commit those changes with
the build. Looks are matched by name, so a second run adds nothing, and with no
library file the script does nothing. `--dry-run` shows what it would add.

## Before a release

1. Verify the release contents and checks. The desktop workflow runs `npm test`,
   icon and public-release checks, an npm audit, and platform builds; inspect its
   current configuration before tagging. Run relevant live Electron/provider
   checks for changed workflows.
2. Move verified entries from `CHANGELOG.md` **Unreleased** into a section named
   `## [X.Y.Z] - YYYY-MM-DD`. Keep the package version and tag aligned. Do not
   invent historical entries or claim an unverified provider output.
3. Use that versioned section as the basis for GitHub Release notes. Inspect the
   actual release assets and notes after the workflow completes.

**Workflow status in this repository (checked 2026-11-18).** Both workflows
(Repository Guard and Desktop Release) are switched off on GitHub. Every run since
the first push on 2026-11-06 ended in `startup_failure` before any job started,
with no workflow name attached, including for Repository Guard, whose file is
valid. That points at the account or repository (Actions billing or a
restriction), not at the workflow files. Re-enable them with
`gh workflow enable "Repository Guard"` and `gh workflow enable "Desktop Release"`
once the cause is resolved under GitHub → Settings → Billing / Actions.

The current `.github/workflows/desktop-release.yml` runs on `v*` tags and builds
macOS and Windows installers from the tagged checkout. Its publish step currently
uses generic release-note text, so a maintainer must supply the versioned
changelog text to the GitHub Release separately unless the workflow is updated.
The workflow's macOS signing and notarization require the configured secrets.

## Public download mirror limitation

An earlier version of this document described a **download-only public mirror**
and `npm run release:public -- --version X.Y.Z`. That command is **not present in
this checkout's `package.json`**, and this checkout contains source. Do not assume
that tagging this source checkout creates a source-free public archive: GitHub's
automatic source downloads contain the tagged repository. Reconcile the intended
public/private repository and release-script setup before using a public tag for
that purpose.
