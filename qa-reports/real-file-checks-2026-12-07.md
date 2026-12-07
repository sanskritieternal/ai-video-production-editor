# Real-file checks of the offline speaker, Gujarati and OCR tools (2026-12-07)

Tracker rows: APP-137, APP-139, APP-141 (notes), new Issues APP-480, APP-481, APP-482.

**How:** the installed 3.2.217 QA copy, started with its own profile (`STUDIO_USER_DATA_DIR`, `STUDIO_CONNECT_FILE`, `STUDIO_PACKAGED_TEST=1`, TEMP on F:), driven through its DevTools port; the owner's own connection file was not touched (checked). Sound was sent to the app's own engines (`localSpeaker.diarize`, `localWhisper.transcribe`, `localOcr.recognize`) as 16 kHz mono float samples. The packs were already installed (the engines read `D:\ai-video-voice-models`, see APP-482). Scripts: `F:\ai-video-build-temp\vf\realcheck.mjs`, `score.mjs`. Samples (outside git): a LibriVox group reading (public domain), 10 Gujarati sentences from an OpenSLR 78 mirror (CC BY-SA 4.0), a 1905 book PDF from archive.org.

## 1. Speaker tools (APP-137)

| Test | Result |
|---|---|
| LibriVox "Adventure of the Dying Detective", first 180 s, default threshold 0.5 | 6 speakers; label 0 holds 104 s of 161 s of speech; 61 s of work |
| same, threshold 0.25 | 12 speakers; 51 s of work |
| same chapter, 600 to 780 s | 3 speakers (label 0: 129 s, label 1: 41 s); 55 s of work |
| 85.6 s of one Gujarati woman (10 sentences, 0.5 s gaps) then 180 s of LibriVox | 7 speakers at 0.5, 18 at 0.25 |

- Ground truth for the LibriVox chapter is **not known** (the page lists about 30 readers for the whole collection, not for this chapter), so the speaker count there cannot be marked right or wrong.
- Where the truth is known (the Gujarati part is one person): at the default threshold she became 5 labels (main label 46 percent of her talk time), at 0.25 nine labels. None of her labels was shared with the English part, so different voices are told apart. This is APP-481.
- Speed: about a third of real time on this PC.
- Not tried: a locked reference per character (APP-137 follow-up) with real voices.

## 2. Offline Whisper small on Gujarati (APP-139)

10 sentences (6 to 12 s each, 85 s in all), language `gu`, model `small`. Word and letter error against the reference text of the dataset (Indic vowel signs kept):

| Sentence | Word error | Letter error | Work |
|---|---|---|---|
| 01 | 1.13 | 0.89 | 22.8 s |
| 02 | 1.00 | 1.00 | 66.7 s |
| 03 | 1.40 | 1.79 | 54.5 s |
| 04 | 6.17 | 1.72 | 80.5 s |
| 05 | 1.00 | 1.22 | 65.2 s |
| 06 | 1.00 | 1.00 | 28.3 s |
| 07 | 1.00 | 1.55 | 30.9 s |
| 08 | 1.00 | 1.23 | 60.3 s |
| 09 | 1.00 | 0.93 | 16.2 s |
| 10 | 1.21 | 0.91 | 15.4 s |
| **mean** | **1.59** | **1.22** | |

Sentence 1 came out in Devanagari letters ("अर वल नगर म ..."); 9 of 10 were one token repeated until the limit ("ॐ ॐ ॐ ...", a Tibetan sign). Nothing is usable. The model note in the app says Gujarati "comes out in Devanagari letters" and does not warn about this. Work took 15 to 80 s for 6 to 12 s of sound because the loop runs to the limit. This is APP-480. Real Hindi speech was not tried.

## 3. Offline OCR of a real scanned page (APP-141)

Page 52 of the 1905 book (English with two Sanskrit lines in Devanagari), rendered at 200 dpi with poppler (the PDF's own text layer is the archive's noisy machine text, so it is not used as the truth). Ground truth: the English text of the page copied by hand from the picture. Letter error counts English only (Devanagari characters are dropped from the OCR text before scoring):

| Languages | Letter error | Word error | Mean confidence | Time |
|---|---|---|---|---|
| eng | 13.1 percent | 17.0 percent | 84 | 5.6 s |
| eng+hin | 4.4 percent | 5.7 percent | 88 | 6.6 s |
| eng+hin+guj | 3.2 percent | 5.1 percent | 89 | 9.1 s |

With English only, the Sanskrit lines turn into Latin junk lines that spoil the page; with Hindi on they are read mostly right (a few letters wrong). Not tried: two columns, footnote pages, tables, a degraded scan.

## What was not checked
Real Hindi speech; a locked reference per character; two-column and footnote scans; the full suite (nothing in the app changed).

## What went wrong in the test itself
The test editor shares the owner's voice-models folder (`D:\ai-video-voice-models`): the first run started an install there, which reinstalled the speaker and OCR packs (same files, checked by the installer) and left an unfinished 293 MB Whisper small download in `D:\ai-video-voice-models\.install-work` when it was stopped. The owner's packs (including Whisper small from 2026-11-27) were not removed. The leftover folder was not deleted by this check (APP-482).
