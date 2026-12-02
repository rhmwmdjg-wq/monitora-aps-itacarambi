# Monitora APS · Itacarambi

Sistema de monitoramento da Atenção Primária à Saúde de Itacarambi (MG).

- Página: publicada via GitHub Pages (`index.html`).
- **Nenhum dado de paciente fica neste repositório.** O cadastro e as alterações ficam em armazenamento privado (Supabase), acessível apenas com login de usuários autorizados.
- Para liberar um novo usuário: incluir o e-mail na tabela `usuarios_autorizados` do projeto Supabase.

## Níveis de acesso das equipes

Na tela **Acessos das equipes** cada e-mail é liberado como:

- **somente consulta** — vê indicadores, relatórios e monitoramento da própria equipe;
- **consulta + marcações** — além de consultar, pode marcar os itens dos indicadores como realizados, informar a **DUM**, a data do parto e o aborto das gestantes e marcar a **notificação compulsória**.

As marcações das equipes são gravadas na tabela `equipe_marcacoes` e aplicadas na base da Coordenação automaticamente (ao abrir o sistema e a cada 3 minutos), ficando registradas no histórico com e-mail, data e hora.

> Antes de usar: rodar uma vez, no SQL Editor do Supabase, o script `supabase/sql/2026-12-02-marcacoes-equipes.sql` — ele já libera a permissão de marcar para todas as equipes cadastradas.

## Novidades

A cada atualização do sistema, a janela **✨ Novidades** abre sozinha mostrando o que mudou. A versão e a lista de mudanças ficam em `APP_VER` / `MUDANCAS`, no início do script de `index.html`.
