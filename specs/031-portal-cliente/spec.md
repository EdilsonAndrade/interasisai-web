# Feature Specification: Portal do cliente (Fase 1) — front-end

**Feature Branch**: `edilsonaandrade/edi-131-portal-do-cliente-fase-1-login-menu-conectar-whatsapp-qr`
**Created**: 2026-10-25
**Status**: Draft
**Input**: Ticket Linear EDI-131. Backend e contrato completos em `agendamento-ia/specs/017-client-portal-login/`.

## Escopo do front

1. **Portal do cliente** (`/[locale]/portal`): login (e-mail/senha), troca obrigatória da senha temporária, "esqueci a senha" (`/portal/esqueci-senha`) e redefinição (`/portal/redefinir-senha?token=`).
2. **Menu único "Conectar WhatsApp"**: status da conexão, QR com atualização a cada 5s até conectar, desconectar; card **WhatsApp Oficial — em breve** (Fase 2, EDI-133).
3. **Admin** (tela do tenant): card **Acesso ao portal do cliente** — criar usuário (mostra a senha temporária uma vez), listar, ativar/desativar, redefinir senha, excluir.

## Requisitos

- **FR-001**: O JWT do portal fica em cookie `httpOnly` (`client_session`); o navegador fala só com `/api/portal/*` (proxy Next com allowlist de rotas). O token nunca é acessível ao JavaScript.
- **FR-002**: Rotas admin de usuários passam por `/api/admin/tenants/{tenantId}/users/*`, que valida o cookie `admin_session` e injeta `X-Admin-Key` (`ADMIN_API_KEY`, só no servidor).
- **FR-003**: Textos do portal em i18n (`portal.json` pt-BR/en/es) com teste de paridade; admin segue o padrão atual (pt-BR).
- **FR-004**: 401 do backend no proxy apaga o cookie (sessão expirada/revogada → volta ao login).

## Critérios de aceite

- [ ] Admin cria o acesso e vê a senha temporária uma única vez
- [ ] Cliente entra, é obrigado a trocar a senha e só então vê o menu
- [ ] QR atualiza sozinho e a tela muda para "Conectado" com o número
- [ ] Sessão revogada (usuário desativado) leva de volta ao login
