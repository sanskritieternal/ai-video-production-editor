# Claude & Codex → the editor (MCP / REST)

The open editor is the backend and the viewer; Claude Code, Codex, Claude Desktop or any
script is the driver. While the app runs it serves its tools on `127.0.0.1`, and every
change an agent makes lands in the open project (autosaved) and shows up in the UI at once.

## Connect

Settings → **Agents** → *Control from outside* → *Connect* next to Claude Code, Codex or Claude Desktop.
Each client gets the same stdio bridge (`~/.ai-video-production-editor/studio-mcp-stdio.js`).
It is run by the Node installed on the computer when there is one, and otherwise by the app's
own binary with `ELECTRON_RUN_AS_NODE=1` (see [Which program runs the bridge](#which-program-runs-the-bridge)).
The bridge reads the live URL
and token from `~/.ai-video-production-editor/studio-connect.json`, so no secret is written
into the clients' configs and a new token or port needs no reconnect.

| Client | Where it is registered |
|---|---|
| Claude Code (terminal and the desktop Code tab) | `claude mcp add-json ai-video-studio … --scope user` |
| Codex | `codex mcp add ai-video-studio …` (`~/.codex/config.toml`) |
| Claude Desktop | `mcpServers.ai-video-studio` in `claude_desktop_config.json` (restart Claude) |

Start a new agent session afterwards; the tools appear as `mcp__ai-video-studio__*`.
Ready-to-paste prompts for common jobs are in [mcp-recipes.md](mcp-recipes.md).

## Set up step by step

1. Open the editor and a project. The tool server only runs while the editor is open.
2. Settings → **Agents** → *Control from outside* → press *Connect* next to each client you use.
3. Start a **new** session in that client. For Claude Desktop, quit it fully and open it again.
4. Check it: in Claude Code run `claude mcp list` and look for `ai-video-studio … ✔ Connected`,
   or ask the agent to call `project_get_overview`.
5. If something is wrong, press *Test connection* on the same settings page. It checks the
   connection file, the tool server and the token and names the one that failed.

To set a client up by hand, give it this entry (the settings page has a *Copy* button for it;
the paths differ per computer):

```json
{
  "mcpServers": {
    "ai-video-studio": {
      "command": "node",
      "args": ["C:\\Users\\<you>\\.ai-video-production-editor\\studio-mcp-stdio.js"]
    }
  }
}
```

No token goes into the entry: the bridge reads it from the connection file each time.

### In this repository

The repository has a [.mcp.json](../.mcp.json) that runs the bridge straight from the source
tree (`node electron/studio-mcp-stdio.js`). A Claude Code session opened in the repository
folder gets the editor's tools from it after you approve the server once. It needs Node on the
PATH. If the same computer also has the user-wide entry from *Connect*, `claude mcp list` notes
that the name is defined twice; the project entry is the one used, and both reach the same editor.

### Which program runs the bridge

| | Runs the bridge with | After the editor is updated or reinstalled |
|---|---|---|
| Node is installed | the system's `node` | Open sessions keep working. |
| Node is not installed | the editor's own binary, `ELECTRON_RUN_AS_NODE=1` | The update has to stop that binary, which stops the bridge of every open session. Reconnect them (below). |

Entries written by a build before 3.2.19 always use the editor's binary. Press *Disconnect*
and *Connect* once to rewrite them.

### When a session loses the tools

| What you see | Cause | What to do |
|---|---|---|
| "The AI Video Production Editor is not running" | The editor is closed, so there is no connection file. | Open the editor. The same session works again; nothing to reconnect. |
| The server shows as failed or disconnected, or calls fail at once, while *Test connection* in the editor says it is working | The bridge process of that session was stopped, usually by installing a new build. | Claude Code: `/mcp` and reconnect `ai-video-studio`, or start a new session. Claude Desktop: quit and reopen. Codex: start a new session. |
| "Editor unreachable: …" | The connection file is there but nothing answers at its address. | Restart the editor; it writes the file again. |
| A tool call never returns (editor builds before 3.2.11) | The editor window was minimized. | Restore the window, or update. |

Restarting the editor does not bring back a stopped bridge, and restarting a session does not
help when the editor is closed: check which of the two it is first.

## Endpoints

| | |
|---|---|
| MCP (Streamable HTTP, JSON responses) | `http://127.0.0.1:47820/mcp` |
| REST | `GET /api/tools`, `POST /api/tools/<name>` (JSON body = arguments), `GET /api/health` |
| Auth | `Authorization: Bearer <token>` (Settings → Agents → Control from outside → *Other tools*; *New token* rotates it) |

Port 47820 is preferred; if it is taken the server falls back to a free port and the
discovery file has the real one. Requests with a browser `Origin` or a non-local `Host`
are refused (DNS-rebinding guard).

```bash
TOKEN=$(node -p "require(require('os').homedir()+'/.ai-video-production-editor/studio-connect.json').token")
curl -s -X POST http://127.0.0.1:47820/api/tools/project_get_overview -H "Authorization: Bearer $TOKEN"
```

## Tools

Everything the in-app assistant can do (`navigateWorkspace`, `studioAgent*`, timeline
tools …) plus the Project Space tools in `src/services/projectAgentTools.ts`:

| Tool | Does |
|---|---|
| `project_get_overview` | Title, logline, style, cast/locations/props, shots with frame/video URLs, current phase |
| `project_get_story` / `project_update_story` | Story bible and script (the previous script is kept as a revision), production format (microdrama = 9:16 storyboard) and project type |
| `project_update_world` | World phase: universe, tone, era, core conflict, rules, history, look, factions, places, glossary (merged by name) |
| `project_list_looks` | The looks `lookStyleIds` can name: the built-in looks and the Script Generator Library's styles (look id `sg-vs-12`, Library id `VS-12`, name) with their variations (`sg-vs-12--dawn-pastel`); filter with `query`, `group`, `style`. A Library look chosen in `project_update_world` is copied into the project as a custom look with its look line and its keep-out line |
| `project_list_references` / `project_upsert_reference` / `project_delete_reference` | Characters, environments, products, props; `imageUrl` / `imagePath` adds a selected image version |
| `project_list_shots` / `project_upsert_shots` / `project_delete_shots` | Storyboard shots; merge by shot number or `replace: true`; attach frames and videos |
| `project_view_image` | Returns a frame or reference image (≤1024 px) as MCP image content |
| `project_open_phase` | Shows script, concept, storyboard, filming … to the user |
| `project_set_scene_wall` | Switches the Scene Wall on or off (the Storyboard step's switch); on keeps imported chapters. The overview reports the state under `sceneWall` |
| `project_new` / `project_open` / `project_save` / `project_save_as` | Start a fresh project (the open one is saved first), open a project folder, save (a saved project only ever saves to its own folder), copy to a new folder. Folders that already hold a `project.json` are refused. |
| `project_director_guide` / `project_director_scenes` / `project_director_write_scene` / `project_director_review` | Direct the storyboard scene by scene with the editor's Director logic: the shared scene splitter, coverage rules (src/utils/directorAgent.ts, also used by the Gemini Director), format rules (microdrama: hook, jolts at ~40/80 s, close-up freeze; shot count from the [m:ss] timestamps), cast/location/props detected per scene, scene-scoped replace that keeps other scenes and refuses to overwrite frames unless asked, and a coverage review |
| `project_list_outfit_models` / `project_set_outfit_model` / `project_upsert_outfits` / `project_generate_outfits` / `project_plan_outfits` | Wardrobe: design outfits per character, render them from the character's base reference image (identity anchor) with an edit model (e.g. Nano Banana 2.1), or let the editor plan them from the script |
| `project_list_models` / `project_set_models` | Image and video models with what each is good for; selects them in the editor's pickers |
| `project_generate_shot_images` / `project_generate_shot_videos` / `project_generate_reference_image` | Render or film specific shots, or one character/location/prop, optionally with a model; returns the new URLs and the hub's error if it failed |
| `project_generate` | The app's own steps with the models chosen in the app: concepts, environment angles, director pass, storyboard images/videos, write/improve script |

Local media paths (`imagePath`, `videoPath`, `filePath`, …) become `file://` URLs before the call reaches the
renderer; `folderPath` gets `~` expanded. Edits go through the history stacks, so the user can undo them.

## Safety and visibility

- The open project belongs to the user. The server instructions and `project_get_overview` (`hasContent`) tell agents to start their own project with `project_new` unless asked to edit the open one.
- Every call shows up in the Activity center as "Claude Code · Writing shots" (client name from the MCP `initialize`, kept per session; the stdio bridge forwards the session id).
- Errors the Project Hub would only show in its banner are returned to the agent.

## Pieces

| Where | What |
|---|---|
| `electron/studio-mcp-server.js` | Server, token, discovery file, activity feed |
| `electron/studio-mcp-stdio.js` | stdio ⇄ HTTP bridge |
| `electron/agent-connect.js` | Connect / disconnect per client, status |
| `src/services/projectAgentTools.ts` | Project Space tools (pure merge logic is unit-tested) |
| `src/App.tsx` | Publishes the tool registry while the app runs |
| `src/components/StudioConnectPanel.tsx` | Settings → Agents → Control from outside |
