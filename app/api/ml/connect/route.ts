import { NextResponse } from "next/server";
import { db, lerConfig } from "@/lib/db";
import { AUTH, urlRetorno } from "@/lib/ml";
import { origem } from "@/lib/origem";
import { aleatorio, desafioPkce, logado } from "@/lib/seguranca";
import { mensagem, voltar } from "@/lib/redir";

export async function GET() {
  try {
    if (!(await logado())) return voltar("Entre com a senha primeiro.", "erro");
    const cfg = await lerConfig();
    if (!cfg.ml_app_id) return voltar("Salve primeiro o App ID e a Secret Key.", "erro");
    const state = aleatorio(18);
    const verifier = aleatorio(48);
    const p = await db();
    await p.query("delete from central_oauth_states where criado_em < now() - interval '1 hour'");
    await p.query("insert into central_oauth_states (state, verifier) values ($1, $2)", [state, verifier]);
    const u = new URL(AUTH);
    u.searchParams.set("response_type", "code");
    u.searchParams.set("client_id", cfg.ml_app_id);
    u.searchParams.set("redirect_uri", urlRetorno(await origem()));
    u.searchParams.set("state", state);
    u.searchParams.set("code_challenge", desafioPkce(verifier));
    u.searchParams.set("code_challenge_method", "S256");
    return NextResponse.redirect(u, 303);
  } catch (e) {
    return voltar(mensagem(e), "erro");
  }
}
