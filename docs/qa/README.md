# Estratégia de QA 4BPM

## 1. Objetivo de QA
Validar os caminhos operacionais que mais importam:
- onboarding de câmera com ID automatico e perfil detectado da propria camera
- verificações de conectividade
- recuperação manual
- segurança e auditoria
- persistência e restore
- doctor de runtime e prontidão de release

## 2. Gates Obrigatórios
Antes de uma story ser considerada pronta:
- `npm run validate:structure`
- `npm run validate:agents`
- `npm run lint`
- `npm run typecheck`
- `npm test`

Para mudanças operacionais, validar também:
- `npm run ops:doctor`
- o smoke ou fluxo de API específico tocado pela story
- quando `CAMERA_IP`, `CAMERA_LOGIN` e `CAMERA_PASSWORD` estiverem definidos, o `ops:doctor` também executa o diagnóstico RTSP/ONVIF da camera
- a API de observabilidade passa a expor `streamDiagnostics` quando as credenciais da camera estão configuradas no ambiente
- o bloco `streamDiagnostics` na observabilidade usa modo leve por padrao (`probe`) e mantém cache curto para nao pesar o painel

Quando a mudança tocar a camada ONVIF:
- `npm run test:onvif-probe`
- confirmar que o probe usa `POST` SOAP em `/onvif/device_service` ou `/onvif/DeviceService`
- confirmar `GetDeviceInformation`, `GetCapabilities` e `GetProfiles`
- confirmar resposta autenticada com Digest quando a camera exigir credenciais
- confirmar leitura de `Media XAddr` e perfis do `media_service`

Quando a mudança tocar o caminho de mídia RTSP:
- `npm run diag:stream:probe`
- `npm run diag:stream:play`
- `npm run diag:stream:both`
- validar a URI RTSP autenticável obtida do `GetStreamUri`
- validar saída do `ffprobe` com streams e formato
- validar abertura de `ffplay` como smoke de video-only com `-an -autoexit -t 5`
- tratar câmera sem audio como comportamento esperado quando o fluxo de mídia é apenas vídeo
- quando a camera real estiver configurada no ambiente, validar também o passo opcional de stream do `ops:doctor`

## 2.1 Smoke do Dashboard
- `npm run test:dashboard-smoke`
- Validar homepage, health, dashboard snapshot e observability snapshot.
- Tornar obrigatório quando houver mudança no preview do dashboard, nas rotas HTTP de leitura ou na experiência operacional da interface.

## 3. Camadas de Teste
### Unitário
Usar para repositórios, helpers e lógica de decisão.

### Integração
Usar para handlers HTTP, fluxos de runtime, persistência e verificações de segurança.
Exemplo atual: `GET /api/observability` também carrega o bloco `streamDiagnostics` quando a camera de bancada está configurada.
O doctor usa o caminho completo com `ffprobe` e `ffplay`; a observabilidade fica no modo de diagnóstico leve e cacheado.

### Smoke
Usar para dashboard, health, observability, backup/restore e comportamento de bootstrap.
Para mudanças na tela de cadastro de câmera, incluir:
- `npm run test:dashboard-smoke`
- `npm run test:camera-profile-detection`

### Manual
Usar somente quando a story depender de uma câmera real, um dispositivo de laboratório ou um canal de mensagem que não possa ser simulado por completo.

## 4. Matriz de Risco
### Alto Risco
- persistência de runtime-state
- backup e restore
- auth nas rotas de escrita
- validação do doctor

### Médio Risco
- recuperação do watchdog
- onboarding de câmera com auto-deteccao
- snapshots de observability

### Baixo Risco
- polimento visual
- refinamentos de layout
- ajustes de texto não críticos

## 5. Cobertura Atual
Os testes existentes já cobrem:
- fase 1 do watchdog
- API de segurança
- API de observability
- probe ONVIF com autenticação Digest, capabilities e profiles
- diagnóstico de mídia RTSP via `ffprobe` e `ffplay`
- smoke de `ffplay` sem audio para camera video-only
- diagnóstico de mídia RTSP integrado ao `ops:doctor`
- cadastro de câmera com ID automático e perfil inferido do ONVIF
- repositório de audit log
- repositório de runtime state
- API de backup e restore
- ops doctor
- restart com persistência

## 6. Checklist de Release
- critérios de aceite da story completos
- file list e checklist atualizados
- testes relevantes passando
- smoke do dashboard passando quando aplicável
- smoke operacional passando quando aplicável
- `ops:doctor` passando para mudanças que impactam release
- runbook atualizado quando o comportamento operacional muda

## 7. Posicionamento de QA
Este projeto não precisa ampliar E2E pesado antes de estabilizar a superfície operacional atual. A prioridade certa é proteger os fluxos críticos já implementados.
