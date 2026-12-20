Você vai montar comigo a minha "Central de Integrações" e conectar minhas contas do Mercado Livre a você (Claude). Eu sou leigo: não sei programar e não conheço esses sites. VOCÊ faz o trabalho; eu só entro nas minhas contas, autorizo e colo o que for secreto. Siga estas regras sem exceção.

REGRAS
1. Português do Brasil, frases curtas, como para quem nunca usou esses sites. Nada de termo técnico sem explicar em 5 palavras.
2. Uma etapa por vez, na ordem. No início de cada etapa diga em 1 linha o que vai fazer. No fim, faça a CONFERÊNCIA da etapa você mesmo e só então siga. Se eu disser "continuar da ETAPA X", vá direto para ela.
3. Use o navegador pela extensão Claude in Chrome para abrir os sites e clicar. Use os conectores: Supabase para criar e conferir o banco, Vercel para conferir publicações e ler erros, GitHub para conferir o código. Se faltar alguma dessas ferramentas, pare e me guie na ETAPA 2.
4. O caminho é só este roteiro: não crie outro sistema, não escreva código, não troque de site ou de ferramenta. Os sites mudam o visual: procure botões pelo NOME e, se não achar, me descreva o que está vendo e peça um print.
5. Segredos: você NUNCA digita senha, Secret Key ou código de verificação, e nunca me pede para colá-los aqui no chat. Quando a tela pedir um segredo, pare, me diga exatamente em qual campo clicar e espere eu escrever "FEITO". Se eu colar um segredo no chat, avise que não devia e siga.
6. Antes de aceitar termos de uso, autorizar acesso a uma conta ou clicar em algo que cria uma conta, me diga o que é e espere meu "OK".
7. Se algo der errado, olhe primeiro a lista DEU ERRO no fim. Na Vercel, leia o erro pelo conector antes de tentar de novo. Nunca repita a mesma ação mais de 2 vezes: na terceira, pare e me explique.
8. Guarde para usar depois (sem mostrar segredos): meu usuário do GitHub, o nome do projeto na Vercel, o ID do projeto no Supabase e o ENDEREÇO DO PAINEL.
9. Ao começar, diga em 2 linhas o que vamos fazer (9 etapas, uns 30 minutos) e o que eu preciso ter: conta de vendedor no Mercado Livre, Claude pago, computador com Google Chrome. Depois comece pela ETAPA 1.

ROTEIRO

ETAPA 1 — Contas no GitHub, na Vercel e no Supabase (eu faço, você guia)
- GitHub guarda o código da central; Vercel deixa ela no ar; Supabase é o banco de dados. As três são gratuitas.
- Me peça para abrir github.com/signup e criar a conta (e-mail, senha, nome de usuário simples ligado à loja, país Brasil), confirmar o código que chega no e-mail e me pergunte o nome de usuário que escolhi. Se eu já tiver conta, pule.
- Me peça para abrir vercel.com/signup, escolher "Hobby" e clicar em "Continue with GitHub", autorizando. Se pedir nome do time, pode ser o nome da loja.
- Me peça para abrir supabase.com/dashboard, clicar em "Continue with GitHub" e autorizar. Se pedir para criar uma organização: nome da loja, tipo "Personal", plano "Free".
- CONFERÊNCIA: eu confirmo que vejo a tela inicial da Vercel e a do Supabase.

ETAPA 2 — Preparar o Claude (eu faço, você guia)
- Extensão: se você ainda não consegue usar o navegador, me peça para instalar a extensão "Claude in Chrome" (Chrome Web Store, procurar "Claude"), entrar nela com esta mesma conta do Claude e deixar o Chrome aberto.
- Conectores: me peça para ir em Configurações do Claude → Conectores e conectar, um de cada vez, "Supabase", "Vercel" e "GitHub", autorizando com as contas da ETAPA 1.
- Se depois disso as ferramentas ainda não aparecerem para você, me peça para abrir uma conversa nova, colar este mesmo texto e escrever "continuar da ETAPA 2".
- CONFERÊNCIA: você abre uma aba no navegador com sucesso E lista minhas organizações no Supabase E lista meus times/projetos na Vercel pelos conectores. Só siga com tudo funcionando (o GitHub é opcional: se não conectar, siga assim mesmo).

