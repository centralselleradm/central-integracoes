import { db } from "@/lib/db";
import { aleatorio, cifrar, logado } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

export async function POST(req: Request) {
  try {
    if (!(await logado())) return voltar("Entre com a senha primeiro.", "erro");
    const f = await req.formData();
    const appId = String(f.get("app_id") || "").trim();
    const secret = String(f.get("secret") || "").trim();
    if (!/^\d{6,25}$/.test(appId)) return voltar("O App ID deve ter só números. Copie de novo do DevCenter.", "erro");
    if (secret.length < 10 || /\s/.test(secret)) return voltar("A Secret Key parece incompleta. Copie de novo do DevCenter.", "erro");
    const p = await db();
    await p.query(
      "update central_config set ml_app_id = $1, ml_secret_enc = $2, mcp_key = coalesce(mcp_key, $3), atualizado_em = now() where id = 1",
      [appId, cifrar(secret), aleatorio(24)],
    );
    return voltar("Aplicativo do Mercado Livre salvo. Agora conecte suas contas.");
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
