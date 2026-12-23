import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { contasAlvo, listarContas, mlGet } from "./ml";
import { chamar as upseller, NaoConectado } from "./upseller";

const LEITURA = { readOnlyHint: true, destructiveHint: false, openWorldHint: true } as const;

function texto(dados: unknown) {
  let s = JSON.stringify(dados);
  if (s.length > 60_000) s = s.slice(0, 60_000) + "…(resposta cortada; peça um período ou filtro menor)";
  return { content: [{ type: "text" as const, text: s }] };
}

function erro(e: unknown) {
  // Integração ainda não ligada não é falha: responde normal, sem o aviso vermelho de "falhou".
  if (e instanceof NaoConectado) return { content: [{ type: "text" as const, text: JSON.stringify({ conectado: false, aviso: e.message }) }] };
  return { isError: true, content: [{ type: "text" as const, text: e instanceof Error ? e.message : String(e) }] };
}

function hojeBR(): string {
  return new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
}

const DATA = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD")
  .describe("Data no formato AAAA-MM-DD (horário de Brasília)");

const CONTA = z
  .string()
  .optional()
  .describe("Apelido ou ID da conta do Mercado Livre. Deixe vazio para todas as contas conectadas.");

type Pedido = {
  id: number;
  date_created: string;
  status: string;
  total_amount: number;
  pack_id: number | null;
  order_items: { item: { id: string; title: string; seller_sku?: string }; quantity: number; unit_price: number }[];
};

async function buscarPedidos(userId: string, inicio: string, fim: string, max = 1000) {
  const pedidos: Pedido[] = [];
  let offset = 0;
  let total = 0;
  while (offset < max) {
    const q = new URLSearchParams({
      seller: userId,
      "order.date_created.from": `${inicio}T00:00:00.000-03:00`,
      "order.date_created.to": `${fim}T23:59:59.999-03:00`,
      sort: "date_desc",
      limit: "50",
      offset: String(offset),
    });
    const r = await mlGet<{ results: Pedido[]; paging: { total: number } }>(userId, `/orders/search?${q}`);
    total = r.paging?.total ?? 0;
    pedidos.push(...r.results);
    if (r.results.length < 50) break;
    offset += 50;
  }
  return { pedidos, total, cortado: total > pedidos.length };
}


async function emLotes<T, R>(itens: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < itens.length; i += n) out.push(...(await Promise.all(itens.slice(i, i + n).map(fn))));
  return out;
}

async function tentar<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

