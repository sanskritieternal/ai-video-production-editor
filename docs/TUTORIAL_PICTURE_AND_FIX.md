<!-- guide: tutorials | title: Tutorial 2: Make a picture and fix a bad one | order: 2 | summary: Make a prop picture, see what went wrong, and fix it. Uses an image key. -->

# Tutorial 2: Make a picture and fix a bad one

You will make the picture of a prop from Tutorial 1, then fix it if the model drew things you did not ask for. This uses your image key; the app asks you to confirm.

## 1. Make the picture

1. Open **Concept** and find the prop card.
2. Choose **Generate**. The picture is built from the object description, the project's look, a plain background, and "Only this one object is in the picture".

## 2. Look at it

Check three things: only the object is there, the background is plain, and nothing unrelated was added (a person, a bird, made-up writing).

## 3. Fix it

Pick the smallest fix that works:

| What is wrong | What to do |
|---|---|
| Small detail off | Edit the prompt on the card and choose **Generate again**. |
| Something unwanted keeps coming back (a person, a bird) | Put it in **Leave out** on the prop (`a person, a bird`), then use the ⋯ menu and **Start over from the text**. **Generate again** hands the old picture to the model, so what was in it can come back; **Start over from the text** does not. The old picture stays as an earlier version. |
| The whole look is wrong | Change the look in **World**, then generate again. |

## 4. Check the prompt

If the same thing keeps appearing, read the prompt for words that cause it: a place, a person ("held", "worn by"), a word about text. Remove it. The **Writing a package** pages explain why.

## What you should see

A single object on a plain background, in the project's look, with an earlier version kept if you started over.
