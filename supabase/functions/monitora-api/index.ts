// monitora-api: servidor MCP (conector) + REST simples com os dados do Monitora APS de Itacarambi.
// Autenticacao: ?chave=<chave da API> na URL ou Authorization: Bearer <chave> (hash em monitora.chaves, tipo 'api' ou 'api_<nome>').
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 4 });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const out = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b, (_k, v) => (typeof v === "bigint" ? Number(v) : v)), {
    status: s, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function autorizado(req: Request) {
  const u = new URL(req.url);
  const k = (u.searchParams.get("chave") || (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "")).trim();
  if (!k) return false;
  return (await sql`select 1 from monitora.chaves where tipo like 'api%' and hash = ${await sha256(k)}`).length > 0;
}

// Toda leitura roda numa transacao somente leitura, com o papel monitora_leitor.
async function ro(q: string, p: unknown[] = []) {
  return await sql.begin("read only", async (tx) => {
    await tx.unsafe("set local role monitora_leitor");
    await tx.unsafe("set local statement_timeout = '25s'");
    return await tx.unsafe(q, p as never[]);
  });
}

const PID = "coalesce(nullif(cns,''), nullif(cpf,''), id)";
const RX = {
  hipertensao: "(ciap ~ '(^|[^A-Z0-9])K8[67]' or cid10 ~ '(^|[^A-Z0-9])I1[0-5]')",
  diabetes: "(ciap ~ '(^|[^A-Z0-9])T(89|90)' or cid10 ~ '(^|[^A-Z0-9])E1[0-4]')",
  gestantes: "(ciap ~ '(^|[^A-Z0-9])W(78|84)' or cid10 ~ '(^|[^A-Z0-9])(Z3[45]|O[0-9])')",
  puerperas: "(ciap ~ '(^|[^A-Z0-9])W18' or cid10 ~ '(^|[^A-Z0-9])Z39')",
  saude_mental: "(ciap ~ '(^|[^A-Z0-9])P[0-9]' or cid10 ~ '(^|[^A-Z0-9])F[0-9]')",
  planejamento_familiar: "(ciap ~ '(^|[^A-Z0-9])W1[0-5]' or cid10 ~ '(^|[^A-Z0-9])Z30')",
};

const hoje = () => new Date().toISOString().slice(0, 10);
const eqArg = (e?: string) => (e ? String(e).toUpperCase().replace(/^EQUIPE\s+/, "") : null);

async function descrever() {
  const cols = await ro(`select table_name as tabela, string_agg(column_name || ' ' || data_type, ', ' order by ordinal_position) as colunas
    from information_schema.columns where table_schema = 'monitora' and table_name <> 'chaves' group by table_name order by 1`);
  const sinc = await ro(`select tabela, linhas, atualizado_em from monitora.sincronizacoes order by 1`);
  const eq = await ro(`select id, nome, unidade, ine, cnes from monitora.equipes order by 1`);
  const dic = await ro(`select campo, codigo, descricao from monitora.dicionario order by 1, 2`);
  const periodos = await ro(`select 'atendimentos' t, min(data), max(data) from monitora.atendimentos union all
    select 'visitas', min(data), max(data) from monitora.visitas union all
    select 'procedimentos', min(data), max(data) from monitora.procedimentos union all
    select 'odonto', min(data), max(data) from monitora.odonto union all
    select 'coletivas', min(data), max(data) from monitora.coletivas`);
  return {
    sobre: "Dados do Monitora APS (Atencao Primaria de Itacarambi/MG): fichas do e-SUS APS importadas, cadastro de familias/pessoas e listas nominais dos indicadores C1-C7 (Saude Brasil 360). Todas as tabelas estao no esquema 'monitora'. Use consultar_sql para perguntas que as outras ferramentas nao cobrem.",
    dicas: [
      "Equipe de uma ficha: use as visoes monitora.v_atendimentos e monitora.v_visitas (coluna equipe = id da equipe, ex. 'AZUL'); ou ligue ine com monitora.equipes.ine (compare ltrim(ine,'0')).",
      "Pessoa unica: coalesce(nullif(cns,''), nullif(cpf,''), id). Ligue fichas ao cadastro por cpf ou cns em monitora.pessoas.",
      "ciap e cid10 podem ter mais de um codigo separados por virgula; use regex, ex. ciap ~ 'K8[67]'.",
      "Condicoes: ver campo 'condicao' do dicionario. Medicos: cbo like '225%'. Enfermeiros: cbo like '2235%'. ACS: cbo '515105'.",
      "procs (procedimentos, odonto) e motivos (visitas) sao arrays de texto: use 'codigo' = any(procs) ou unnest(procs).",
      "indicadores: uma linha por indicador x competencia x equipe ('ALL' = municipio). pendencias: pessoas da lista nominal com boas praticas pendentes (letras A, B, C... = itens do indicador, ver cobertura em indicadores).",
    ],
    periodo_dos_dados: periodos,
    ultima_sincronizacao: sinc,
    equipes: eq,
    tabelas: cols,
    dicionario: dic,
  };
}

async function resumo(a: Record<string, string>) {
  const de = a.de || "2000-01-01", ate = a.ate || hoje(), eq = eqArg(a.equipe);
  const cond = Object.entries(RX).map(([k, r]) =>
    `count(*) filter (where ${r}) as ${k}_atend, count(distinct ${PID}) filter (where ${r}) as ${k}_pessoas`).join(",\n");
  const [at] = await ro(`select count(*) total, count(distinct ${PID}) pessoas,
      count(*) filter (where cbo like '225%') medicos, count(*) filter (where cbo = '225142') medicos_esf,
      count(*) filter (where cbo like '2235%') enfermeiros, count(*) filter (where cbo = '251510') psicologia,
      count(*) filter (where cbo = '223810') fonoaudiologia, count(*) filter (where cbo = '223710') nutricao,
      count(*) filter (where local_atend = '4') domiciliares,
      count(*) filter (where tipo_atend in ('1','2')) agendados, count(*) filter (where tipo_atend in ('4','5','6')) demanda_espontanea,
      count(distinct ${PID}) filter (where idade < 2) criancas_menores_2_pessoas,
      count(distinct ${PID}) filter (where idade < 12) criancas_menores_12_pessoas,
      count(distinct ${PID}) filter (where idade >= 60) idosos_pessoas,
      ${cond}
    from monitora.v_atendimentos where data between $1 and $2 and ($3::text is null or equipe = $3)`, [de, ate, eq]);
  const [vi] = await ro(`select count(*) total, count(*) filter (where desfecho = '1') realizadas,
      count(*) filter (where desfecho = '3') ausente, count(*) filter (where desfecho = '2') recusadas,
      count(distinct ${PID}) pessoas, count(distinct prof_cns) acs
    from monitora.v_visitas where data between $1 and $2 and ($3::text is null or equipe = $3)`, [de, ate, eq]);
  const [pr] = await ro(`select count(*) fichas, coalesce(sum(cardinality(procs)),0) procedimentos,
      count(*) filter (where '0301100039' = any(procs)) afericao_pa, count(*) filter (where '0101040024' = any(procs)) antropometria,
      count(*) filter (where '0214010015' = any(procs)) glicemia_capilar, count(*) filter (where '0301100284' = any(procs)) curativos,
      count(*) filter (where '0201020033' = any(procs)) coleta_preventivo,
      count(*) filter (where exists (select 1 from unnest(procs) x where x like '021401%' and x <> '0214010015')) testes_rapidos
    from monitora.procedimentos p left join monitora.equipes e on ltrim(e.ine,'0') = ltrim(p.ine,'0')
    where data between $1 and $2 and ($3::text is null or e.id = $3)`, [de, ate, eq]);
  const [od] = await ro(`select count(*) atendimentos, count(distinct coalesce(nullif(o.cns,''), o.id)) pessoas,
      count(*) filter (where tipo_consulta = '1') primeiras_consultas, count(distinct cns) filter (where gestante) gestantes,
      coalesce(sum(cardinality(procs)),0) procedimentos
    from monitora.odonto o left join monitora.equipes e on ltrim(e.ine,'0') = ltrim(o.ine,'0')
    where data between $1 and $2 and ($3::text is null or e.id = $3)`, [de, ate, eq]);
  const [co] = await ro(`select count(*) atividades, coalesce(sum(num_participantes),0) participantes, count(*) filter (where pse) pse
    from monitora.coletivas c left join monitora.equipes e on ltrim(e.ine,'0') = ltrim(c.ine,'0')
    where data between $1 and $2 and ($3::text is null or e.id = $3)`, [de, ate, eq]);
  const [cad] = await ro(`select count(*) filter (where situacao = 'Ativo') pessoas_ativas,
      count(distinct familia) filter (where situacao = 'Ativo') familias
    from monitora.pessoas where ($1::text is null or equipe = $1)`, [eq]);
  return { periodo: { de, ate }, equipe: eq || "todas", cadastro: cad, atendimentos_individuais: at, visitas_acs: vi,
    procedimentos: pr, saude_bucal: od, atividades_coletivas: co,
    obs: "Contagens das fichas importadas no Monitora. 'pessoas' = pessoas diferentes. Condicoes pelo CIAP/CID da ficha." };
}

async function indicadores(a: Record<string, string>) {
  const eq = eqArg(a.equipe) || "ALL";
  let comp = a.competencia;
  if (!comp) comp = ((await ro(`select max(competencia) c from monitora.indicadores`))[0] as { c: string })?.c;
  const rows = await ro(`select cod, nome, competencia, equipe, round(valor, 1) valor, classificacao, denominador, pendentes, cobertura, c1_por_atendimento
    from monitora.indicadores where competencia = $1 and (equipe = $2 or $2 = '*') order by cod, equipe`, [comp, eq]);
  return { competencia: comp, equipe: eq, indicadores: rows,
    obs: "Classificacao: otimo/bom/suficiente/regular. cobertura = % de cada boa pratica (num/den). C1 oficial = c1_por_atendimento.valor." };
}

async function buscarPessoa(a: Record<string, string>) {
  const t = String(a.termo || "").trim();
  if (t.length < 3) return { erro: "informe nome (3+ letras), CPF ou CNS" };
  const dig = t.replace(/\D/g, "");
  const ps = await ro(`select cod, nome, nasc, extract(year from age(nasc))::int idade, cpf, cns, sexo, telefone, situacao,
      familia, equipe, microarea, endereco from monitora.pessoas
    where ($1 <> '' and (cpf = $1 or cns = $1)) or lower(nome) like '%' || lower($2) || '%'
    order by situacao = 'Ativo' desc, nome limit 10`, [dig.length >= 11 ? dig : "", t]);
  const res = [];
  for (const p of ps as Record<string, string>[]) {
    const ids = [p.cpf, p.cns].filter(Boolean);
    const at = await ro(`select data, cbo, ciap, cid10, tipo_atend, local_atend, pas, pad from monitora.atendimentos
      where cpf = any($1) or cns = any($1) order by data desc limit 8`, [ids]);
    const [na] = await ro(`select count(*) n from monitora.atendimentos where cpf = any($1) or cns = any($1)`, [ids]);
    const vi = await ro(`select v.data, v.desfecho, v.motivos, pr.nome acs from monitora.visitas v left join monitora.profissionais pr on pr.cns = v.prof_cns
      where v.cpf = any($1) or v.cns = any($1) order by data desc limit 5`, [ids]);
    const pe = await ro(`select cod, competencia, pontos, maximo, pendentes from monitora.pendencias
      where (pessoa_cod = $1 or cpf = any($2) or cns = any($2)) and competencia = (select max(competencia) from monitora.pendencias x where x.cod = pendencias.cod)`, [p.cod, ids]);
    res.push({ ...p, total_atendimentos: (na as { n: number }).n, ultimos_atendimentos: at, ultimas_visitas: vi, indicadores_pendentes: pe });
  }
  return { encontrados: res.length, pessoas: res };
}

async function pendencias(a: Record<string, string>) {
  const cod = String(a.indicador || "").toUpperCase();
  if (!/^C[1-7]$/.test(cod)) return { erro: "indicador deve ser C1 a C7" };
  const eq = eqArg(a.equipe);
  const lim = Math.min(Number(a.limite) || 100, 500);
  const [c] = await ro(`select max(competencia) c from monitora.pendencias where cod = $1`, [cod]) as { c: string }[];
  const comp = a.competencia || c?.c;
  const [ind] = await ro(`select cobertura from monitora.indicadores where cod = $1 and competencia = $2 and equipe = 'ALL'`, [cod, comp]);
  const rows = await ro(`select nome, nasc, cpf, cns, equipe, microarea, pontos, maximo, pendentes from monitora.pendencias
    where cod = $1 and competencia = $2 and cardinality(pendentes) > 0 and ($3::text is null or equipe = $3)
      and ($4::text is null or microarea = $4)
    order by equipe, microarea, pontos limit $5`, [cod, comp, eq, a.microarea || null, lim]);
  return { indicador: cod, competencia: comp, itens_do_indicador: ind ? (ind as { cobertura: unknown }).cobertura : null, total_listado: rows.length, pessoas: rows };
}

function validarSQL(q: string) {
  let s = String(q || "").replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim().replace(/;\s*$/, "");
  const semTexto = s.replace(/'(?:[^']|'')*'/g, "''");
  if (!/^(select|with)\b/i.test(semTexto)) throw new Error("so consultas SELECT/WITH");
  if (/;/.test(semTexto)) throw new Error("uma consulta por vez");
  if (/\b(set|reset|role|grant|revoke|copy|do|call|execute|prepare|listen|notify|lock|vacuum|insert|update|delete|truncate|alter|create|drop|pg_sleep|dblink|lo_\w+|pg_read\w*|pg_ls\w*|chaves)\b/i.test(semTexto))
    throw new Error("comando nao permitido na consulta");
  return s;
}
async function consultarSQL(a: Record<string, string>) {
  const q = validarSQL(a.sql);
  const rows = await ro(`select * from (${q}) _q limit 501`);
  return { linhas: rows.length > 500 ? 500 : rows.length, truncado: rows.length > 500, resultado: (rows as unknown[]).slice(0, 500) };
}

