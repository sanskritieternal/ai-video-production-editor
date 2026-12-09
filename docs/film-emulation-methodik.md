# Film Emulation v3.1 – Method and limits

As of 2026-12-05. Applies to the data-based core of the effect `buckswood-post-plugins.film-emulation` (stocks "Vision3 50D 5203 on 2383 (data)" and "Vision3 500T 5219 on 2383 (data)") and to the LUTs that `scripts/film-emulation-luts.mts` writes.

(This is an English translation of the upstream German document `film-emulation-methodik.md`. Section 4 differs on purpose: this app does not store the .cube files in git.)

**In short:** The emulation is calculated from the published Kodak data sheets, not from our own measurements of film strips. It models the chain negative → print → projection physically. In tone curve and colour it lies near established 2383 LUTs but does not match them exactly. Three quantities are calibrated assumptions and are named below.

## 1. Data

| Material | Source | File |
|---|---|---|
| KODAK VISION3 50D 5203 (negative, ECN-2) | Kodak data sheet H-1-5203 | `src/fx/effects/filmEmulation/spectral/data/kodak-5203.json` |
| KODAK VISION3 500T 5219 (negative, ECN-2) | Kodak data sheet H-1-5219 | `…/data/kodak-5219.json` |
| KODAK VISION Color Print Film 2383 (ECP-2D) | Kodak data sheet H-1-2383 (March 2022) | `…/data/kodak-2383.json` |

Three sets of curves are captured for each material: characteristic curves (density over log exposure, Status M for the negative, Status A for the print), the spectral sensitivity of the three layers, and the spectral dye densities (for the negative including Dmin/mask). For the negative the rms granularity is added.

**Digitising.** The curves were read from the bitmap charts in the PDFs by tracing pixels. Curve pieces that cross were assigned by hand.

| Quantity | Negatives | Print 2383 |
|---|---|---|
| Resolution of the source chart | 1.2–1.4 px/nm, 180–270 px per density unit | 0.6 px/nm, 64 px per density unit |
| Density | ±0.02 D | ±0.05 D |
| log exposure | ±0.02 | ±0.03 |
| Wavelength | ±3 nm | ±6 nm |

The print characteristic curves are a generalised logistic function fitted to the points read (rms error 0.011 D). For the 5203 the axis labels of the sensitivity curve in the PDF are shifted; only the relative shape of each layer is used.

**Not included:** Vision3 250D 5207 and print 2393. The data sheets were not available when the data was captured.

`scripts/film-emulation-data.mjs` creates `spectral/filmData.ts` from the JSON files; a test checks that the two match.

## 2. Simulation chain

Code: `src/fx/effects/filmEmulation/spectral/spectral.ts` (the chain) and `lut.ts` (LUT, colour spaces, .cube).

1. **Scene.** Linear Rec.709 RGB is read as reflectance in three spectral blocks and lit by a Planck radiator at the illuminant of the negative (5500 K for 5203, 3200 K for 5219).
2. **Negative.** The spectrum exposes the three layers through their sensitivity curves. The characteristic curve gives the density of each layer; dye amounts follow from that. 18 % grey sits on the normal exposure point marked in the data sheet.
3. **Interimage effect.** Neighbouring layers that are exposed more strongly inhibit development, which increases colour separation. Modelled as an amplification of the exposure differences between the layers.
4. **Masking couplers.** The side absorptions of the cyan dye below about 565 nm and of the magenta dye below about 485 nm are removed, as the orange mask does in the printing process.
5. **Print exposure.** The negative is printed onto 2383 at 3200 K. The printer lights are set iteratively so that 18 % grey hits the LAD target density (display signal 0.402).
6. **Print.** Exposure of the print layers through their sensitivity, characteristic curve and dye amounts. Negative and print use analytic dye curves: the neutral density scale is split into dye amounts per layer through the inverse densitometer matrix.
7. **Projection.** Spectral transmission of the print with the projection light, CIE 1931 integration, conversion to Rec.709 (gamma 2.4) or P3-D65 (gamma 2.6).
8. **Display normalisation.** Print black is set to 0 and the exposure 2.5 stops above grey (the white card) to 1. Colours outside the target colour space are guided softly into the space from 0.8 instead of being clipped hard.

