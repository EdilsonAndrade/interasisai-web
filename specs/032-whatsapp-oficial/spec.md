# Front: WhatsApp Oficial no portal do cliente (EDI-133)

Backend e contratos: `agendamento-ia/specs/018-whatsapp-official-meta/`.

## Escopo

- Card **WhatsApp Oficial (Meta)** no portal (substitui o "em breve"):
  1. Antes de começar (checklist + link para criar Facebook)
  2. Tipo de número: coexistência (app WhatsApp Business, recomendado) ou número novo só API
  3. Conectar com a Meta (Embedded Signup via SDK do Facebook, `config_id` do backend)
  4. Conectado: número, nome, qualidade, mensagem de teste, desconectar
- Erros amigáveis: janela fechada, sem número, erro da Meta, SDK bloqueado, conflito (409), indisponível (503).
- Proxy `/api/portal/*`: novas rotas no allowlist e método `DELETE`.
- CSP: `connect.facebook.net` (script), `*.facebook.com` (frame/connect), imagens do Facebook.

## Regras

- `FB.login` roda direto no clique (config e SDK pré-carregados), senão o popup é bloqueado.
- `postMessage` aceito só de `*.facebook.com`.
- Token da Meta nunca passa pelo navegador: o front só envia `code` + ids ao backend.