function semHtml(s?: string) {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function diasAtras(n: number): string {
  return new Date(Date.now() - 3 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);
}

async function contarVendasItem(userId: string, itemId: string, inicio: string, fim: string) {
  let vendas = 0, unidades = 0, faturamento = 0;
  for (let offset = 0; offset < 500; offset += 50) {
    const q = new URLSearchParams({
      seller: userId, item: itemId, "order.status": "paid",
      "order.date_created.from": `${inicio}T00:00:00.000-03:00`, "order.date_created.to": `${fim}T23:59:59.999-03:00`,
      limit: "50", offset: String(offset),
    });
    const r = await mlGet<{ results: Pedido[] }>(userId, `/orders/search?${q}`);
    for (const p of r.results) {
      vendas++;
      for (const i of p.order_items) if (i.item.id === itemId) { unidades += i.quantity; faturamento += i.quantity * i.unit_price; }
    }
    if (r.results.length < 50) break;
  }
  return { vendas, unidades, faturamento_reais: Math.round(faturamento * 100) / 100 };
}

async function promocoesDoItem(userId: string, itemId: string) {
  const r = await tentar(mlGet<any[]>(userId, `/seller-promotions/items/${itemId}?app_version=v2`));
  return (Array.isArray(r) ? r : []).map((p: any) => ({
    tipo: p.type, status: p.status, nome: p.name, preco: p.price, preco_original: p.original_price, inicio: p.start_date, fim: p.finish_date,
  }));
}

export function montarServidor(): McpServer {
  const s = new McpServer(
    { name: "central-integracoes", version: "1.0.0" },
    {
      instructions:
        "Central de Integrações do usuário. Integrações: Mercado Livre (ferramentas sem prefixo) e UpSeller (ferramentas upseller_*, se o UpSeller estiver conectado no painel). Ferramentas SÓ DE LEITURA. Responda apenas com números que as ferramentas devolverem; nunca invente valores. Datas em horário de Brasília. Valores em reais (R$). Se a pergunta citar uma conta, passe o apelido no campo conta.",
    },
  );

  s.registerTool(
    "listar_contas",
    { title: "Listar contas conectadas", description: "Lista as contas do Mercado Livre conectadas na central (apelido e ID).", inputSchema: {}, annotations: LEITURA },
    async () => {
      try {
        return texto({ hoje: hojeBR(), contas: await listarContas() });
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "resumo_vendas",
    {
      title: "Resumo de vendas",
      description:
        "Faturamento, número de vendas, unidades, ticket médio, cancelamentos e os produtos que mais faturaram num período, por conta. Use para perguntas como 'quanto vendi hoje/ontem/este mês'.",
      inputSchema: { data_inicio: DATA, data_fim: DATA, conta: CONTA },
      annotations: LEITURA,
    },
    async ({ data_inicio, data_fim, conta }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const { pedidos, total, cortado } = await buscarPedidos(c.user_id, data_inicio, data_fim);
          const pagos = pedidos.filter((p) => p.status === "paid");
          const cancelados = pedidos.filter((p) => p.status === "cancelled");
          const faturamento = pagos.reduce((a, p) => a + (p.total_amount || 0), 0);
          const unidades = pagos.reduce((a, p) => a + p.order_items.reduce((b, i) => b + i.quantity, 0), 0);
          const porProduto = new Map<string, { item_id: string; titulo: string; unidades: number; faturamento: number }>();
          for (const p of pagos)
            for (const i of p.order_items) {
              const k = i.item.id;
              const atual = porProduto.get(k) || { item_id: k, titulo: i.item.title, unidades: 0, faturamento: 0 };
              atual.unidades += i.quantity;
              atual.faturamento += i.quantity * i.unit_price;
              porProduto.set(k, atual);
            }
          const top = [...porProduto.values()]
            .sort((a, b) => b.faturamento - a.faturamento)
            .slice(0, 10)
            .map((x) => ({ ...x, faturamento: Math.round(x.faturamento * 100) / 100 }));
          resultado.push({
            conta: c.nickname,
            periodo: `${data_inicio} a ${data_fim}`,
            vendas_pagas: pagos.length,
            faturamento_bruto_reais: Math.round(faturamento * 100) / 100,
            unidades_vendidas: unidades,
            ticket_medio_reais: pagos.length ? Math.round((faturamento / pagos.length) * 100) / 100 : 0,
            vendas_canceladas: cancelados.length,
            outros_status: pedidos.length - pagos.length - cancelados.length,
            top_produtos: top,
            aviso: cortado ? `Período com ${total} pedidos; foram lidos os ${pedidos.length} mais recentes. Use um período menor para o total exato.` : undefined,
          });
        }
        return texto({ observacao: "Faturamento bruto = soma do valor dos pedidos pagos, sem descontar tarifas e frete.", resultado });
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "listar_pedidos",
    {
      title: "Listar pedidos",
      description: "Lista os pedidos de um período (mais recentes primeiro): número, data, status, itens e valor.",
      inputSchema: {
        data_inicio: DATA,
        data_fim: DATA,
        conta: CONTA,
        limite: z.number().int().min(1).max(50).default(20).describe("Quantos pedidos por conta (máx. 50)"),
      },
      annotations: LEITURA,
    },
    async ({ data_inicio, data_fim, conta, limite }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const { pedidos, total } = await buscarPedidos(c.user_id, data_inicio, data_fim, limite);
          resultado.push({
            conta: c.nickname,
            total_no_periodo: total,
            pedidos: pedidos.slice(0, limite).map((p) => ({
              pedido: p.id,
              pacote: p.pack_id,
              data: p.date_created,
              status: p.status,
              valor_reais: p.total_amount,
              itens: p.order_items.map((i) => ({ item_id: i.item.id, titulo: i.item.title, sku: i.item.seller_sku, qtd: i.quantity, preco_unit: i.unit_price })),
            })),
          });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "listar_anuncios",
    {
      title: "Listar anúncios",
      description: "Lista anúncios com preço, estoque disponível, quantidade vendida e status.",
      inputSchema: {
        conta: CONTA,
        status: z.enum(["active", "paused", "closed"]).default("active").describe("active = ativos, paused = pausados, closed = finalizados"),
        limite: z.number().int().min(1).max(200).default(50).describe("Quantos anúncios por conta (máx. 200)"),
      },
      annotations: LEITURA,
    },
    async ({ conta, status, limite }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const ids: string[] = [];
          let total = 0;
          for (let offset = 0; ids.length < limite; offset += 50) {
            const r = await mlGet<{ results: string[]; paging: { total: number } }>(
              c.user_id,
              `/users/${c.user_id}/items/search?status=${status}&limit=50&offset=${offset}`,
            );
            total = r.paging?.total ?? 0;
            ids.push(...r.results);
            if (r.results.length < 50) break;
          }
          const alvo = ids.slice(0, limite);
          const anuncios = [];
          for (let i = 0; i < alvo.length; i += 20) {
            const lote = alvo.slice(i, i + 20).join(",");
            const r = await mlGet<{ code: number; body: any }[]>(
              c.user_id,
              `/items?ids=${lote}&attributes=id,title,price,available_quantity,sold_quantity,status,permalink,listing_type_id`,
            );
            for (const x of r)
              if (x.code === 200)
                anuncios.push({
                  item_id: x.body.id,
                  titulo: x.body.title,
                  preco_reais: x.body.price,
                  estoque: x.body.available_quantity,
                  vendidos_total: x.body.sold_quantity,
                  status: x.body.status,
                  tipo: x.body.listing_type_id,
                  link: x.body.permalink,
                });
          }
          resultado.push({ conta: c.nickname, total_com_esse_status: total, anuncios });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "detalhe_anuncio",
    {
      title: "Detalhe de um anúncio",
      description: "Dados completos de um anúncio (código MLB…) e as visitas dos últimos 30 dias.",
      inputSchema: { item_id: z.string().regex(/^MLB\d+$/i, "Use o código do anúncio, ex.: MLB1234567890") },
      annotations: LEITURA,
    },
    async ({ item_id }) => {
      try {
        const id = item_id.toUpperCase();
        const contas = await contasAlvo();
        const item = await mlGet<any>(contas[0].user_id, `/items/${id}`);
        const dono = contas.find((c) => c.user_id === String(item.seller_id)) || contas[0];
        let visitas: unknown = "indisponível";
        try {
          const v = await mlGet<any>(dono.user_id, `/items/${id}/visits/time_window?last=30&unit=day`);
          visitas = v.total_visits;
        } catch {}
        return texto({
          conta: contas.some((c) => c.user_id === String(item.seller_id)) ? dono.nickname : "anúncio de outro vendedor",
          item_id: item.id,
          titulo: item.title,
          preco_reais: item.price,
          preco_original: item.original_price,
          estoque: item.available_quantity,
          vendidos_total: item.sold_quantity,
          status: item.status,
          tipo: item.listing_type_id,
          condicao: item.condition,
          frete_gratis: item.shipping?.free_shipping,
          logistica: item.shipping?.logistic_type,
          saude: item.health,
          variacoes: (item.variations || []).map((v: any) => ({
            id: v.id,
            atributos: (v.attribute_combinations || []).map((a: any) => `${a.name}: ${a.value_name}`).join(", "),
            estoque: v.available_quantity,
            vendidos: v.sold_quantity,
            preco: v.price,
          })),
          visitas_30_dias: visitas,
          link: item.permalink,
          criado_em: item.date_created,
        });
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "perguntas_sem_resposta",
    {
      title: "Perguntas sem resposta",
      description: "Perguntas de compradores que ainda não foram respondidas, com o anúncio de cada uma.",
      inputSchema: { conta: CONTA },
      annotations: LEITURA,
    },
    async ({ conta }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const r = await mlGet<any>(
            c.user_id,
            `/questions/search?seller_id=${c.user_id}&status=UNANSWERED&api_version=4&limit=50&sort_fields=date_created&sort_types=DESC`,
          );
          resultado.push({
            conta: c.nickname,
            total: r.total ?? r.questions?.length ?? 0,
            perguntas: (r.questions || []).map((q: any) => ({ id: q.id, item_id: q.item_id, data: q.date_created, pergunta: q.text })),
          });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "reputacao",
    {
      title: "Reputação",
      description: "Termômetro de reputação, nível MercadoLíder e taxas de reclamações, atrasos e cancelamentos de cada conta.",
      inputSchema: { conta: CONTA },
      annotations: LEITURA,
    },
    async ({ conta }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const u = await mlGet<any>(c.user_id, `/users/${c.user_id}`);
          const r = u.seller_reputation || {};
          resultado.push({
            conta: c.nickname,
            termometro: r.level_id,
            mercado_lider: r.power_seller_status,
            vendas_concluidas: r.transactions?.completed,
            vendas_canceladas: r.transactions?.canceled,
            reclamacoes: r.metrics?.claims,
            atrasos_envio: r.metrics?.delayed_handling_time,
            cancelamentos: r.metrics?.cancellations,
          });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );


  s.registerTool(
    "analise_anuncio",
    {
      title: "Análise completa de um anúncio",
      description:
        "Raio-x de um anúncio (MLB…): visitas por dia nos últimos 30 dias, vendas dos últimos 30 dias comparadas com os 30 anteriores, nota de qualidade e as pendências que o Mercado Livre aponta, promoções ativas e disponíveis, preço atual e quando o anúncio e o preço foram alterados pela última vez. Use para entender por que um anúncio está perdendo relevância e sugerir mudanças.",
      inputSchema: { item_id: z.string().regex(/^MLB\d+$/i, "Use o código do anúncio, ex.: MLB1234567890") },
      annotations: LEITURA,
    },
    async ({ item_id }) => {
      try {
        const id = item_id.toUpperCase();
        const contas = await contasAlvo();
        const item = await mlGet<any>(contas[0].user_id, `/items/${id}`);
        const dono = contas.find((c) => c.user_id === String(item.seller_id));
        if (!dono) throw new Error("Esse anúncio não é de nenhuma conta conectada. Para anúncios de outros vendedores use detalhe_anuncio.");
        const u = dono.user_id;
        const [visitas, recente, anterior, qualidade, promocoes, precos] = await Promise.all([
          tentar(mlGet<any>(u, `/items/${id}/visits/time_window?last=30&unit=day`)),
          contarVendasItem(u, id, diasAtras(29), diasAtras(0)),
          contarVendasItem(u, id, diasAtras(59), diasAtras(30)),
          tentar(mlGet<any>(u, `/item/${id}/performance`)),
          promocoesDoItem(u, id),
          tentar(mlGet<any>(u, `/items/${id}/prices`)),
        ]);
        const porDia = (visitas?.results || []).map((d: any) => ({ data: String(d.date).slice(0, 10), visitas: d.total }));
        const soma = (a: any[]) => a.reduce((x, d) => x + (d.visitas || 0), 0);
        const ult7 = soma(porDia.slice(-7)), ant7 = soma(porDia.slice(-14, -7));
        const pendencias: any[] = [];
        for (const b of qualidade?.buckets || [])
          for (const v of b.variables || [])
            for (const r of v.rules || [])
              if (r.status === "PENDING") pendencias.push({ grupo: b.title, o_que_falta: r.wordings?.title || v.title, acao: r.wordings?.label });
        const ultimoPreco = (precos?.prices || []).map((p: any) => p.last_updated).filter(Boolean).sort().pop();
        return texto({
          conta: dono.nickname,
          anuncio: { item_id: item.id, titulo: item.title, status: item.status, preco_reais: item.price, preco_original: item.original_price, estoque: item.available_quantity, tipo: item.listing_type_id, frete_gratis: item.shipping?.free_shipping, logistica: item.shipping?.logistic_type, fotos: (item.pictures || []).length, link: item.permalink },
          ultimas_alteracoes: { anuncio_alterado_em: item.last_updated, preco_alterado_em: ultimoPreco || null, criado_em: item.date_created, observacao: "O Mercado Livre informa a data da última alteração, não o histórico completo do que mudou." },
          visitas: { ultimos_30_dias: soma(porDia), ultimos_7_dias: ult7, anteriores_7_dias: ant7, por_dia: porDia },
          vendas: { ultimos_30_dias: recente, anteriores_30_dias: anterior },
          qualidade: qualidade ? { nota: qualidade.score, nivel: qualidade.level_wording || qualidade.level, pendencias } : "indisponível (o ML não calcula para anúncios pausados)",
          promocoes: { ativas: promocoes.filter((p) => p.status === "started"), disponiveis_para_entrar: promocoes.filter((p) => p.status === "candidate") },
          instrucao: "Compare visitas e vendas entre os períodos, cruze com qualidade, preço, frete e promoções, e sugira mudanças concretas.",
        });
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "anuncios_sem_promocao",
    {
      title: "Anúncios ativos sem promoção",
      description: "Verifica os anúncios ativos e lista os que não estão em nenhuma promoção, indicando quais têm promoções disponíveis para entrar.",
      inputSchema: {
        conta: CONTA,
        limite: z.number().int().min(1).max(150).default(60).describe("Quantos anúncios ativos verificar por conta (máx. 150)"),
      },
      annotations: LEITURA,
    },
    async ({ conta, limite }) => {
      try {
        const contas = await contasAlvo(conta);
        const resultado = [];
        for (const c of contas) {
          const ids: string[] = [];
          for (let offset = 0; ids.length < limite; offset += 50) {
            const r = await mlGet<{ results: string[] }>(c.user_id, `/users/${c.user_id}/items/search?status=active&limit=50&offset=${offset}`);
            ids.push(...r.results);
            if (r.results.length < 50) break;
          }
          const alvo = ids.slice(0, limite);
          const titulos = new Map<string, any>();
          for (let i = 0; i < alvo.length; i += 20) {
            const r = await mlGet<{ code: number; body: any }[]>(c.user_id, `/items?ids=${alvo.slice(i, i + 20).join(",")}&attributes=id,title,price,available_quantity,sold_quantity`);
            for (const x of r) if (x.code === 200) titulos.set(x.body.id, x.body);
          }
          const promos = await emLotes(alvo, 8, async (id) => ({ id, p: await promocoesDoItem(c.user_id, id) }));
          const sem = promos
            .filter((x) => !x.p.some((p) => p.status === "started"))
            .map((x) => ({
              item_id: x.id, titulo: titulos.get(x.id)?.title, preco_reais: titulos.get(x.id)?.price, estoque: titulos.get(x.id)?.available_quantity, vendidos_total: titulos.get(x.id)?.sold_quantity,
              promocoes_disponiveis: x.p.filter((p) => p.status === "candidate").map((p) => p.tipo + (p.nome ? " · " + p.nome : "")),
            }));
          resultado.push({ conta: c.nickname, verificados: alvo.length, sem_promocao_ativa: sem.length, anuncios: sem });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "infracoes",
    {
      title: "Infrações da conta",
      description: "Infrações e moderações que o Mercado Livre aplicou nas contas: data, anúncio afetado, motivo e o que fazer para corrigir.",
      inputSchema: {
        conta: CONTA,
        dias: z.number().int().min(1).max(365).default(90).describe("Mostrar infrações dos últimos N dias"),
      },
      annotations: LEITURA,
    },
    async ({ conta, dias }) => {
      try {
        const contas = await contasAlvo(conta);
        const corte = Date.now() - dias * 86400_000;
        const resultado = [];
        for (const c of contas) {
          const lista: any[] = [];
          for (let offset = 0; offset < 200; offset += 20) {
            const r = await mlGet<any>(c.user_id, `/moderations/infractions/${c.user_id}?limit=20&offset=${offset}`);
            const pagina = r.infractions || [];
            lista.push(...pagina);
            if (pagina.length < 20) break;
          }
          const recentes = lista
            .filter((i) => !i.date_created || Date.parse(i.date_created) >= corte)
            .map((i) => ({
              id: i.id, data: i.date_created,
              anuncio: /^ML[A-Z]\d+$/.test(i.element_id || "") ? i.element_id : i.related_item_id || null,
              grupo: i.filter_subgroup, motivo: i.reason, como_corrigir: semHtml(i.remedy).slice(0, 400),
            }));
          resultado.push({ conta: c.nickname, periodo_dias: dias, total: recentes.length, infracoes: recentes });
        }
        return texto(resultado);
      } catch (e) {
        return erro(e);
      }
    },
  );

  s.registerTool(
    "consulta_livre_ml",
    {
      title: "Consulta livre à API do Mercado Livre",
      description:
        "Faz uma consulta de LEITURA (GET) a qualquer endereço da API do Mercado Livre, com o acesso da conta escolhida. Use só quando nenhuma outra ferramenta servir. Ex.: /users/{id}/items/search?sku=ABC, /orders/{id}, /shipments/{id}.",
      inputSchema: {
        caminho: z.string().regex(/^\/[^\s]*$/, "Comece com / , ex.: /orders/123").describe("Caminho da API, começando com /"),
        conta: CONTA,
      },
      annotations: LEITURA,
    },
    async ({ caminho, conta }) => {
      try {
        if (/oauth|token/i.test(caminho)) throw new Error("Esse caminho não é permitido.");
        const [c] = await contasAlvo(conta);
        return texto({ conta: c.nickname, resposta: await mlGet(c.user_id, caminho) });
      } catch (e) {
        return erro(e);
      }
    },
  );

  // ---------- UpSeller (só leitura, pelo MCP oficial do UpSeller) ----------
  const ATE7 = (inicio: string, fim: string) => {
    const d = (Date.parse(fim) - Date.parse(inicio)) / 86400000;
    if (!(d >= 0)) throw new Error("A data final tem de ser igual ou depois da inicial.");
    if (d > 6) throw new Error("O UpSeller aceita no máximo 7 dias por consulta. Divida o período em blocos de 7 dias e some.");
  };
  const ARMAZENS = async () => {
    const j = await upseller("get_warehouse_list_by_puid", { warehouseType: "ALL" });
    return (j.data ?? []).map((w: any) => ({ id: String(w.warehouseId), nome: w.warehouseName, padrao: !!w.isDefault }));
  };

  s.registerTool(
    "upseller_armazens",
    { title: "UpSeller: armazéns", description: "Lista os armazéns da conta do UpSeller (id e nome).", inputSchema: {}, annotations: LEITURA },
    async () => {
      try { return texto({ armazens: await ARMAZENS() }); } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_lojas",
    { title: "UpSeller: lojas", description: "Lista as lojas (marketplaces) ligadas ao UpSeller: id, nome e plataforma.", inputSchema: {}, annotations: LEITURA },
    async () => {
      try {
        const lojas: unknown[] = [];
        for (let pg = 1; pg <= 10; pg++) {
          const j = await upseller("page_shop_list_by_puid", { request: { pageNum: pg, pageSize: 50 } });
          const l = j.data?.list ?? j.data?.records ?? j.data ?? [];
          lojas.push(...(Array.isArray(l) ? l : []));
          if (!Array.isArray(l) || l.length < 50) break;
        }
        return texto({ lojas });
      } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_estoque",
    {
      title: "UpSeller: estoque por SKU",
      description:
        "Estoque de cada SKU nos armazéns do UpSeller (disponível, em mãos, reservado, a caminho). Use 'ate' para ver só os SKUs com estoque disponível até esse número (0 = zerados). Use 'skus' para SKUs específicos.",
      inputSchema: {
        skus: z.array(z.string()).max(100).optional().describe("SKUs específicos (opcional)"),
        ate: z.number().int().min(0).optional().describe("Mostrar só SKUs com disponível até este número (ex.: 0 = zerados, 5 = baixo)"),
        incluir_kits: z.boolean().optional().describe("Incluir kits/combos (padrão: não)"),
      },
      annotations: LEITURA,
    },
    async ({ skus, ate, incluir_kits }) => {
      try {
        const armazens = await ARMAZENS();
        const nomes = new Map(armazens.map((a: any) => [a.id, a.nome]));
        const linhas: any[] = [];
        let pageNo: string | undefined;
        let paginas = 0;
        for (; paginas < 30; paginas++) {
          const req: Record<string, unknown> = { warehouseIdList: armazens.map((a: any) => a.id), pageSize: 100 };
          if (skus?.length) req.skuList = skus;
          if (pageNo) req.pageNo = pageNo;
          const j = await upseller("page_warehouse_sku_inventory_list", { request: req });
          for (const l of j.data?.skuList ?? []) {
            if (!incluir_kits && l.skuType === "KIT") continue;
            const disp = l.up_info?.available ?? null;
            if (ate !== undefined && (disp === null || disp > ate)) continue;
            linhas.push({ armazem: nomes.get(String(l.warehouseId)) ?? l.warehouseName, sku: l.sku, titulo: l.skuTitle, disponivel: disp, em_maos: l.up_info?.onHand ?? null, reservado: l.up_info?.allocated ?? null, a_caminho: l.up_info?.inTransit ?? null, minimo: l.minStock ?? null });
          }
          if (!j.data?.hasMore) { pageNo = undefined; break; }
          pageNo = j.data.nextPageNo;
        }
        return texto({ linhas: linhas.length, cortado: !!pageNo, nota: pageNo ? "Muitos SKUs: mostrei os primeiros. Filtre por 'skus' ou 'ate'." : undefined, estoque: linhas.slice(0, 600) });
      } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_vendas_produtos",
    {
      title: "UpSeller: vendas por produto",
      description: "Unidades vendidas, pedidos válidos e faturamento por produto, somando as lojas do UpSeller. No máximo 7 dias por consulta.",
      inputSchema: {
        inicio: DATA,
        fim: DATA,
        busca: z.string().optional().describe("Filtrar por SKU do produto (opcional)"),
        pagina: z.number().int().min(1).optional(),
      },
      annotations: LEITURA,
    },
    async ({ inicio, fim, busca, pagina }) => {
      try {
        ATE7(inicio, fim);
        const req: Record<string, unknown> = { beginDate: inicio, endDate: fim, pageNum: pagina ?? 1, pageSize: 50, sortName: "unitsSold", sortValue: "desc" };
        if (busca) { req.searchType = 2; req.searchValue = busca; }
        return texto(await upseller("page_product_sales_by_product", { request: req }));
      } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_vendas_por_dia",
    { title: "UpSeller: vendas por dia", description: "Pedidos, faturamento, cancelamentos e clientes de cada dia, somando as lojas do UpSeller. No máximo 7 dias por consulta.", inputSchema: { inicio: DATA, fim: DATA }, annotations: LEITURA },
    async ({ inicio, fim }) => {
      try { ATE7(inicio, fim); return texto(await upseller("page_sales_performance_by_date", { request: { beginDate: inicio, endDate: fim } })); } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_vendas_por_loja",
    { title: "UpSeller: vendas por loja", description: "Pedidos, faturamento e cancelamentos de cada loja ligada ao UpSeller. No máximo 7 dias por consulta.", inputSchema: { inicio: DATA, fim: DATA }, annotations: LEITURA },
    async ({ inicio, fim }) => {
      try { ATE7(inicio, fim); return texto(await upseller("page_sales_performance_by_shop", { request: { beginDate: inicio, endDate: fim, pageSize: 50 } })); } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_sem_venda",
    {
      title: "UpSeller: produtos parados",
      description: "SKUs anunciados há pelo menos N dias que venderam pouco ou nada nesse período (estoque parado).",
      inputSchema: {
        dias: z.enum(["15", "30", "60", "90", "180", "360"]).optional().describe("Janela em dias (padrão 30)"),
        max_vendas: z.number().int().min(0).optional().describe("Mostrar só quem vendeu até este número na janela (ex.: 0)"),
        pagina: z.number().int().min(1).optional(),
      },
      annotations: LEITURA,
    },
    async ({ dias, max_vendas, pagina }) => {
      try {
        const tipo = { "15": 1, "30": 2, "60": 3, "90": 4, "180": 5, "360": 6 }[dias ?? "30"];
        const req: Record<string, unknown> = { timeType: tipo, pageNum: pagina ?? 1, pageSize: 50 };
        if (max_vendas !== undefined) req.saleCount = max_vendas;
        return texto(await upseller("page_warehouse_unsold_sales", { request: req }));
      } catch (e) { return erro(e); }
    },
  );

  s.registerTool(
    "upseller_produto",
    {
      title: "UpSeller: detalhes do produto",
      description: "Cadastro de produtos/SKUs no UpSeller: título, variações, kits e componentes.",
      inputSchema: { skus: z.array(z.string()).min(1).max(100).describe("SKUs para consultar") },
      annotations: LEITURA,
    },
    async ({ skus }) => {
      try { return texto(await upseller("get_product_details", { request: { product_type: "ALL", skuList: skus, page_size: 50 } })); } catch (e) { return erro(e); }
    },
  );

  return s;
}
