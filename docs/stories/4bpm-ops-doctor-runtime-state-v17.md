# Story: 4BPM Ops Doctor Runtime State Validation (v17)

## Status
Done

## Story
Como operação 4BPM,
quero que o `ops:doctor` valide o arquivo de runtime state persistido,
para detectar drift de persistencia operacional antes de handoff ou restore.

## Acceptance Criteria
1. `npm run ops:doctor` valida a existencia e o parse de `.aios/runtime-state.json`.
2. O doctor reporta runtime state no resumo de checks operacionais.
3. Teste automatizado cobre o doctor quando o runtime state esta ausente ou invalido.
4. Runbook operacional e handoff citam essa validacao adicional do doctor.

## Tasks / Subtasks
- [x] Adicionar checagem de runtime state no `bin/ops-doctor.js`.
- [x] Adicionar suporte de teste para o caminho do runtime state do doctor.
- [x] Criar teste automatizado para o doctor.
- [x] Atualizar runbook e handoff operacional.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:ops-doctor`
- `npm run ops:doctor`
- `npm test`

### Completion Notes
- `ops:doctor` valida `.aios/runtime-state.json` com shape esperado, incluindo `incidents`, `watchdogActions`, `notifications`, `telemetrySamples` e `statusByCameraId`.
- `ops:doctor` também valida RTSP/ONVIF quando `CAMERA_IP`, `CAMERA_LOGIN` e `CAMERA_PASSWORD` estão definidos, reaproveitando o mesmo diagnóstico de `ffprobe` e `ffplay` usado pelo utilitário de stream.
- O teste automatizado cobre runtime state ausente e runtime state com shape invalido.
- Runbook e handoff operacional citam a validacao adicional do doctor.

### File List
- `bin/ops-doctor.js`
- `bin/stream-diagnostics.js`
- `packages/camera-watchdog/src/diagnostics/streamDiagnostics.js`
- `tests/ops-doctor.test.js`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `docs/runbooks/4bpm-operations-handoff.md`
- `docs/qa/README.md`
- `docs/stories/4bpm-ops-doctor-runtime-state-v17.md`

### Change Log
- 2026-04-08: Story promovida para review apos fechamento da validacao de runtime state no doctor.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
