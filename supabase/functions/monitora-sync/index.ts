// monitora-sync: recebe do Monitora APS (navegador) as tabelas para a API do Duet.
// Autenticacao: Authorization: Bearer <chave de sincronizacao> (hash em monitora.chaves, tipo 'sync').
import postgres from "npm:postgres@3.4.5";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3 });
const TABELAS = new Set(["equipes","familias","pessoas","profissionais","atendimentos","visitas","procedimentos",
  "odonto","coletivas","consumo","indicadores","pendencias"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function autorizado(req: Request) {
  const k = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!k) return false;
  const r = await sql`select 1 from monitora.chaves where tipo = 'sync' and hash = ${await sha256(k)}`;
  return r.length > 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "use POST" }, 405);
  try {
    if (!(await autorizado(req))) return json({ erro: "chave de sincronizacao invalida" }, 401);
    const b = await req.json();
    const t = String(b.tabela || "");
    if (!TABELAS.has(t)) return json({ erro: "tabela desconhecida: " + t }, 400);
    const linhas = Array.isArray(b.linhas) ? b.linhas : [];
    await sql.begin(async (tx) => {
      if (b.inicio) await tx.unsafe(`truncate monitora.${t}`);
      if (linhas.length) {
        await tx.unsafe(
          `insert into monitora.${t} select * from json_populate_recordset(null::monitora.${t}, ($1::jsonb #>> '{}')::json) on conflict do nothing`,
          [JSON.stringify(linhas)],
        );
      }
      if (b.fim) {
        await tx.unsafe(
          `insert into monitora.sincronizacoes(tabela, linhas, atualizado_em)
           select $1, count(*), now() from monitora.${t}
           on conflict (tabela) do update set linhas = excluded.linhas, atualizado_em = now()`, [t]);
      }
    });
    return json({ ok: true, recebidas: linhas.length });
  } catch (e) {
    return json({ erro: String((e as Error).message || e) }, 500);
  }
});
