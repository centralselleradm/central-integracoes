import { db, lerConfig, transacao } from "./db";
import { cifrar, decifrar } from "./seguranca";

export const API = "https://api.mercadolibre.com";
export const AUTH = "https://auth.mercadolivre.com.br/authorization";

export function urlRetorno(origem: string): string {
  return `${origem}/api/ml/callback`;
}

async function credenciais() {
  const cfg = await lerConfig();
  if (!cfg.ml_app_id || !cfg.ml_secret_enc) {
    throw new Error("O App ID e a Secret Key do Mercado Livre ainda não foram salvos no painel.");
  }
  return { clientId: cfg.ml_app_id, secret: decifrar(cfg.ml_secret_enc) };
}

type RespostaToken = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user_id: number;
  message?: string;
  error?: string;
};

async function pedirToken(campos: Record<string, string>): Promise<RespostaToken> {
  const r = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(campos),
  });
  const j = (await r.json()) as RespostaToken;
  if (!r.ok || !j.access_token) {
    throw new Error(`Mercado Livre recusou o token: ${j.message || j.error || r.status}`);
  }
  return j;
}

export async function trocarCodigo(code: string, verifier: string, origem: string) {
  const { clientId, secret } = await credenciais();
  const t = await pedirToken({
    grant_type: "authorization_code",
    client_id: clientId,
    client_secret: secret,
    code,
    redirect_uri: urlRetorno(origem),
    code_verifier: verifier,
  });
  const me = await fetch(`${API}/users/me`, { headers: { authorization: `Bearer ${t.access_token}` } });
  const usuario = (await me.json()) as { id: number; nickname: string };
  const p = await db();
  await p.query(
    `insert into central_ml_contas (user_id, nickname, access_token_enc, refresh_token_enc, expira_em)
     values ($1, $2, $3, $4, now() + ($5 || ' seconds')::interval)
     on conflict (user_id) do update set nickname = excluded.nickname,
       access_token_enc = excluded.access_token_enc, refresh_token_enc = excluded.refresh_token_enc,
       expira_em = excluded.expira_em, atualizado_em = now()`,
    [usuario.id, usuario.nickname, cifrar(t.access_token), cifrar(t.refresh_token), String(t.expires_in)],
  );
  return usuario;
}

/** Devolve um token válido, renovando se faltar menos de 10 minutos. Trava a linha para não renovar duas vezes. */
export async function tokenValido(userId: number | string): Promise<string> {
  return transacao(async (c) => {
    const r = await c.query(
      `select access_token_enc, refresh_token_enc, expira_em > now() + interval '10 minutes' as ok
       from central_ml_contas where user_id = $1 for update`,
      [userId],
    );
    if (!r.rows[0]) throw new Error(`Conta ${userId} não está conectada.`);
    const linha = r.rows[0];
    if (linha.ok) return decifrar(linha.access_token_enc);
    const { clientId, secret } = await credenciais();
    const t = await pedirToken({
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: secret,
      refresh_token: decifrar(linha.refresh_token_enc),
    });
    await c.query(
      `update central_ml_contas set access_token_enc = $2, refresh_token_enc = $3,
       expira_em = now() + ($4 || ' seconds')::interval, atualizado_em = now() where user_id = $1`,
      [userId, cifrar(t.access_token), cifrar(t.refresh_token), String(t.expires_in)],
    );
    return t.access_token;
  });
}

export async function mlGet<T = any>(userId: number | string, caminho: string): Promise<T> {
  const token = await tokenValido(userId);
  const r = await fetch(`${API}${caminho}`, { headers: { authorization: `Bearer ${token}` } });
  const texto = await r.text();
  let j: any;
  try {
    j = JSON.parse(texto);
  } catch {
    j = { bruto: texto.slice(0, 500) };
  }
  if (!r.ok) throw new Error(`Mercado Livre respondeu ${r.status} em ${caminho}: ${j.message || j.error || texto.slice(0, 200)}`);
  return j as T;
}

export type Conta = { user_id: string; nickname: string };

export async function listarContas(): Promise<Conta[]> {
  const p = await db();
  const r = await p.query("select user_id::text, nickname from central_ml_contas order by nickname");
  return r.rows;
}

/** Filtra por apelido ou ID; sem filtro devolve todas. */
export async function contasAlvo(conta?: string): Promise<Conta[]> {
  const todas = await listarContas();
  if (todas.length === 0) throw new Error("Nenhuma conta do Mercado Livre conectada ainda. Conecte pelo painel.");
  if (!conta) return todas;
  const alvo = conta.trim().toLowerCase();
  const achadas = todas.filter((c) => c.user_id === alvo || c.nickname.toLowerCase() === alvo);
  if (achadas.length === 0) {
    throw new Error(`Conta "${conta}" não encontrada. Contas conectadas: ${todas.map((c) => c.nickname).join(", ")}`);
  }
  return achadas;
}