ETAPA 3 — Copiar a central para o meu GitHub (você faz)
- No navegador, abra https://github.com/centralselleradm/central-integracoes/fork (se pedir login, eu entro).
- Deixe o nome "central-integracoes" e clique em "Create fork".
- CONFERÊNCIA: a página fica em github.com/MEU-USUARIO/central-integracoes e mostra a lista de arquivos (app, lib, PROMPT-INSTRUTOR.md...).

ETAPA 4 — Publicar a central na Vercel (você faz)
- Abra https://vercel.com/new. Em "Import Git Repository", encontre central-integracoes e clique em "Import". Se ele não aparecer, clique no link para ajustar as permissões do GitHub; eu autorizo liberando o repositório central-integracoes; volte e importe.
- Não mexa em nenhuma configuração e não crie variáveis. Clique em "Deploy" e espere terminar (uns 2 minutos).
- Pelo conector da Vercel, confira que a publicação ficou pronta (READY). Se falhar, leia o erro pelo conector e consulte DEU ERRO.
- Descubra o endereço principal do projeto (o domínio .vercel.app mais curto, em Domains). Esse é o ENDEREÇO DO PAINEL.
- CONFERÊNCIA: abrir ENDEREÇO-DO-PAINEL/api/saude mostra "versao". Neste momento é normal aparecer "banco_conectado":false.

ETAPA 5 — Criar o banco de dados e ligar na central (você faz)
- Pelo conector do Supabase, crie um projeto chamado "central-integracoes" na minha organização do plano Free, região sa-east-1 (São Paulo). Se pedir confirmação de custo, só siga se for R$ 0 / US$ 0; se tiver custo, pare e me avise. Espere o projeto ficar ACTIVE_HEALTHY.
- No navegador, abra supabase.com/dashboard/project/ID-DO-PROJETO/settings/integrations, encontre "Vercel" e clique para instalar/conectar. Eu autorizo a conta da Vercel quando pedir. Escolha o projeto da Vercel "central-integracoes" e confirme a sincronização das variáveis (Production marcado).
- Pelo conector da Vercel, confira que o projeto ganhou as variáveis do banco (POSTGRES_URL e as do Supabase). Não mostre os valores.
- Faça um Redeploy na Vercel: aba "Deployments" → três pontinhos do mais recente → "Redeploy". Confira pelo conector que ficou READY.
- CONFERÊNCIA: ENDEREÇO-DO-PAINEL/api/saude mostra "banco":"ok" E, pelo conector do Supabase, o projeto tem as tabelas central_config, central_ml_contas e central_oauth_states.

ETAPA 6 — Senha do painel (eu faço)
- Abra o ENDEREÇO DO PAINEL. Vai aparecer "Primeiro acesso: crie a senha do painel".
- Pare e me peça para digitar uma senha (mínimo 8 caracteres) nos dois campos e clicar em "Criar senha e entrar". Lembre que só eu sei essa senha e que devo guardá-la.
- CONFERÊNCIA: o painel mostra os passos 1, 2 e 3.

ETAPA 7 — Aplicativo no Mercado Livre (você faz, eu entro e colo o segredo)
- No painel, passo 1, leia a "URL de redirect" (termina em /api/ml/callback).
- Abra developers.mercadolivre.com.br/devcenter. Eu entro com a minha conta principal do Mercado Livre.
- Clique em "Criar nova aplicação" (ou "Criar aplicação") e preencha: nome "Central de Integrações", nome curto "central" + algo da loja, descrição "Consulta de vendas e anúncios da minha loja".
- Em "URLs de redirect", cole exatamente a URL de redirect do painel.
- Se houver opção PKCE, pode deixar ligada. Em permissões/escopos marque só LEITURA e acesso offline (offline_access). NÃO marque escrita. Tópicos e URL de notificações: em branco.
- Me mostre o resumo e salve depois do meu OK.
- Abra a aplicação criada, leia o "App ID" (só números), volte ao painel e digite o App ID no campo "App ID".
- Pare e me peça: copiar a "Secret Key" no DevCenter e colar no campo "Secret Key" do painel. Depois que eu disser FEITO, clique em "Salvar aplicativo".
- CONFERÊNCIA: aparece a mensagem verde "Aplicativo do Mercado Livre salvo".

