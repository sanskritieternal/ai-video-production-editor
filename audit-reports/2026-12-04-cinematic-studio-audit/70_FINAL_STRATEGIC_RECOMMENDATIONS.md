# 70 — Final strategic recommendations

1. **Approve Release 1 first.** It is small relative to its risk reduction: error boundaries, schema versioning + backups, name→id references, key storage, IPC allow-lists, CI gate. Nothing else is safe to build on until a crash, a rename or an upstream key cannot corrupt a project.
2. **Treat shot/scene identity and staleness as the keystone.** Selective regeneration, continuity review, the previs port, agent actions and any cost control all need "what changed, and what depends on it". Today a shot is an integer and nothing is marked stale.
3. **Close the cost-safety holes before scaling automation.** Spend cap, persisted job ids, idempotency, a human-approved paid gate. Large-scale work (Release 7) before this multiplies duplicate-billing risk (D-012/D-028/D-029).
4. **Make knowledge executable, not larger.** The libraries are rich; the weakness is that choices stay prompt text or live in one UI path. A thin typed registry + one Director code path + typed shot fields reaching requests delivers more than new libraries. No vector DB.
5. **Adopt upstream selectively, after Release 1a:** UP-021/022/024 first; previs ideas and edit-render features next; provider rows via our registry; never accept upstream's default flips or its `main.js`.
6. **Measure before promising scale.** Build the synthetic 100–5,000-shot benchmark and record real numbers; today evidence ends at 75–90 shots.
7. **Verify live what was only read.** Highest-value live checks: A-001 crash overlay, A-002 rename, B-012/APP-193, D-004 routing, export parity (E-001/E-002), one FCPXML import into Resolve, a 20-shot Filming run with a real cap. Then re-score the maturity table.
8. **Fix the process facts you already track:** tracker row APP-193 vs B-012; failing public-release check; CI off.
9. **Resolve licensing/branding questions with the owner:** the product ships under a name `TRADEMARK.md` reserves (F-039); Depth Anything V2 weights licence unverified; keep NOTICE third-party sections intact. (Obligations only — not legal advice.)
10. **Do not** rebuild working systems, split into per-genre modules, copy competitor features wholesale, or convert to SaaS.

**Decision needed from you:** approve/reorder the roadmap; say whether the audit package should be committed (it is untracked and local); say whether I may run the live checks in item 7 (needs the app running and, for the Filming/export checks, an explicit spend limit).
