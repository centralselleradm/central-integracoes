import { sair } from "@/lib/seguranca";
import { voltar } from "@/lib/redir";

export async function POST() {
  await sair();
  return voltar();
}
