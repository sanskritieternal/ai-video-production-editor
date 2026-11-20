# Gemini CLI as a subscription agent (item 10)

Built 2026-11-20 in the dev tree (not yet in a packaged build). Checked against `@google/gemini-cli` 0.70.0 installed in a scratch folder, with a placeholder API key.

## What it does

- **Assistant agent.** Gemini CLI appears next to Claude Code and Codex in the Assistant and in Settings → Local agents. The app starts the CLI itself with `gemini --acp` (ACP over stdio); there is no adapter package. On Windows the npm shim cannot be spawned, so the package's own entry script runs under Electron's node.
- **Text-only provider.** "Gemini CLI" is a fourth pipeline text provider (script analysis, Director, prompts, reviews). It runs the CLI headless in an empty temp folder, in read-only `plan` approval mode, with the request on stdin. It never gets the editor's tools or a project folder.
- **Sign-in.** The app never reads the CLI's saved login. The user signs in with the CLI (`gemini` in a terminal). When a session is refused for missing sign-in, the app calls ACP `authenticate` with the method the environment points at (`gemini-api-key` when `GEMINI_API_KEY` or `GOOGLE_API_KEY` is set, `vertex-ai` for a Vertex setting, otherwise `oauth-personal`) and asks again.
- **Models.** The CLI reports its models with the session; the picker lists them and switches with `session/set_model`.

## Checked for real

| Check | Result |
| --- | --- |
| `gemini --acp` handshake | protocol 1; auth methods `oauth-personal`, `gemini-api-key`, `vertex-ai`, `gateway`; HTTP MCP servers supported |
| `session/new` with no sign-in | error -32000 "Gemini API key is missing or not configured." (recognised, then `authenticate` is called) |
| `authenticate` then `session/new` | works; 6 models listed, modes listed |
| Model switch | `session/set_model` accepted |
| The app's own runner against the real CLI | detected (0.70.0), session created, models listed, switch applied, prompt reached the API |
| Headless text request with a placeholder key | fails with "Gemini CLI is not signed in or its key was refused" plus how to sign in |

## Not checked

- A real answer. That needs your own Gemini API key, Vertex setup or an organisation login; no key was used here.
- Google login (`oauth-personal`) end to end.
- The Settings screens in the packaged app.

## Terms and account types

From the Gemini CLI pages read on 2026-11-20:

- Direct access to the services behind Gemini CLI, for example "using OpenClaw with Gemini CLI OAuth", is called a violation of the terms and may lead to account suspension.
- Launching the official, unmodified `gemini` program from another app is not addressed on the page. This integration does exactly that and nothing else: it never reads or reuses the CLI's login.
- Since 2026-06-18 free and Google One personal accounts moved to Antigravity CLI (`agy`). Gemini CLI now suits organisation Code Assist accounts, a Gemini API key, or Vertex AI. The Settings row says so.

Recheck the terms before wide release.

## Code

`electron/agent-gemini.js` (launch, sign-in method, models, errors), `electron/gemini-text.js` (headless text), `electron/local-agents.js` (the runner), `src/services/pipelineTextService.ts`, `src/services/analysisRouting.ts`, `src/components/ApiKeyModal.tsx`. Tests: `electron/agent-gemini.test.js`, `electron/gemini-text.test.js`.

## Checked in the installed app (3.2.33, 2026-11-21)

- Gemini CLI 0.70.0 installed globally with npm (into `the Roaming npm folder`, on the user PATH). Settings, Local agents shows it as installed, version 0.70.0, sign-in unknown.
- It appears in the Assistant provider list. With no key or saved sign-in the first message found a problem the lab test had missed: the CLI's Google login opens a browser page and never answers, so the Assistant sat on "Starting…". Fixed in 3.2.32 to 3.2.33: the sign-in times out after 20 seconds and the reply says how to sign in; the app now also stops the CLI's second process on Windows.
- After the fix the Assistant answers with the sign-in guidance and leaves no Gemini process running.
- Still not checked: a real answer (needs the user's key).
