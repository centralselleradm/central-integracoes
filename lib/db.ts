import { Pool, PoolClient } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __centralPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __centralSchemaOk: boolean | undefined;
}

export class ErroConfig extends Error {}

/** Endereço do banco: o que a Vercel cria ao conectar o Supabase na aba Storage (POSTGRES_URL), ou um DATABASE_URL manual. */
export function urlBanco(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL_NON_POOLING;
}

function limparSsl(url: string): string {
  // sslmode na URL faz o driver exigir certificado conhecido; o SSL é ligado abaixo.
  try {
    const u = new URL(url);
    ["sslmode", "supa", "pgbouncer"].forEach((k) => u.searchParams.delete(k));
    return u.toString();
  } catch {
    return url;
  }
}

function pool(): Pool {
  const bruto = urlBanco();
  if (!bruto) throw new ErroConfig("O banco de dados ainda não está conectado. No Supabase, ligue o projeto à Vercel (Settings → Integrations → Vercel) e faça um Redeploy na Vercel (Aula 5).");
  if (bruto.includes("[YOUR-PASSWORD]")) {
    throw new ErroConfig("O endereço do banco ainda tem o texto [YOUR-PASSWORD]. Troque pela senha do banco.");
  }
  const url = limparSsl(bruto);
  if (!global.__centralPool) {
    global.__centralPool = new Pool({
      connectionString: url,
      ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url) ? false : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
    });
  }
  return global.__centralPool;
}

const SCHEMA = `
create table if not exists central_config (
  id int primary key default 1,
  ml_app_id text,
  ml_secret_enc text,
  mcp_key text,
  senha_hash text,
  atualizado_em timestamptz default now(),
  constraint so_uma_linha check (id = 1)
);
insert into central_config (id) values (1) on conflict (id) do nothing;
alter table central_config add column if not exists senha_hash text;
alter table central_config add column if not exists upseller_token_enc text;
create table if not exists central_ml_contas (
  user_id bigint primary key,
  nickname text not null,
  access_token_enc text not null,
  refresh_token_enc text not null,
  expira_em timestamptz not null,
  conectada_em timestamptz default now(),
  atualizado_em timestamptz default now()
);
create table if not exists central_oauth_states (
  state text primary key,
  verifier text not null,
  criado_em timestamptz default now()
);
`;

export async function db(): Promise<Pool> {
  const p = pool();
  if (!global.__centralSchemaOk) {
    await p.query(SCHEMA);
    global.__centralSchemaOk = true;
  }
  return p;
}

export async function transacao<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const p = await db();
  const c = await p.connect();
  try {
    await c.query("begin");
    const r = await fn(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export type Config = { ml_app_id: string | null; ml_secret_enc: string | null; mcp_key: string | null; senha_hash: string | null; upseller_token_enc: string | null };

export async function lerConfig(): Promise<Config> {
  const p = await db();
  const r = await p.query("select ml_app_id, ml_secret_enc, mcp_key, senha_hash, upseller_token_enc from central_config where id = 1");
  return r.rows[0];
}
