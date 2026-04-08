# Story: 4BPM Safe Camera Save V9 (Cadastro Seguro por Conectividade)

## Status
Done

## Contexto
Fortalecer o fluxo de cadastro/edicao para evitar salvar camera sem conectividade valida:
- teste de conectividade obrigatorio antes de salvar
- bloqueio de salvamento se ICMP falhar
- bloqueio de salvamento se protocolo marcado como obrigatorio falhar

## Acceptance Criteria
- [x] Salvar bloqueado quando teste nao foi executado.
- [x] Salvar bloqueado quando ICMP falha.
- [x] Salvar bloqueado quando RTSP/ONVIF marcados falham.
- [x] Mensagens claras no modal para orientar operador.

## Tasks Checklist
- [x] Adicionar estado local de ultimo teste.
- [x] Implementar validacao de pre-save.
- [x] Invalidar teste ao editar campos do formulario.
- [x] Exibir feedback visual de bloqueio/alerta.
- [x] Rodar validacoes e quality gates.

## Skills Aplicadas
- `camera_registry_manager`
- `camera_protocol_specialist`
- `camera_dashboard_frontend`

## File List
- `packages/camera-dashboard/web/app.js`
- `packages/camera-dashboard/web/styles.css`
- `docs/stories/4bpm-safe-camera-save-v9.md`