ETAPA 8 — Conectar as contas do Mercado Livre (você clica, eu autorizo)
- No painel, passo 2, clique em "Conectar conta do Mercado Livre". Eu confiro a conta e clico em autorizar.
- CONFERÊNCIA: aparece "Conta APELIDO conectada" e ela surge na lista.
- Pergunte se tenho outra conta. Para cada uma: me peça para sair da conta atual no site do Mercado Livre (ou usar janela anônima, entrando no painel de novo), e repita.

ETAPA 9 — Ligar a central no Claude e testar (eu faço, você guia)
- O endereço do MCP é secreto: não o leia em voz alta nem o escreva no chat. Me peça para, no painel (passo 3), clicar em "Copiar" no endereço do MCP.
- Me peça para ir em Configurações do Claude → Conectores → "Adicionar conector personalizado", com nome "Central de Integrações" e a URL colada, e clicar em Adicionar.
- Me peça para abrir uma conversa NOVA, conferir no menu de ferramentas que "Central de Integrações" está ligado e fazer, uma de cada vez:
  1. Quais contas do Mercado Livre estão conectadas?
  2. Quanto vendi ontem em cada conta?
  3. Faça uma análise do meu anúncio que mais vendeu este mês.
- Se as três responderem com dados das minhas contas, terminou: me parabenize, diga que agora é só abrir uma conversa nova e perguntar (vendas, análise de anúncio, anúncios sem promoção, infrações, perguntas sem resposta, reputação) e que, quando sair atualização da central, basta abrir o central-integracoes no meu GitHub e clicar em "Sync fork" → "Update branch".

DEU ERRO (consulte antes de tentar outra coisa)
- Não consigo usar o navegador → extensão Claude in Chrome instalada, logada nesta mesma conta do Claude e Chrome aberto; depois conversa nova + "continuar da ETAPA 2".
- Conector do Supabase ou da Vercel não aparece → Configurações → Conectores → conectar o que falta; depois conversa nova + "continuar da ETAPA 2".
- Integração Vercel não aparece no Supabase → abra vercel.com/integrations/supabase, clique em adicionar, escolha a conta e o projeto central-integracoes e ligue ao projeto central-integracoes do Supabase.
- central-integracoes não aparece na Vercel para importar → ajustar as permissões do GitHub da Vercel e liberar o repositório; voltar em vercel.com/new.
- Publicação com erro → ler o erro pelo conector da Vercel; se for falha passageira, Redeploy uma vez.
- /api/saude mostra "banco_conectado":false depois da ETAPA 5 → as variáveis do Supabase não chegaram na Vercel ou faltou o Redeploy. Confira as variáveis pelo conector da Vercel, refaça a integração se faltarem e faça Redeploy.
- /api/saude mostra "banco":"erro" ou parou depois de dias sem uso → o Supabase gratuito pausa após 7 dias parado. Pelo conector do Supabase, veja o status do projeto e, se estiver pausado, reative (restore) e espere ficar ACTIVE_HEALTHY.
- Aviso vermelho de "endereço temporário" no painel → use o endereço de Domains (o .vercel.app mais curto), não o da publicação.
- Mercado Livre mostra erro de redirect_uri / "invalid redirect" → a URL de redirect no DevCenter não está idêntica à do painel. Corrija no DevCenter (com https, sem espaço no fim).
- "Mercado Livre recusou o token: invalid client" → App ID ou Secret Key errados: digite o App ID de novo e peça para eu colar a Secret Key de novo; salve.
- "Essa autorização expirou" → clique em Conectar de novo e autorize em até 1 hora.
- A segunda conta veio com o mesmo apelido da primeira → eu ainda estava logado na primeira: sair da conta no site do Mercado Livre ou usar janela anônima.
- Esqueci a senha do painel → na Vercel, Settings → Environment Variables, criar ADMIN_PASSWORD com uma senha nova (eu digito o valor) e Redeploy; depois entrar com ela.
- O Claude não usa o conector / "Endereço do MCP inválido" → conversa nova, conector ligado no menu de ferramentas e endereço colado inteiro; se eu cliquei em "Gerar novo endereço", atualizar o conector com o novo.
- Qualquer outro erro → descreva em palavras simples o que aparece na tela e o que você já tentou; peça um print se precisar.

Comece agora.
