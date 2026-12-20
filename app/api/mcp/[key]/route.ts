import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { lerConfig } from "@/lib/db";
import { montarServidor } from "@/lib/mcp";
import { chavesIguais } from "@/lib/seguranca";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function atender(req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const cfg = await lerConfig().catch(() => null);
  if (!cfg?.mcp_key || !chavesIguais(key, cfg.mcp_key)) {
    return new Response(JSON.stringify({ erro: "Endereço do MCP inválido. Copie o endereço certo no painel da central." }), {
      status: 404,
      headers: { "content-type": "application/json" },
    });
  }
  const server = montarServidor();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export const GET = atender;
export const POST = atender;
export const DELETE = atender;