const FERRAMENTAS: Record<string, { fn: (a: Record<string, string>) => Promise<unknown>; desc: string; props: Record<string, unknown>; req?: string[] }> = {
  descrever_dados: { fn: descrever, props: {},
    desc: "Mostra o que existe na base do Monitora APS de Itacarambi: tabelas e colunas, periodo dos dados, data da ultima sincronizacao, equipes e dicionario de codigos. Chame primeiro quando for montar uma consulta SQL." },
  resumo_producao: { fn: resumo,
    desc: "Resumo da producao da Atencao Primaria num periodo: atendimentos (por profissional, domicilio, agendado x espontaneo), pessoas atendidas, hipertensos, diabeticos, gestantes, puerperas, criancas, idosos, saude mental, visitas dos ACS, procedimentos, saude bucal, atividades coletivas e cadastro. Filtra por equipe.",
    props: { de: { type: "string", description: "data inicial AAAA-MM-DD" }, ate: { type: "string", description: "data final AAAA-MM-DD" },
      equipe: { type: "string", description: "VERMELHA, AZUL, VERDE, AMARELA, BRANCA, LARANJA ou ROXA (vazio = municipio)" } } },
  indicadores: { fn: indicadores,
    desc: "Resultado dos indicadores C1 a C7 (Saude Brasil 360) por competencia e equipe: valor, classificacao, denominador, pendentes e cobertura de cada boa pratica.",
    props: { competencia: { type: "string", description: "AAAA-MM (vazio = mais recente)" },
      equipe: { type: "string", description: "id da equipe, 'ALL' para o municipio ou '*' para todas" } } },
  pendencias_indicador: { fn: pendencias, req: ["indicador"],
    desc: "Lista nominal de busca ativa: pessoas de um indicador (C1-C7) com boas praticas pendentes, com equipe, microarea, pontos e itens pendentes.",
    props: { indicador: { type: "string", description: "C1 a C7" }, equipe: { type: "string" }, microarea: { type: "string", description: "ex. 02" },
      competencia: { type: "string" }, limite: { type: "number", description: "max 500" } } },
  buscar_pessoa: { fn: buscarPessoa, req: ["termo"],
    desc: "Procura uma pessoa no cadastro por nome, CPF ou CNS e mostra dados cadastrais, equipe/microarea, ultimos atendimentos, ultimas visitas do ACS e pendencias nos indicadores.",
    props: { termo: { type: "string", description: "nome (parte), CPF ou CNS" } } },
  consultar_sql: { fn: consultarSQL, req: ["sql"],
    desc: "Executa uma consulta SQL somente leitura (SELECT/WITH, PostgreSQL) nas tabelas do esquema monitora. Ate 500 linhas. Use descrever_dados antes para ver colunas e dicas.",
    props: { sql: { type: "string", description: "consulta SELECT" } } },
};

