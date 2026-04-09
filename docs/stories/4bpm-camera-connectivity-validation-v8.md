# Story: 4BPM Camera Connectivity Validation V8

## Status
Done

## Contexto
Adicionar validacao de conectividade antes de salvar camera:
- teste de ICMP, RTSP, ONVIF e SNMP no modal de cadastro/edicao
- endpoint dedicado para validacao de conectividade
- feedback visual rapido no fluxo do operador

## Acceptance Criteria
- [x] Endpoint `POST /api/cameras/test-connectivity` implementado.
- [x] Modal possui botao "Testar conectividade".
- [x] Resultado por protocolo exibido no modal com status claro.
- [x] Fluxo de salvar camera mantido.

## Tasks Checklist
- [x] Adicionar endpoint no servidor.
- [x] Expor metodo de teste no runtime.
- [x] Atualizar modal e estilos para resultado de teste.
- [x] Conectar acao de teste no frontend.
- [x] Corrigir teste ONVIF para preservar credenciais fornecidas no modal.
- [x] Integrar probe SNMPv3 real com suporte a credenciais globais de ambiente.
- [x] Validar API e quality gates.

## Skills Aplicadas
- `camera_registry_manager`
- `camera_protocol_specialist`
- `camera_dashboard_frontend`
- `camera_telemetry_backend`

## File List
- `package.json`
- `package-lock.json`
- `.env.example`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `packages/camera-dashboard/server.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-watchdog/src/runtime/protocolProbe.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `packages/camera-watchdog/src/protocols/snmpProbe.js`
- `packages/camera-watchdog/src/protocols/snmpProbeWorker.js`
- `tests/camera-connectivity-runtime.test.js`
- `tests/snmp-probe.test.js`
- `docs/stories/4bpm-camera-connectivity-validation-v8.md`
