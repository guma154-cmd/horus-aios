# Story: 4BPM Deploy + Ops Hardening (v11)

## Status
Done

## Story
Como operador do 4BPM,
quero executar o dashboard/watchdog via container com runbook e teste de alerta,
para operar o ambiente com confiabilidade, simplicidade e rastreabilidade.

## Acceptance Criteria
1. Existe empacotamento Docker para subir o sistema em porta unica.
2. Existe compose com healthcheck e persistencia de registro de cameras.
3. Existe endpoint para teste operacional do canal Telegram.
4. O frontend permite disparar teste Telegram e exibe status de runtime.
5. Existe runbook operacional com passos de deploy, verificacao e incidente.
6. Variaveis de ambiente do modulo 4BPM estao documentadas.

## Tasks / Subtasks
- [x] Criar `Dockerfile` e `.dockerignore` para empacotamento do dashboard/watchdog.
- [x] Criar `docker-compose.yml` com healthcheck e volume persistente de `.aios`.
- [x] Implementar endpoint `POST /api/alerts/telegram/test`.
- [x] Integrar botao de teste Telegram no frontend.
- [x] Exibir estado de runtime (cameras + telegram on/off) no cabecalho.
- [x] Documentar operacao em runbook.
- [x] Atualizar `.env.example` com variaveis 4BPM.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:watchdog`
- `npm test`

### Completion Notes
- Deploy local containerizado habilitado via Docker/Compose.
- Endpoint de validacao Telegram adicionado e exposto na UI.
- Runbook operacional criado para NOC 4BPM.

### File List
- `.dockerignore`
- `Dockerfile`
- `docker-compose.yml`
- `.env.example`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/stories/4bpm-deploy-and-ops-v11.md`

### Change Log
- 2026-04-08: Implementado pacote deploy + endpoint teste Telegram + integracao UI + runbook.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
