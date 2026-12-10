# Plan 68: upstream Sound, compare report (not built)

Status: report only, 2026-12-10. Nothing was merged or kept; the trial copy was removed. Tracker: APP-575.
Upstream commits: `da24596b`, `cee20d56`, `f6a65ddc`, `6c8645c8`.

## What upstream has, and what we already have

| Part | Upstream | Our app |
|---|---|---|
| SAM Audio: split a mix by a text description | `da24596b` | **Yes** (Sound > Generate > Stems, and MCP) |
| Mirelo SFX: sound effects made from a video | `da24596b` | **Yes** (Sound > Generate > SFX, and MCP) |
| Home-folder path removed from a test | `cee20d56` | Not needed unless we take that test |
| **Dialog Pro**: one insert that cleans up speech (low cut, noise reduction, de-reverb, EQ, leveler, de-esser, compressor, pause expander, dry/wet), with presets such as Natural, Cinema, Broadcast, Podcast, Rescue, Telephone | `f6a65ddc` | **No**. Our inserts are EQ, compressor, gate, limiter and delay |
| Plug-in delay compensation in the mix engine, noise learning pass and true-peak limiter in the bounce | `f6a65ddc` | No |
| Loudness target on the video export | `f6a65ddc` | **Yes, our own**: the export settings have a LUFS target with a -1 dBTP ceiling |
| Mixdown finds a clip by its project file, not only its address | `6c8645c8` | **No**: our mixdown looks only at the address |

## A possible bug on our side

`electron/sound/mixdown.js` finds each clip's sound by `item.url` only. A project opened from disk gets a file address, so that works. Audio added during the session can carry a temporary `blob:` address, which the mixdown skips, so that clip would be **silent in the mix** with a warning. The video export already looks at the project path and the source file too. This was read in the code, **not reproduced**.

## What conflicts

Commits were applied one after another on today's `main`.

| Commit | Conflicts | Note |
|---|---|---|
| `da24596b` | 47 places in 7 files | We built the same features ourselves: **skip it** |
| `cee20d56` | 0 | Only changes that test |
| `f6a65ddc` Dialog Pro | 3 places in `commands.ts` and `InsertEditor.tsx` | Small: the engine is new files. 1,650 lines |
| `6c8645c8` mixdown fix | 2 places | Small, with a test |

Dialog Pro's screen text and presets are **German** and need translating.

## Effect of each choice

- **Mixdown fix**: closes the silent-clip case. About 30 lines. Take it in any case.
- **Dialog Pro**: noticeably better dialogue on your own machine, free, no provider. Needs listening on real recordings to judge; tests can prove it processes, not that it sounds good. Its latency compensation changes the mix engine, so playback timing must be checked.
- **Its export normalise switch**: we already have a loudness target in the export settings. Two switches for the same thing would confuse; keep ours and do not add theirs to the export.
- **Nothing**: the mixdown case stays; no dialogue cleanup beyond our five inserts and the online mastering.

## How to resolve (proposed)

1. The mixdown fix first, as its own commit, with its test.
2. Dialog Pro: take the engine, the insert, presets and the Studio panel; translate; keep our export loudness target.
3. Typecheck, tests, listen in the dev server and then the desktop app, update `PAGE_SOUND.md`.

## Open question for the owner

The mixdown fix only, or the fix and Dialog Pro?
