# Story: 4BPM Camera Management UI V7 (Cadastro + Edição)

## Status
Done

## Contexto
Adicionar gerenciamento operacional de câmeras no frontend:
- abrir modal de cadastro
- editar câmera existente no botão detalhes
- persistir via `/api/cameras`
- manter ação manual integrada

## Acceptance Criteria
- [x] Botão "Cadastrar Câmera" abre formulário operacional.
- [x] Botão "Detalhes" abre formulário preenchido para edição.
- [x] Salvar envia dados para `/api/cameras`.
- [x] Dashboard é atualizado após salvar.
- [x] Ação manual continua funcional.

## Tasks Checklist
- [x] Atualizar HTML com modal e formulário.
- [x] Estilizar modal no padrão dark premium.
- [x] Implementar lógica de cadastro/edição no app.js.
- [x] Integrar leitura do registro de câmeras na UI.
- [x] Validar API e quality gates.

## Skills Aplicadas
- `camera_registry_manager`
- `camera_dashboard_frontend`
- `camera_telemetry_backend`

## File List
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `docs/stories/4bpm-camera-management-ui-v7.md`
