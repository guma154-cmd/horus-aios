# 4BPM Ops Center - Runbook Operacional

## 1. Objetivo
Executar, monitorar e operar o dashboard + watchdog de cameras IP Intelbras com foco em recuperacao automatica, telemetria e resposta rapida a incidentes.

## 2. Pre-requisitos
- Docker e Docker Compose instalados
- Porta `4174` liberada
- Variaveis opcionais para Telegram:
  - `TELEGRAM_BOT_TOKEN`
  - `TELEGRAM_CHAT_ID`
- Variavel opcional para proteger operacoes criticas de escrita:
  - `OPS_API_TOKEN`

## 3. Subida do servico
1. Build + start:
   ```bash
   docker compose up -d --build
   ```
2. Verificar health:
   ```bash
   curl http://localhost:4174/api/health
   ```
3. Abrir painel:
   - `http://localhost:4174`
4. Opcional (bootstrap local sem Docker):
   ```bash
   npm run ops:bootstrap
   ```

## 3.1 Diagnostico ONVIF
- O probe ONVIF faz `POST` SOAP em `/onvif/device_service` e `/onvif/DeviceService`
- A validacao real usa `GetDeviceInformation`, `GetCapabilities` e `GetProfiles`
- Cameras que exigem autenticacao devem responder com Digest e o probe passa a considerar o canal ONVIF ativo quando a sequencia autenticada retorna `GetDeviceInformationResponse`, `GetCapabilitiesResponse` e perfis do `media_service`
- O probe registra `Media XAddr`, perfis e flags de seguranca expostas pela camera
- Se o canal HTTPS/TLS estiver desativado, o probe continua valido via HTTP enquanto o endpoint ONVIF responder

## 3.2 Diagnostico de Mídia RTSP
1. Rodar a inspeção ONVIF + RTSP do projeto:
   ```bash
   CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=tlm4tlm4 npm run diag:stream:probe
   ```
2. Validar a abertura do stream por alguns segundos:
   ```bash
   CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=tlm4tlm4 npm run diag:stream:play
   ```
   - o smoke de `ffplay` usa `-an -autoexit -t 5` porque esta camera nao tem audio util para validacao operacional
3. Rodar a sequência completa:
   ```bash
   CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=tlm4tlm4 npm run diag:stream:both
   ```
4. Se quiser comparar com ferramenta externa, use o `onvif-cli` para confirmar a mesma `streamingUri` retornada pelo `GetStreamUri`.

## 4. Verificacao rapida de operacao
1. Runtime e inventario:
   ```bash
   curl http://localhost:4174/api/health
   curl http://localhost:4174/api/dashboard
   curl http://localhost:4174/api/observability
   ```
   - quando a camera de bancada estiver configurada no ambiente, `GET /api/observability` tambem devolve `streamDiagnostics`
   - esse bloco usa modo leve por padrao (`probe`) e cache curto para nao pesar o painel
2. Teste de alerta Telegram:
   ```bash
   curl -X POST http://localhost:4174/api/alerts/telegram/test -H "Content-Type: application/json" -H "x-ops-token: $OPS_API_TOKEN" -d "{}"
   ```
3. Teste de conectividade de camera:
   ```bash
   curl -X POST http://localhost:4174/api/cameras/test-connectivity -H "Content-Type: application/json" -d '{"ip":"192.168.1.10","name":"Cam Teste","rtspPort":554,"onvifPorts":[80,8899],"capabilities":{"supports_rtsp_main":true,"supports_onvif":true}}'
   ```
4. Validacao ONVIF em camera real:
   - o modal de cadastro nao pede mais `ID` nem selecao manual de perfil
   - o botao `Testar conexao` detecta modelo/perfil a partir da propria camera quando o ONVIF responde
   - use o teste de conectividade acima com `supports_onvif=true` quando for validar o backend diretamente
   - se a camera exigir senha, o backend deve validar o canal ONVIF com autenticao Digest no endpoint de device service
   - se ICMP e RTSP responderem, mas ONVIF nao, verificar URL do endpoint, portas configuradas, credenciais e o retorno de `GetCapabilities`/`GetProfiles`
   - se o RTSP nao abrir, validar a `streamingUri` com `GetStreamUri` e depois usar `ffprobe`/`ffplay`

