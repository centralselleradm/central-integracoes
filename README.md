# Central de Integrações

Painel que conecta suas contas de marketplace (começando pelo Mercado Livre) e cria um servidor MCP **só de leitura** para você conversar com elas pelo Claude (ou ChatGPT).

## Como instalar

O jeito recomendado é deixar o Claude fazer (extensão Claude in Chrome + conectores do Supabase, da Vercel e do GitHub), seguindo o `PROMPT-INSTRUTOR.md`.

1. Faça um **Fork** deste repositório para o seu GitHub.
2. Na Vercel: **Add New… → Project → Import** o seu `central-integracoes` → **Deploy** (nenhuma variável é necessária).
3. No Supabase, crie o projeto `central-integracoes` (plano Free, São Paulo) e, em **Settings → Integrations → Vercel**, ligue ao projeto da Vercel. As variáveis do banco chegam sozinhas; faça **Redeploy**.
4. Abra o endereço do projeto: no primeiro acesso você cria a **senha do painel**.
5. Copie a **URL de redirect** do painel e crie o aplicativo no [DevCenter do Mercado Livre](https://developers.mercadolivre.com.br/devcenter) (escopos: leitura + offline_access).
6. Cole **App ID** e **Secret Key** no painel e clique em **Conectar conta do Mercado Livre** (uma vez por conta).
7. Copie o **endereço do MCP** e adicione como conector personalizado no Claude.

Diagnóstico rápido: `https://SEU-ENDERECO/api/saude`

## Atualizar

Quando sair uma versão nova (novas integrações), abra o seu `central-integracoes` no GitHub e clique em **Sync fork → Update branch**. A Vercel publica sozinha.

## Ferramentas do MCP (todas só de leitura)

`listar_contas` · `resumo_vendas` · `listar_pedidos` · `listar_anuncios` · `detalhe_anuncio` · `analise_anuncio` · `anuncios_sem_promocao` · `infracoes` · `perguntas_sem_resposta` · `reputacao` · `consulta_livre_ml`

## Segurança

- A Secret Key e os tokens ficam criptografados no seu banco (AES-256-GCM, chave derivada de um segredo do servidor que a Vercel guarda, fora do banco).
- A senha do painel é guardada só como hash.
- O endereço do MCP é secreto. Se vazar, use "Gerar novo endereço" no painel.
