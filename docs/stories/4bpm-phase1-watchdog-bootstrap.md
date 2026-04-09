# Story: 4BPM Fase 1 - Pipeline Base de Watchdog (CLI First)

## Status
Done

## Contexto
Implementar a base operacional da Fase 1 para watchdog de cameras IP Intelbras no projeto 4BPM com foco em:
- deteccao de indisponibilidade por ICMP
- decisao de watchdog com controles de seguranca
- tentativa de recovery por CGI
- notificacao operacional Telegram
- persistencia de incidentes e acoes

## Acceptance Criteria
- [x] Existe um pipeline executavel via CLI para ciclo de watchdog.
- [x] O watchdog exige confirmacao de falha antes de recovery automatico.
- [x] Existe cooldown por camera para evitar loop de reboot.
- [x] Existe limite de tentativas automaticas.
- [x] Recovery automatico usa CGI somente quando elegivel.
- [x] Eventos de incidente e acao sao persistidos em store.
- [x] Notificacoes Telegram sao geradas com padrao operacional.
- [x] Regras de manutencao desativam automacao.
- [x] Testes cobrem cenarios criticos da Fase 1.

## Tasks Checklist
- [x] Criar modulo de store para incidentes/acoes/status/notificacoes.
- [x] Criar motor de watchdog com regras de confirmacao, cooldown e tentativas.
- [x] Criar probe ICMP (PowerShell Test-Connection).
- [x] Criar cliente de recovery CGI (stub de comando remoto).
- [x] Criar notifier Telegram (stub operacional).
- [x] Criar orquestrador de ciclo Fase 1.
- [x] Expor comando CLI para execucao manual do ciclo.
- [x] Criar testes automatizados de comportamento critico.
- [x] Refinar elegibilidade do auto reboot para bloquear recovery com protocolos ainda ativos, sem credenciais ou sem endpoint CGI.
- [x] Atualizar inventario de arquivos da story.

## Skills Aplicadas
- `4bpm_camera_project_orchestrator`: priorizacao e sequenciamento da Fase 1.
- `camera_watchdog_architect`: separacao modular monitoramento/watchdog/recovery/notificacao.
- `watchdog_logic_engineer`: regras de confirmacao, cooldown e maximo de tentativas.
- `camera_protocol_specialist`: ICMP para disponibilidade basica e CGI para recovery.
- `camera_telemetry_backend`: estrutura de backend e persistencia.
- `telegram_ops_notifier`: padrao de mensagens operacionais.

## File List
- `package.json`
- `bin/watchdog-phase1.js`
- `packages/camera-watchdog/src/inMemoryStore.js`
- `packages/camera-watchdog/src/watchdogEngine.js`
- `packages/camera-watchdog/src/runPhase1.js`
- `packages/camera-watchdog/src/probes/icmpProbe.js`
- `packages/camera-watchdog/src/recovery/cgiRecoveryClient.js`
- `packages/camera-watchdog/src/notifiers/telegramNotifier.js`
- `tests/watchdog-phase1.test.js`
