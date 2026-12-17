-- Auditoria de metadados em homologação. Sem leitura de prontuários ou alteração de políticas.
begin transaction read only;
select n.nspname as esquema, c.relname as tabela, c.relrowsecurity as rls_ativa,
       c.relforcerowsecurity as rls_forcada
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in
  ('usuarios_autorizados','equipe_marcacoes','tabagismo_inscricoes','tabagismo_grupos'))
   or (n.nspname='storage' and c.relname='objects')
order by 1,2;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where (schemaname='public' and tablename in
  ('usuarios_autorizados','equipe_marcacoes','tabagismo_inscricoes','tabagismo_grupos'))
   or (schemaname='storage' and tablename='objects')
order by 1,2,3;

select id, public as acesso_publico from storage.buckets where id='aps-dados';

select grantee, table_schema, table_name, privilege_type
from information_schema.role_table_grants
where grantee in ('anon','authenticated','PUBLIC')
  and (table_schema='monitora' or
       (table_schema='public' and table_name in
        ('usuarios_autorizados','equipe_marcacoes','tabagismo_inscricoes','tabagismo_grupos')))
order by 1,2,3,4;
rollback;
