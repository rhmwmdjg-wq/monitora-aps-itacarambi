# Monitora APS 2.0 — homologação

Não publicar antes da validação. Usar ambiente separado, projeto Supabase de homologação e dados sintéticos. Uma branch Git não isola o banco, o IndexedDB nem a autenticação quando usada na mesma origem. Não testar gravações com dados reais.

## Testes funcionais

- [ ] Login, logout e recuperação de senha.
- [ ] Perfis coordenação, equipe e tabagismo: negar acesso cruzado, inclusive por API direta.
- [ ] Menu expansível, teclado, celular e desktop.
- [ ] Dashboard: competência vazia, C1 limites 10/30/50/70, C2–C7 limites 25/50/75, ausência de denominador.
- [ ] Central: filtros, clique para lista, responsável, prazo, justificativa, status, histórico e sincronização em dois dispositivos.
- [ ] Verificar que concluir ação administrativa não altera marcações SIAPS.
- [ ] Equipes: comparação, INE, histórico sem dados, atalhos ACS.
- [ ] ACS: duplicatas de família, ausência, recusa, visita realizada, família fora da microárea, microárea sem registros, denominador zero.
- [ ] Relatório A4/PDF, filtros, ausência de exposição a perfil não autorizado.
- [ ] IA: revisar contexto automático e perguntas livres; não transmitir dados identificáveis.
- [ ] Importações, backup, restauração e regressão dos módulos antigos.

## Segurança e LGPD

- [ ] Revisar políticas RLS e Storage diretamente no Supabase; controles no JavaScript não são autorização de servidor.
- [ ] Verificar isolamento por equipe e revogação de sessão; limpar dados locais ao trocar de usuário.
- [ ] Verificar se o repositório público e seu histórico não contêm dados pessoais, backups ou segredos; se houver exposição, tratar incidente e restringir acesso.
- [ ] Validar concorrência de gravação em pendGestao2.json.gz; a sincronização de arquivo inteiro pode sobrescrever alterações simultâneas. Considerar tabela com controle de versão e trilha de auditoria no servidor antes de uso multiusuário.
- [ ] Revisar retenção, acesso, exportação e tratamento de justificativas administrativas; não inserir dados de pacientes.
- [ ] Validar endpoint IA e API de sincronização, permissões e logs.

## Publicação

- [ ] Aprovação funcional da coordenação.
- [ ] Backup protegido e plano de reversão.
- [ ] Revisão do pull request e testes aprovados.
- [ ] Publicar somente após aprovação; acompanhar erros e sincronização.

Status: checklist proposto, não representa testes executados nem certificação LGPD.
