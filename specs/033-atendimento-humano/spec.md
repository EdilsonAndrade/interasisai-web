# EDI-134 — Atendimento humano e anti-loop (front)

- **Portal do cliente**: menu "Atendimento humano" (`PortalHumanHandoffPanel`). Edita
  `human_takeover_pause_minutes` (1–1440) e `human_takeover_grace_minutes` (1–60); anti-loop,
  histórico externo e opt-out aparecem só para leitura. Proxy `/api/portal/client/conversation-settings`
  (GET/PATCH na allowlist).
- **Admin**: `TenantConversationControlCard` nos detalhes do tenant ativo — todas as configurações e a
  lista de contatos pausados com "Reativar IA". Rotas server-side
  `/api/admin/tenants/{id}/conversation-settings` (GET/PATCH) e `/api/admin/tenants/{id}/paused-contacts[/{phone}]`
  (GET/DELETE), que validam a sessão admin e injetam `X-Admin-Key` (`src/lib/adminBackendProxy.ts`).
