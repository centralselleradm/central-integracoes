import { criarSenha, entrar, situacaoSenha } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

/** Primeiro acesso: cria a senha do painel (só funciona enquanto não existe nenhuma). */
export async function POST(req: Request) {
  try {
    if ((await situacaoSenha()) !== "nenhuma") return voltar("A senha do painel já foi criada. Entre com ela.", "erro");
    const f = await req.formData();
    const senha = String(f.get("senha") || "");
    const conf = String(f.get("confirmar") || "");
    if (senha.length < 8) return voltar("A senha precisa ter pelo menos 8 caracteres.", "erro");
    if (senha !== conf) return voltar("As duas senhas não são iguais. Digite de novo.", "erro");
    if (!(await criarSenha(senha))) return voltar("A senha do painel já foi criada. Entre com ela.", "erro");
    await entrar();
    return voltar("Senha criada. Guarde-a num lugar seguro.");
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
