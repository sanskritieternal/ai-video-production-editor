# Character details that never reach the prompts (APP-205)

Priority: Useful, but it needs your decisions first (each field changes what the models draw).
Size: Small to medium, in two releases.
Status: Built and completed in 3.2.154 (APP-205): a per-character switch, off by default, puts rules, gestures, personality and design notes into the prompts in full (`src/services/characterPromptNotes.ts`); prompt text read live in the packaged build, one picture check with VEO Studio, no clip made with the gestures. Written 2026-12-01 from the source of `main` at 3.2.148 and the reference-file report ([D-character-sheet.md](../qa-reports/reference-coverage/D-character-sheet.md)).
Related: [31 Character sheet framework](31-character-sheet-framework.md) (built: expressions, poses, relationships, locks, signature, history), tracker APP-120, APP-149, APP-205.

## What exists
A character (`ReferenceItem`, `src/types.ts`) stores: personality notes, gesture notes, do and don't rules, backstory, goals, arc, design notes, speech style, voice notes, locks, a recognition signature, relationships, and more. The Character panel and the script generator's bible fill them.

Where they are used today (searched in source):
- **The picture of the character** (`composeReferencePrompt`, `ProjectHubWorkspace.tsx` about line 1683) takes: the written prompt, the base age, the recognition signature, the people rule, background, perspective, the locks and the consistency notes. Nothing else.
- **Voice text** reaches the narration prompt (`videoNarrationPrompt.ts`: voice notes, voice type).
- **Personality notes and backstory** are read only by `isLikelyChildReference` (to guess whether the character is a child) and are sent to the generator checker and the agent tools.
- **Gesture notes, do and don't rules, goals, arc and design notes** are stored, edited, exported and checked, but are not put into any picture or video prompt.

So a user can write "never smiles", "touches her ring when lying" or "stands with arms folded" and nothing in the pictures or clips follows it.

## Proposal
Keep it small and visible: each field gets one place where it is used, and the user can see the line before it is sent.
1. **Do and don't rules** become "Do not" lines in the picture prompt of the character (and in the shot prompt when the character is in frame): the rules the user wrote, shortened to the first 160 characters, as one line "Rules for <name>: ...".
2. **Gesture notes** go into the motion prompt of a shot where the character is in frame ("<name>: <gesture notes>"), not into stills.
3. **Personality notes** go into the motion prompt as one short performance line ("<name> plays it: <first 120 characters>"), not into stills.
4. **Backstory, goals and arc** stay out of picture and video prompts (they are story, not what the camera sees). They are given to the shot writer (the Director and the motion-prompt writer) as background, so the shots agree with the story. Whether the writers already see these fields was not checked; the first step is to read their prompts.
5. **A per-character switch** "Use these notes when drawing and filming" (default on for do and don't rules and gestures, so old projects behave the same until the user turns it on; see question 1). A shared helper (`characterPromptNotes`) builds the lines, with a test, so every place that makes a prompt uses the same text.
6. **Design notes** (shape language, materials, palette): treated like the consistency notes, appended to the reference picture prompt of the character.

## Files
`src/services/characterPromptNotes.ts` (new, pure, tested), `ProjectHubWorkspace.tsx` (`composeReferencePrompt`, the shot prompt and motion prompt builders), `src/services/videoNarrationPrompt.ts` only if the voice line changes (it should not), the Character panel (the switch), the project package (the switch is a normal field).

## Questions for you
1. **Default:** should old and new projects start with these notes switched on (changes what existing characters look like on the next render) or off until you switch them on (recommended: off, one switch per character, then nothing changes by surprise)?
2. **Which fields:** do all four go in (do and don't, gestures, personality, design notes), or only some? My recommendation: do and don't rules, gestures and design notes first; personality only as a short performance line; backstory, goals and arc stay story-only.
3. **Length:** are 160 and 120 characters per field fine, or should the full text go in (longer prompts are less reliable)?
4. **Skills and abilities** (33 items in the framework, never planned): add as an optional notes field, or leave out (recommended: leave out until a feature needs them)?

## How it would be checked
Unit tests for the helper (empty fields add nothing; trimmed length; the switch). In the packaged build, in an isolated editor: write rules and gestures on a character, switch on, and read the prompt text that would be sent (no image or video needs to be generated); a real render with a video model would spend credits and is a separate check for you to approve.

## Not part of this plan
The 20-step workflow, the five-layer model, minimum-versus-production tiers and a completeness meter from the framework (process ideas, not features); lifecycle and production metadata (17 items); seed, LoRA and reference weights.

## Decisions (your answers, 2026-12-01)
1. The per-character switch starts off until switched on.
2. Fields: do and don't rules, gestures and design notes first; personality only as one short performance line; backstory, goals and arc stay story-only.
3. Length: the full text goes in (not trimmed), with no warning for long notes. Note: this overrides the 160 and 120 character limits above.
4. Skills and abilities field: leave out.
Build order: last of the three (after plans 43 and 45).
