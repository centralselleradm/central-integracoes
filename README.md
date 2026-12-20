# Central de Integrações · Mercado Livre

Painel que conecta suas contas do Mercado Livre e cria um servidor MCP **só de leitura** para você conversar com elas pelo Claude (ou ChatGPT).

[![Deploy com a Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fcentralselleradm%2Fcentral-ia-mercado-livre&project-name=central-ia-mercado-livre&repository-name=central-ia-mercado-livre&env=DATABASE_URL,ADMIN_PASSWORD&envDescription=DATABASE_URL%3A%20endere%C3%A7o%20Transaction%20pooler%20do%20Supabase%20com%20sua%20senha.%20ADMIN_PASSWORD%3A%20senha%20que%20voc%C3%AA%20cria%20para%20entrar%20no%20painel.)

## O que você precisa preencher no Deploy

| Variável | O que colocar |
| --- | --- |
| `DATABASE_URL` | Endereço **Transaction pooler** do Supabase (porta 6543), com a senha do banco no lugar de `[YOUR-PASSWORD]` |
| `ADMIN_PASSWORD` | Uma senha que você inventa para entrar no painel (guarde: ela também protege os tokens) |

## Depois do Deploy

1. Abra o endereço principal do projeto e entre com a `ADMIN_PASSWORD`.
2. Copie a **URL de redirect** do painel e crie o aplicativo no [DevCenter do Mercado Livre](https://developers.mercadolivre.com.br/devcenter).
3. Cole o **App ID** e a **Secret Key** no painel.
4. Clique em **Conectar conta do Mercado Livre** (uma vez por conta).
5. Copie o **endereço do MCP** e adicione como conector personalizado no Claude.

Diagnóstico rápido: `https://SEU-ENDERECO/api/saude`

## Ferramentas do MCP (todas só de leitura)

`listar_contas` · `resumo_vendas` · `listar_pedidos` · `listar_anuncios` · `detalhe_anuncio` · `perguntas_sem_resposta` · `reputacao` · `consulta_livre_ml`

## Segurança

- A Secret Key e os tokens ficam criptografados no seu banco (AES-256-GCM, chave derivada da `ADMIN_PASSWORD`).
- Se trocar a `ADMIN_PASSWORD`, salve o aplicativo e reconecte as contas de novo.
- O endereço do MCP é secreto. Se vazar, use "Gerar novo endereço" no painel.
