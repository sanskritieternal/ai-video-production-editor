# Deeper Tone chips on the World page

Priority: Useful
Size: Small (data and the shared chip component; no saved-format change).
Related: [15 Deeper Genre chips](15-deeper-world-genre-chips.md) (shares the same chip component, so build the component change once).

## What was seen
On World > Universe the Tone field is a text box with 20 suggestion chips above it. It works the same way as Genre: clicking a chip adds it to the text as a comma-separated list, clicking it again removes it, any custom text can be typed, and there is no limit on how many you add.

Checked 2026-11-24:
- 20 chips, all single mood words: Melancholic, Epic, Dangerous, Hopeful, Playful, Grim, Mysterious, Romantic, Satirical, Tense, Dreamlike, Brutal, Warm, Cold and clinical, Elegiac, Wry, Calm and grounded, Curious, Reverent, Matter-of-fact.
- Only the first 8 show until "+12 more" is pressed (Tone uses the default limit of 8; Genre shows everything).
- The value is a plain string (`world.tone`) and reaches prompts through the world summary line, which joins genre, tone and era (`worldbuildingPresets.ts` around line 747).

The weak point is depth: one flat list that mixes feeling, pace, look and voice, with no blends or opposites.

Where it lives:
- List: `WORLD_TONE_SUGGESTIONS` in `src/data/worldbuildingPresets.ts`.
- Chips: `Chips` in `src/components/ProjectWorldbuildingPanel.tsx`; tone is used at about lines 672 to 673.

## Idea
1. **Grouped tone chips**, about 12 to 15 per group (60 to 75 in all):
   - Emotional feeling: melancholic, hopeful, bittersweet, haunted, tender, wistful, bleak, uplifting.
   - Intensity and pace: tense, relentless, slow-burn, restrained, frantic, meditative.
   - Visual mood: gritty, glossy, washed-out, high-contrast, painterly, neon-lit, sun-bleached.
   - Narrative voice: wry, deadpan, reverent, matter-of-fact, intimate, detached, confessional.
   - Humour and edge: satirical, dark comedy, absurd, playful, cynical, irreverent.
   The 20 current names move into the right group and keep working. A "Popular" tab keeps the old quick list.
2. **Blends by typing** stay possible ("hopeful but bleak"); the chips only suggest.
3. **Search box** and **selected chips first with a count**, the same as genre.
4. **Same show-more behaviour** as genre, so the rows match.
5. **Prompts.** The summary line already includes tone. Check that a long tone (several chips) is shortened sensibly in prompts and is not cut mid-word.

6. **Your own chips.** Same as genre (plan 15, item 6): an "Add" button and Enter key turn typed text into a chip, kept in a "My tones" tab at the front, renamable and deletable, saved app-wide, with duplicates of built-in chips ignored. A blend such as "hopeful but bleak" can be saved as one chip. Build it once for both rows, with a separate saved list for each.

## Proposed list

**61 tones in 5 groups** (20 exist today, marked *; 41 are new).

| Group | Count | Chips |
|---|---|---|
| Emotional feeling | 14 | Melancholic*, Hopeful*, Bittersweet, Haunted, Tender, Wistful, Bleak, Uplifting, Nostalgic, Romantic*, Warm*, Elegiac*, Lonely, Triumphant |
| Intensity and pace | 12 | Tense*, Relentless, Slow-burn, Restrained, Frantic, Meditative, Dangerous*, Brutal*, Epic*, Calm and grounded*, Urgent, Suspenseful |
| Visual mood | 13 | Gritty, Glossy, Washed-out, High-contrast, Painterly, Neon-lit, Sun-bleached, Dreamlike*, Cold and clinical*, Shadowy, Hazy, Muted, Lush |
| Narrative voice | 12 | Wry*, Deadpan, Reverent*, Matter-of-fact*, Intimate, Detached, Confessional, Curious*, Mysterious*, Authoritative, Lyrical, Understated |
| Humour and edge | 10 | Satirical*, Dark comedy, Absurd, Playful*, Cynical, Irreverent, Grim*, Mischievous, Sardonic, Lighthearted |

The list is a first draft to be reviewed before building. Some current chips changed group to fit (for example Epic and Brutal sit under Intensity and pace).

## Steps
1. Write the grouped list as data, keeping the old flat export.
2. Use the grouped chip component from plan 15 for tone.
3. Check how a long tone string flows through the summary and prompt builders.
4. Tests: toggling across groups, case-insensitive match, empty and old projects, a long selection.
5. Check in the live app in Light and Dark and at the compact width.

## Done when
- Tone can be picked from the 61 grouped chips above plus free typing.
- It matches Genre's look and show-more behaviour, saves, reloads and reaches the prompts.
- A typed tone can be added as a chip, appears under "My tones", survives closing and reopening the app, and can be renamed or deleted.
- Old projects open unchanged, and the existing tests plus the new ones pass.

## Open questions
- Exact group names and chips, agreed before it is built.
- Whether "Visual mood" belongs under Tone or under the Look tab of the World page, which may already cover it.

Status: built in 3.2.88 (grouped tone chips, search, My tones). "Visual mood" stays in Tone; the Look page is separate.
