import crypto from "node:crypto";
import { cookies } from "next/headers";
import { ErroConfig } from "./db";

function senhaAdmin(): string {
  const s = process.env.ADMIN_PASSWORD;
  if (!s) throw new ErroConfig("A variável ADMIN_PASSWORD não foi preenchida na Vercel.");
  return s;
}

function chave(): Buffer {
  return crypto.scryptSync(senhaAdmin(), "central-ia-ml-v1", 32);
}

export function cifrar(texto: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), dados].map((b) => b.toString("base64")).join(".");
}

export function decifrar(valor: string): string {
  const [iv, tag, dados] = valor.split(".").map((p) => Buffer.from(p, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", chave(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(dados), d.final()]).toString("utf8");
}

const COOKIE = "central_sessao";

function tokenSessao(): string {
  return crypto.createHmac("sha256", senhaAdmin()).update("sessao-painel").digest("hex");
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function senhaCorreta(tentativa: string): boolean {
  return iguais(tentativa, senhaAdmin());
}

export async function logado(): Promise<boolean> {
  const c = (await cookies()).get(COOKIE)?.value;
  return !!c && iguais(c, tokenSessao());
}

export async function entrar() {
  (await cookies()).set(COOKIE, tokenSessao(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function sair() {
  (await cookies()).delete(COOKIE);
}

export function aleatorio(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function desafioPkce(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

export function chavesIguais(a: string, b: string): boolean {
  return iguais(a, b);
}
