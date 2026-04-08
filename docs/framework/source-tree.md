# Árvore de Origem

## 1. Layout de Primeiro Nível
- `bin/` - entry points CLI
- `packages/` - módulos da aplicação e do runtime
- `tests/` - validação automatizada
- `docs/` - documentação de produto, arquitetura, QA e operação
- `.aios-core/` - core e infraestrutura do framework AIOS
- `.codex/` e `.codex-local/` - skills de agentes e ativação local
- `.github/` - overlays de agentes e workflows de CI

## 2. Layout da Documentação
- `docs/stories/` - backlog e fonte de verdade da execução
- `docs/runbooks/` - procedimentos operacionais
- `docs/frontend/` - sistema visual e orientação de UI
- `docs/prd.md` - visão de produto e roadmap
- `docs/architecture.md` - arquitetura do sistema e boundaries
- `docs/qa/` - estratégia de QA e gates de release
- `docs/framework/` - documentos base do workspace para o AIOS

## 3. Dados de Runtime
- `.aios/` - estado local, registry e audit data

## 4. Módulos da Aplicação
- `packages/camera-dashboard/` - servidor HTTP e UI estática
- `packages/camera-watchdog/` - engine de runtime, registry, probes e adapters

## 5. Validação e Release
- `npm run validate:structure`
- `npm run validate:agents`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run ops:doctor`
