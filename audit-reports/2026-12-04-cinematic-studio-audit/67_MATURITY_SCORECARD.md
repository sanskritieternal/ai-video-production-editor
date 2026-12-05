# 67 — Maturity scorecard

**Method.** Level 0–7 per system (0 Missing, 1 Concept, 2 Prototype, 3 Basic functional, 4 Advanced, 5 Production-ready, 6 Professional-grade, 7 Next-gen). A system is capped at **Level 4** unless it has been run end-to-end in the real app and under failure — no system here was, so **no system is rated Level 5+**. 0–100 scores are *not* given: nothing was measured at runtime, so numeric scores would be false precision. "Baseline" = upstream at the fork point is not rated (not audited separately); where upstream v3.4.0 differs it is noted. Confidence reflects how much of the system a reviewer actually read.

| System | Level | Confidence | Basis | Next level needs |
|---|---|---|---|---|
| Project Hub (concept→filming) | 4 | medium | very broad, tested pieces; 22.8k-line component, name-based joins, no stale tracking | stable ids, migration, split, runtime test |
| Project data / persistence | 3 | high | atomic saves + recovery good; no schema gate, 1 backup | versioning, history, migration |
| Script Generator | 4 | high (read + 980/989 tests) | linear gated pipeline, checker parity | dependency/stale model, scale tests |
| Cinematic knowledge libraries | 3–4 | medium | rich data; partly prompt-only; drift between copies | registry, conflict table, consumers |
| AI Director | 3 | medium | deterministic pieces exist but UI/MCP paths diverge (B-012) | one code path, structured output |
| Shot Designer / camera | 3 | medium | most controls are prompt text only | typed fields reaching requests |
| Prompt compiler | 3 | medium | two overlapping compilers | single structured-intent compile |
| Model registry / routing | 3 | medium | typed registry present but data scattered; Auto routing mismatched | one registry, tests per page |
| Node Space | 2–3 | medium | 19 kinds, untyped ports, placeholders | typing, validation, resume |
| Studio Agent / MCP | 3–4 | low-medium | large tool surface; paid gate advisory | real approvals, spend caps |
| Bulk / batch / long-form | 2–3 | medium | queue exists; global, localStorage, 1,000 cap, no benchmark | per-project durable queue, measured scale |
| Continuity / QA | 3 | medium | embedding checker + drift detectors + refine loop; no defect-level checks | defect detection, budget |
| Editor (Edit/Cut) | 3–4 | medium | strong timeline features; 24 fps fixed | frame-rate model, interchange |
| Audio / voice | 4 (voice stack) / 3 (policy) | medium | strong engines; no policy/loudness | policy + loudness + single path |
| Color / FX | 3–4 | medium | grades share preview renderer; export gaps | export parity |
| Render / export | 3 | medium | export throws on some effects | parity tests |
| Interchange | 2–3 | medium | FCPXML/OTIO limited; no EDL/AAF/SRT | broaden, verify in Resolve/Premiere |
| Media / asset management | 2–3 | medium | no relink/dedupe/cleanup; thin provenance | relink, provenance, safe cleanup |
| UI/UX shell | 3 | medium | English-only, no palette, no virtualization | palette, i18n, virtualization |
| Electron security | 3–4 | medium | good guards; plaintext keys, trusting IPC paths | safeStorage, allow-lists |
| Release engineering | 2–3 | high | CI off, public-release check failing, audit open | enforced gates |
| Overall product | **3–4** | medium | broad and genuinely functional by source/tests; unproven live | Release 1–3 |

Original-baseline and "current upstream" levels were not independently rated; see `data/upstream_comparison.json` for what changed since the fork.
