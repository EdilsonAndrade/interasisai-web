# EDI-136 — Guia de conexão do WhatsApp Oficial (coexistência) e aviso do cartão

Só front (portal do cliente). Nenhum endpoint novo: continua `GET /api/v1/client/whatsapp-official/status`
e `POST /api/v1/client/whatsapp-official/connect` (EDI-133).

## O que muda em `PortalOfficialWhatsAppPanel`

**Não conectado, opção "número que já uso no app WhatsApp Business" marcada** — bloco "Como conectar":

1. Aviso de pré-requisito: o número precisa estar no **WhatsApp Business** (não no WhatsApp comum); o app migra
   as conversas. Número conectado como "só API" não volta para o celular.
2. Passo a passo real (testado em 2026-12-07): Conectar com a Meta → escolher o portfólio **da própria empresa**
   → digitar o número (a tela de SMS no início é normal) → QR Code → no celular **Apps e serviços comerciais →
   Adicionar app do parceiro** → compartilhar histórico → Avançar até o fim.
3. Dicas dos erros encontrados: `#2655123` (número ligado a uma Página do Facebook) e `#3441128` /
   portfólio travado (número já vinculado a outro portfólio).
4. Lembrete: abrir o app no celular pelo menos a cada 14 dias.

**Conectado:**

- Aviso de forma de pagamento: sem cartão na Meta, até 1.000 respostas/mês; respostas dentro de 24h são
  gratuitas; o cartão remove o limite e é exigido para a empresa iniciar conversas. Link para o Billing Hub
  da Meta (o portal nunca coleta cartão).
- `quality_rating` fora de GREEN/YELLOW/RED (ex.: `UNKNOWN`) aparece como "Em avaliação".

## Critérios de aceite

- O guia aparece só com a coexistência marcada e o WhatsApp Oficial não conectado.
- O aviso do cartão aparece no card de conectado, com link externo.
- `UNKNOWN` nunca aparece cru.
- Textos em pt-BR, en e es; testes do componente atualizados.
