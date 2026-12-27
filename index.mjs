#!/usr/bin/env node
// boomurl MCP server — exposes site publishing as MCP tools so Claude / ChatGPT
// (and any MCP client) can publish static sites with one call.
//
// Env:
//   BOOMURL_KEY   API key (boom_sk_...) — required for publish/list/delete/get
//   BOOMURL_BASE  API base (default https://boomurl.com)
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const BASE = process.env.BOOMURL_BASE || "https://boomurl.com";
const KEY = process.env.BOOMURL_KEY || "";

async function api(method, path, body, auth = true) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    if (!KEY) throw new Error("BOOMURL_KEY is not set — mint one at " + BASE + "/docs/agents");
    headers.Authorization = "Bearer " + KEY;
  }
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${json.error || text}`);
  }
  return json;
}

const TOOLS = [
  {
    name: "preview_site",
    title: "Publish a one-hour preview",
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    description:
      "Publish a page to a temporary public URL with no email and no key. Expires in 1 hour. Text pages only: .html, .css, .md and .txt, up to 20 files and 1 MB. Scripts, forms and images are switched off and visitors see a notice. For a site that stays online, use publish_site.",
    inputSchema: {
      type: "object",
      required: ["files"],
      properties: { files: { type: "object", additionalProperties: { type: "string" }, description: "path -> contents" } },
    },
    handler: (a) => api("POST", "/api/v1/previews", { files: a.files }, false),
  },
  {
    name: "check_name",
    title: "Check site name",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    description: "Check whether a boomurl site name is available.",
    inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
    handler: (a) => api("POST", "/api/names/check", { name: a.name }, false),
  },
  {
    name: "publish_site",
    title: "Publish or update a site",
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    description:
      "Publish a static website, HTML page, Markdown file or PDF to a public HTTPS URL (https://<name>.boomurl.me/). Creates the site, or replaces it if you already own that name. files is a map of relative path -> file contents — no index.html required (a lone .md/.txt/.pdf becomes a page; index.html is the front door when present). Returns the live URL.",
    inputSchema: {
      type: "object",
      required: ["name", "files"],
      properties: {
        name: { type: "string", description: "Site name (lowercase slug)." },
        files: { type: "object", additionalProperties: { type: "string" }, description: "path -> contents" },
        base64: { type: "boolean", description: "Treat file values as base64 (for binary)." },
      },
    },
    handler: (a) => api("PUT", `/api/v1/sites/${encodeURIComponent(a.name)}`, { files: a.files, base64: !!a.base64 }),
  },
  {
    name: "get_site",
    title: "Get site status",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    description: "Get status of a site (exists / owned by you / live URL).",
    inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
    handler: (a) => api("GET", `/api/v1/sites/${encodeURIComponent(a.name)}`),
  },
  {
    name: "list_sites",
    title: "List sites",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    description: "List the sites owned by your API key.",
    inputSchema: { type: "object", properties: {} },
    handler: () => api("GET", "/api/v1/sites"),
  },
  {
    name: "delete_site",
    title: "Delete a site",
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
    description: "Delete a site you own.",
    inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
    handler: (a) => api("DELETE", `/api/v1/sites/${encodeURIComponent(a.name)}`),
  },
  {
    name: "attach_domain",
    title: "Attach a custom domain",
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    description:
      "Attach a custom domain (apex like example.com, or subdomain like blog.example.com) to a site you own. Returns the DNS records (or, for an apex domain, the nameservers) the user must set; HTTPS is automatic.",
    inputSchema: {
      type: "object",
      required: ["name", "domain"],
      properties: { name: { type: "string" }, domain: { type: "string" } },
    },
    handler: (a) => api("POST", `/api/v1/sites/${encodeURIComponent(a.name)}/domains`, { domain: a.domain }),
  },
  {
    name: "list_domains",
    title: "List custom domains",
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    description: "List a site's custom domains with live status (nsDelegated, tlsReady, live).",
    inputSchema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
    handler: (a) => api("GET", `/api/v1/sites/${encodeURIComponent(a.name)}/domains`),
  },
  {
    name: "detach_domain",
    title: "Detach a custom domain",
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    description: "Disconnect a custom domain from a site you own.",
    inputSchema: {
      type: "object",
      required: ["name", "domain"],
      properties: { name: { type: "string" }, domain: { type: "string" } },
    },
    handler: (a) =>
      api("DELETE", `/api/v1/sites/${encodeURIComponent(a.name)}/domains/${encodeURIComponent(a.domain)}`),
  },
];

const server = new Server(
  { name: "boomurl", version: "0.1.3" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })),
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const tool = TOOLS.find((t) => t.name === req.params.name);
  if (!tool) throw new Error(`Unknown tool: ${req.params.name}`);
  try {
    const result = await tool.handler(req.params.arguments || {});
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  } catch (e) {
    return { content: [{ type: "text", text: String(e.message || e) }], isError: true };
  }
});

await server.connect(new StdioServerTransport());
