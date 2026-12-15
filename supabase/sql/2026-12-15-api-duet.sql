-- API do Monitora APS para o Duet (projeto Supabase da API)
-- Esquema "monitora": nao exposto pela API REST publica; acesso so pelas edge functions
-- monitora-sync (gravar, com chave de sincronizacao) e monitora-api (ler, com chave da API).

create extension if not exists pgcrypto;
create schema if not exists monitora;
revoke all on schema monitora from public, anon, authenticated;

create table if not exists monitora.equipes(
  id text primary key, nome text, unidade text, ine text, cnes text, segmento text, microareas jsonb);
create table if not exists monitora.familias(
  cod text primary key, equipe text, microarea text, logradouro text, numero text, cep text, qtd_pessoas int);
create table if not exists monitora.pessoas(
  cod text primary key, nome text, nasc date, cns text, cpf text, sexo text, telefone text, situacao text,
  familia text, chefe boolean, equipe text, microarea text, endereco text);
create table if not exists monitora.profissionais(
  cns text primary key, nome text, categoria text, telefone text);
create table if not exists monitora.atendimentos(
  id text primary key, data date, ine text, cnes text, cbo text, prof_cns text, cns text, cpf text, nasc date,
  sexo text, turno text, tipo_atend text, local_atend text, ciap text, cid10 text, pas numeric, pad numeric,
  peso numeric, altura numeric, dum date, condutas jsonb, exames jsonb, doc jsonb);
create table if not exists monitora.visitas(
  id text primary key, data date, ine text, cnes text, cbo text, prof_cns text, cns text, cpf text, nasc date,
  sexo text, desfecho text, microarea text, fora_area boolean, imovel text, motivos text[], peso numeric,
  altura numeric, pas numeric, pad numeric, glicemia numeric, doc jsonb);
create table if not exists monitora.procedimentos(
  id text primary key, data date, ine text, cnes text, cbo text, prof_cns text, cns text, cpf text, nasc date,
  sexo text, procs text[], pas numeric, pad numeric, peso numeric, altura numeric, doc jsonb);
create table if not exists monitora.odonto(
  id text primary key, data date, ine text, cnes text, cbo text, prof_cns text, cns text, nasc date, sexo text,
  gestante boolean, nec_especiais boolean, tipo_consulta text, procs text[], doc jsonb);
create table if not exists monitora.coletivas(
  id text primary key, data date, ine text, cnes text, cbo text, prof_cns text, tipo_atividade text,
  temas_saude text[], publico_alvo text[], praticas text[], num_participantes int, pse boolean, doc jsonb);
create table if not exists monitora.consumo(
  id text primary key, data date, ine text, cnes text, cns text, cpf text, nasc date, doc jsonb);
create table if not exists monitora.indicadores(
  cod text, competencia text, equipe text, nome text, valor numeric, classificacao text, denominador int,
  pendentes int, cobertura jsonb, c1_por_atendimento jsonb, primary key(cod, competencia, equipe));
create table if not exists monitora.pendencias(
  cod text, competencia text, chave text, pessoa_cod text, nome text, cpf text, cns text, nasc date,
  equipe text, microarea text, pontos numeric, maximo numeric, pendentes text[], feitas text[],
  primary key(cod, competencia, chave));
create table if not exists monitora.dicionario(
  campo text, codigo text, descricao text, primary key(campo, codigo));
create table if not exists monitora.sincronizacoes(
  tabela text primary key, linhas int, atualizado_em timestamptz default now());

create index if not exists atend_data on monitora.atendimentos(data);
create index if not exists atend_cns on monitora.atendimentos(cns);
create index if not exists atend_cpf on monitora.atendimentos(cpf);
create index if not exists atend_ine on monitora.atendimentos(ine);
create index if not exists vis_data on monitora.visitas(data);
create index if not exists vis_cns on monitora.visitas(cns);
create index if not exists vis_prof on monitora.visitas(prof_cns);
create index if not exists proc_data on monitora.procedimentos(data);
create index if not exists proc_cns on monitora.procedimentos(cns);
create index if not exists odonto_data on monitora.odonto(data);
create index if not exists pes_nome on monitora.pessoas(lower(nome));
create index if not exists pes_cpf on monitora.pessoas(cpf);
create index if not exists pes_cns on monitora.pessoas(cns);

-- Visao util: equipe de cada ficha pelo INE
create or replace view monitora.v_atendimentos with (security_invoker = true) as
  select a.*, e.id as equipe, extract(year from age(a.data, a.nasc))::int as idade
  from monitora.atendimentos a left join monitora.equipes e on ltrim(e.ine,'0') = ltrim(a.ine,'0');
