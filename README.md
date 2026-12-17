# Monitora APS · Itacarambi

> **Versão de desenvolvimento.** [Homologação, testes e reversão](docs/VALIDACAO-2.0.md) • [Roteiro de conferência de permissões](tests/rls-leitura.sql). A página oficial continua separada.

Sistema de monitoramento da Atenção Primária à Saúde de Itacarambi (MG).

- Página: publicada via GitHub Pages (`index.html`).
- **Nenhum dado de paciente fica neste repositório.** O cadastro e as alterações ficam em armazenamento privado (Supabase), acessível apenas com login de usuários autorizados.
- Para liberar um novo usuário: incluir o e-mail na tabela `usuarios_autorizados` do projeto Supabase.

## Níveis de acesso

Três tipos de acesso, todos pelo mesmo link, cada um com o próprio e-mail:

| Papel (`usuarios_autorizados.papel`) | O que enxerga |
| --- | --- |
| `admin` | Tudo (Coordenação da Atenção Primária). |
| `equipe` | Indicadores, relatórios e monitoramento **da própria equipe**. |
| `tabagismo` | **Apenas a aba Grupo de Tabagismo** — lista de espera, turmas e resumo. |

> O papel `tabagismo` exige o script `supabase/sql/2026-12-03-acesso-tabagismo.sql`, que amplia o
> CHECK de `usuarios_autorizados.papel` (já aplicado em 03/12/2026).

O acesso `tabagismo` não baixa a base da Coordenação: o perfil nem tenta, e as policies de
`storage.objects` (`is_admin()` / `equipe_do_usuario()`) recusariam de qualquer forma. Dentro do
módulo, `pode_editar` decide entre **somente consulta** e **acompanhar e organizar** (situação,
turmas e mensagens de WhatsApp) — a edge function `tabagismo` valida isso no servidor. **Excluir
inscrição** é sempre exclusivo do `admin`.

## Níveis de acesso das equipes

Na tela **Acessos das equipes** cada e-mail é liberado como:

- **somente consulta** — vê indicadores, relatórios e monitoramento da própria equipe;
- **consulta + marcações** — além de consultar, pode marcar os itens dos indicadores como realizados, informar a **DUM**, a data do parto e o aborto das gestantes e marcar a **notificação compulsória**.

As marcações das equipes são gravadas na tabela `equipe_marcacoes` e aplicadas na base da Coordenação automaticamente (ao abrir o sistema e a cada 3 minutos), ficando registradas no histórico com e-mail, data e hora.

> Antes de usar: rodar uma vez, no SQL Editor do Supabase, o script `supabase/sql/2026-12-02-marcacoes-equipes.sql` — ele já libera a permissão de marcar para todas as equipes cadastradas.

## Grupo de Tabagismo

A aba **Grupo de Tabagismo** recebe as inscrições feitas pelo próprio paciente no formulário público:

- Formulário: `tabagismo/index.html` → <https://rhmwmdjg-wq.github.io/monitora-aps-itacarambi/tabagismo/>
- Divulgação por QR Code (o botão **Link e QR Code**, dentro da aba, imprime o cartaz pronto).
- Os dados vão para as tabelas `tabagismo_inscricoes` e `tabagismo_grupos`, sempre pela edge function `tabagismo`.
  As tabelas têm RLS **sem políticas**: a chave pública não lê nem grava nada. O formulário só insere; ler, alterar
  e excluir exige login do Monitora APS com papel de coordenação.
- Ao carregar, o sistema cruza cada inscrição com o cadastro da APS (CNS → nome + nascimento → nome → telefone) e
  preenche equipe, microárea, ACS responsável e enfermeiro(a) de referência.
- São **dados pessoais e de saúde**: o paciente autoriza o uso no próprio formulário (LGPD) e a ficha tem botão de
  exclusão para atender o pedido de eliminação.

## Novidades

A cada atualização do sistema, a janela **✨ Novidades** abre sozinha mostrando o que mudou. A versão e a lista de mudanças ficam em `APP_VER` / `MUDANCAS`, no início do script de `index.html`.

## API para o Duet

Na tela **Dados e backup** (perfil `admin`) existe o cartão **API para o Duet**: ele envia uma cópia da base
(cadastro, fichas do e-SUS, indicadores C1–C7 e listas de busca ativa) para o projeto Supabase da API
(`jkxqkaibmpbsfehobesk`, esquema `monitora`). Na versão de desenvolvimento, o envio exige a chave a cada operação. O aplicativo não reutiliza a chave que versões anteriores possam ter armazenado. A integração fica desabilitada fora da origem oficial.

- `supabase/sql/2026-12-15-api-duet.sql` — tabelas, papel somente leitura e dicionário.
- `supabase/functions/monitora-sync` — recebe a sincronização (chave `sync`).
- `supabase/functions/monitora-api` — conector MCP + REST somente leitura (chave `api`).

Use somente chaves publicáveis no front-end. Guarde segredos fora do repositório. As chaves do conector são verificadas por hash na tabela `monitora.chaves`.
