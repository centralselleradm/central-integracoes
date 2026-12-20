import { db } from "@/lib/db";
import { trocarCodigo } from "@/lib/ml";
import { origem } from "@/lib/origem";
import { mensagem, voltar } from "@/lib/redir";

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    if (q.get("error")) return voltar(`O Mercado Livre não autorizou: ${q.get("error_description") || q.get("error")}`, "erro");
    const code = q.get("code");
    const state = q.get("state");
    if (!code || !state) return voltar("Retorno do Mercado Livre sem código. Tente conectar de novo.", "erro");
    const p = await db();
    const r = await p.query("delete from central_oauth_states where state = $1 returning verifier", [state]);
    if (!r.rows[0]) return voltar("Essa autorização expirou. Clique em Conectar de novo.", "erro");
    const u = await trocarCodigo(code, r.rows[0].verifier, await origem());
    return voltar(`Conta ${u.nickname} conectada.`);
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
