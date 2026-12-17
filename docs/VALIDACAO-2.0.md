# Monitora APS 2.0 | Homologação de 17/12/2026

**Decisão • manter em desenvolvimento.** Os testes locais passaram. O banco de homologação, a conferência oficial das competências e a verificação visual ainda estão pendentes. Sem deploy, migração ou acesso aos dados da produção.

## Linha de base e arquitetura

A main estava em `ae3248ab`. A branch `monitora-aps-2.0` estava em `00d7be5b`, 12 commits à frente e nenhum atrás. O comparativo continha a aplicação e este documento. A continuação foi feita em `work/homologacao-aps-2`. Use essa branch para conferir as mudanças. Não foi encontrada outra cópia Git do Monitora nas pastas locais inspecionadas. A cópia de trabalho foi obtida por arquivo pelo conector do GitHub. Não houve verificação de alterações locais fora dessas pastas.

- Aplicação estática em `index.html`, com CSS e JavaScript incorporados, SheetJS embutido, SDK em `supabase.min.js` e configuração de homologação em `ambiente.js`. Hospedagem declarada no README em GitHub Pages. Configuração efetiva do provedor não verificada.
- Navegação pela função render e pelo estado UI. As telas incluem visão geral, central, equipes, indicadores, relatórios, visitas, atendimentos, cadastros, importações, vacinação, notificações, tabagismo, IA e administração. O formulário público de tabagismo é separado e não entra na prévia.
- Auth e tabela de autorização, cache IndexedDB, arquivos compactados no Storage e marcações das equipes em tabela. O projeto de API usa banco distinto. Foram lidos os fontes de ia-aps, monitora-sync, monitora-api e os scripts SQL de marcações, acesso ao tabagismo e API do Duet. Não foi possível confirmar o código implantado, o inventário completo de migrações, as políticas aplicadas ou a função remota de tabagismo.
- Não foi encontrado package.json na raiz da versão 2.0. Não foram identificados comandos originais de lint, typecheck, build ou testes. A validação sintática local da função TypeScript não equivale a checagem de tipos ou execução no Deno.

## Comandos e resultados

Na raiz do repositório, com Node 24 e sem dependências npm adicionais, execute os comandos conforme o objetivo.

| Comando | Resultado nesta revisão |
| --- | --- |
| `node tests/homologacao.mjs --node` | 40 verificações da aplicação e 10 da função de IA aprovadas, com serviços simulados |
| `node scripts/homologacao.mjs` | Saída estática gerada com 3 arquivos. Testados os modos sem configuração e com parâmetros fictícios, a recusa das duas origens oficiais conhecidas e de uma chave em formato inválido |
| `node tests/homologacao.mjs` | Ensaio Chromium previsto em 1366 × 900 e 390 × 844. A execução local encerrou sem resultado de navegador. Repetir em ambiente compatível com CHROME_BIN |
| `node tests/homologacao.mjs --html` | Gera ensaio.html na pasta atual para teste manual em origem local exclusiva. Não salvar esse arquivo no Git. O navegador da sessão não conseguiu acessar o servidor de teste |

A suíte usa apenas cenários fictícios. O modo Node usa armazenamento em memória, partes simuladas do DOM e uma função de IA com autenticação, papéis e provedor simulados. A geração do HTML foi conferida por conteúdo. Não houve inspeção visual, disparo real de mensagens, login externo ou uso de chave do serviço. As planilhas foram geradas e relidas em memória. A etapa de impressão e a paginação A4 continuam em aberto.

### O que os testes cobrem

| Área | Evidência e limites |
| --- | --- |
| C1 | Dois atendimentos válidos de uma equipe e um programado resultam em 50%. Outro INE e outro quadrimestre não entram. Equipe sem vínculo recebe resultado indisponível. |
| C2–C7 | Testes das faixas de classificação implementadas, duplicatas C5, distinção entre zero e ausência e denominadores por item C7. Não demonstram equivalência oficial para cada competência. |
| ACS | Duas famílias com morador ativo, uma visitada e três registros realizados, incluindo um fora da área. Cobertura local de 50%. Recusa, ausência e repetição não ampliam o numerador. Área vinculada sem visita permanece no filtro do profissional. |
| Central | Criação e edição, responsável, prazo vencido, justificativa, conclusão administrativa, histórico anterior, leitura após gravação, filtro e falha de gravação. A marcação assistencial permanece separada. Conflito detectado antes do envio preserva a fila. |
| Relatórios | Filtros por competência, unidade, equipe, indicador, responsável e status no relatório da Central. O responsável é administrativo. O filtro de profissional de saúde é o ACS na cobertura. A planilha de acompanhamento omite justificativas e a de cobertura omite pacientes. O relatório administrativo para impressão inclui justificativas e tem uso restrito. |
| Perfis e IA | Recusa de perfil inválido, restrição da Central, painel da equipe sem ações administrativas, bloqueio de origem desconhecida, usuário sem sessão ou sem papel admin e exemplos de CPF, CNS e e-mail. O filtro textual é parcial e não garante anonimização. |

## Critérios de interpretação

