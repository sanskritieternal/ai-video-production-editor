# 10e - Library, Extras tab (builder, managed in the app, no markdown)

Decided 2026-11-27:
- A builder: you add sections (text, list, one question, a choice), set their limits and write the rules. Checks
  come from a fixed menu: length limits, counts, plus the built-in ones (times from the shot list, links only
  from bible sources, no facts that are not in the research). No code needed for a typical new extra.
- A finished extra is saved with the run and also attached to the imported project, shown on a new small
  "Publishing" tab of the project (the app has no YouTube metadata page today).
- Platform limits are edited by you, each with its source and a "checked on" date. After about 90 days the page
  and the check show a reminder.
- The YouTube extra (`Extras/YouTube_Metadata.md`) is imported once as the first extra, then the app owns it.

```
+--------------------------------------------------------------------------------------+
| Script Generator > Library > Extras                       [ + New extra ] [ Import ] |
+----------------------+---------------------------------------------------------------+
|  YouTube metadata    | YouTube metadata                [ Duplicate ] [ Delete ] [Save]|
|  (more later)        | Used when the brief has "extras: youtube"                     |
|                      |                                                               |
|                      | PLATFORM LIMITS       Checked on [ 2026-11-18 ]  ! 9 days old |
|                      |  Title        [ 100 ] characters   warn above [ 70 ]          |
|                      |  Description  [ 5000 ] (counted in bytes; Devanagari = 3 each)|
|                      |  Tags         [ 500 ] characters in total                     |
|                      |  Hashtags     [ 3 ] to [ 5 ] (YouTube ignores all over 60)    |
|                      |  Chapters     first at 00:00, at least [ 3 ], each >= [ 10 ] s|
|                      |  Source of each limit: [ YouTube Data API reference ] ...     |
|                      |                                                               |
|                      | SECTIONS (the form, in order)             [ + Add section ]   |
|                      |  1 Titles        3 options, pick one      rules [ edit ]      |
|                      |  2 Description   long text, ordered parts rules [ edit ]      |
|                      |  3 Tags          list                     rules [ edit ]      |
|                      |  4 Thumbnail     shot, references, text,  rules [ edit ]      |
|                      |                  image prompt                                 |
|                      |  5 Pinned comment  one question           rules [ edit ]      |
|                      |  6 Upload settings language, category,    rules [ edit ]      |
|                      |                  made for kids, AI disclosure                 |
|                      |                                                               |
|                      | CHECKS                                                        |
|                      |  Limits above ...................... automatic                |
|                      |  Chapter times match the shot list .. built in                |
|                      |  Links only from the bible's sources  built in                |
|                      |  No facts that are not in the research  built in              |
+----------------------+---------------------------------------------------------------+
```

Add-section dialog (the builder)

```
+--------------------------------------------------+
| Add section                                 [x]  |
|--------------------------------------------------|
| Name    [ Pinned comment                       ] |
| Kind    (o) Text   ( ) List   ( ) Several options|
|         ( ) A choice [yes/no]   ( ) Chapters     |
| Limit   [ 1 ] question   max characters [ 300 ]  |
| Rules   [ One question that invites viewers to ] |
|         [ answer from their own experience.    ] |
| Checks  [x] length   [x] no leftover <...>       |
|         [ ] times match shot list  [ ] links from bible sources
|                                [ Cancel ] [ Add ]|
+--------------------------------------------------+
```

On the project after import

```
+--------------------------------------------------------------------------------------+
| Project: Why kites fly on Makar Sankranti   [Story][Shots][Timeline][Publishing  NEW]|
+--------------------------------------------------------------------------------------+
| Publishing                                         From run 06  Check: 0 errors      |
|  YouTube metadata     made 2026-11-27     [ Open ] [ Copy all ] [ Redo in wizard ]   |
|  (other extras listed here as they are made)                                         |
| Timestamps describe the plan. If the edit runs differently: ! redo the chapters      |
+--------------------------------------------------------------------------------------+
```

Notes
- Rule kept from the generator: an extra never changes steps 1 to 5; if it shows a mistake there, you fix that
  step, re-check, then rebuild the extra. Extras run only after a clean check (0 errors).
- The wizard's step 6 (page 07) builds its form from these sections. Nothing is posted to YouTube.
- The "built in" checks need code in the app; adding a new kind of built-in check is an app change, a new
  extra made from the existing menu is not.
