// Spawns the MCP server as a subprocess and exercises it via the official MCP
// client (real protocol handshake). Env BOOMURL_BASE + BOOMURL_KEY must be set.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: "node",
  args: ["index.mjs"],
  env: { ...process.env },
});
const client = new Client({ name: "test", version: "1.0.0" }, { capabilities: {} });
await client.connect(transport);

const tools = (await client.listTools()).tools.map((t) => t.name);
console.log("tools:", tools.join(", "));

const name = "mcptest" + Math.floor(Date.now() / 1000) % 100000;
const pub = await client.callTool({
  name: "publish_site",
  arguments: { name, files: { "index.html": "<h1>published via MCP</h1>" } },
});
console.log("publish_site:", pub.content[0].text.replace(/\s+/g, " ").slice(0, 120));

const get = await client.callTool({ name: "get_site", arguments: { name } });
console.log("get_site owned:", /"owned": true/.test(get.content[0].text));

const del = await client.callTool({ name: "delete_site", arguments: { name } });
console.log("delete_site:", del.content[0].text.replace(/\s+/g, " ").slice(0, 80));

await client.close();
console.log("MCP OK");
