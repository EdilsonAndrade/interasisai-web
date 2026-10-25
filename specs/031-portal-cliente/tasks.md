# Tasks: Portal do cliente (Fase 1) — front-end

Plano, contrato e guia de testes: `agendamento-ia/specs/017-client-portal-login/` (plan.md, tasks.md, quickstart.md).

- [x] T001 Sessão e proxy: `src/lib/clientPortalSession.ts`, `src/app/api/portal/session/route.ts`, `src/app/api/portal/[...path]/route.ts`
- [x] T002 Proxy admin: `src/app/api/admin/tenants/[tenantId]/users/[[...rest]]/route.ts` (valida `admin_session`, injeta `X-Admin-Key`)
- [x] T003 Serviços: `src/services/clientPortal.ts`, `src/services/tenantUsers.ts`; validações em `src/lib/clientPortalSchemas.ts`
- [x] T004 Hooks: `useClientPortalSession`, `useClientWhatsAppQr` (polling 5s), `useTenantUsers`
- [x] T005 Portal: `src/components/portal/*` + páginas `src/app/[locale]/portal/{page,esqueci-senha,redefinir-senha}`
- [x] T006 i18n `portal.json` (pt-BR/en/es) registrado em `src/i18n/request.ts` e `src/i18n.ts`
- [x] T007 Admin: `TenantUsersCard` em `TenantDetails`
- [x] T008 Testes (26 passando): rotas, paridade i18n, `ClientPortal`, `TenantUsersCard`
- [ ] T009 Validação manual — pendente pelo usuário