async function chamar(nome: string, args: Record<string, string>) {
  const f = FERRAMENTAS[nome];
  if (!f) throw new Error("ferramenta desconhecida: " + nome);
  return await f.fn(args || {});
}

async function mcp(msg: { id?: unknown; method: string; params?: Record<string, unknown> }) {
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: msg.id, result });
  switch (msg.method) {
    case "initialize": {
      const v = String(msg.params?.protocolVersion || "2025-06-18");
      return ok({ protocolVersion: v, capabilities: { tools: {} },
        serverInfo: { name: "monitora-aps-itacarambi", version: "1.0.0" },
        instructions: "Dados da Atencao Primaria de Itacarambi/MG (Monitora APS). Comece por descrever_dados ou resumo_producao. Os dados contem CPF/CNS e informacoes de saude: mostre dados pessoais so quando o usuario pedir uma pessoa ou lista especifica." });
    }
    case "ping": return ok({});
    case "tools/list":
      return ok({ tools: Object.entries(FERRAMENTAS).map(([name, f]) => ({ name, description: f.desc,
        inputSchema: { type: "object", properties: f.props, required: f.req || [] },
        annotations: { readOnlyHint: true } })) });
    case "tools/call": {
      try {
        const r = await chamar(String(msg.params?.name), (msg.params?.arguments || {}) as Record<string, string>);
        const txt = JSON.stringify(r, (_k, v) => (typeof v === "bigint" ? Number(v) : v));
        return ok({ content: [{ type: "text", text: txt.length > 200000 ? txt.slice(0, 200000) + "...(cortado)" : txt }] });
      } catch (e) {
        return ok({ content: [{ type: "text", text: "Erro: " + String((e as Error).message || e) }], isError: true });
      }
    }
    default:
      return { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "metodo nao suportado: " + msg.method } };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (!(await autorizado(req))) return out({ erro: "chave da API invalida ou ausente" }, 401);
    const u = new URL(req.url);
    // Rota por caminho (para Acoes do GPT): /monitora-api/<ferramenta>
    const seg = u.pathname.split("/").filter(Boolean).pop() || "";
    const fPath = FERRAMENTAS[seg] ? seg : "";
    if (fPath && req.method === "POST") {
      const args = await req.json().catch(() => ({}));
      return out(await chamar(fPath, args || {}));
    }
    if (req.method === "GET") {
      const f = u.searchParams.get("ferramenta") || fPath;
      if (!f) return out({ servidor: "Monitora APS Itacarambi", ferramentas: Object.keys(FERRAMENTAS),
        uso: "MCP: POST JSON-RPC neste endereco. REST: GET ?chave=...&ferramenta=resumo_producao&de=2026-01-01&ate=2026-12-31" });
      const args: Record<string, string> = {};
      u.searchParams.forEach((v, k) => { if (k !== "chave" && k !== "ferramenta") args[k] = v; });
      return out(await chamar(f, args));
    }
    const body = await req.json();
    if (Array.isArray(body)) {
      const r = (await Promise.all(body.map(mcp))).filter((x, i) => body[i].id !== undefined);
      return r.length ? out(r) : new Response(null, { status: 202, headers: CORS });
    }
    if (body.ferramenta) return out(await chamar(body.ferramenta, body.argumentos || {}));
    if (body.id === undefined) return new Response(null, { status: 202, headers: CORS });
    return out(await mcp(body));
  } catch (e) {
    return out({ erro: String((e as Error).message || e) }, 500);
  }
});
