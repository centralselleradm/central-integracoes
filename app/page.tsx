import Copiar from "./Copiar";
import { ErroConfig, lerConfig } from "@/lib/db";
import { listarContas, urlRetorno } from "@/lib/ml";
import { origem } from "@/lib/origem";
import { logado, situacaoSenha } from "@/lib/seguranca";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ ok?: string; erro?: string }> };

export default async function Pagina({ searchParams }: Props) {
  const q = await searchParams;
  const base = await origem();
  const avisos = (
    <>
      {q.ok && <div className="msg ok">{q.ok}</div>}
      {q.erro && <div className="msg erro">{q.erro}</div>}
    </>
  );
  const topo = (
    <>
      <h1>Central de Integrações</h1>
      <p className="sub">Conecte suas contas de marketplace e converse com elas pelo Claude. Integrações disponíveis: Mercado Livre e UpSeller.</p>
    </>
  );

  let entrou = false;
  let senha: "env" | "criada" | "nenhuma" = "nenhuma";
  try {
    senha = await situacaoSenha();
    entrou = await logado();
  } catch (e) {
    const texto = e instanceof ErroConfig ? e.message : `Não consegui acessar o banco de dados: ${(e as Error).message}`;
    return (
      <main>
        {topo}
        <div className="msg erro">{texto}</div>
        <p className="dica">
          No Supabase, abra o projeto → Settings → Integrations → Vercel e ligue ao projeto central-integracoes. Depois, na Vercel:
          Deployments → três pontinhos do último → Redeploy.
        </p>
      </main>
    );
  }

  if (senha === "nenhuma") {
    return (
      <main>
        {topo}
        {avisos}
        <form className="card" method="post" action="/api/senha">
          <h2>Primeiro acesso: crie a senha do painel</h2>
          <p className="dica">Só você vai usar esta senha. Guarde num lugar seguro: ela protege o acesso às suas contas.</p>
          <label htmlFor="senha">Nova senha (mínimo 8 caracteres)</label>
          <input id="senha" name="senha" type="password" minLength={8} required autoFocus autoComplete="new-password" />
          <label htmlFor="confirmar">Repita a senha</label>
          <input id="confirmar" name="confirmar" type="password" minLength={8} required autoComplete="new-password" />
          <button type="submit">Criar senha e entrar</button>
        </form>
      </main>
    );
  }

  if (!entrou) {
    return (
      <main>
        {topo}
        {avisos}
        <form className="card" method="post" action="/api/login">
          <h2>Entrar</h2>
          <label htmlFor="senha">Senha do painel</label>
          <input id="senha" name="senha" type="password" required autoFocus />
          <button type="submit">Entrar</button>
        </form>
      </main>
    );
  }

  let cfg, contas;
  try {
    cfg = await lerConfig();
    contas = await listarContas();
  } catch (e) {
    const texto = e instanceof ErroConfig ? e.message : `Não consegui acessar o banco de dados: ${(e as Error).message}`;
    return (
      <main>
        {topo}
        <div className="msg erro">{texto}</div>
        <p className="dica">
          No Supabase, confira em Settings → Integrations → Vercel se o projeto está ligado. Depois, na Vercel: Deployments → três pontinhos do
          último → Redeploy.
        </p>
      </main>
    );
  }

  const appSalvo = !!cfg.ml_app_id;
  const temContas = contas.length > 0;
  const upsellerOn = !!cfg.upseller_token_enc;
  const urlMcp = cfg.mcp_key ? `${base}/api/mcp/${cfg.mcp_key}` : "";
  const deployTemporario = /-[a-z0-9]{9}-[^.]+\.vercel\.app$/.test(new URL(base).host);

  return (
    <main>
      {topo}
      {avisos}
      {deployTemporario && (
        <div className="msg erro">
          Você está num endereço temporário da Vercel. Abra o endereço principal do projeto (Vercel → seu projeto → Domains) e use sempre ele.
        </div>
      )}

      <section className={`card ${appSalvo ? "feito" : ""}`}>
        <h2>
          <span className="num">1</span> Aplicativo do Mercado Livre
        </h2>
        <p className="dica">No DevCenter do Mercado Livre, cole este endereço no campo &quot;URLs de redirect&quot;:</p>
        <Copiar valor={urlRetorno(base)} />
        <form method="post" action="/api/config">
          <label htmlFor="app_id">App ID</label>
          <input id="app_id" name="app_id" inputMode="numeric" defaultValue={cfg.ml_app_id || ""} required />
          <label htmlFor="secret">Secret Key</label>
          <input id="secret" name="secret" type="password" placeholder={appSalvo ? "•••••••• (salva — cole de novo só se for trocar)" : ""} required />
          <button type="submit">{appSalvo ? "Atualizar aplicativo" : "Salvar aplicativo"}</button>
        </form>
      </section>

      <section className={`card ${temContas ? "feito" : ""}`}>
        <h2>
          <span className="num">2</span> Contas do Mercado Livre
        </h2>
        {!appSalvo && <p className="dica">Salve o aplicativo no passo 1 para liberar este passo.</p>}
        {contas.map((c) => (
          <div className="conta" key={c.user_id}>
            <span>
              <strong>{c.nickname}</strong> <span className="dica">ID {c.user_id}</span>
            </span>
            <form method="post" action="/api/ml/remover">
              <input type="hidden" name="user_id" value={c.user_id} />
              <button className="leve" type="submit">
                Remover
              </button>
            </form>
          </div>
        ))}
        {appSalvo && (
          <>
            <p className="dica">
              Para conectar outra conta, saia da conta atual no site do Mercado Livre antes de clicar, ou use uma janela anônima.
            </p>
            <a className="botao amarelo" href="/api/ml/connect">
              {temContas ? "Conectar mais uma conta" : "Conectar conta do Mercado Livre"}
            </a>
          </>
        )}
      </section>

      <section className={`card ${upsellerOn ? "feito" : ""}`}>
        <h2>
          <span className="num">3</span> UpSeller <span className="dica">(opcional, para quem usa esse ERP)</span>
        </h2>
        {upsellerOn ? (
          <div className="conta">
            <span>
              <strong>UpSeller conectado</strong> <span className="dica">só leitura: estoque, vendas e produtos</span>
            </span>
            <form method="post" action="/api/upseller">
              <input type="hidden" name="acao" value="remover" />
              <button className="leve" type="submit">
                Desconectar
              </button>
            </form>
          </div>
        ) : (
          <form method="post" action="/api/upseller">
            <p className="dica">No UpSeller, gere o token de acesso da API (MCP) e cole aqui. A central só lê: nunca cria nem altera nada no UpSeller.</p>
            <label htmlFor="token">Token do UpSeller</label>
            <input id="token" name="token" type="password" required />
            <button type="submit">Conectar UpSeller</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>
          <span className="num">4</span> Conectar no Claude e no ChatGPT
        </h2>
        {!temContas && !upsellerOn ? (
          <p className="dica">Conecte uma conta do Mercado Livre (passo 2) ou o UpSeller (passo 3) para liberar o endereço do MCP.</p>
        ) : (
          <>
            <p className="dica">Este é o endereço secreto do seu MCP. Não compartilhe: quem tiver ele consegue ler os dados das suas contas.</p>
            <Copiar valor={urlMcp} />
            <ol>
              <li>Claude: abra Plugins → Adicionar → conector personalizado. Nome: Central de Integrações. URL: cole o endereço acima.</li>
              <li>ChatGPT (se usar): abra chatgpt.com/plugins → + → Add custom MCP server, com o mesmo nome e endereço.</li>
              <li>Numa conversa nova, pergunte: &quot;Quais contas estão conectadas na minha central?&quot;</li>
            </ol>
            <form method="post" action="/api/chave">
              <button className="leve" type="submit">
                Gerar novo endereço (se vazou)
              </button>
            </form>
          </>
        )}
      </section>

      <div className="rodape">
        <span>Central v1.2.1 · só leitura</span>
        <form method="post" action="/api/logout">
          <button type="submit">Sair</button>
        </form>
      </div>
    </main>
  );
}
