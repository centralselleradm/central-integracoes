import Copiar from "./Copiar";
import { ErroConfig, lerConfig } from "@/lib/db";
import { listarContas, urlRetorno } from "@/lib/ml";
import { origem } from "@/lib/origem";
import { logado } from "@/lib/seguranca";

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
      <p className="sub">Conecte suas contas de marketplace e converse com elas pelo Claude. Integração disponível: Mercado Livre.</p>
    </>
  );

  let entrou = false;
  try {
    entrou = await logado();
  } catch (e) {
    return (
      <main>
        {topo}
        <div className="msg erro">{(e as Error).message}</div>
        <p className="dica">Abra o projeto na Vercel → Settings → Environment Variables, corrija e faça um novo Deploy.</p>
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
          <label htmlFor="senha">Senha do painel (a ADMIN_PASSWORD que você criou na Vercel)</label>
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
          Confira a variável DATABASE_URL na Vercel: ela deve ser a "Transaction pooler" do Supabase (porta 6543) com a sua senha no lugar de
          [YOUR-PASSWORD]. Depois de corrigir, faça um novo Deploy.
        </p>
      </main>
    );
  }

  const appSalvo = !!cfg.ml_app_id;
  const temContas = contas.length > 0;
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

      <section className="card">
        <h2>
          <span className="num">3</span> Conectar no Claude
        </h2>
        {!temContas ? (
          <p className="dica">Conecte pelo menos uma conta no passo 2 para liberar o endereço do MCP.</p>
        ) : (
          <>
            <p className="dica">Este é o endereço secreto do seu MCP. Não compartilhe: quem tiver ele consegue ler os dados das suas contas.</p>
            <Copiar valor={urlMcp} />
            <ol>
              <li>No Claude, abra Configurações → Conectores.</li>
              <li>Clique em &quot;Adicionar conector personalizado&quot;.</li>
              <li>Nome: Central de Integrações. URL: cole o endereço acima. Clique em Adicionar.</li>
              <li>Numa conversa nova, pergunte: &quot;Quais contas do Mercado Livre estão conectadas?&quot;</li>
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
        <span>Central v1.0 · só leitura</span>
        <form method="post" action="/api/logout">
          <button type="submit">Sair</button>
        </form>
      </div>
    </main>
  );
}
