---
description: Sobe o ambiente local (API em docker + front em dev), roda a validação end-to-end com Playwright e, passando tudo, abre a PR no GitHub e devolve o link para aprovação.
argument-hint: "[EDI-<n> ou escopo a validar — opcional]"
---

# /start-e2e

Valide de ponta a ponta o que está na branch atual e, se tudo passar, abra a PR.

Escopo informado pelo usuário (pode estar vazio): `$ARGUMENTS`

## O que fazer

1. Leia o estado atual antes de delegar: `git branch --show-current`,
   `git status --short`, `git log origin/main..HEAD --oneline`. Se a branch for
   `main`, pare e diga ao usuário que a mudança precisa estar na branch do
   ticket (padrão `edilsonaandrade/edi-<n>-<slug>`).
2. Se o `$ARGUMENTS` citar um ticket (ou a branch tiver `edi-<n>`), busque o
   ticket no Linear via MCP para ter título e critérios de aceite em mãos —
   eles entram no corpo da PR.
3. Delegue a execução ao subagente **`e2e-validator`** (ferramenta Agent,
   `subagent_type: "e2e-validator"`). No prompt, passe:
   - a branch e o resumo do diff (`git diff origin/main...HEAD --stat`);
   - o ticket (identificador, título, critérios de aceite e link) se houver;
   - o escopo informado em `$ARGUMENTS`;
   - a instrução de abrir a PR **apenas** se toda a bateria passar.
4. Quando o subagente terminar, repasse ao usuário, em português e curto:
   - RESULTADO (aprovado/reprovado) e a tabela de verificações;
   - **o link da PR** em destaque, quando houver;
   - o que ficou pendente (por exemplo, nível `@live` pulado por falta dos
     tenants de demo na base local);
   - se reprovou: o que quebrou, onde está o relatório
     (`npm run test:e2e:report`) e a correção proposta — sem abrir PR.
5. Se o ticket existir no Linear, comente nele o resultado e o link da PR.

## Regras

- Este comando é a **única** exceção ao guardrail 6 do `CLAUDE.md`: aqui pode
  subir container e instância local, porque é o usuário que está pedindo.
- O agente não faz merge e não dá force push. Produção só muda quando o usuário
  aprovar e fazer o merge em `main` (aí o `deploy.yml` roda).
- Se o `gh` não estiver autenticado, peça ao usuário rodar `! gh auth login` e
  pare — sem isso não há PR.
