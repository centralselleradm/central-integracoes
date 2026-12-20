import { db } from "@/lib/db";
import { logado } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

export async function POST(req: Request) {
  try {
    if (!(await logado())) return voltar("Entre com a senha primeiro.", "erro");
    const id = String((await req.formData()).get("user_id") || "");
    const p = await db();
    await p.query("delete from central_ml_contas where user_id = $1", [id]);
    return voltar("Conta removida da central.");
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
