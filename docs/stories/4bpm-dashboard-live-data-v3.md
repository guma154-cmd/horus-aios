# Story: 4BPM Dashboard Live Data V3 (API Real + Polling)

## Status
Done

## Contexto
Conectar o dashboard a um backend real local:
- endpoint `/api/dashboard` com snapshot operacional em tempo real
- runtime de watchdog com estado vivo
- polling no frontend para atualizar dados automaticamente

## Acceptance Criteria
- [x] API `/api/dashboard` retorna KPIs, cameras, incidentes, eventos e watchdog history.
- [x] Frontend consome a API real (sem mock hardcoded).
- [x] Atualizacao periodica com polling ativo.
- [x] Cards, timeline e tabelas renderizam dados dinamicos da API.
- [x] Servidor de preview entrega frontend e API no mesmo host.

## Tasks Checklist
- [x] Criar runtime backend de dashboard no pacote watchdog.
- [x] Expor endpoint `/api/dashboard` no servidor web.
- [x] Expor endpoint `/api/health`.
- [x] Adaptar frontend para fetch/polling.
- [x] Registrar story e file list.
- [x] Rodar quality gates.

## Skills Aplicadas
- `camera_telemetry_backend`
- `watchdog_logic_engineer`
- `camera_dashboard_frontend`
- `4bpm_camera_project_orchestrator`

## File List
- `packages/camera-watchdog/src/inMemoryStore.js`
- `packages/camera-watchdog/src/runPhase1.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/app.js`
- `docs/stories/4bpm-dashboard-live-data-v3.md`
