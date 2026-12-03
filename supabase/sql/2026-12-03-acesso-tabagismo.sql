-- Acesso que enxerga apenas o modulo do Grupo de Tabagismo.
-- Ja aplicado no projeto Supabase em 03/12/2026. Fica aqui como registro.
--
-- O CHECK antigo so aceitava os papeis "admin" e "equipe", e exigia a equipe
-- preenchida em tudo que nao fosse admin. O papel "tabagismo" nao tem equipe,
-- entao a regra passa a exigir a equipe apenas para o proprio papel "equipe".
--
-- Nada precisa mudar nas policies de storage: is_admin() e equipe_do_usuario()
-- continuam valendo so para "admin" e "equipe", de modo que este novo papel nao
-- consegue baixar a base da Coordenacao nem o painel de nenhuma equipe.

alter table public.usuarios_autorizados drop constraint if exists usuarios_papel_chk;

alter table public.usuarios_autorizados
  add constraint usuarios_papel_chk
  check (
    papel = any (array['admin'::text, 'equipe'::text, 'tabagismo'::text])
    and (papel <> 'equipe'::text or equipe is not null)
  );
