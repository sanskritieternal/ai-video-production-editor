# Real-file checks: Hindi speech, a talk with known speakers, scanned books (2026-12-09)

Tracker rows: APP-137, APP-139, APP-141 (notes added); new Issues APP-542 and APP-543.

**How:** the QA copy (3.2.227) started with its own profile (`STUDIO_USER_DATA_DIR`, `STUDIO_PACKAGED_TEST=1`, own `STUDIO_CONNECT_FILE`, TEMP on F:), driven through its DevTools port. The profile's `local-voice.json` pointed at the existing models folder on D: so nothing was installed or downloaded by the app. Files were downloaded with the owner's yes (below) into a scratch folder, which was deleted afterwards.

## Files used (all downloaded 2026-12-09 with the owner's yes)
| File | Source | Licence | Size |
|---|---|---|---|
| FLEURS Hindi test set (`test.tar.gz`, `test.tsv`) | huggingface.co/datasets/google/fleurs | CC-BY 4.0 | 249 MB + 0.5 MB |
| LibriSpeech test-clean (`test-clean.tar.gz`) | openslr.org/12 | CC-BY 4.0 | 347 MB |
| A history of Hatfield, Massachusetts (`ahistoryhatfiel00wellgoog.pdf`, image-only scan, and `_text.pdf` with the archive's text layer) | archive.org | public domain (published 1910) | 13 MB and 33 MB |
| Workmen's co-operative societies, a Board of Trade report (`workmenscoopera00tradgoog.pdf`, image-only scan) | archive.org | public domain | 12 MB |

## 1. Real Hindi speech, offline Whisper (APP-139)
8 real sentences (6.7 to 13.9 s, women and men) from FLEURS, language `hi`, against the reference text (word and letter error, punctuation ignored):

| Model | Clips | Read well | Failed | Mean word error | Mean letter error |
|---|---|---|---|---|---|
| small | 8 | 6 (word error 0.43 to 0.53, letter error 0.22 to 0.29) | 2 (one repeated "अगर" to the limit, one 1.26) | 0.99 (0.49 without the two failures) | 0.61 (0.26 without) |
| turbo | 3 | 1 (word error 0.17) | 2 (a repeated word, a repeated letter) | 1.57 | 0.84 |

- Work time: small 15 to 52 s for 7 to 14 s of speech (the loops take the longest); turbo 45 to 69 s.
- Small is usable but rough on real Hindi (about one letter in four wrong on the good clips; the model note says one in six, measured on synthetic voices). It fails outright on about one clip in four. Turbo is not usable.
- Not measured: word times (this build gives none for Whisper), the app's own two-pass check for a repeated sentence on real speech.

## 2. A talk with known speakers (APP-137)
Built from LibriSpeech test-clean: 4 real speakers (ids 1089, 1188, 121, 1284), 3 turns each, 0.5 s apart, 100.8 s, ground truth from the clip lengths.

| Test | Result |
|---|---|
| Default threshold, count not given | found 3 of 4 speakers; 68 percent of speech time on the right person; one speaker's turns were split over 2 labels while two others were merged; 50 s of work |
| Count 3 (too few) | same answer, 46 s |
| **Count 4 and count 6** | **the worker did not answer in 120 s and was stopped** (APP-542) |
| A locked reference per character: fingerprint of one separate line per speaker against 12 other lines | the best match was the right character for **11 of 12** lines |
| Fingerprint similarity | same speaker: min 0.60, mean 0.82, max 0.98 (24 pairs); different speakers: min 0.25, mean 0.55, max 0.89 (96 pairs) |

With the app's own limits (same at 0.9 or more, different under 0.8) most true matches would read as "check" and a few different pairs reach 0.89, so the reference works for picking the closest of a small cast but not as a strict yes or no.

## 3. Real scanned books (APP-141)
- **Text-layer PDF (Hatfield `_text.pdf`, pages 60 to 110):** 20,280 words, hyphenated line ends joined, running heads dropped. A few page numbers stay as their own lines (for example 55, 67, 79). The archive's text layer holds some paragraphs twice (also seen with `pdftotext`), so the import repeats them: not an import fault. No footnote block was found on those pages, so footnotes were not tested.
- **Image-only scan (Hatfield page 70, 200 dpi, English OCR):** read in 12 s, mean confidence 95; its letters differ from the archive's own text layer by 1.4 percent (the archive's OCR is not ground truth).
- **Table page (Workmen's co-operative societies, page 120, 200 dpi):** 8.8 s, confidence 79, 160 lines; the cells come out as separate lines in no useful order and the column bars as stray symbols. Tables are not kept (known limit, now seen on a real page).
- Not done: Hindi or Gujarati scans, two-column pages, footnotes on a scan, the full import of an image-only PDF through the import dialog (the OCR bridge was called directly).

## Not checked
The app's own import, transcription and speaker boxes were not clicked; the bridges were called directly. No installer, macOS or Linux.

## Left over (not mine to delete)
`D:\ai-video-voice-models\.install-work\item-0-sherpa-onnx-whisper-small.tar.bz2` (293 MB, an unfinished download from the 2026-12-07 test, see APP-482). The install does not need it.
