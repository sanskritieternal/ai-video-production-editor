# Local agents (Claude Code, Codex, Gemini CLI)

Claude Code and Codex can drive the editor as agents, signed in with their **own CLI
login**. The app never reads or copies an OAuth token — that is what the CLIs' terms
forbid and what gets accounts banned. Instead each CLI is started through its
[ACP](https://agentclientprotocol.com) adapter and authenticates itself, exactly as it
would in a terminal.

## Pieces

| Where | What |
|---|---|
| `electron/local-agents.js` | Detects `claude` / `codex` on PATH (+ `~/.local/bin` etc.), spawns the ACP adapter (`@agentclientprotocol/claude-agent-acp`, `@agentclientprotocol/codex-acp`) with Electron as the node runtime, speaks ACP (ndjson JSON-RPC) — `initialize`, `session/new`, `session/prompt`, `session/cancel`; answers `session/request_permission` (forwarded to the UI) and `fs/*`. |
| `electron/studio-mcp-server.js` | MCP server (Streamable HTTP, JSON responses) on `127.0.0.1:47820/mcp` with a bearer token; also serves external agents (see [agent-connect.md](agent-connect.md)). `tools/list` returns the editor's tools, `tools/call` forwards to the renderer over IPC. Passed to every session as `mcpServers: [{ name: 'studio', type: 'http', url, headers: [Authorization] }]`. |
| `src/services/localAgentsService.ts` | Renderer wrapper; `registerStudioTools` converts the Gemini `FunctionDeclaration`s to JSON Schema and serves calls with the same executor the Gemini assistant uses (App registers them once, whether or not the assistant panel is open). |
| `src/components/AIAssistant.tsx` | Agent switch in the header (Gemini · Claude Code · Codex), streamed replies, tool-call lines (`▸` running, `✓` done, `✗` failed), inline permission prompts, Stop. |
| `src/components/ApiKeyModal.tsx` | Settings → Agents: detection, version, login hint, "Sign in in Terminal", Stop. |

## Session lifecycle

One adapter process and one ACP session per agent, kept alive across prompts so the
agent remembers the conversation. `cwd` is the open project folder (noted by the main process when a project is loaded or saved) or, with no project, the editor's own `agent-workspace` folder under the user data folder. See Safety below. Stopping the app disposes all sessions and the MCP server.

## Permissions

The editor's own tools carry no ACP permission prompt — they are the safe surface. When
the agent wants something else (write a file, run a command), the adapter sends
`session/request_permission`; the assistant shows the options (Allow once / Always /
Reject) and answers. Unanswered requests time out after ten minutes as `cancelled`.

## Safety (audit F-010)

- **Permission policy is per session.** A session starts on `ask`. `allow` (auto-select the first allow option) can be set for one running session from Settings, Agents (`localAgents:setPolicy`) and ends with the session; the Assistant no longer sends a policy with every prompt, so the Settings choice is not overwritten.
- **Approved folders** (`electron/agent-safety.js`): the open project folder, `<userData>/agent-workspace` and folders the user added in Settings (`<userData>/agent-roots.json`, chosen with a native dialog in the main process; a drive root and the whole home folder are refused). A session whose `cwd` is outside them (after resolving links) is not started; the error says why and how to approve the folder.
- **Activity log**: `<userData>/logs/agent-activity.jsonl`, one JSON object per line, rotated once to `.jsonl.1` above 5 MB. It records session start (folder, policy), policy changes, every permission decision (`allowed`, `rejected`, `auto-allowed`, `timed-out`) with a short tool label and refused folders, never tool contents. Settings, Agents shows the latest entries and exports the file.
- File access: the ACP `fs/read_text_file` and `fs/write_text_file` handlers use the same approved folders. The path is resolved to its real location first (`..` and links cannot escape; for a new file the nearest existing folder is resolved). A path outside is refused with a clear error to the agent and an `fs-refused` entry in the log.

## Verified

`initialize` against `@agentclientprotocol/claude-agent-acp` 0.93.0 and
`@agentclientprotocol/codex-acp` 2.2.2: protocol 1 for both. (The earlier
`@zed-industries/*` adapters are deprecated; codex-acp 0.16 bundled a Codex that did
not know newer models and warned "Model metadata for `gpt-6.1-sol` not found".)

Codex runs as `codex app-server` behind the adapter. The app passes `CODEX_PATH` with
the user's Codex CLI when it is at least as new as the Codex bundled with the adapter
(0.160.1); otherwise the bundled one runs. Either way it reads `~/.codex/auth.json` and
`~/.codex/config.toml`.

## Gemini CLI

Gemini CLI speaks ACP itself, so it is started directly with `gemini --acp` (no adapter package; on Windows the package entry runs under Electron's node). A session refused for missing sign-in is authenticated with the method the environment points at, then asked again. It is also a text-only pipeline provider (headless, read-only, empty folder). See [future-improve/gemini-cli-agent.md](../future-improve/gemini-cli-agent.md) for what was checked and the terms notes.
