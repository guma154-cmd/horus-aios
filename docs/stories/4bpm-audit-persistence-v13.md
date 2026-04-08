# Story: 4BPM Audit Persistence Hardening (v13)

## Status
Done

## Story
Como operação 4BPM,
quero auditoria persistida em disco com controle de retenção,
para manter rastreabilidade mesmo após reinícios do serviço.

## Acceptance Criteria
1. Eventos de auditoria são persistidos em arquivo no diretório `.aios`.
2. Existe retenção configurável para limitar crescimento de arquivo.
3. API de auditoria aceita parâmetro `limit` com validação.
4. Compose e env documentam retenção de auditoria.
5. Existe teste automatizado para o repositório de auditoria.

## Tasks / Subtasks
- [x] Criar repositório de auditoria persistente em arquivo.
- [x] Integrar persistência de auditoria no runtime.
- [x] Ajustar API `GET /api/audit/events` com `limit`.
- [x] Atualizar `.env.example` e `docker-compose.yml` com `AUDIT_MAX_EVENTS`.
- [x] Atualizar runbook operacional.
- [x] Criar e executar teste automatizado do armazenamento de auditoria.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:watchdog`
- `npm run test:ops-security`
- `npm run test:audit-store`
- `npm test`
- smoke: `POST /api/alerts/telegram/test` + `GET /api/audit/events?limit=1`

### Completion Notes
- Auditoria agora persiste em `.aios/audit-events.json`.
- API de auditoria passa a aceitar limite com teto de segurança.
- Controle de retenção adicionado via `AUDIT_MAX_EVENTS`.

### File List
- `packages/camera-watchdog/src/registry/auditLogRepository.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `tests/audit-log-repository.test.js`
- `package.json`
- `.env.example`
- `docker-compose.yml`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/stories/4bpm-audit-persistence-v13.md`

### Change Log
- 2026-04-08: Auditoria persistente e parametrizável adicionada com teste dedicado.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
