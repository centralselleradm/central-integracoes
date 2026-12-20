import { NextResponse } from "next/server";
import { origem } from "./origem";

export async function voltar(msg?: string, tipo: "ok" | "erro" = "ok") {
  const u = new URL("/", await origem());
  if (msg) u.searchParams.set(tipo, msg);
  return NextResponse.redirect(u, 303);
}

export function mensagem(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