The 3D LUT samples this chain. Its axes are the signal value of the neutral scale (−8 to +6 stops around grey); interpolation is tetrahedral so that grey tones stay exact.

## 3. Assumptions and calibrated quantities

These points do not come from the data sheets:

- **Interimage strength:** 0.35 (5203) and 0.5 (5219). Calibrated until the mean chroma of 18 test colours at three brightnesses, tone-neutral, lies at 0.93–1.0. Without the effect it would be 0.64–0.71.
- **Masking couplers:** full compensation of the side absorptions named above. Real masks compensate only approximately.
- **Balancing the print gradation:** The raw data gives a different gradation per channel (R 1.12 / G 0.93 / B 0.81 per Status M density). Unbalanced, the grey scale tilts strongly from cool shadows to warm highlights. The chain balances this by default; a remainder stays (see 5.).
- **Illuminants:** Planck radiators instead of real daylight, xenon or printer-light spectra.
- **Block reflectance** instead of measured object spectra. The model does not reproduce the metamerism of real surfaces.
- **White point of the output:** 2.5 stops above grey counts as display white.

## 4. LUTs

`node scripts/film-emulation-luts.mts` writes to `luts/film-emulation/` (65³, about 6.6 MB each). **This app does not keep these files in git** (together they are about 44 MB, and the running effect computes the same look itself); run the script when you need them, for example for DaVinci Resolve. The folder is ignored by git.

| File | Input | Output | Purpose |
|---|---|---|---|
| `Vision3_5219_2383_LogC3-AWG3_to_Rec709.cube` | ARRI LogC3 / AWG3 | Rec.709 2.4 | full chain, scene-referred |
| `Vision3_5203_2383_LogC3-AWG3_to_Rec709.cube` | ARRI LogC3 / AWG3 | Rec.709 2.4 | full chain, 50D |
| `Vision3_5219_2383_LogC3-AWG3_to_P3D65.cube` | ARRI LogC3 / AWG3 | P3-D65 2.6 | cinema output |
| `Vision3_5219_2383_Cineon-Rec709_to_Rec709.cube` | Cineon log, Rec.709 primaries | Rec.709 2.4 | full chain, Cineon input |
| `Vision3_5219_2383_Rec709.cube` | Rec.709 2.4 | Rec.709 2.4 | look on a finished picture, 35 % film tone curve |
| `IMAX_65mm_Natural_Rec709.cube` | Rec.709 2.4 | Rec.709 2.4 | default look: tones stay, only colour rendering, slightly warm |
| `IMAX_65mm_Natural_LogC3-AWG3_to_Rec709.cube` | ARRI LogC3 / AWG3 | Rec.709 2.4 | the same for log material |

The plugin holds the same chain as a 33³ texture in the shader. Exposure, printer lights and grain act before it; saturation, vibrance, bleach bypass and black and white act after it. The "Contrast" control blends between "keep tones" (1.0) and the full film tone curve (1.6).

The .cube files were not loaded in DaVinci Resolve; only the format (header, red-fastest order, value range) is checked, by a test.

## 5. Validation

**Mid grey.** In the full chain 18 % grey lands on signal 0.402 (LAD target); in the scene-referred LUTs, after display normalisation, on 0.43. In the Rec.709 looks with "keep tones", black, grey and white stay exactly where they are.

**Neutral scale, 5219 on 2383 (signal R G B):**

| Stops | −4 | −2 | −1 | 0 | +1 | +2 | +3 | +4 |
|---|---|---|---|---|---|---|---|---|
| R | 0.049 | 0.124 | 0.232 | 0.402 | 0.607 | 0.782 | 0.895 | 0.954 |
| G | 0.050 | 0.130 | 0.237 | 0.402 | 0.585 | 0.743 | 0.854 | 0.921 |
| B | 0.041 | 0.128 | 0.244 | 0.402 | 0.565 | 0.704 | 0.808 | 0.877 |

So the highlights run warm (R−B up to 0.08 at +2 to +4 stops). This is the remainder of the unequal print gradation. The plugin stocks and the IMAX LUTs neutralise the grey scale per channel; the scene-referred LUTs keep this character. System gamma around grey: 1.58 (5219) and 1.64 (5203).