O C1 usa demanda programada dividida pelo total de atendimentos elegíveis das fichas disponíveis, no quadrimestre da competência selecionada. A lista nominal permanece consultável. O C1 foi retirado do ranking de busca ativa por pessoa. Um aumento indiscriminado do percentual não implica melhora da classificação. Para C2 a C7 a Central mostra pendências por indicador, não pessoas únicas. O impacto é estimado localmente. A comparação do C7 pondera cada item por seu próprio denominador.

A cobertura de ACS usa famílias distintas com ao menos um morador ativo no cadastro atual. A visita deve ter desfecho realizado, família identificada e correspondência de equipe e microárea. Sem registro em todo o período, a cobertura fica indisponível. Quando há dados em parte do território, zero significa que nenhuma visita elegível foi encontrada nas áreas avaliadas. Conferir se a importação está completa. O cadastro atual não reconstitui automaticamente o histórico territorial. Validar com a coordenação o denominador e o tratamento de substituições entre ACS.

Conferir [fichas metodológicas do Ministério da Saúde](https://www.gov.br/saude/pt-br/composicao/saps/publicacoes/fichas-tecnicas/equipe-de-atencao-primaria-e-saude-da-familia/equipe-de-saude-da-familia-e-atencao-primaria) e [notas do SIAPS](https://sisaps.saude.gov.br/sistemas/siaps/docs/manual/notas-metodologicas/). Registrar versão vigente, competência, INE, critérios de inclusão, número de duplicatas, numerador e denominador de cada indicador e item. Comparar com extratos oficiais agregados. Não tratar as estimativas locais como valores oficiais ou certificar o cálculo quadrimestral sem essa reconciliação.

## Ambiente de homologação e permissões

1. Usar um projeto Supabase independente com dados fictícios e contas de teste admin, equipe A com edição, equipe B somente leitura e tabagismo. Usar uma origem diferente da oficial. A branch sozinha não isola autenticação, navegador, API e banco.
2. Para a prévia estática, configurar na Vercel somente as variáveis de prévia `APS_HOMOLOG_URL` e `APS_HOMOLOG_PUBLIC_KEY` com URL exclusiva e chave publicável desse projeto. Framework Other, comando `node scripts/homologacao.mjs`, saída `dist-homologacao`. Nunca publicar a raiz como prévia. O empacotamento remove as origens de banco da aplicação oficial, exclui a sincronização externa e não copia formulários públicos. Sem configuração, a aplicação interrompe antes do login.
3. Se for testar IA, implantar a função exclusivamente no projeto de teste e definir `APS_ORIGEM_HOMOLOGACAO` no servidor com a origem exata da prévia. Usar provedor simulado até concluir a revisão de privacidade. A atualização do front-end não altera funções implantadas.
4. Rodar `tests/rls-leitura.sql` somente em homologação para inventariar metadados. O script não altera políticas. Revisar [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) e [políticas do Storage](https://supabase.com/docs/guides/storage/security/access-control). Confirmar bucket privado, leitura limitada ao próprio painel, restrição da escrita, validação de autoria e vínculo de cada marcação. Permissões de interface não substituem validação no servidor.
5. Repetir testes autenticados para todos os perfis, acesso cruzado, expiração, troca de conta, senha, logout, cache, duas abas e dois aparelhos. Testar a importação de um pacote sintético, restauração e sincronização interrompida, sem ações sobre dados oficiais.

## Condições antes de qualquer publicação

- [ ] Revisar o histórico do repositório e configurações sensíveis com o responsável. Rotacionar qualquer segredo anteriormente exposto. Preferir cabeçalhos de autorização. Revisar o conector externo, minimização, retenção, registros e acesso às cópias antigas. Manter essa revisão fora dos dados de teste.
- [ ] Conferir a fila não sincronizada da versão anterior e gerar backup protegido antes de trocar a versão. O cache novo é separado por projeto, usuário, equipe e papel. O cache antigo não é importado nem apagado automaticamente. Confirmar a reconciliação antes de remover cópias antigas. Um novo login exige conexão para confirmar o perfil.
- [ ] Regenerar e verificar os painéis das equipes no ambiente apropriado. Alterações no gerador não modificam arquivos já distribuídos. Conferir pessoas com vínculos divergentes, referências entre equipes e permissões de acesso a observações.
- [ ] Validar concorrência. A comparação de versão do arquivo da Central antes do envio reduz risco, mas não é atômica. Se surgir conflito, preservar as duas versões para conciliação. Usar versionamento transacional no servidor antes de depender de edições simultâneas. Avaliar separadamente a publicação em lotes da API externa.
- [ ] Avaliar teclado, contraste, menu móvel, impressão, exportações, histórico de ações e fluxos antigos. Revisar se perguntas livres ou contexto individual podem identificar alguém antes de ativar IA. Obter validação funcional e autorização de implantação.
- [ ] Para implantação futura, registrar os SHAs e versões das funções em uso, proteger os backups, implantar primeiro em homologação e revisar as diferenças aprovadas. Se houver falha ou acesso indevido, suspender sincronizações e o acesso afetado, restaurar o front-end e as funções da versão aprovada, conferir as filas e validar as permissões. Restaurar dados somente após conciliação e autorização específica.

## Checklist original da versão 2.0

Este checklist continua em aberto para validação integrada. Os testes locais descritos acima cobrem partes dos itens.

### Testes funcionais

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
