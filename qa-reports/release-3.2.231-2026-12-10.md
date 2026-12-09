# Release 3.2.231 - packaged build check (2026-12-10)

Built from commit `1226f2cd` (main after PR 425; no separate release commit: the version and changelog were already in the merge), tag `v3.2.231` (pushed after the check below).
Package: `F:/ai-video-build-220/release/win-unpacked` (unpacked, unsigned, no installer). The QA copy was not touched by the build; after the check it was updated to 3.2.231 on the owner's word (480 files equal by sha256, ProductVersion 3.2.231.0, not started afterwards).

## What is in it (plan 56, the off-screen narrator route)
- Filming, Narrator: **Clip sound under the narration** (Ambience only by default, Silent, Leave as it is), a rule that applies only where no Sound policy is set (APP-554). A new "Ambience only (may still contain some music)" Sound policy; Silent also switches off Veo's own sound on Replicate.
- Filming, Narrator: a before-filming sentence on how the narrated lines fit the project's clip length, the lines that need attention with "Edit the line", and "Use N s clips" (APP-555).
- Filming, Narrator, Assemble rough cut: a music bed from the Media Bin that dips under each narration line (APP-556).
- Filming, Narrator: a suggested free Edge voice for the film's language and the narrator's type (APP-557).

## Checked
| Check | Result |
|---|---|
| Typecheck and the full suite on the merged tree (identical to the built commit) | 4,896 tests: 4,892 pass, 0 fail, 4 skipped |
| `npm run build && npx electron-builder --dir` (own build worktree with a real `node_modules`) | EXIT=0 |
| Files in `win-unpacked` | 480 |
| `app.asar` sha256 | `5bcd023e5db4c1585b26a4cc3000bb4a29b241d608d38e759880841f0b62795d` |
| Version and the new strings in the asar | `"version": "3.2.231"`; "Clip sound under the narration", "Add music and lower it under the narration", "Suggested for this film", "Ambience only (may still contain some music)", "narrated lines" found |
| exe ProductVersion | 3.2.231.0 |
| Packaged app on a robocopy scratch copy with its own profile (debug port), a Hindi film of 3 narrated lines, narrator of type man, Recorded voiceover, a model with free clip lengths, the real desktop bridge | no page errors; see below |

In the packaged app:
- **Clip sound**: the choice shows with Ambience only selected; the film-level Sound policy list has the new "Ambience only (may still contain some music)" entry.
- **Voice suggestion**: from the real Edge voice list, the film started with "Edge · Madhur (Hindi, man)" and said so.
- **Real recording**: the confirm dialog read "3 lines will be recorded with Edge · Madhur (the narrator voice)" (free, no credits line); all 3 lines were recorded with the real Edge voice.
- **Long-line check**: before recording (planned lengths) "3 narrated lines: 2 fit the 4 s clip, 1 is too long (shot 1, about 9 s)" with "Use 10 s clips"; after recording it used the real lengths: "1 fit the 4 s clip, 2 would be slowed (shots 1, 2)" with "Use 7 s clips".
- **Rough cut with music**: with a stand-in music file ticked, the narration landed at 0 to 5.9 s, 6.3 to 11.0 s and 11.4 to 14.9 s (the recorded lengths) and the music bed was placed as 3 pieces at level 0.5 with the dips in their volume points (starting at 0.075, and coming back up after the last line); the notice read "a music bed that dips under the narration".

## Not checked
- Any real video clip: whether Veo, Kling, Seedance or LTX leave music out under Ambience only, and that Silent gives a clip with no sound (owner row O-71). The requests sent to Veo for each choice were seen only in the dev server, with a stand-in provider.
- How the music dips sound (nobody listened), and how the Timeline draws the dips (the keyframes are in the placed clips).
- Silent for models with no sound switch (APP-558) and the Python Script Generator's own policy list (L-29): left open on purpose.
- No installer, macOS or Linux build. CI on the `main` push for this merge was still running when the package was built; the tracker check had passed.
