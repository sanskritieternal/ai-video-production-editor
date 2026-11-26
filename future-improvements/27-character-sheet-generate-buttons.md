# Generate buttons for the character sheet's Look tab

Priority: Useful
Size: Medium. One shared generator and four small panels; the image calls already exist (the angles code does the same job).
Status: built (branch feat/character-sheet-generate). Turnarounds, expressions and the scale picture are made from the base picture like Angles; swatches are made from text alone so no face leaks in. The sheet uses the Angle model setting. Not yet tried against a real model or in the app window.
Related: [01 Shot card cue fields](01-shot-card-cue-fields.md) (same "fill a sheet from one picture" idea), [14 Voice from clips](14-voice-from-clips-character-voices.md) (also per-character).

## What was seen (code read 2026-11-26, nothing run)
Character sheet tabs: Bio, **Look**, Wardrobe, Angles, Versions (`ProjectHubWorkspace.tsx`).
- **Look tab** holds turnarounds (front, side, back), an expression set, material swatches and a scale reference. Each can only be **uploaded by hand**. There is no Generate button and no code that fills them (`turnaroundUrls`, `expressionSet`, `materialSwatches`, `scaleReferenceUrl` are only written by the upload handlers). So they are always empty until someone uploads.
- **Wardrobe** has "Generate Outfits", which refuses without a base picture; its message ("Generate a base character image before creating outfits.") shows at the top of the page and is easy to miss.
- **Angles** has a generate button, empty until pressed. **Versions** lists saved pictures and is empty until the character has one.
- Everything starts from the character's base picture (`imageUrl`). Without one, Wardrobe, Angles and Versions all stay empty.

## Idea
1. **Base-picture prompt first.** On every sheet tab with nothing to show and no base picture, say so in place: "Make the base picture first" with a button that goes to it.
2. **Generate turnaround.** One button makes front, side and back from the base picture, using the same edit-from-base call as Angles (3:4, one image each), so the three match. Each slot also gets its own "Again".
3. **Generate expression set.** A chip row of common expressions (neutral, happy, sad, angry, surprised, afraid, thinking, laughing) plus "Add your own"; the button makes the ticked ones from the base picture (face close-up crop).
4. **Generate material swatches.** The user lists materials (leather, linen, brass) or the button reads them from the outfit and description text; each swatch is a flat square close-up, no person.
5. **Scale reference.** Optional: a full-body picture next to a plain height marker or a 1.7 m door, built from the character's stated height. Manual upload stays.
6. **Keep upload.** Generated pictures sit in the same fields, so Upload, Clear and Full keep working, and old projects open unchanged.
7. **Cost shown first.** A line "makes 3 pictures" before each button, matching the cost box (plan 07).
8. **Consistency.** Reuse the character's consistency locks and the project's look and palette only, as the prop and character pictures do.

## Steps
1. Add `generateSheetPicture(character, kind, options)` beside `generateAnglesForCharacter`, with a prompt builder per kind (turnaround view, expression, swatch, scale). Tests for the prompts: no text, no other person, view named, locks included.
2. Add the buttons and the "no base picture" message to the Look tab, with a progress and failure state per slot.
3. Store results in the existing fields; nothing in the types changes.
4. Make the Wardrobe error show beside its button.
5. Check in the app with a character that has a base picture and one that does not, in Light and Dark.

## Done when
- A character with a base picture gets turnarounds and expressions in one click each, and swatches from a list.
- A character without one says why on each empty tab and offers the next step.
- Uploaded pictures and old projects are untouched; tests pass.

## Open questions
- Which model for sheet pictures: the angle model setting, or its own selector?
- Expression list: is the eight above enough, or a longer set?
- Should the scale reference be built in, or stay upload only?
