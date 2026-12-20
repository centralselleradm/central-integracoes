import { Pool, PoolClient } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __centralPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __centralSchemaOk: boolean | undefined;
}

export class ErroConfig extends Error {}

function pool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ErroConfig("A variável DATABASE_URL não foi preenchida na Vercel.");
  if (url.includes("[YOUR-PASSWORD]")) {
    throw new ErroConfig("A DATABASE_URL ainda tem o texto [YOUR-PASSWORD]. Troque pela senha do banco do Supabase.");
  }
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
  atualizado_em timestamptz default now(),
  constraint so_uma_linha check (id = 1)
);
insert into central_config (id) values (1) on conflict (id) do nothing;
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

export type Config = { ml_app_id: string | null; ml_secret_enc: string | null; mcp_key: string | null };

export async function lerConfig(): Promise<Config> {
  const p = await db();
  const r = await p.query("select ml_app_id, ml_secret_enc, mcp_key from central_config where id = 1");
  return r.rows[0];
}
