# Story: 4BPM Runtime Persistence + Disaster Recovery (v15)

## Status
Done

## Story
Como operação 4BPM,
quero persistir estado runtime e dispor de backup/restore autenticado,
para reduzir perda de contexto operacional e acelerar recuperação após falhas.

## Acceptance Criteria
1. Estado runtime (incidentes, watchdog, notificações, telemetria e status) persiste em arquivo local.
2. Retenção de runtime é configurável via variáveis de ambiente.
3. Existe endpoint autenticado de backup completo operacional.
4. Existe endpoint autenticado de restore operacional.
5. Doctor valida endpoint de backup.
6. Testes automáticos cobrem repositório runtime e API de backup/restore.

## Tasks / Subtasks
- [x] Criar repositório persistente de runtime state.
- [x] Integrar carga e persistência no DashboardRuntime.
- [x] Expor `GET /api/ops/backup`.
- [x] Expor `POST /api/ops/restore`.
- [x] Atualizar `ops:doctor` para validar backup.
- [x] Adicionar testes automáticos (`runtime-state-store`, `ops-backup-restore`).
- [x] Atualizar runbooks e variáveis de ambiente.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:watchdog`
- `npm run test:ops-security`
- `npm run test:audit-store`
- `npm run test:observability`
- `npm run test:runtime-state-store`
- `npm run test:ops-backup-restore`
- `npm test`
- `npm run ops:doctor`
- smoke real: `GET /api/ops/backup` e `POST /api/ops/restore`

### Completion Notes
- Estado runtime agora sobrevive reinicializações via `.aios/runtime-state.json`.
- Fluxo de continuidade operacional implementado com backup/restore autenticado por token.
- Doctor operacional passou com todos checks em ambiente real.

### File List
- `packages/camera-watchdog/src/inMemoryStore.js`
- `packages/camera-watchdog/src/registry/runtimeStateRepository.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `bin/ops-doctor.js`
- `tests/runtime-state-repository.test.js`
- `tests/ops-backup-restore-api.test.js`
- `package.json`
- `.env.example`
- `docker-compose.yml`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/runbooks/4bpm-operations-handoff.md`
- `docs/stories/4bpm-runtime-persistence-and-dr-v15.md`

### Change Log
- 2026-04-08: Persistência de runtime e APIs de backup/restore implementadas com validação completa.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
