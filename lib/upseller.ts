// Cliente do MCP oficial do UpSeller (openapi.upseller.com/mcp). Só leitura: a central nunca chama ferramenta que
// cria ou altera algo no UpSeller. O token fica cifrado no banco e só sai daqui no cabeçalho para o UpSeller.
import { db } from "./db";
import { decifrar } from "./seguranca";

const DESTINO = "https://openapi.upseller.com/mcp";
const VERSAO = "2025-06-18";

type Sessao = { id: string | null; versao: string };
let sessao: { token: string; s: Sessao } | null = null;
let proximoId = 1;

/** Ferramentas do UpSeller que a central pode chamar (todas só leitura). */
export const LIBERADAS = new Set([
  "get_warehouse_list_by_puid",
  "page_shop_list_by_puid",
  "page_warehouse_sku_inventory_list",
  "page_product_sales_by_product",
  "page_sales_performance_by_date",
  "page_sales_performance_by_shop",
  "page_warehouse_unsold_sales",
  "get_product_details",
]);

/** O UpSeller manda ids de 16+ dígitos como número: o JSON.parse arredondaria. Viram texto antes. */
export function textoComIdsLongos(t: string): string {
  return t.replace(/([:\[,]\s*)(-?\d{16,})(?=\s*[,}\]])/g, '$1"$2"');
}

function lerRespostaRpc(tipo: string | null, texto: string, id: number): any {
  if ((tipo ?? "").includes("text/event-stream")) {
    let achada: any = null;
    for (const evento of texto.split(/\r?\n\r?\n/)) {
      const dados = evento.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      if (!dados) continue;
      try {
        const m = JSON.parse(dados);
        for (const x of Array.isArray(m) ? m : [m]) if (x && x.id === id && ("result" in x || "error" in x)) achada = x;
      } catch { /* evento sem JSON */ }
    }
    return achada;
  }
  if (!texto) return null;
  const m = JSON.parse(texto);
  return Array.isArray(m) ? m.find((x) => x?.id === id) ?? null : m;
}

async function enviar(token: string, s: Sessao, msg: Record<string, unknown>) {
  const h: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "X-Upseller-Language": "pt",
    Accept: "application/json, text/event-stream",
    "Content-Type": "application/json",
    "Mcp-Protocol-Version": s.versao,
  };
  if (s.id) h["Mcp-Session-Id"] = s.id;
  const r = await fetch(DESTINO, { method: "POST", headers: h, body: JSON.stringify(msg), signal: AbortSignal.timeout(50_000) });
  const nova = r.headers.get("mcp-session-id");
  if (nova) s.id = nova;
  const texto = await r.text();
  if (!("id" in msg)) return { status: r.status, corpo: null as any };
  let corpo: any = null;
  try { corpo = lerRespostaRpc(r.headers.get("content-type"), texto, msg.id as number); } catch { corpo = null; }
  return { status: r.status, corpo };
}

async function iniciar(token: string): Promise<Sessao> {
  const s: Sessao = { id: null, versao: VERSAO };
  const r = await enviar(token, s, {
    jsonrpc: "2.0", id: proximoId++, method: "initialize",
    params: { protocolVersion: VERSAO, capabilities: {}, clientInfo: { name: "central-integracoes", version: "1.2.0" } },
  });
  if (r.status === 401 || r.status === 403) throw new Error("O UpSeller recusou o token. Gere um novo no UpSeller e salve de novo no painel.");
  if (r.status >= 400 || !r.corpo?.result) throw new Error(`O UpSeller não aceitou a conexão (HTTP ${r.status}).`);
  s.versao = r.corpo.result.protocolVersion || s.versao;
  await enviar(token, s, { jsonrpc: "2.0", method: "notifications/initialized" });
  sessao = { token, s };
  return s;
}

/** Chama uma ferramenta de leitura do UpSeller e devolve o JSON de resposta dela ({ code, message, data, ... }). */
export async function chamarComToken(token: string, nome: string, args: Record<string, unknown>): Promise<any> {
  if (!LIBERADAS.has(nome)) throw new Error("Ferramenta do UpSeller não liberada na central.");
  for (let i = 0; i < 2; i++) {
    const s = (i === 0 && sessao?.token === token && sessao.s) || (await iniciar(token));
    const r = await enviar(token, s, { jsonrpc: "2.0", id: proximoId++, method: "tools/call", params: { name: nome, arguments: args } });
    if ((r.status === 404 || r.status === 400) && i === 0 && s.id) { sessao = null; continue; }
    if (r.status === 401 || r.status === 403) throw new Error("O UpSeller recusou o token. Gere um novo no UpSeller e salve de novo no painel.");
    if (!r.corpo) throw new Error(`Resposta vazia do UpSeller (HTTP ${r.status}).`);
    if (r.corpo.error) throw new Error(`UpSeller: ${r.corpo.error.message ?? "erro"}`);
    const texto = r.corpo.result?.content?.find((c: any) => c?.type === "text")?.text ?? "";
    let j: any = null;
    try { j = JSON.parse(textoComIdsLongos(texto)); } catch { j = { texto }; }
    if (r.corpo.result?.isError || (j && j.code !== undefined && Number(j.code) !== 0)) {
      throw new Error(`UpSeller: ${j?.message ?? texto ?? "erro"}${j?.requestId ? ` (requestId ${j.requestId})` : ""}`);
    }
    return j;
  }
  throw new Error("O UpSeller não aceitou a sessão.");
}

export class NaoConectado extends Error {}

export async function tokenUpseller(): Promise<string> {
  const p = await db();
  const r = await p.query("select upseller_token_enc from central_config where id = 1");
  const enc = r.rows[0]?.upseller_token_enc;
  if (!enc) throw new NaoConectado("O UpSeller ainda não está conectado. No painel, cole o token do UpSeller no passo do UpSeller.");
  return decifrar(enc);
}

export async function chamar(nome: string, args: Record<string, unknown>) {
  return chamarComToken(await tokenUpseller(), nome, args);
}

/** Confere o token listando os armazéns (só leitura). */
export async function testarToken(token: string): Promise<number> {
  const j = await chamarComToken(token, "get_warehouse_list_by_puid", { warehouseType: "ALL" });
  return Array.isArray(j?.data) ? j.data.length : 0;
}
