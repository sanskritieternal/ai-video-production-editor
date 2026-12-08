# Upstream update policy and audit

This project is our version of [LudwigKienle/ai-video-production-editor](https://github.com/LudwigKienle/ai-video-production-editor). Our repository is [sanskritieternal/ai-video-production-editor](https://github.com/sanskritieternal/ai-video-production-editor). Upstream releases are **candidates to review**, not instructions to replace our code.

The files where we intentionally differ from upstream (security guards, the sandboxed PDF window, ComfyUI started without a shell, the MCP server and more) are listed in [UPSTREAM_DIVERGENCE.md](UPSTREAM_DIVERGENCE.md). Check it before every merge or port.

## Project rules

1. Our `main` is the product branch. `origin` should point to our repository; `upstream` should point to LudwigKienle's repository. Verify both with `git remote -v` before any push. This checkout originally used LudwigKienle as `origin`; do not push until that is corrected and our repository is accessible.
2. Keep our per-capability AI provider/model defaults, project/manual overrides, and custom video endpoint support unless we deliberately decide otherwise. See [model-providers.md](model-providers.md). An upstream change to a provider or workspace must be integrated with these behaviors, not accepted by choosing one entire file over the other.
3. Work on feature or update branches. Do not directly merge an unaudited upstream release into our `main`. Do not force-push, force-sync, or reset `main` to upstream.
4. Keep API keys, custom endpoint authentication, `.env.local`, personal project media, and device-local settings out of Git. The other device must configure its own keys and endpoint address. `127.0.0.1` always means the device running the app.
5. Keep the upstream license and attribution requirements when distributing our version; review upstream license or dependency changes during each audit.

## When upstream changes arrive

1. Start from a clean, committed working tree. Record our `main` commit and the upstream commit or release tag in a new audit using the template below. Preserve the current work before switching branches.
2. Fetch upstream without merging: `git fetch upstream`. Inspect the range with `git log --oneline main..upstream/main` and `git diff --stat main...upstream/main`. If these histories diverge, the three-dot diff shows the upstream side since the common ancestor; inspect individual commits and files too. Use a release tag instead of `upstream/main` when auditing a specific release.
3. For each relevant upstream change, record the user benefit, affected files, provider/workflow impact, and decision: **Adopt**, **Adapt**, **Defer**, or **Reject**. `Adapt` means incorporate the upstream idea while retaining our behavior. Record why a feature is deferred or rejected.
4. Create an update branch from our latest `main`, for example `git switch -c sync/upstream-YYYY-MM-DD`. Integrate only after the audit. If most of the release is wanted, merge `upstream/main` on this branch and resolve conflicts. If only a few independent commits are wanted, port them individually instead. Do not run both strategies blindly for the same change.
5. Review the resulting diff. A clean Git merge does **not** prove the behavior is correct: upstream may alter routing, defaults, UI choices, or request shapes in another file without producing a textual conflict. Recheck every `Adapt` item and every file touching provider selection, model mapping, settings, or generation.
6. Run `npm run build:web`, `npm run test:provider-defaults:ui` (requires Chrome), and the relevant unit tests. Run `npm test` when practical; record pre-existing failures separately from new failures. Test Electron-specific changes in the desktop app. Never claim the full suite passed if it did not.
7. Open a pull request from the update branch to our `main`. Attach the audit, upstream commit range, conflicts and resolutions, test results, and any known regressions. Merge only after review. Then update the other device from **our** repository.

If a conflict is unclear or an upstream change would alter our provider policy, pause that item and decide explicitly. Do not automatically prefer either side. Upstream fixes can still be adopted while retaining our defaults and overrides.

## Copy this audit for each upstream update

Create a dated audit in an issue, pull request, or `docs/upstream-audits/` before integration. Remove example text and fill every field.

```markdown
# Upstream audit: YYYY-MM-DD

Our base commit: <SHA on our main>
Upstream target: <release/tag/SHA>
Upstream range reviewed: <old SHA>..<new SHA>
Reviewer: <name>

## Summary

What changed upstream? What is valuable to our users?

## Feature decisions

| Upstream feature/fix and link | Affected files/workflows | Our overlap or risk | Decision (Adopt/Adapt/Defer/Reject) | Reason and implementation note |
| --- | --- | --- | --- | --- |
| | | | | |

## Compatibility checks

- [ ] Provider/model defaults still apply where no project/manual override exists.
- [ ] Saved project/manual selections still take priority.
- [ ] Custom video submit, status, download, duration, and auth configuration still work.
- [ ] Image, Video, Project Hub, and Sound selections behave as intended.
- [ ] No credentials or device-local settings entered Git.
- [ ] Upstream license, attribution, dependency, and migration changes reviewed.

## Integration and verification

Integration method (merge or selective port):
Conflicts and resolution rationale:
Build/tests run and results:
Manual desktop checks:
Known failures or deferred work:
Pull request link:
```

## Initial repository setup (once our repository is verified)

This local checkout currently names the original repository `origin`. After confirming our repository exists and we can access it, configure the remotes before publishing our own committed work:

```powershell
git remote rename origin upstream
git remote add origin https://github.com/sanskritieternal/ai-video-production-editor.git
git remote -v
```

Do not run a blind `git push` until the destination, branch contents, and credential exposure have been reviewed. If our repository already has commits, compare histories first rather than overwriting either branch.
