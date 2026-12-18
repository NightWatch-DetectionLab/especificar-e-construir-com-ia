# Plano de correções

> **Atualização:** a PR #10 foi mesclada pelo professor e a Roberta acrescentou commits; as correções foram reaplicadas na branch local `integracao/correcoes-finais` (sobre `349abfe`), ainda sem publicação. SEC-06 foi resolvido pela Roberta. Ver seção 16 do [relatório](relatorio-auditoria.md).

Auditoria pós-PR · base `8aedcf6` · 17/12/2026. **Atualização após a sprint corretiva:** os três itens da seção 1 (QA-07, SEC-01, QA-01) foram corrigidos em commits locais na branch `fix/pos-auditoria` (ver [matriz](matriz-achados.md#correções-aplicadas-sprint-corretiva-branch-local-fixpos-auditoria)); **nada foi publicado**. Os demais itens seguem **não implementados**. (Contexto original: a PR #10 estava em revisão.) Nenhuma correção é publicada sem autorização explícita da Victória, e correções ao backend dependem da Roberta. Ids na [matriz de achados](matriz-achados.md).

## 1. Essenciais antes de sexta-feira (18/12): **feitos localmente, aguardam revisão**

Só o que protege a credibilidade da entrega. O produto não tem defeito P0.

| Ordem | Id | Ação | Toca | Esforço |
| --- | --- | --- | --- | --- |
| 1 | QA-07 (P1) | Estabilizar `npm test` com muitos núcleos: `maxWorkers: 4` e/ou `testTimeout` maior em `vite.config.ts` (ou timeouts nos 5–6 testes de Observatório, como em `a2c55b9`). Mínimo sem código: registrar `npx vitest run --maxWorkers=4` no `frontend/README.md` e no relatório. | `vite.config.ts` ou `README` | pequeno |
| 2 | SEC-01 (P2, opcional) | `try/catch` em `importJsonText` e `finally` em `importFile`. | `import-json.ts`, `batch-selector.tsx` + 1 teste | pequeno |
| 3 | QA-01 (P2, opcional) | Marcar a saúde da API como offline em falha de rede. | `useApiHealth.ts` e o ponto de falha | pequeno |

Condições: alterações só mediante autorização; commit separado por item; rodar as suítes afetadas; fazer isso **depois** de tratar o feedback do professor, se ele chegar antes, para não alterar a PR sob revisão sem necessidade. Se nada for alterado, o item 1 ainda pede a **nota de execução** (não rodar com 16 workers) para que ninguém interprete falha de carga como regressão.

## 2. Condicionadas ao feedback do professor

| Id | Gatilho | Ação |
| --- | --- | --- |
| SEC-03, SEC-09 | Professor questionar consistência de datas ou contrato | Documentar o subconjunto ISO aceito em `docs/api.md`; opcionalmente conferir coerência interna das respostas. |
| QA-05 | Professor pedir navegação por URL ou título por visão | Título por visão (barato); roteamento só com decisão de escopo. |
| SEC-07 | Professor ou avaliação pedir inventário mínimo de dependências | `npm uninstall @radix-ui/react-slot`. |
| SEC-11 | Preocupação com privacidade do histórico | Decisão humana sobre e-mails de commit (`noreply`) a partir de agora; não reescrever histórico. |

## 3. Melhorias posteriores à entrega acadêmica

- **Robustez:** SEC-02 (timeout automático de ~30 s com distinção entre cancelamento e timeout); QA-02 (invalidar leitura ao desmontar); SEC-04 (exibição segura de bidi/controle com `<bdi>`).
- **Acessibilidade:** QA-04 (`min-h-6` nos alvos), QA-06 (ordem de foco do drawer), validação com leitor de tela real (ver [checklist](checklist-humano.md)).
- **Desempenho:** QA-03 (pausar o desenho do Observatório quando nada muda); dividir o chunk `index` (552 kB; ~171 kB gzip), medindo `motion` antes; sem Web Workers nem reescrita de layout.
- **Backend (Roberta):** SEC-05 e SEC-06 (mensagens/códigos de erro em português e `HTTP_ERROR` documentado); decisão sobre caracteres de controle em identificadores (SEC-04); `requirements.lock` para transitivas; `pip-audit` quando houver autorização para instalar.
- **Hardening:** SEC-08 (CSP com hash do script de tema), `/docs` desligado se a API sair do localhost.

## 4. Evoluções para o repositório independente (`NightWatch-DetectionLab/core`)

1. **CI** (seção "Proposta de integração contínua" do [relatório](relatorio-auditoria.md)): backend e frontend em Linux e Windows, `permissions: contents: read`, ações fixadas por SHA, cache de pip e npm, `npm ci --ignore-scripts`, `npm audit` informativo e depois bloqueante para severidade alta em produção, varredura de arquivos sensíveis.
2. **Dependabot** (npm, pip, github-actions), `CODEOWNERS` próprio e proteção de branch exigindo o status do CI.
3. **Primeira execução em Linux** como verificação real (o README declara Linux/macOS não verificado); tratar falhas iniciais como descobertas.
4. **macOS** apenas manual (`workflow_dispatch`); ausência não bloqueia nada.
5. **Playwright + axe** em CI (exigem dependência nova) para transformar os roteiros exploratórios desta auditoria em testes de regressão: corridas de cancelamento, API fora e volta, importação durante navegação.
6. Opcionais: CodeQL, varredura de segredos, SBOM e licenças automatizadas.
