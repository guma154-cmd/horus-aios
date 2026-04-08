# 4BPM Operations Handoff

## Contexto
Plataforma 4BPM para watchdog, telemetria e automacao de cameras IP Intelbras.

## Estado Atual
- Dashboard operacional com status, incidentes, watchdog e auditoria
- Cadastro seguro de cameras com validacao de conectividade
- Probes ICMP/RTSP/ONVIF e recovery automatizado/manual
- Alerta Telegram integrado
- Auditoria persistida em `.aios/audit-events.json`
- Endpoints de observabilidade e health ativos, com `streamDiagnostics` quando a camera de bancada estiver configurada no ambiente
- Backup/restore operacional disponivel via API protegida
- Smoke de persistencia apos restart disponivel via teste automatizado
- Doctor smoke automatizado disponivel via teste dedicado, validando `runtime-state.json`

## Endpoints-chave
- `GET /api/health`
- `GET /api/dashboard`
- `GET /api/observability`
- `GET /api/observability` tambem expõe `streamDiagnostics` quando `CAMERA_IP`, `CAMERA_LOGIN` e `CAMERA_PASSWORD` estão definidos
- `GET /api/audit/events?limit=100`
- `POST /api/alerts/telegram/test`
- `GET /api/ops/backup`
- `POST /api/ops/restore`
- `npm run test:ops-persistence`
- `npm run test:ops-doctor`
- `POST /api/cameras`
- `POST /api/cameras/:id/manual-reboot`
- `POST /api/cameras/:id/maintenance`
- `DELETE /api/cameras/:id`

## Seguranca Operacional
- Se `OPS_API_TOKEN` estiver definido, rotas criticas exigem `x-ops-token` ou `Authorization: Bearer`.

## Procedimento de Inicio
1. `npm run ops:bootstrap`
2. `npm run dashboard:preview`
3. `npm run ops:doctor`

## Procedimento Diario
1. Verificar `api/health` e `api/observability`
2. Monitorar blocos `Incidentes`, `Watchdog`, `Auditoria` e `streamDiagnostics` quando a camera de bancada estiver configurada
3. Executar acao manual apenas quando recovery automatico nao resolver

## Recuperacao Basica
1. Ativar manutencao da camera afetada
2. Executar reboot manual se aplicavel
3. Registrar evidencia em ticket (hora, IP, tipo, acao)

## Artefatos de Operacao
- Runbook: `docs/runbooks/4bpm-ops-center-runbook.md`
- Skills index: `SKILLS_INDEX.md`
- Stories tecnicas: `docs/stories/`
