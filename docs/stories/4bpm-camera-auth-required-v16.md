# Story: 4BPM Camera Auth Mandatory + Field Profile (v16)

## Status
Done

## Story
Como operação 4BPM,
quero cadastrar câmera com credenciais obrigatórias e salvar padrão da câmera de campo,
para padronizar onboarding e executar testes reais com autenticação.

## Acceptance Criteria
1. Cadastro de câmera exige `IP`, `Login` e `Senha`.
2. Backend rejeita criação sem `IP`, `Login` e `Senha`.
3. Teste ONVIF usa credenciais fornecidas.
4. Perfil padrão da câmera `100.0.4.24` fica salvo no catálogo.
5. Câmera de referência fica registrada no inventário local.

## Tasks / Subtasks
- [x] Tornar `IP`, `Login`, `Senha` obrigatórios no modal de cadastro.
- [x] Ajustar payload frontend para incluir credenciais.
- [x] Ajustar validação backend no `POST /api/cameras`.
- [x] Integrar login/senha no probe ONVIF.
- [x] Salvar perfil Intelbras de referência (`100.0.4.24`).
- [x] Registrar câmera de referência localmente.
- [x] Executar teste de conectividade real da câmera de referência.

## Dev Agent Record
### Agent Model Used
GPT-5 Codex

### Debug Log References
- Teste direto real:
  - `PING=False`
  - `RTSP_PORT_554=False`
  - `ONVIF_AUTH=false`
- Teste API real:
  - `POST /api/cameras/test-connectivity` para `100.0.4.24` retornou `icmp=false`, `rtsp=false`, `onvif=false`
- `npm run lint`
- `npm run typecheck`
- `npm run test:watchdog`
- `npm run test:ops-security`
- `npm run ops:doctor`

### Completion Notes
- Conectividade da câmera `100.0.4.24` está indisponível no ambiente atual de execução.
- Sistema foi ajustado para exigir credenciais no onboarding e usar auth ONVIF.
- Perfil e registro de referência foram salvos para padronização.

### Atualização ONVIF
- O probe ONVIF foi refinado para validar `GetDeviceInformation`, `GetCapabilities` e `GetProfiles`.
- A câmera de bancada `100.0.4.24` responde com `ONVIF=true`, `Media XAddr=http://100.0.4.24/onvif/media_service`, `profiles=3` e flags de seguranca `TLS1.1=false`, `TLS1.2=false`, `Dot1X=false`.

### File List
- `packages/camera-watchdog/src/protocols/protocolCommandUtils.js`
- `packages/camera-watchdog/src/protocols/onvifProbe.js`
- `packages/camera-watchdog/src/registry/cameraModelProfiles.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/app.js`
- `docs/runbooks/4bpm-ops-center-runbook.md`
- `.aios/camera-registry.json`
- `docs/stories/4bpm-camera-auth-required-v16.md`

### Change Log
- 2026-04-08: Credenciais obrigatórias no cadastro e perfil de referência de campo adicionados.
- 2026-04-08: Promovida para Done apos fechamento da fila de review e consolidacao dos docs canônicos.
- 2026-04-08: Probe ONVIF refinado para validar capabilities e profiles do media service na camera de bancada.
