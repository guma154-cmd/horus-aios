# Story: 4BPM Security + Audit Hardening (v12)

## Status
Done

## Story
Como operador do 4BPM,
quero proteger operacoes criticas por token e manter trilha de auditoria,
para elevar confiabilidade operacional e rastreabilidade em ambiente de monitoramento critico.

## Acceptance Criteria
1. Operacoes de escrita podem exigir token de API (`OPS_API_TOKEN`) quando configurado.
2. Rotas criticas retornam `401` quando token invalido/ausente.
3. Sistema registra eventos de auditoria para acoes operacionais.
4. Existe endpoint para consulta de auditoria recente.
5. UI permite informar token e continuar operacao sem quebrar fluxo.
6. Existe teste automatizado cobrindo auth + auditoria.

## Tasks / Subtasks
- [x] Adicionar controle de autenticacao opcional para rotas criticas.
- [x] Adicionar trilha de auditoria no runtime/store.
- [x] Expor `GET /api/audit/events`.
- [x] Integrar token operacional na UI (header `x-ops-token`).
- [x] Exibir tabela de auditoria no dashboard.
- [x] Incluir variavel `OPS_API_TOKEN` no `.env.example` e compose.
- [x] Atualizar runbook com fluxo de seguranca.
- [x] Criar teste automatizado `test:ops-security`.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- `npm run lint`
- `npm run typecheck`
- `npm run test:watchdog`
- `npm run test:ops-security`
- `npm test`
- smoke manual: `api/health`, `api/alerts/telegram/test`, `api/audit/events`

### Completion Notes
- Rotas de escrita agora aceitam seguranca por token sem quebrar ambiente local quando token nao definido.
- Auditoria operacional adicionada para upsert/delete/manutencao/reboot/teste Telegram.
- Dashboard inclui painel de auditoria e botao para configurar token local no navegador.

### File List
- `packages/camera-dashboard/server.js`
- `packages/camera-watchdog/src/inMemoryStore.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `.env.example`
- `docker-compose.yml`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `tests/ops-security-api.test.js`
- `package.json`
- `docs/stories/4bpm-security-and-audit-v12.md`

### Change Log
- 2026-04-08: Hardening de seguranca operacional com token opcional + trilha de auditoria e teste dedicado.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
