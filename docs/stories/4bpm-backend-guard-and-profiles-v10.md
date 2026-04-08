# Story: 4BPM Backend Guard + Model Profiles + Ops Endpoints V10

## Status
Done

## Contexto
Fechar lacunas operacionais de cadastro e controle:
- guard server-side de conectividade no salvar
- perfis de modelo Intelbras para acelerar cadastro
- endpoints de manutencao e remocao de camera

## Acceptance Criteria
- [x] `POST /api/cameras` valida conectividade quando `validate_before_save=true`.
- [x] `GET /api/camera-profiles` retorna perfis de modelo.
- [x] Runtime aplica perfil no upsert (capabilities/ports/recovery).
- [x] `POST /api/cameras/:id/maintenance` funcional.
- [x] `DELETE /api/cameras/:id` funcional.
- [x] UI usa `validate_before_save=true` e lista perfis.

## Tasks Checklist
- [x] Criar catalogo de perfis por modelo.
- [x] Integrar runtime ao catalogo.
- [x] Implementar guard de conectividade no servidor.
- [x] Expor endpoints de manutencao/remocao.
- [x] Atualizar UI para perfil + novos controles.
- [x] Validar API e quality gates.

## Skills Aplicadas
- `camera_model_profile_builder`
- `camera_registry_manager`
- `camera_protocol_specialist`
- `camera_telemetry_backend`
- `camera_dashboard_frontend`

## File List
- `packages/camera-watchdog/src/registry/cameraModelProfiles.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/app.js`
- `docs/stories/4bpm-backend-guard-and-profiles-v10.md`
