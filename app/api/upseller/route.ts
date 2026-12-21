import { db } from "@/lib/db";
import { aleatorio, cifrar, logado } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";
import { testarToken } from "@/lib/upseller";

export async function POST(req: Request) {
  try {
    if (!(await logado())) return voltar("Entre com a senha primeiro.", "erro");
    const f = await req.formData();
    const p = await db();
    if (f.get("acao") === "remover") {
      await p.query("update central_config set upseller_token_enc = null, atualizado_em = now() where id = 1");
      return voltar("UpSeller desconectado.");
    }
    const token = String(f.get("token") || "").trim();
    if (token.length < 10 || /\s/.test(token)) return voltar("O token do UpSeller parece incompleto. Copie de novo no UpSeller.", "erro");
    const armazens = await testarToken(token);
    await p.query(
      "update central_config set upseller_token_enc = $1, mcp_key = coalesce(mcp_key, $2), atualizado_em = now() where id = 1",
      [cifrar(token), aleatorio(24)],
    );
    return voltar(`UpSeller conectado: ${armazens} armazém(ns) encontrado(s).`);
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
