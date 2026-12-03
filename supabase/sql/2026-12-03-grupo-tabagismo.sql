-- Grupo de Tabagismo de Itacarambi
-- Ja aplicado no projeto Supabase em 03/12/2026. Fica aqui como registro.
--
-- As duas tabelas tem RLS ligado e NENHUMA politica: ninguem le nem grava com a
-- chave publica. Todo acesso passa pela edge function "tabagismo", que usa a
-- service role. O formulario publico so pode INSERIR; ler, alterar e excluir
-- exige login do Monitora APS com papel de coordenacao.

create table if not exists public.tabagismo_grupos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  unidade text, local text, data_inicio date, horario text,
  psicologo text, psicologo_tel text, medico text, medico_tel text,
  vagas int default 20,
  situacao text not null default 'planejado',
  encontros jsonb not null default '[]'::jsonb,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.tabagismo_inscricoes (
  id uuid primary key default gen_random_uuid(),
  protocolo text unique not null,
  criado_em timestamptz not null default now(),
  nome text not null, nascimento date, idade int,
  telefone text not null, endereco text, numero text, bairro text, cns text,
  fumante boolean, cigarros_dia int, anos_fumo int, ja_tentou boolean,
  porque_nao_parou text, medo_adoecer boolean, fumantes_casa int,
  periodo_fuma text, quer_grupo boolean, observacoes text,
  consentimento boolean not null default false, consentimento_em timestamptz,
  origem text not null default 'site',
  pessoa_cod text, equipe_id text, equipe_nome text, microarea text,
  acs_nome text, acs_tel text, enfermeiro_nome text, enfermeiro_tel text,
  unidade text, vinculo_em timestamptz, vinculo_modo text,
  situacao text not null default 'nova',
  grupo_id uuid references public.tabagismo_grupos(id) on delete set null,
  nota_interna text,
  avisos jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now()
);

create index if not exists tabagismo_inscricoes_criado_idx on public.tabagismo_inscricoes (criado_em desc);
create index if not exists tabagismo_inscricoes_situacao_idx on public.tabagismo_inscricoes (situacao);
create index if not exists tabagismo_inscricoes_grupo_idx on public.tabagismo_inscricoes (grupo_id);

alter table public.tabagismo_grupos enable row level security;
alter table public.tabagismo_inscricoes enable row level security;
