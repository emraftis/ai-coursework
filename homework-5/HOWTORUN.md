# How to Run — Homework 5 MCP Servers

All four servers are registered in [`.mcp.json`](.mcp.json) at the root of
`homework-5/`. Open this folder in Claude Code (or point VS Code Copilot at
the same `.mcp.json`) and the servers below become available.

Run `/mcp` inside Claude Code at any time to see each server's connection
status (connected / needs auth / failed) and to trigger OAuth logins.

---

## Task 1: GitHub MCP

**What it is**: GitHub's official **remote** MCP server. No Docker or local
binary required — it's a hosted HTTP endpoint.

**Install**: nothing to install locally; it's defined in `.mcp.json`:

```json
"github": {
  "type": "http",
  "url": "https://api.githubcopilot.com/mcp/",
  "headers": { "Authorization": "Bearer ${GITHUB_PERSONAL_ACCESS_TOKEN}" }
}
```

**Configure credentials**: export a GitHub personal access token (classic
or fine-grained, with `repo` scope) before launching Claude Code:

```bash
export GITHUB_PERSONAL_ACCESS_TOKEN="$(gh auth token)"   # if you use gh CLI
# or: export GITHUB_PERSONAL_ACCESS_TOKEN="ghp_..."
```

**Run / connect**: start Claude Code from `homework-5/`, then run `/mcp` and
confirm `github` shows as connected.

**Test it**: ask Claude something like:

> "Using the GitHub MCP server, list the 5 most recent pull requests on
> this repository."

Capture the result as `docs/screenshots/github-mcp-result.png`.

---

## Task 2: Filesystem MCP

**What it is**: the official `@modelcontextprotocol/server-filesystem`
package, run on demand via `npx` (no separate install step — `npx` fetches
and caches it the first time it runs).

**Configure**: in `.mcp.json`, the `filesystem` entry is scoped to the
`homework-5/` directory:

```json
"filesystem": {
  "command": "npx",
  "args": ["-y", "@modelcontextprotocol/server-filesystem", "<path-to-homework-5>"]
}
```

**Run / connect**: start Claude Code, run `/mcp`, confirm `filesystem`
shows as connected (the first run may take a few seconds while `npx`
downloads the package).

**Test it**: ask Claude:

> "Using the filesystem MCP server, list the files in this directory and
> read lorem-ipsum.md from custom-mcp-server/."

Capture the result as `docs/screenshots/filesystem-mcp-result.png`.

---

## Task 3: Notion MCP

**What it is**: Notion's official **remote** MCP server, authenticated via
OAuth — no API token stored anywhere.

**Configure**: already defined in `.mcp.json`:

```json
"notion": { "type": "http", "url": "https://mcp.notion.com/mcp" }
```

**Run / connect**: start Claude Code, run `/mcp`, select `notion`, and
complete the browser OAuth login against your Notion workspace.

**Test it**: pick a real Notion database/project you have access to (e.g.
one with a "bugs" or "issues" view) and ask:

> "Give me the tickets/pages of the last 5 bugs on [project name]."

Only capture page titles/IDs in the screenshot — avoid sensitive page
content. Save as `docs/screenshots/jira-or-notion-mcp-result.png`.

---

## Task 4: Custom FastMCP server

**What it is**: a local MCP server in [`custom-mcp-server/`](custom-mcp-server/)
built with the [`fastmcp`](https://pypi.org/project/fastmcp/) Python
package. It exposes:

- a **resource** (`lorem-ipsum://text`, and `lorem-ipsum://text/{word_count}`)
  that reads [`lorem-ipsum.md`](custom-mcp-server/lorem-ipsum.md) and
  returns the first `word_count` words (default `30`)
- a **tool** named `read` that does the same thing, callable directly by
  Claude with an optional `word_count` argument

### Install dependencies

```bash
cd custom-mcp-server
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt  # installs fastmcp
```

`fastmcp` is pinned in [`requirements.txt`](custom-mcp-server/requirements.txt).

### Run the server standalone (sanity check)

```bash
cd custom-mcp-server
source .venv/bin/activate
python server.py
```

This starts the server on stdio and blocks, waiting for an MCP client —
that's expected. Press `Ctrl+C` to stop it.

To verify the resource/tool logic without a full MCP host, use an in-memory
client:

```bash
cd custom-mcp-server
source .venv/bin/activate
python -c "
import asyncio
from fastmcp import Client
from server import mcp

async def main():
    async with Client(mcp) as client:
        r = await client.read_resource('lorem-ipsum://text')
        print('resource (default 30 words):', len(r[0].text.split()), 'words')
        t = await client.call_tool('read', {'word_count': 5})
        print('tool (word_count=5):', t.data)

asyncio.run(main())
"
```

Expected output: the resource call reports 30 words, and the tool call
with `word_count=5` returns exactly 5 words.

### Connect it to Claude Code

The `lorem-ipsum` entry in `.mcp.json` points at this server:

```json
"lorem-ipsum": {
  "command": "python3",
  "args": ["custom-mcp-server/server.py"]
}
```

Make sure the `python3` on your `PATH` (or the one Claude Code uses) has
`fastmcp` installed — either activate `custom-mcp-server/.venv` before
launching Claude Code, or point `command` at the venv interpreter directly,
e.g. `"custom-mcp-server/.venv/bin/python"`.

Start Claude Code from `homework-5/`, run `/mcp`, and confirm `lorem-ipsum`
shows as connected.

### Use / test the `read` tool from Claude Code

Ask Claude:

> "Call the `read` tool on the lorem-ipsum MCP server with word_count=15."

and separately:

> "Read the `lorem-ipsum://text` resource from the lorem-ipsum MCP server."

Capture the result as `docs/screenshots/custom-mcp-read-tool-result.png`.

---

## Verification checklist (for this submission)

- [x] `custom-mcp-server/server.py` runs under `fastmcp` (Python 3.14 /
      `fastmcp` 4.2.10 tested).
- [x] Resource and `read` tool both verified to return exactly the
      requested word count (30 by default; 10 and 5 tested explicitly).
- [x] `fastmcp` is listed in `custom-mcp-server/requirements.txt`.
- [x] `.mcp.json` at the `homework-5/` root registers all four servers:
      `github`, `filesystem`, `notion`, `lorem-ipsum`.
- [ ] Screenshots captured for each of the four interactions above and
      saved under `docs/screenshots/`.
