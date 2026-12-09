# Real-file checks, second round: Hindi and Gujarati scans, a repeated Hindi sentence (2026-12-09)

Tracker rows: APP-139, APP-141 (notes added); new Issues APP-551, APP-552, APP-553.

**How:** the 3.2.230 QA copy started with its own profile (`STUDIO_USER_DATA_DIR`, `STUDIO_PACKAGED_TEST=1`, own `STUDIO_CONNECT_FILE`, TEMP on F:); `local-voice.json` in the profile pointed at the existing models folder on D:. Pages were read through its offline OCR bridge; Whisper was run with the worker code in plain Node. Files were downloaded with the owner's yes into a scratch folder that was deleted afterwards.

## Files used
| File | Source | Licence | Size |
|---|---|---|---|
| Gyanchakra Yane Gujarati Saiklopidiya (1912, a Gujarati encyclopedia, 417 pages, image-only scan) | archive.org `in.ernet.dli.2015.304881` | Digital Library of India scan, published 1912 | 13 MB |
| Babarnama (1910, Hindi prose, 460 pages, image-only scan) | archive.org `in.ernet.dli.2015.404532` | same, published 1910 | 32 MB |
| Ramcharit Manas, Sundar Kand (1932, Hindi verse with commentary, 154 pages, image-only scan) | archive.org `in.ernet.dli.2015.343716` | same, published 1932 | 4 MB |
| FLEURS Hindi test set (`test.tar.gz`, `test.tsv`) | huggingface.co/datasets/google/fleurs | CC-BY 4.0 | 249 MB + 0.5 MB |

## 1. Scans read with the offline OCR (APP-141)
Three pages from the middle of each book, 200 dpi, then the app's own `ocrLinesToPdfLines` and `importedFromPdfPages`. All three PDFs have no text layer.

**Languages.** The app reads every page with `eng+hin+guj`. Share of the letters in the expected script, with that default against the right single language:

| Book | Default: expected script / Latin / other Indic | Single language: expected script | Mean confidence default / single |
|---|---|---|---|
| Gujarati encyclopedia | 79.5 / 14.7 / 5.8 percent | 100 percent | 67 / 63 |
| Babarnama (Hindi) | 51.1 / 36.2 / 12.7 percent | 100 percent | 58 / 47 |
| Ramcharit Manas (Hindi) | 83.1 / 8.8 / 8.2 percent | 100 percent | 75 / 73 |

With the default, between one letter in six and one in three of a pure Hindi or Gujarati page is junk Latin or the wrong Indic script ("pagal ચીન્ ખાતે Basle"); with the one right language every letter is in the right script and the words read as words. The confidence is a poor sign: it is higher for the junk (APP-551).

**Two columns.** On a real Gujarati encyclopedia page with two columns, 34 of the 56 lines OCR returns span more than 70 percent of the page width: Tesseract read straight across, and the gutter is narrower than the 1.2 line heights at which the OCR worker cuts a line, so the app's text joins the two columns line by line (APP-552).

**Babarnama** is a lithographed handwriting. With Hindi only, a line reads "हुईं के छादुल झोटी सी जगह तलवार चलाने" for "हुई कि काबुल छोटी सी जगह तलवार चलाने की": readable, with letter mistakes; mean confidence 47.

**Not checked:** footnotes on a scan, tables (an earlier table page came out as scattered cells), the verse layout of Ramcharit Manas, a full import of an image-only PDF through the import dialog (the OCR bridge was called directly), a complete book.

## 2. A real Hindi sentence said twice (APP-139)
Real FLEURS clips with Whisper small, language `hi`: each clip joined to itself with 0.7 s between (the app's repeated-sentence check was run: `readStretch`).

| Clip | Words in one sentence | Words written | Result |
|---|---|---|---|
| 14585676 (6.7 s, man) | 15 | 15 | the sentence is written **once**; the check read the two halves separately (2 readings) and did not recover the second |
| 15964620 (12.2 s, man) | 25 | 25 | written once; the check did not start (1 reading) |
| 28159034 (9.9 s, man) | 23 | 13 | looped at the end, repeat not recovered |

The check only accepts a repeat when two separate readings of the phrase have at most one word in five different; real Hindi readings have a word error around 0.5, so two readings of the same sentence rarely agree that closely (APP-553). Word times, the other part of APP-139, cannot be measured: no file has true word times and this build gives none for Whisper.

## Left over
`D:\ai-video-voice-models\.install-work\item-0-sherpa-onnx-whisper-small.tar.bz2` (293 MB, from the 2026-12-07 test) is still there.
