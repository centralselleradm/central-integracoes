import { NextResponse } from "next/server";
import { db, lerConfig, urlBanco } from "@/lib/db";
import { mensagem } from "@/lib/redir";

export const dynamic = "force-dynamic";

/** Diagnóstico sem segredos: banco ok? app salvo? quantas contas? */
export async function GET() {
  const r: Record<string, unknown> = { versao: "1.1.0", banco_conectado: !!urlBanco() };
  try {
    const p = await db();
    r.banco = "ok";
    const cfg = await lerConfig();
    r.senha_criada = !!(cfg.senha_hash || process.env.ADMIN_PASSWORD);
    r.app_ml_salvo = !!cfg.ml_app_id;
    r.contas_conectadas = Number((await p.query("select count(*) from central_ml_contas")).rows[0].count);
  } catch (e) {
    r.banco = "erro";
    r.detalhe = mensagem(e);
  }
  return NextResponse.json(r);
}
