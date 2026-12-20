# Central de Integrações

Painel que conecta suas contas de marketplace (começando pelo Mercado Livre) e cria um servidor MCP **só de leitura** para você conversar com elas pelo Claude (ou ChatGPT).

## Como instalar

1. Faça um **Fork** deste repositório para o seu GitHub.
2. Na Vercel: **Add New… → Project → Import** o seu `central-integracoes`.
3. Preencha as variáveis abaixo e clique em **Deploy**.

| Variável | O que colocar |
| --- | --- |
| `DATABASE_URL` | Endereço **Transaction pooler** do Supabase (porta 6543), com a senha do banco no lugar de `[YOUR-PASSWORD]` |
| `ADMIN_PASSWORD` | Uma senha que você inventa para entrar no painel (guarde: ela também protege os tokens) |

## Atualizar

Quando sair uma versão nova (novas integrações), abra o seu `central-integracoes` no GitHub e clique em **Sync fork → Update branch**. A Vercel publica sozinha.

## Depois do Deploy

1. Abra o endereço principal do projeto e entre com a `ADMIN_PASSWORD`.
2. Copie a **URL de redirect** do painel e crie o aplicativo no [DevCenter do Mercado Livre](https://developers.mercadolivre.com.br/devcenter).
3. Cole o **App ID** e a **Secret Key** no painel.
4. Clique em **Conectar conta do Mercado Livre** (uma vez por conta).
5. Copie o **endereço do MCP** e adicione como conector personalizado no Claude.

Diagnóstico rápido: `https://SEU-ENDERECO/api/saude`

## Ferramentas do MCP (todas só de leitura)

`listar_contas` · `resumo_vendas` · `listar_pedidos` · `listar_anuncios` · `detalhe_anuncio` · `analise_anuncio` · `anuncios_sem_promocao` · `infracoes` · `perguntas_sem_resposta` · `reputacao` · `consulta_livre_ml`

## Segurança

- A Secret Key e os tokens ficam criptografados no seu banco (AES-256-GCM, chave derivada da `ADMIN_PASSWORD`).
- Se trocar a `ADMIN_PASSWORD`, salve o aplicativo e reconecte as contas de novo.
- O endereço do MCP é secreto. Se vazar, use "Gerar novo endereço" no painel.
