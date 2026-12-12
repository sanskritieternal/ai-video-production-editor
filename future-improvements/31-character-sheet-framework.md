# Character sheet: more expressions, a pose sheet, relationships, lock states (from the Character Sheet Master Framework)

Priority: Useful
Size: Small (expressions) to medium (pose sheet, relationships, lock states, change history).
Status: Built and completed in 3.2.125 and 3.2.127 (APP-120 expressions, 32 in all; APP-149 pose sheet, relationships, lock states with recognition signature, change history). The framework's skills and abilities field was left out on purpose (plan 44, decision 4). Written 2026-11-27 from `F:\AI video improvement\AI_CHARACTER_SHEET_MASTER_FRAMEWORK.md` (30 sections).
Related: [27 Generate buttons for the character sheet](27-character-sheet-generate-buttons.md) (built), [14 Voice from clips](14-voice-from-clips-character-voices.md).

## What we have (source read 2026-11-27)
`ReferenceItem` (`src/types.ts`): description, prompt, consistency locks and notes, personality, voice (notes, type, speech style, profile), gesture notes, do and don't rules, backstory, goals, arc, design notes, turnaround, expression set, material swatches, scale reference, outfits, base age and age variants, picture versions. Eight expressions (`EXPRESSION_CHOICES` in `characterSheetPrompts.ts`). The Gemini continuity review already plays the part of the framework's continuity checklist.

## Idea, in the order I would build it
1. **More expressions.** The framework lists 16 core (Neutral, Happy, Sad, Angry, Fearful, Surprised, Confused, Disgusted, Excited, Curious, Calm, Worried, Embarrassed, Proud, Frustrated, Loving) and 14 advanced (Sarcastic, Mischievous, Suspicious, Exhausted, Determined, Devotional, Peaceful, Compassionate, Nostalgic, Shocked, Guilty, Relieved, Awe, Melancholy). Offer them as two chip rows; the prompt builder already takes any word.
2. **Pose sheet** on the Look tab: neutral standing, sitting, walking, running, resting, thinking, listening, speaking, greeting, praying, dancing; one generate button like the turnaround, made from the base picture.
3. **Relationships.** A small list per character (who, kind, short note), used when writing shot prompts for two characters.
4. **Lock states.** Today the consistency locks are one list; the framework gives each lock a state: Locked, Flexible, Scene-dependent, Not applicable.
5. **Recognition signature.** One short field (what makes the character recognisable at a glance), put first in the identity block of every prompt.
6. **Change history** (what changed, why, from which scene) next to Versions.
7. **Skills and abilities, environment and habitat** as optional notes; skip the rest of the framework's 200-odd fields. Its own advice is not to build one giant form.

## Steps
Do 1 first (a list and a test); then 2 and 3 as separate small releases; 4 to 6 after a design talk, because they change how locks are saved.

## Done when
- Each step is checked on a real character in the app with an old project opened unchanged.

## Open questions
- Which fields does the generator's bible write, so the importer can fill the new ones (relationships, signature)?