## 5. Operacao diaria (NOC)
- Prioridade 1: cameras `critical` (offline)
- Prioridade 2: cameras `unstable`
- Prioridade 3: cameras `degraded`
- Confirmar em cada incidente:
  - ultimo evento
  - ultima acao watchdog
  - ultimo reboot
  - estado dos protocolos (RTSP/ONVIF/SNMP)

## 6. Resposta a incidente
1. Validar status no card da camera e no bloco de incidentes.
2. Executar `Acao manual` se watchdog automatico nao recuperar.
3. Se falha recorrente:
   - ativar manutencao da camera
   - remover da operacao ativa (se necessario)
   - abrir ticket com evidencia: horario, IP, eventos, acao executada

## 7. Cadastro seguro de camera
- Sempre executar teste de conexao no modal antes de salvar
- Campos obrigatorios no cadastro: `IP`, `Login`, `Senha`
- O backend bloqueia salvamento quando `validate_before_save=true` e conectividade obrigatoria falha
- O aplicativo gera o `ID` da camera automaticamente e detecta o perfil/modelo pela propria camera via ONVIF
- O cadastro nao pede selecao manual de perfil nem caixas de selecao de capacidade

## 8. Comandos de manutencao
- Logs do container:
  ```bash
  docker compose logs -f 4bpm-ops-center
  ```
- Reiniciar servico:
  ```bash
  docker compose restart 4bpm-ops-center
  ```
- Parar servico:
  ```bash
  docker compose down
  ```

## 9. Persistencia e dados
- Registro de cameras persistido em `.aios/camera-registry.json`
- Volume Docker mapeado: `./.aios:/app/.aios`
- Trilha de auditoria disponivel em `GET /api/audit/events`
- Auditoria persistida em `.aios/audit-events.json`
- Estado runtime persistido em `.aios/runtime-state.json`
- Parametro `limit` disponivel em `GET /api/audit/events?limit=200`
- Retencao controlada por `AUDIT_MAX_EVENTS` (padrao: 5000)
- Retencao runtime controlada por:
  - `RUNTIME_MAX_TELEMETRY_SAMPLES`
  - `RUNTIME_MAX_INCIDENTS`
  - `RUNTIME_MAX_WATCHDOG_ACTIONS`
  - `RUNTIME_MAX_NOTIFICATIONS`

## 10. Seguranca operacional
- Quando `OPS_API_TOKEN` estiver definido, as rotas de escrita exigem header `x-ops-token` (ou `Authorization: Bearer`):
  - `POST /api/cameras`
  - `POST /api/cameras/:id/manual-reboot`
  - `POST /api/cameras/:id/maintenance`
  - `DELETE /api/cameras/:id`
  - `POST /api/alerts/telegram/test`
  - `GET /api/ops/backup`
  - `POST /api/ops/restore`

## 10.1 Backup e restore operacional
- Exportar backup:
  ```bash
  curl -H "x-ops-token: $OPS_API_TOKEN" http://localhost:4174/api/ops/backup
  ```
- Restaurar backup:
  ```bash
  curl -X POST http://localhost:4174/api/ops/restore -H "Content-Type: application/json" -H "x-ops-token: $OPS_API_TOKEN" -d @backup.json
  ```

## 11. Checklist de pos-deploy
- `api/health` = `status: ok`
- painel carrega cards e KPIs
- teste Telegram retorna `success: true`
- criar/editar/remover camera funcionando
- reboot manual funcionando
- timeline/eventos/historico watchdog atualizando
- `api/observability` retorna runtime/protocolos/watchdog
- `api/audit/events` retorna trilha recente persistida

## 12. Checklist automatizado
Executar:
```bash
npm run ops:doctor
```
O doctor valida endpoints essenciais, teste Telegram, backup/restore operacional, e arquivos de persistencia, incluindo `runtime-state.json`.
Se `CAMERA_IP`, `CAMERA_LOGIN` e `CAMERA_PASSWORD` estiverem definidos, o mesmo comando também valida ONVIF + RTSP com `ffprobe` e `ffplay` em modo video-only.
