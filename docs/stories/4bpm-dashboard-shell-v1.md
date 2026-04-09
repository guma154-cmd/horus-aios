# Story: 4BPM Dashboard Shell V1 (Tela Operacional Real)

## Status
Done

## Contexto
Implementar a primeira tela web real do centro de operacoes com foco em:
- visao imediata de status
- leitura rapida em desktop e mobile
- identidade premium tecnologica
- consistencia com o guia visual 4BPM

## Acceptance Criteria
- [x] Shell responsivo com header, menu lateral e area principal.
- [x] KPIs operacionais no topo.
- [x] Grade de cards de camera com status, health, telemetria e protocolos.
- [x] Bloco de incidentes ativos.
- [x] Tabela de eventos recentes.
- [x] Modo escuro padrao aplicado.
- [x] Tokens visuais usados com semantica de status.
- [x] Preview local via comando CLI.

## Tasks Checklist
- [x] Criar estrutura HTML da tela.
- [x] Aplicar tema dark premium operacional no CSS.
- [x] Implementar responsividade desktop/mobile.
- [x] Popular dashboard com dados operacionais de exemplo.
- [x] Criar servidor local de preview.
- [x] Expor script de execucao no package.json.
- [x] Corrigir navegacao clicavel do menu lateral com views operacionais.
- [x] Refinar responsividade para breakpoints intermediarios e evitar overflow dos cards.
- [x] Padronizar botoes de acoes rapidas, cards e cabecalho.
- [x] Adicionar menu lateral recolhivel no desktop e drawer no mobile.
- [x] Simplificar a barra de acoes para manter apenas o cadastro de camera.
- [x] Adicionar formulario de Telegram na view de Configuracoes com salvar e testar.
- [x] Atualizar inventario de arquivos.

## Skills Aplicadas
- `camera_dashboard_frontend`: composicao do dashboard operacional e responsivo.
- `4bpm_camera_project_orchestrator`: prioridade de informacao critica e leitura rapida.
- `camera_watchdog_architect`: alinhamento visual com estados reais de watchdog/recovery.
- `incident_timeline_analyst`: estrutura dos blocos de incidentes e eventos recentes.

## File List
- `package.json`
- `bin/dashboard-preview.js`
- `packages/camera-dashboard/server.js`
- `packages/camera-dashboard/web/index.html`
- `packages/camera-dashboard/web/styles.css`
- `packages/camera-dashboard/web/app.js`
- `tests/dashboard-navigation.test.js`
- `tests/dashboard-smoke.test.js`
- `docs/stories/4bpm-dashboard-shell-v1.md`
