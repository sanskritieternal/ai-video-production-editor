# Release process and changelog

This checkout contains application source. Its current `package.json` version is
`3.2.0`. Keep [CHANGELOG.md](CHANGELOG.md) as the user-facing record of **verified,
shipped** changes. Keep proposals in [future-improve/README.md](future-improve/README.md)
and detailed live UI before/after evidence under the
[UI improvement plan](docs/live-studio-ui-improvement-plan.md).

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
