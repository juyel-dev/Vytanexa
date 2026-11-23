import 'server-only';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createAgentServer, type AgentMode } from '@vytanexa/agent-mcp';
import { requireAgent } from '@/lib/agent-auth';
import { inProcessApi } from '@/lib/agent-mcp-dispatch';

/**
 * Remote MCP endpoint (Streamable HTTP, stateless) for agents that cannot run
 * the stdio server. Same tools, same guards: each tool call runs the real
 * /api/agent/* handler in-process with the caller's own bearer token.
 *
 * Auth: `Authorization: Bearer vtx_agent_...` (same tokens as the stdio server).
 * Note: Claude.ai custom connectors require OAuth and cannot use this; clients
 * that allow custom headers (OpenCode, Hermes, Claude Code, MCP Inspector) can.
 *
 * Tool surface follows the token: no moderate/propose scope → read-only tools.
 * `?mode=shadow|read_only` can only DOWNGRADE, never widen, what the token allows.
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const json = (status: number, error: string) => Response.json({ error }, { status });

async function handle(request: Request): Promise<Response> {
  // Bearer-token API for non-browser clients: a browser Origin means a web page
  // is trying to reach it (CSRF / DNS rebinding), so refuse it outright.
  if (request.headers.get('origin')) return json(403, 'origin_not_allowed');

  const auth = await requireAgent(request, 'read');
  if ('error' in auth) return auth.error;

  let mode: AgentMode = auth.agent.scopes.some((s) => s === 'moderate' || s === 'propose') ? 'full' : 'read_only';
  const asked = new URL(request.url).searchParams.get('mode');
  if (asked === 'read_only') mode = 'read_only';
  else if (asked === 'shadow' && mode === 'full') mode = 'shadow';

  const api = inProcessApi(request.headers.get('authorization') ?? '', new URL(request.url).origin);
  const handler = createMcpHandler(() => createAgentServer({ api, mode }));
  try {
    return await handler.fetch(request);
  } finally {
    await handler.close();
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
