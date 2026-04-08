# Story: 4BPM Real RTSP/ONVIF Adapters V5

## Status
Done

## Contexto
Implementar adaptadores reais de protocolo no runtime do watchdog:
- RTSP por verificação de conectividade real da porta de stream
- ONVIF por verificação autenticada de `device_service`, `GetCapabilities` e `GetProfiles`
- fallback controlado para manter continuidade operacional

## Acceptance Criteria
- [x] Probe RTSP real implementado.
- [x] Probe ONVIF real implementado.
- [x] `ProtocolProbe` usa adaptadores reais com fallback resiliente.
- [x] Contrato da API `/api/dashboard` preservado.

## Tasks Checklist
- [x] Criar utilitário comum para comandos de protocolo.
- [x] Criar `RtspProbe`.
- [x] Criar `OnvifProbe`.
- [x] Integrar probes reais ao `ProtocolProbe`.
- [x] Validar servidor/API e quality gates.

## Skills Aplicadas
- `camera_protocol_specialist`
- `watchdog_logic_engineer`
- `camera_telemetry_backend`

## File List
- `packages/camera-watchdog/src/protocols/protocolCommandUtils.js`
- `packages/camera-watchdog/src/protocols/rtspProbe.js`
- `packages/camera-watchdog/src/protocols/onvifProbe.js`
- `packages/camera-watchdog/src/runtime/protocolProbe.js`
- `docs/stories/4bpm-real-rtsp-onvif-adapters-v5.md`
