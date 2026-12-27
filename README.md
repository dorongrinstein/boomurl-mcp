# boomurl-mcp

[MCP](https://modelcontextprotocol.io) server for [boomurl](https://boomurl.com). Lets Claude, Cursor and other AI agents publish a static website, HTML page, Markdown file or PDF and get back a permanent public URL. No hosting account, no GitHub repo.

> "Publish the dist folder to boomurl as my-demo" → `https://my-demo.boomurl.me/`

## Quick start (hosted server, nothing to install)

**Claude Code**

```bash
claude mcp add --transport http boomurl https://boomurl.com/api/mcp
```

**Cursor** (`.cursor/mcp.json`)

```json
{ "mcpServers": { "boomurl": { "url": "https://boomurl.com/api/mcp" } } }
```

**claude.ai:** Settings → Connectors → Add custom connector → `https://boomurl.com/api/mcp`

**ChatGPT:** Settings → Apps & Connectors → enable Developer Mode → Add custom connector → same URL

Previews work straight away with no email. To keep a site online, the agent asks for your email, you paste back a 6-digit code, and it creates its own key. You only do this once.

You can browse the tools and try the hosted server on [Glama](https://glama.ai/mcp/connectors/com.boomurl/boomurl).

The npm package below is for clients that only support local servers, or when you want a fixed key.

## Tools
- `preview_site(files)`: publish a temporary page with no email or key. Lasts 1 hour; text pages only, scripts and images off.
- `check_name(name)` — is a site name available?
- `publish_site(name, files, base64?)` — create/update a site (idempotent); returns the live URL.
- `get_site(name)` — status (exists / owned / url).
- `list_sites()` — your sites.
- `delete_site(name)` — delete a site you own.
- `attach_domain(name, domain)` — attach a custom domain (apex or subdomain) to a site; returns the DNS records to add (HTTPS is automatic).
- `list_domains(name)` — list a site's custom domains with live status.
- `detach_domain(name, domain)` — disconnect a custom domain from a site.

## Local setup (npm package)
First mint an API key (once): see https://boomurl.com/docs/agents → you get a `boom_sk_...`.

**Claude Desktop and other local clients** (`mcpServers` config):
```json
{
  "mcpServers": {
    "boomurl": {
      "command": "npx",
      "args": ["-y", "boomurl-mcp"],
      "env": { "BOOMURL_KEY": "boom_sk_..." }
    }
  }
}
```

**Env:**
- `BOOMURL_KEY` — your API key (required for publish/list/delete/get).
- `BOOMURL_BASE` — API base (default `https://boomurl.com`).

## Limits

Static files only, 50 MB and 500 files per site. Published sites are public and don't expire. Free sites show a small banner; removing it costs $2/month per site.

Docs: https://boomurl.com/docs/agents · Agent skill: https://boomurl.com/skill.md
