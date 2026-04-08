# Story: 4BPM Protocol Adapters V4 (ICMP Real + RTSP/ONVIF no Runtime)

## Status
Done

## Contexto
Evoluir o runtime do dashboard para usar uma camada de protocolos modular:
- ICMP real via probe nativo (com fallback seguro)
- sinais de RTSP e ONVIF no snapshot operacional
- reflexo de travamento parcial no status visual

## Acceptance Criteria
- [x] Runtime usa probe modular em vez de probe sintético único.
- [x] ICMP real é tentado primeiro; fallback seguro mantém disponibilidade.
- [x] Snapshot inclui estado RTSP/ONVIF/SNMP dinâmico por câmera.
- [x] Status considera travamento parcial (ICMP ok + protocolo crítico falhando).
- [x] Contrato da API `/api/dashboard` permanece estável para o frontend.

## Tasks Checklist
- [x] Criar `ProtocolProbe` com adaptadores.
- [x] Integrar runtime ao novo probe.
- [x] Ajustar lógica de status para sinais multiprotocolo.
- [x] Validar endpoint localmente.
- [x] Rodar quality gates.

## Skills Aplicadas
- `camera_protocol_specialist`
- `watchdog_logic_engineer`
- `camera_telemetry_backend`
- `camera_dashboard_frontend`

## File List
- `packages/camera-watchdog/src/runtime/protocolProbe.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `docs/stories/4bpm-protocol-adapters-v4.md`
