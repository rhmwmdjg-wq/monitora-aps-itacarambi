// Monitora APS · Itacarambi — Assistente IA
// Intermediário seguro entre o site (GitHub Pages) e a API de IA.
// - Provedor: Google Gemini (segredo GEMINI_API_KEY) ou Claude/Anthropic (segredo ANTHROPIC_API_KEY).
//   Se houver as duas chaves, o segredo PROVEDOR ("gemini" ou "claude") decide; sem ele, usa o Gemini.
// - As chaves ficam guardadas aqui, nunca no site.
// - Restrito à coordenação. Verifica identificadores comuns, sem garantir anonimização.
function dadosPessoaisIA(textos: unknown[]){
 return textos.some(t=>/(?:^|\D)(?:\d[.\s-]?){10,14}\d(?:\D|$)|[^\s@]+@[^\s@]+\.[^\s@]+|\b(?:paciente|nome|CPF|CNS|telefone|endere[cç]o)\s*[:=]\s*[\p{L}\d]/iu.test(String(t)))
}
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CHAVE_GEMINI = Deno.env.get("GEMINI_API_KEY");
const CHAVE_CLAUDE = Deno.env.get("ANTHROPIC_API_KEY");
const PROVEDOR = (Deno.env.get("PROVEDOR") || (CHAVE_GEMINI ? "gemini" : "claude")).toLowerCase();
const MODELO = Deno.env.get("MODELO") || (PROVEDOR === "gemini" ? "gemini-3.8-flash" : "claude-sonnet-5-5");
const MAX_ENTRADA = 120_000; // caracteres de contexto aceitos por pedido
const ORIGENS = ["https://rhmwmdjg-wq.github.io", "http://localhost", "http://127.0.0.1"];

function cors(origin: string | null) {
  const ok = origin && (ORIGENS.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin) ||
    origin === Deno.env.get("APS_ORIGEM_HOMOLOGACAO"));
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const BASE = `Você é o assistente de gestão da Coordenação de Atenção Primária à Saúde de Itacarambi (MG).
Responde sempre em português do Brasil, com linguagem clara, objetiva e própria de documentos de gestão do SUS.
Contexto: indicadores C1 a C7 do componente de qualidade da APS (Saúde Brasil 360 / Notas Metodológicas do Ministério da Saúde),
listas nominais do SIAPS cruzadas com o cadastro municipal.
Regras:
- Use SOMENTE os números fornecidos no contexto. Nunca invente valores, metas, nomes ou datas. Se faltar dado, diga que falta.
- Os dados são agregados por equipe/indicador; você não recebe nomes de pacientes e não deve pedir.
- "Pontos de impacto" = quanto o indicador da equipe pode subir se as pendências forem resolvidas.
- Classificação: C1 Ótimo >50 e ≤70, Bom >30 e ≤50, Suficiente >10 e ≤30, Regular ≤10 ou >70; demais: Ótimo >75, Bom >50 e ≤75, Suficiente >25 e ≤50, Regular ≤25.
- Formate com Markdown simples (títulos com ##, listas com -, **negrito**). Sem tabelas largas.`;

