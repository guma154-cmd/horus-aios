# Story: 4BPM Camera Registry + Manual Actions V6

## Status
Done

## Contexto
Evoluir operacao para remover hardcode de cameras no runtime e permitir acao manual real:
- registro persistente em arquivo local
- endpoints de inventario de cameras
- endpoint de reboot manual por camera
- botao de acao manual conectado no dashboard

## Acceptance Criteria
- [x] Runtime le cameras de um registro persistente.
- [x] API exposta para listar e cadastrar cameras.
- [x] API de reboot manual por camera funcional.
- [x] Acao manual dispara pelo botao no card da camera.
- [x] Contrato `/api/dashboard` mantido.

## Tasks Checklist
- [x] Criar CameraRegistry com persistencia em `.aios/camera-registry.json`.
- [x] Integrar DashboardRuntime ao CameraRegistry.
- [x] Criar endpoints `/api/cameras` e `/api/cameras/:id/manual-reboot`.
- [x] Conectar botao de acao manual no frontend.
- [x] Validar endpoints e quality gates.

## Skills Aplicadas
- `camera_registry_manager`
- `camera_telemetry_backend`
- `watchdog_logic_engineer`
- `camera_dashboard_frontend`

## File List
- `packages/camera-watchdog/src/registry/cameraRegistry.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/app.js`
- `docs/stories/4bpm-camera-registry-and-manual-actions-v6.md`
