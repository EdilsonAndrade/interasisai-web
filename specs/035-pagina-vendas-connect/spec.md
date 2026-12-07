# EDI-145 — Nova página de vendas do InterasisAI Connect

Substitui a página em `/[locale]/interasisai-connect` (mesmo endereço; a home continua apontando
para lá) pela página de vendas criada pelo Muse, mantendo layout e textos e adaptando as cores aos
tokens do site (tema claro/escuro, cabeçalho e rodapé do site).

## Estrutura

- `ConnectSalesPage` (componente de servidor, `useTranslations("connect")`): hero com celular de
  exemplo, demonstração, segmentos, dores, como funciona, foto, comparativo, 4 passos, calculadora,
  planos, perguntas frequentes e chamada final. Navegação por âncoras no topo.
- `ConnectDemoToggle` (client): alterna chatbot comum × Connect e reexibe a conversa (respeita
  `prefers-reduced-motion`; a primeira renderização mostra a conversa inteira).
- `ConnectPlanCalculator` (client): recomenda o plano por volume e integração (`recommendPlan`).
- `connectPlans.ts`: preços em centavos, limites e regra de recomendação. Provisório até o EDI-144
  (`GET /api/v1/public/plans`).
- Demos: clínica, escola e buffet → `/[locale]/demo/<slug>`; imobiliária, RH e faculdade em
  "Também tem demonstração para"; hotéis, pousadas e "outro segmento" → WhatsApp.
- Botões de plano e de teste → `wa.me/5511977456057` com mensagem pronta.
- Foto: `public/images/connect/salao-de-eventos.webp` (1600×900, extraída do HTML).
- SEO: metadados novos, JSON-LD de Service, BreadcrumbList e FAQPage.

## Endpoints

Nenhum endpoint novo.