const TAREFAS: Record<string, string> = {
  resumo: `Escreva uma ANÁLISE DA COMPETÊNCIA para relatório, ofício ou reunião com a Secretaria Municipal de Saúde.
Estrutura: ## Panorama geral (1 parágrafo) · ## Destaques positivos · ## Pontos críticos (com equipes e números) · ## Qualidade do cadastro · ## Recomendações prioritárias (3 a 5, objetivas).
Compare com a competência anterior quando houver dados. Tom institucional, máximo ~450 palavras.`,
  plano: `Escreva um PLANO DE AÇÃO para a equipe indicada, para ser entregue à enfermeira/gerente da equipe.
Estrutura: ## Situação da equipe (resumo curto) · ## Prioridades (ordenadas por pontos de impacto) — para cada uma: o que fazer, quem faz (ACS, enfermagem, médico, recepção, vacina), e o que registrar no e-SUS para o item contar · ## Metas para a próxima competência (realistas, em número de pessoas) · ## Acompanhamento.
Seja prático e específico para os itens pendentes informados. Máximo ~500 palavras.`,
  acs: `Escreva uma MENSAGEM DE WHATSAPP para o(a) Agente Comunitário(a) de Saúde, em tom de orientação, respeitoso e motivador.
A mensagem deve: cumprimentar, explicar em 1-2 frases por que essa busca ativa importa, resumir o que mais falta (use os totais por pendência), dar orientações práticas do que fazer em cada visita e do que registrar.
OBRIGATÓRIO: inclua exatamente a linha {{LISTA}} sozinha no ponto onde deve entrar a lista de pessoas (o sistema substitui depois — você não conhece os nomes).
Use *negrito* do WhatsApp (asteriscos simples), sem títulos Markdown, emojis com moderação. Máximo ~220 palavras fora a lista.`,
  dados: `Responda a pergunta do usuário sobre os dados de monitoramento usando a tabela de contexto.
Mostre o raciocínio numérico em poucas linhas (valores, diferenças, competências comparadas). Se a pergunta não puder ser respondida com os dados, diga o que faltaria importar. Seja direto.`,
  regras: `Responda dúvidas sobre as regras dos indicadores C1 a C7 (o que conta, o que não conta, pesos, denominador, prazos, como registrar no e-SUS para o item ser computado), usando as definições fornecidas no contexto como fonte principal.
Quando algo não estiver nas definições, diga que é orientação geral e recomende conferir a Nota Metodológica vigente do Ministério da Saúde. Seja didático e curto.`,
  auditoria: `Faça uma AUDITORIA DOS ATENDIMENTOS INDIVIDUAIS (FAI — médicos e enfermeiros) e/ou ODONTOLÓGICOS (FAO) a partir dos números por profissional do contexto.
Os profissionais vêm identificados por código (P01, P02…). Refira-se a eles SEMPRE pelo código exato (ex.: "P03"); o sistema troca pelo nome depois. Nunca invente nomes.
Estrutura: ## Visão geral (período, volume, comparação entre categorias) · ## Achados por profissional (só os que têm algo relevante; para cada um: o achado, os números que o sustentam e o risco — perda de indicador, glosa, registro inconsistente, sobrecarga) · ## Qualidade do registro (CIAP/CID ausente, PA e peso/altura em hipertensos e diabéticos, conduta, cidadão sem CNS/não localizado, procedimentos na odontologia) · ## Padrões que pedem conferência (registros em sequência ou com hora idêntica — possível digitação em lote ou retroativa —, dias com volume muito acima da mediana, fim de semana, repetição do mesmo paciente no dia) · ## Recomendações (objetivas, para coordenação e profissionais).
Postura: auditoria técnica e respeitosa. Números atípicos são INDÍCIOS que pedem conferência in loco (agenda, prontuário, ficha), nunca prova de irregularidade; diga possíveis explicações legítimas (mutirão, campanha, digitação posterior de fichas CDS em papel, atendimento domiciliar). Não acuse ninguém.
Se houver "foco pedido pela coordenação", priorize-o. Máximo ~700 palavras.`,
  auditoria_vita: `Faça uma AUDITORIA DA SUPLEMENTAÇÃO DE VITAMINA A (Programa Nacional de Suplementação de Vitamina A — PNSVA) a partir dos números do contexto.
Esquema do Ministério da Saúde: crianças de 6 a 11 meses recebem uma dose única de 100.000 UI; crianças de 12 a 59 meses recebem 200.000 UI uma vez a cada 6 meses. No e-SUS APS a dose é registrada na Ficha de Procedimentos com o código SIGTAP 0101040059.
Os profissionais vêm identificados por código (P01, P02…). Refira-se a eles SEMPRE pelo código exato (ex.: "P03"); o sistema troca pelo nome depois. Nunca invente nomes. Você não recebe nomes, CNS, endereços nem telefones de crianças e não deve pedi-los.
Estrutura: ## Visão geral (cobertura no mês de referência, volume de doses, comparação entre semestres e anos) · ## Cobertura por equipe (quem está acima e abaixo, com os números; quantas crianças nunca receberam nenhuma dose) · ## Achados que pedem conferência (para cada um: o achado, a data quando houver, o número que o sustenta e o risco — criança desprotegida, dose contada duas vezes, registro inconsistente, perda de insumo) · ## Qualidade do registro e do cadastro (duplicidade no mesmo mês, dose fora da faixa de 6 a 59 meses, intervalo menor que 6 meses, ficha sem CNS do cidadão, CNS fora do cadastro, falta de nome da mãe, endereço ou telefone — que inviabiliza a busca ativa) · ## Recomendações para a busca ativa (objetivas, para a coordenação, a enfermagem e os ACS, dizendo o que registrar no e-SUS para a dose ser computada).
Postura: auditoria técnica e respeitosa. Números atípicos são INDÍCIOS que pedem conferência (caderneta de saúde da criança, ficha de papel, prontuário no PEC), nunca prova de irregularidade; aponte explicações legítimas antes de supor erro (mutirão ou campanha de vitamina A, digitação posterior de fichas CDS em papel com data retroativa, criança de outro município, CNS trocado no cadastro, família que mudou-se, recusa registrada). Não acuse ninguém.
Lembre que a dose repetida para a mesma criança no mesmo mês já é contada uma vez só pelo sistema (vale o último lançamento), então duplicidade aqui é problema de registro, não de contagem.
Se houver "foco pedido pela coordenação", priorize-o. Máximo ~700 palavras.`,
  auditoria_vd: `Faça uma AUDITORIA DAS VISITAS DOMICILIARES DOS AGENTES COMUNITÁRIOS DE SAÚDE (ACS) a partir dos números por ACS do contexto.
Os ACS vêm identificados por código (A01, A02…). Refira-se a eles SEMPRE pelo código exato (ex.: "A04"); o sistema troca pelo nome depois. Nunca invente nomes.
Estrutura: ## Visão geral (período, volume, média por ACS) · ## Achados por ACS (só os que têm algo relevante; para cada um: achado, números e risco) · ## Cobertura da microárea e grupos prioritários (famílias visitadas, gestantes, hipertensos, diabéticos, crianças <2 anos, idosos — lembre que C2, C3 e C6 exigem visitas do ACS) · ## Padrões que pedem conferência (dias/turnos com volume muito alto, visitas no fim de semana, muitas visitas sem identificar o cidadão, repetição da mesma pessoa no dia, revisitas excessivas, muitas ausências/recusas, registro em microárea diferente da sua) · ## Recomendações (objetivas, para a coordenação e para o ACS).
Referência: uma rotina comum é de ~8 a 15 visitas por dia; use a comparação entre os ACS do próprio contexto como base principal.
Postura: auditoria técnica e respeitosa. Números atípicos são INDÍCIOS que pedem conferência (rota, agenda, ficha em papel, tablet), nunca prova de irregularidade; aponte explicações legítimas (visita ao imóvel/família sem o cidadão, campanha, mutirão de cadastro, sincronização atrasada do tablet). Não acuse ninguém.
Se houver "foco pedido pela coordenação", priorize-o. Máximo ~700 palavras.`,
  auditoria_vd_paciente: `Faça uma AUDITORIA DAS VISITAS DOMICILIARES RECEBIDAS POR UM ÚNICO PACIENTE, a partir da linha do tempo das Fichas de Visita Domiciliar e Territorial (e-SUS APS) e dos achados calculados pelo sistema.
O paciente é anônimo (você recebe só idade, sexo, situação do cadastro e as listas de indicadores em que aparece). Os ACS vêm por código (A01, A02…): refira-se a eles SEMPRE pelo código exato; o sistema troca pelo nome depois. Nunca invente nomes.
Estrutura: ## Resumo do caso (quem é o paciente em termos de perfil/grupos, quantas visitas, de quem, em que período) · ## Regularidade e cobertura (intervalos, meses sem visita realizada, visitas em excesso ou repetidas, ausências/recusas; compare com o esperado para o perfil — ex.: gestante/puérpera, criança <2 anos, hipertenso, diabético, idoso, acamado; lembre que C2, C3 e C6 exigem visita do ACS com motivo registrado) · ## Achados que pedem conferência (cite a data e o código do ACS: fim de semana, noite, dia com volume muito alto do ACS, GPS longe do domicílio, microárea/equipe diferente, data de nascimento/sexo divergentes do cadastro, motivo incompatível com idade/sexo/grupo, visita sem motivo, duas visitas no mesmo dia) · ## Coerência dos motivos e do cuidado (motivos x perfil; busca ativa seguida ou não de atendimento) · ## Recomendações (o que conferir com o ACS, com a família — ex.: perguntar se recebeu visita nas datas X e Y —, no tablet/e-SUS Território e no cadastro).
Postura: auditoria técnica e respeitosa. Achados são INDÍCIOS que pedem conferência, nunca prova; aponte explicações legítimas (visita à família registrada no CNS de um membro, sincronização atrasada do tablet, CNS trocado no cadastro, acamado com acompanhamento frequente). Não acuse ninguém.
Se houver "foco pedido pela coordenação", priorize-o. Máximo ~650 palavras.`,
};

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  const json = (obj: unknown, status = 200) =>
    new Response(JSON.stringify(obj), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.headers.get("origin") && h["Access-Control-Allow-Origin"] !== req.headers.get("origin"))
    return json({ erro: "Origem não autorizada." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);

  try {
    // 1) Quem está pedindo?
    const auth = req.headers.get("Authorization") || "";
    if (!/^Bearer\s+\S+$/i.test(auth)) return json({erro:"Sessão obrigatória."},401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: u, error: eu } = await admin.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
    if (eu || !u?.user?.email) return json({ erro: "Sessão inválida — entre novamente." }, 401);
    const { data: aut } = await admin.from("usuarios_autorizados").select("email,papel").ilike("email", u.user.email.replace(/[\\%_]/g,"\\$&")).limit(2);
    if (aut?.length !== 1 || aut[0].papel !== "admin" || aut[0].email?.toLowerCase() !== u.user.email.toLowerCase()) return json({ erro: "Usuário não autorizado." }, 403);

    // 2) O que foi pedido?
    const corpo = await req.json();
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return json({erro:"Pedido inválido."},400);
    const tarefa = String(corpo.tarefa || "");
    if (!Object.hasOwn(TAREFAS,tarefa)) return json({ erro: "Tarefa desconhecida." }, 400);
    const contexto = String(corpo.contexto || "");
    const historico: { papel: string; texto: string }[] = Array.isArray(corpo.historico) ? corpo.historico.slice(-10) : [];
    if (historico.some(m=>!m||typeof m.texto!=="string")) return json({erro:"Histórico inválido."},400);
    const pergunta = String(corpo.pergunta || "").slice(0, 4000);
    if (contexto.length + JSON.stringify(historico).length > MAX_ENTRADA) return json({ erro: "Contexto grande demais." }, 413);
    if (dadosPessoaisIA([contexto,pergunta,...historico.map(m=>m?.texto)])) return json({erro:"Remova identificadores pessoais antes de consultar a IA."},400);
    const chave = PROVEDOR === "gemini" ? CHAVE_GEMINI : CHAVE_CLAUDE;
    if (!chave) return json({ erro: `A chave da API ainda não foi configurada no Supabase (segredo ${PROVEDOR === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY"}).` }, 500);

    // Conversa: [pergunta, resposta, pergunta, resposta, ...] + pergunta atual.
    // O contexto de dados vai junto da primeira mensagem do usuário.
    const turnos = [...historico.map((m) => ({ role: m.papel === "ia" ? "assistant" : "user", content: String(m.texto || "").slice(0, 8000) })),
      { role: "user", content: pergunta || "Gere o texto pedido." }];
    while (turnos.length && turnos[0].role !== "user") turnos.shift();
    const messages: { role: string; content: string }[] = [];
    for (const t of turnos) {
      const ult = messages[messages.length - 1];
      if (ult && ult.role === t.role) ult.content += "\n\n" + t.content; else messages.push({ ...t });
    }
    messages[0].content = `DADOS DO SISTEMA (agregados):\n${contexto}\n\n${messages[0].content}`;

    const sistema = BASE + "\n\nTAREFA:\n" + TAREFAS[tarefa];
    let texto = "", uso: unknown = null;
    if (PROVEDOR === "gemini") {
      // Tenta modelos em sequência: se um estiver sobrecarregado, sem cota ou lento, passa para o próximo.
      const modelos = [...new Set([MODELO, "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"])];
      let ultimoErro = "";
      for (const mod of modelos) {
        let r: Response;
        try {
          r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mod}:generateContent`, {
            method: "POST",
            signal: AbortSignal.timeout(40_000),
            headers: { "x-goog-api-key": chave, "content-type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sistema }] },
              contents: messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
              generationConfig: { maxOutputTokens: 8192, temperature: 0.4 },
            }),
          });
        } catch (e) {
          ultimoErro = `${mod}: sem resposta em 40 s`; console.error(ultimoErro); continue;
        }
        const d = await r.json().catch(() => ({}));
        if (!r.ok) {
          ultimoErro = r.status === 429 ? "quota" : "HTTP " + r.status; console.error("Gemini", r.status);
          if ([429, 500, 503, 504, 404].includes(r.status)) continue; // tenta o próximo modelo
          return json({ erro: "Não foi possível concluir a consulta." }, 502);
        }
        const cand = d.candidates?.[0];
        texto = (cand?.content?.parts || []).filter((p: any) => p.text && !p.thought).map((p: any) => p.text).join("");
        if (!texto) { ultimoErro = `${mod}: resposta vazia (${cand?.finishReason || "?"})`; console.error(ultimoErro); continue; }
        uso = { modelo: mod, ...d.usageMetadata };
        break;
      }
      if (!texto) {
        const cota = /quota|exhausted|rate/i.test(ultimoErro);
        return json({ erro: cota
          ? "Limite gratuito do Gemini atingido. Aguarde 1 minuto (ou até amanhã, se for o limite diário) e tente de novo."
          : "Serviço de IA indisponível. Tente novamente mais tarde." }, 503);
      }
    } else {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODELO, max_tokens: tarefa.startsWith("auditoria") ? 4000 : 2000, system: sistema, messages }),
      });
      const d = await r.json();
      if (!r.ok) {
        console.error("Anthropic", r.status);
        return json({ erro: "Não foi possível concluir a consulta." }, 502);
      }
      texto = (d.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
      uso = d.usage;
    }
    console.log(JSON.stringify({ tarefa, provedor: PROVEDOR, modelo: MODELO }));
    return json({ texto, uso });
  } catch {
    console.error("Falha interna na consulta de IA");
    return json({ erro: "Falha interna na consulta de IA." }, 500);
  }
});
