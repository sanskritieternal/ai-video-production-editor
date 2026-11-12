# VEO Studio API Engine capability audit

Status: **live documentation verified**, 12 November 2026.

## Decision

Use the existing VEO Studio local connection as the current provider for the image and video workflows its REST API actually exposes. Do not advertise or silently route speech-to-text, text-to-speech, voice cloning, music, or general audio generation through the API Engine unless a future VEO Studio version documents and exposes those endpoints.

This decision does not replace P1-19's Gemini-versus-ElevenLabs Scribe transcription gate. Those provider-specific live checks can be completed later when their keys are supplied.

## Live engine evidence

- Application/version: VEO Studio v1.6.0.
- Local API base: `http://127.0.0.1:51008/v1`.
- Health check during the audit: `{"status":"ok","engine":"running"}`.
- Engine reported two accounts ready and no queued work.
- Authentication: local API key in `X-API-Key`; the key remains local and is not copied into this report.
- Documentation inspected from the running engine at `http://127.0.0.1:51008/docs`.

## REST capabilities exposed now

| Family | Endpoints | Supported use |
| --- | --- | --- |
| Video | `POST /v1/video/text` | Text-to-video. |
| Video | `POST /v1/video/image` | First-frame image-to-video. |
| Video | `POST /v1/video/first-last` | First/last-frame video. |
| Video | `POST /v1/video/ingredients` | Video with 1–3 reference images. |
| Image | `POST /v1/image/text` | Text-to-image with Nano Banana Pro, Nano Banana 2.1, or Nano Banana Lite. |
| Image | `POST /v1/image/image` | Image-to-image with up to ten references. |
| Media | `POST /v1/uploads` | PNG/JPEG/WEBP image upload, maximum 10 MB. |
| Jobs | `GET /v1/jobs`, `GET /v1/jobs/{job_id}` | Recent jobs and polling. |
| Jobs | `DELETE /v1/jobs/{job_id}` | Cancellation. |
| Results | `GET /v1/files/{job_id}/{index}` | Result download/redirect. |
| Utilities | `GET /v1/status`, `/v1/models`, `/v1/health` | Runtime, catalog and liveness. |

Documented video constraints are 4, 6 or 8 seconds; 16:9 or 9:16; 720p or 1080p. Documented image ratios are 16:9, 9:16, 1:1, 4:3 and 3:4, with original, 2K or 4K output. The engine manages its video model automatically.

## Not exposed by the API Engine

VEO Studio's desktop sidebar visibly contains Music Studio, Text to Speech and Voice Cloning. The live API documentation does not expose REST endpoints for those features, nor for speech-to-text/transcription. They therefore cannot be used as API capabilities by this editor today.

Until the engine publishes those contracts, use VEO Studio only for image/video and keep provider-specific routes for transcription, voice and music. This prevents false availability, billing surprises and silent fallback.

## Existing editor coverage

The editor already includes authenticated VEO Studio adapters for text/reference image generation and text/first-frame video generation, safe polling, cancellation/recovery, approved-host downloads, validation, Activity identity, and project persistence. First/last-frame video and ingredients video are documented by VEO Studio but are separate future integration candidates; they should pass the same model integration gate before being advertised.