create or replace view monitora.v_visitas with (security_invoker = true) as
  select v.*, e.id as equipe, p.nome as acs
  from monitora.visitas v left join monitora.equipes e on ltrim(e.ine,'0') = ltrim(v.ine,'0')
  left join monitora.profissionais p on p.cns = v.prof_cns;

-- Papel somente leitura usado pela ferramenta de consulta SQL
do $$ begin
  if not exists (select 1 from pg_roles where rolname='monitora_leitor') then
    create role monitora_leitor nologin;
  end if; end $$;

-- RLS ligado: anon/authenticated nao leem nada; so o papel de leitura da API
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='monitora' loop
    execute format('alter table monitora.%I enable row level security', t);
    execute format('drop policy if exists leitura_api on monitora.%I', t);
    execute format('create policy leitura_api on monitora.%I for select to monitora_leitor using (true)', t);
  end loop; end $$;
grant usage on schema monitora to monitora_leitor;
grant select on all tables in schema monitora to monitora_leitor;
alter default privileges in schema monitora grant select on tables to monitora_leitor;
grant monitora_leitor to postgres;

-- Chaves (so o hash fica guardado)
create table if not exists monitora.chaves(
  tipo text primary key, hash text not null, criada_em timestamptz default now());
revoke all on monitora.chaves from monitora_leitor;
alter table monitora.chaves enable row level security;

-- Dicionario dos codigos do e-SUS mais usados
insert into monitora.dicionario values
 ('tipo_atend','1','Consulta agendada programada / cuidado continuado'),
 ('tipo_atend','2','Consulta agendada'),
 ('tipo_atend','4','Escuta inicial / orientacao'),
 ('tipo_atend','5','Consulta no dia (demanda espontanea)'),
 ('tipo_atend','6','Atendimento de urgencia'),
 ('local_atend','1','UBS'),('local_atend','2','Unidade movel'),('local_atend','3','Rua'),
 ('local_atend','4','Domicilio'),('local_atend','5','Escola/creche'),('local_atend','6','Outros'),
 ('local_atend','7','Polo (academia da saude)'),('local_atend','8','Instituicao/abrigo'),
 ('local_atend','9','Unidade prisional'),
 ('sexo','0','Masculino'),('sexo','1','Feminino'),
 ('desfecho','1','Visita realizada'),('desfecho','2','Visita recusada'),('desfecho','3','Morador ausente'),
 ('tipo_consulta_odonto','1','Primeira consulta odontologica programatica'),
 ('tipo_consulta_odonto','2','Consulta de retorno'),('tipo_consulta_odonto','4','Consulta de manutencao'),
 ('tipo_atividade','1','Reuniao de equipe'),('tipo_atividade','2','Reuniao com outras equipes'),
 ('tipo_atividade','3','Reuniao intersetorial'),('tipo_atividade','4','Educacao em saude'),
 ('tipo_atividade','5','Atendimento em grupo'),('tipo_atividade','6','Avaliacao/procedimento coletivo'),
 ('tipo_atividade','7','Mobilizacao social'),
 ('cbo','225142','Medico da Estrategia de Saude da Familia'),('cbo','225250','Medico ginecologista e obstetra'),
 ('cbo','225124','Medico pediatra'),('cbo','225270','Medico ortopedista e traumatologista'),
 ('cbo','225125','Medico clinico'),('cbo','223565','Enfermeiro da Estrategia de Saude da Familia'),
 ('cbo','223505','Enfermeiro'),('cbo','251510','Psicologo clinico'),('cbo','223810','Fonoaudiologo'),
 ('cbo','223710','Nutricionista'),('cbo','515105','Agente comunitario de saude'),
 ('sigtap','0301100039','Afericao de pressao arterial'),('sigtap','0101040024','Avaliacao antropometrica'),
 ('sigtap','0301010064','Consulta medica em atencao primaria'),
 ('sigtap','0301010030','Consulta de profissional de nivel superior na atencao primaria (exceto medico)'),
 ('sigtap','0214010015','Glicemia capilar'),('sigtap','0301100284','Curativo simples'),
 ('sigtap','0201020033','Coleta de material para exame citopatologico de colo uterino'),
 ('condicao','hipertensao','CIAP K86/K87 ou CID I10-I15'),('condicao','diabetes','CIAP T89/T90 ou CID E10-E14'),
 ('condicao','gestacao','CIAP W78/W84 ou CID Z34/Z35/O00-O99'),('condicao','puerperio','CIAP W18 ou CID Z39'),
 ('condicao','saude_mental','CIAP capitulo P ou CID capitulo F'),('condicao','planejamento_familiar','CIAP W10-W15 ou CID Z30')
on conflict do nothing;
