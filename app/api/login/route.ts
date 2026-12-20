import { entrar, senhaCorreta } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

export async function POST(req: Request) {
  try {
    const f = await req.formData();
    if (!(await senhaCorreta(String(f.get("senha") || "")))) return voltar("Senha incorreta.", "erro");
    await entrar();
    return voltar();
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