**Colours, tone-neutral (signal in → out, 5219):** light skin 0.78/0.60/0.50 → 0.78/0.60/0.48; dark skin 0.45/0.32/0.26 → 0.45/0.32/0.25; sky 0.45/0.60/0.80 → 0.43/0.60/0.79; foliage 0.35/0.45/0.25 → 0.39/0.42/0.26. Skin stays practically where it is and becomes minimally warmer; green is muted and more yellowish.

**Neon.** Neon red 1.00/0.10/0.30 → 0.82/0.14/0.24, neon orange 1.00/0.60/0.10 → 0.97/0.55/0.13, neon pink 1.00/0.30/0.80 → 0.89/0.37/0.70. No channel clips; the colours become somewhat denser. Weak point: neon cyan 0.05/0.97/0.95 → 0.27/0.89/0.96 with the 5219 – the red channel rises clearly and cyan becomes paler than would be expected on real material.

**Start frames (2048×858, mean brightness 0–255 / saturation / R−B):**

| Picture | Original | IMAX 65mm – Natural | Vision3 500T/2383 (data) | Kodak 2383 (parametric) |
|---|---|---|---|---|
| MS002 Shot 4 | 46.1 / 95.8 / 20.3 | 46.3 / 103.4 / 22.6 | 38.5 / 116.3 / 21.0 | 43.9 / 103.7 / 21.5 |
| MS002 Shot 3 | 43.5 / 101.5 / 18.9 | 43.8 / 109.7 / 21.1 | 36.4 / 121.8 / 19.6 | 41.5 / 108.3 / 19.9 |

The default look keeps brightness (+0.2), raises saturation by about 8 % and is a touch warmer. The share of clipped pixels stays under 0.1 %.

**Comparison with reference LUTs.** Both references were only read and applied to the same pictures; nothing from them is in the plugin or the repository.

- *Juan Melara, Rec709_Kodak_2383_D65 (Cineon log → Rec.709), against the print stage alone:* Green lies within about 0.01 signal on the grey scale (shadows up to 0.015). Blue differs by up to 0.04, and red is steeper in the highlights by up to 0.08. Melara's shadows are bluish; ours are neutral to slightly greenish-warm.
- *The same comparison with the full chain* (negative + print, 400 random scene colours): mean difference 0.07 / 0.05 / 0.05 (R/G/B), 95 % value 0.18. The full chain is more saturated because Melara's LUT contains only the print stage.
- *Nico Fink, ArriLogC3AWG3_Kodak2383:* This LUT outputs LogC3/AWG3 again, not a display picture. For the comparison its result was converted back with the inverse of the input encoding. It lifts black to about 0.12 signal (the base density of the print, which our chain normalises to 0), lowers green in the mids by about 0.05 against red and blue, and desaturates clearly. Against our own Rec.709 LUT: mean difference 0.05 / 0.03 / 0.06, 95 % value 0.12. Because the display transform is missing, this is a comparison of character, not a measure of accuracy.

**Automatic tests.** `spectral.test.ts` (12 tests: data = JSON, colorimetry, grey at LAD, grey scale and gamma, neutralisation, identity in display mode, chroma/skin/green, neon, gamut compression, LUT against chain p99 < 0.012, print stage, .cube format) and `filmEmulation.test.ts`. WebGL shader against CPU reference: at most 0.1 % difference in the eight cases of the data core.

## 6. Limits

- Data sheet values describe typical emulsions. Batch, development, ageing and the actual print lab are not modelled.
- No comparison with measured film strips or a scanned test chart. The statement "lies near 2383" rests only on the data sheets and the comparison with two third-party LUTs.
- The warm highlights of the scene-referred LUTs are stronger than with Melara; whether this is closer to real 2383 is open without a measurement.
- Very saturated cyan and green lose more chroma than would be expected on film.
- The LogC3 and Cineon LUTs expect scene-referred material. On finished graded or AI pictures they darken strongly (in the test from brightness 46 to 24); the Rec.709 LUTs and the plugin are meant for those.
- Grain, halation and gate weave come from the parametric part of the effect, not from the data.
- The ported C++ core (OFX) does not know the data stocks yet.
