import crypto from "node:crypto";
import { cookies } from "next/headers";
import { ErroConfig, db, lerConfig } from "./db";

/**
 * Segredo do servidor, usado para criptografar tokens e assinar a sessão.
 * Vem das variáveis que a Vercel cria ao conectar o Supabase (nunca ficam no banco).
 */
function segredoServidor(): string {
  const s =
    process.env.ENCRYPTION_KEY ||
    process.env.SUPABASE_JWT_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.POSTGRES_PASSWORD ||
    process.env.ADMIN_PASSWORD;
  if (!s) throw new ErroConfig("O banco de dados ainda não está conectado. No Supabase, ligue o projeto à Vercel (Settings → Integrations → Vercel) e faça um Redeploy na Vercel (Aula 5).");
  return s;
}

function chave(): Buffer {
  return crypto.scryptSync(segredoServidor(), "central-ia-ml-v1", 32);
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

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ---------- senha do painel ----------
function hashSenha(senha: string, sal = crypto.randomBytes(16).toString("hex")): string {
  return `${sal}:${crypto.scryptSync(senha, sal, 32).toString("hex")}`;
}

function confere(senha: string, guardado: string): boolean {
  const [sal] = guardado.split(":");
  return iguais(hashSenha(senha, sal), guardado);
}

/** "env" = senha fixa na Vercel; "criada" = criada no painel; "nenhuma" = primeiro acesso. */
export async function situacaoSenha(): Promise<"env" | "criada" | "nenhuma"> {
  if (process.env.ADMIN_PASSWORD) return "env";
  const cfg = await lerConfig();
  return cfg.senha_hash ? "criada" : "nenhuma";
}

export async function criarSenha(senha: string): Promise<boolean> {
  const p = await db();
  const r = await p.query("update central_config set senha_hash = $1, atualizado_em = now() where id = 1 and senha_hash is null", [hashSenha(senha)]);
  return r.rowCount === 1;
}

export async function senhaCorreta(tentativa: string): Promise<boolean> {
  if (process.env.ADMIN_PASSWORD) return iguais(tentativa, process.env.ADMIN_PASSWORD);
  const cfg = await lerConfig();
  return !!cfg.senha_hash && confere(tentativa, cfg.senha_hash);
}

// ---------- sessão ----------
const COOKIE = "central_sessao";

async function tokenSessao(): Promise<string> {
  const base = process.env.ADMIN_PASSWORD || (await lerConfig()).senha_hash || "";
  return crypto.createHmac("sha256", segredoServidor()).update("sessao-painel:" + base).digest("hex");
}

export async function logado(): Promise<boolean> {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return false;
  if ((await situacaoSenha()) === "nenhuma") return false;
  return iguais(c, await tokenSessao());
}

export async function entrar() {
  (await cookies()).set(COOKIE, await tokenSessao(), {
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
