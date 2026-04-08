# Story: 4BPM Persistence Validation + Restart Smoke (v17)

## Status
Done

## Story
Como operação 4BPM,
quero validar persistência de runtime após restart e o restore operacional em um smoke automatizado,
para garantir que a plataforma continue recuperável e verificável antes de produção.

## Acceptance Criteria
1. Existe smoke automatizado que sobe o dashboard em diretório local isolado, cria estado e valida persistência após restart.
2. `npm run ops:doctor` valida backup e restore operacional em ambiente real.
3. Runbook e handoff documentam a validação de persistência e o smoke de restart.
4. Teste automatizado cobre persistência de registry/runtime após reinício do processo.

## Tasks / Subtasks
- [x] Adicionar smoke automatizado de persistência após restart.
- [x] Estender `ops:doctor` para validar restore operacional.
- [x] Atualizar runbook e handoff com a validação nova.
- [x] Adicionar script npm e cobertura de teste.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:ops-persistence`
- `npm run test:ops-doctor`
- `npm run ops:doctor`
- `npm test`

### Completion Notes
- Smoke de restart cobre persistência real de `.aios/camera-registry.json` e `.aios/runtime-state.json`.
- `ops:doctor` agora valida restore além de backup.
- A validação restante ficou rastreada como story específica para evitar backlog implícito.

### File List
- `bin/ops-doctor.js`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/runbooks/4bpm-operations-handoff.md`
- `package.json`
- `tests/ops-persistence-restart.test.js`
- `tests/ops-doctor.test.js`
- `docs/stories/4bpm-persistence-validation-v17.md`

### Change Log
- 2026-04-08: Smoke de persistência/restart e validação de restore adicionados.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
