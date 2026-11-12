# P1-11 — complete provider-output verification

Started: 11 November 2026  
Status: **complete — production-ready for the defined P1-11 scope**

## Completion rule

P1-11 does not mean generating paid output from every model in every catalog. It means every advertised route has a truthful, machine-readable release-gate state and the Studio never presents configuration, source integration, or mocked fixtures as proof of real provider output.

The permitted states are:

- **Live output verified:** a real provider/local engine returned a valid artifact through the intended Studio entry point and the evidence records artifact validation and persistence where applicable.
- **Fixture tested; live output unverified:** request/response behavior passed controlled tests, but no real provider artifact is claimed.
- **Integrated; live output unverified:** dispatch exists, but neither a qualifying fixture nor live-output gate is complete.
- **Blocked:** the required provider configuration or local setup is absent. The route must fail clearly without fallback or a success claim.
- **Unsupported or deprecated:** the Studio must not offer it as a production-ready route.

## Baseline

- VEO Studio image and video have real-output evidence, including decoded artifacts and persistence/reload checks.
- Signed-in Codex has real text/structured-planning evidence.
- ElevenLabs voice, cloud 3D mesh routes and World Labs remain configuration-blocked in the recorded environment.
- Many catalog entries are integrated or fixture-tested but have no live-output evidence. They remain explicitly unverified.

## Work in progress

- Added a shared output-gate resolver that combines integration, verification and runtime availability without upgrading a configured route to verified.
- Settings now explains that configuration only makes a route attemptable and shows the resolved release-gate state.
- Codex’s existing real production evidence is represented as live-output verified instead of fixture-only.
- Focused capability tests cover configuration-blocked, local-setup-blocked, integrated-unverified and live-output states.

## Final evidence

- Shared inventory: 190 registered routes, four Light/Dark desktop/compact checks, zero findings. Every route records model/provider, task, media family and live entry points.
- Live claims: every live-output label has dated source and artifact-check metadata.
- Preserved VEO artifacts: two JPEGs and one MP4 re-decoded successfully; project references remain present. SHA-256 values and byte sizes are recorded in `artifact-evidence.json`.
- Configuration-blocked safety: ElevenLabs voice, fal.ai mesh and World Labs world preflights stop before submission; an explicit managed team proxy remains an allowed configured route and is not a fallback.
- Fixture distinction: the custom self-hosted video adapter is fixture-tested, not promoted to live-output verified. Integrated routes without qualifying provider evidence remain unverified.
- Packaged app: desktop Light and minimum-window Dark checks pass with 190 routes, visible live/fixture/blocked states, zero evidence-less live claims, clear voice/world blocking and no horizontal overflow.
- Adjacent P1-09 regression: four live model-capability checks and two packaged checks pass.
- Full suite: 1,023 total; 1,022 passed; zero failed; one intentional native OFX skip.
- TypeScript, production build, Windows unpacked app and NSIS installer pass. Code signing remains outside P1-11 because no certificate is configured.

Machine-readable evidence is stored under `docs/ui-audit/results/p1-11-provider-output`; matching screenshots are under `docs/ui-audit/screenshots/p1-11-provider-output`. Repeatable commands are `verify:p1-11:inventory`, `verify:p1-11:evidence`, and `verify:p1-11:packaged`.

## Scope boundary

Completion means advertised coverage is truthful and auditable; it does not falsely claim real output from every third-party model. A new credential or model version does not inherit verification. It must pass the provider-output gate and attach evidence before its label changes to live-output verified.
