# 🔌 Homework 5: Configure MCP Servers (GitHub, Filesystem, Notion, Custom)

> **Student Name**: Evan Raftis
> **AI Tools Used**: Claude Code (Claude Sonnet 5)

---

## 📋 Project Overview

This homework configures Claude Code to talk to four MCP (Model Context
Protocol) servers — three external, one custom-built — and documents a
working interaction with each:

| Task | Server | Status | Where |
|------|--------|--------|-------|
| **1** | GitHub MCP (remote, official) | ✅ | [.mcp.json](.mcp.json) `github` entry |
| **2** | Filesystem MCP | ✅ | [.mcp.json](.mcp.json) `filesystem` entry |
| **3** | Notion MCP (remote, official) | ✅ | [.mcp.json](.mcp.json) `notion` entry |
| **4** | Custom FastMCP server | ✅ | [custom-mcp-server/](custom-mcp-server/) |

See [HOWTORUN.md](HOWTORUN.md) for install, run, connect, and test
instructions for all four servers.

---

## MCP concepts used here

- **Resources** are URIs that Claude can read from (e.g. files, APIs). The
  custom server exposes `lorem-ipsum://text` and
  `lorem-ipsum://text/{word_count}` as resources that read from
  [custom-mcp-server/lorem-ipsum.md](custom-mcp-server/lorem-ipsum.md).
- **Tools** are actions Claude can call to perform operations (e.g. reading
  a file, running a command). The custom server exposes a `read` tool that
  Claude calls directly, with an optional `word_count` argument, to get the
  same word-limited excerpt on demand.

---

## Task 1 — GitHub MCP

Uses GitHub's official **remote** MCP server
(`https://api.githubcopilot.com/mcp/`), configured over HTTP with a
personal access token — no Docker or local binary needed. Demonstrated by
asking Claude to list recent pull requests / commits on this repository.

Screenshot: [docs/screenshots/github-mcp-result.png](docs/screenshots/github-mcp-result.png)

## Task 2 — Filesystem MCP

Uses the official `@modelcontextprotocol/server-filesystem` package via
`npx`, scoped to this `homework-5/` directory. Demonstrated by asking Claude
to list files and read `lorem-ipsum.md` through the filesystem server.

Screenshot: [docs/screenshots/filesystem-mcp-result.png](docs/screenshots/filesystem-mcp-result.png)

## Task 3 — Notion MCP

Uses Notion's official **remote** MCP server (`https://mcp.notion.com/mcp`),
authenticated via OAuth in the browser (no token stored in config).
Demonstrated with the prompt: *"Give me the tickets/pages of the last 5
bugs on a project"* against a real Notion workspace/database. Only page
titles/IDs are captured in the screenshot — no sensitive content.

Screenshot: [docs/screenshots/jira-or-notion-mcp-result.png](docs/screenshots/jira-or-notion-mcp-result.png)

## Task 4 — Custom FastMCP server

[custom-mcp-server/server.py](custom-mcp-server/server.py) implements a
FastMCP server with:

- A resource (`lorem-ipsum://text`, default 30 words, and
  `lorem-ipsum://text/{word_count}` for an explicit count) that reads from
  [lorem-ipsum.md](custom-mcp-server/lorem-ipsum.md).
- A `read` tool with an optional `word_count` parameter (default `30`) that
  returns the same word-limited content, callable directly by Claude.

Verified locally with an in-memory `fastmcp.Client` (no MCP host needed):
the default call returns exactly 30 words, and `word_count=10` /
`word_count=5` return exactly that many words, for both the resource and
the tool. See [HOWTORUN.md](HOWTORUN.md) for the reproduction steps and
how to test it live from Claude Code.

Screenshot: [docs/screenshots/custom-mcp-read-tool-result.png](docs/screenshots/custom-mcp-read-tool-result.png)

---

## 📁 Project Structure

```
homework-5/
├── README.md
├── HOWTORUN.md
├── custom-mcp-server/
│   ├── server.py
│   ├── lorem-ipsum.md
│   └── requirements.txt
├── .mcp.json
└── docs/
    └── screenshots/
        ├── github-mcp-result.png
        ├── filesystem-mcp-result.png
        ├── jira-or-notion-mcp-result.png
        └── custom-mcp-read-tool-result.png
```
