# Story: 4BPM Observability + Release Ops (v14)

## Status
Done

## Story
Como operação 4BPM,
quero métricas de observabilidade e um fluxo único de bootstrap/check,
para acelerar handoff e garantir validação objetiva antes de produção.

## Acceptance Criteria
1. Existe endpoint de observabilidade com runtime, protocolos, watchdog e telemetria.
2. Dashboard exibe resumo de observabilidade em tempo real.
3. Existe script de bootstrap local para inicializar persistência operacional.
4. Existe script doctor único para validar saúde operacional fim a fim.
5. Runbook e handoff foram atualizados para operação.
6. Teste automatizado cobre endpoint de observabilidade.
7. Quando a camera de bancada está configurada no ambiente, a observabilidade expõe um bloco `streamDiagnostics` com o mesmo sinal usado pelo doctor.

## Tasks / Subtasks
- [x] Implementar `GET /api/observability`.
- [x] Exibir bloco de observabilidade na UI.
- [x] Criar `npm run ops:bootstrap`.
- [x] Criar `npm run ops:doctor`.
- [x] Atualizar runbook e criar handoff operacional.
- [x] Criar teste automatizado de observabilidade.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:observability`
- `npm run test:watchdog`
- `npm run test:ops-security`
- `npm run test:audit-store`
- `npm test`
- `npm run ops:bootstrap`
- `npm run ops:doctor` (com servidor ativo)

### Completion Notes
- Observabilidade operacional integrada no backend e frontend.
- Bootstrap e doctor consolidados para validação rápida de ambiente.
- Handoff operacional documentado para continuidade de NOC.
- O snapshot de observabilidade agora inclui `streamDiagnostics` quando as credenciais da camera estão disponíveis no ambiente.

### File List
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-watchdog/src/diagnostics/streamDiagnostics.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `bin/ops-bootstrap.js`
- `bin/ops-doctor.js`
- `bin/stream-diagnostics.js`
- `tests/dashboard-smoke.test.js`
- `tests/observability-api.test.js`
- `package.json`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/runbooks/4bpm-operations-handoff.md`
- `docs/stories/4bpm-observability-and-release-v14.md`

### Change Log
- 2026-04-08: Observabilidade avancada e pacote final de operacao/release implementados.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
