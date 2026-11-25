#!/usr/bin/env node
/**
 * Vytanexa admin MCP server (stdio).
 *
 * Thin transport around @vytanexa/agent-mcp, which defines the tools once for
 * both this stdio server and the remote /api/mcp endpoint. Every call goes to
 * the guarded /api/agent/* routes of the admin app with the agent's bearer token.
 *
 * Environment:
 *   VYTANEXA_ADMIN_URL    base URL of the admin app, e.g. https://admin.example.com
 *   VYTANEXA_AGENT_TOKEN  bearer token created for this agent (vtx_agent_...)
 *   VYTANEXA_READ_ONLY    "true" → read tools only
 *   VYTANEXA_SHADOW_ONLY  "true" → read tools + suggest_moderation (records suggestions, changes nothing)
 *
 * stdout is the MCP protocol channel; all diagnostics go to stderr.
 */
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createAgentServer, modeFromEnv, type AgentApi } from '@vytanexa/agent-mcp';

const BASE_URL = (process.env.VYTANEXA_ADMIN_URL ?? '').trim().replace(/\/+$/, '');
const TOKEN = (process.env.VYTANEXA_AGENT_TOKEN ?? '').trim();

if (!BASE_URL || !TOKEN) {
  console.error('vytanexa-admin-mcp: VYTANEXA_ADMIN_URL and VYTANEXA_AGENT_TOKEN are required.');
  process.exit(1);
}

const mode = modeFromEnv(process.env);

const api: AgentApi = async (path, body) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text.slice(0, 500) };
  }
  return { ok: res.ok, status: res.status, data };
};

await serveStdio(() => createAgentServer({ api, mode }));
console.error(`vytanexa-admin-mcp ready (${mode}) → ${BASE_URL}`);
