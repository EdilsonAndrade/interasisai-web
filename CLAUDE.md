<!-- SPECKIT START -->

For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
at specs/030-ingestao-multiplos-arquivos/plan.md

## RULES

1. Always speak in Portugese in the chat
2. EVITE ao máximo detalhar muito, SOMENTE quando solicito ou não compreensivo pelo usuário

## GUARDRAILS

1. SEMPRE acesse o linear via MCP configurado no arquivo `./.mcp.json` quando mencionado algum numero de ticket, card, ou issue pelo usuário
2. SE houver dúvidas ou incertezas SEMPRE questionar.
3. Quando estiver tudo esclarecido iniciar na seguinte ordem os comandos
  1. /speckit-specify
  2. /speckit-plan
  3. /speckit-tasks
  4. /speckit-implement
4. O nome da branch sempre levará o NOME da ISSUE do Linear, se não houver, pergunte.
5. CASO não haja ticket no linear, atuar pontualmente após entendimento
6. Não inicie o container, ou suba instancia para testar o site ou backend, sempre peça ao usuário para seguir conforme plano de Test Guide, não queria ler o navegador , exceto se solicitado
  - **EXCEÇÃO Única:** o comando `/start-e2e` (ver `.claude/commands/start-e2e.md` e o agente `.claude/agents/e2e-validator.md`). Quando o usuário invoca esse comando, pode subir a API em docker (`chatatendimento-api`, porta 8001), rodar `npm run dev` e dirigir o navegador via Playwright. Fora dele, o padrão continua valendo: Test Guide manual.
7. O projeto é multi-lingua, então sempre que for colocar textos, siga o padrão já existente I18N.

## Testes end-to-end

* `npm run test:e2e` — Playwright, specs `e2e/specs/*.ui.spec.ts` (backend de chat interceptado), desktop + mobile.
* `npm run test:e2e:live` — specs `@live` contra o backend Python local (:8001); pulam sozinhas se os tenants de demo não existirem na base.
* `npm run test:e2e:report` — abre o último relatório (screenshots e traces em `e2e/.artifacts/`).
* Fluxo completo (ambiente + bateria + PR): `/start-e2e`.

## Test Guide
1. At the end of all implementation, describe how to test following the example
<example>
1- Access the page XPTO
2- Click on menu YZ
3- Execute the SQL query to check
4- Run this curl to update or inser
</example>
<!-- SPECKIT END -->



