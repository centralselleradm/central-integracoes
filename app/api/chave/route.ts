import { db } from "@/lib/db";
import { aleatorio, logado } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

export async function POST() {
  try {
    if (!(await logado())) return voltar("Entre com a senha primeiro.", "erro");
    const p = await db();
    await p.query("update central_config set mcp_key = $1, atualizado_em = now() where id = 1", [aleatorio(24)]);
    return voltar("Endereço do MCP trocado. Atualize o conector no Claude com o novo endereço.");
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
