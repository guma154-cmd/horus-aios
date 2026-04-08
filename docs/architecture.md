# Arquitetura 4BPM

Este é o índice canônico da arquitetura. Os documentos detalhados ficam em `docs/architecture/`.

## Tese de Arquitetura
O 4BPM é um monólito modular com boundaries local-first. O servidor HTTP atua como camada de transporte, o runtime concentra o comportamento da aplicação e os repositórios persistem o estado em arquivos locais.

## Shards Canônicos
- [Epic 1 - Operação do Dashboard](architecture/epic-1-dashboard-operations.md)
- [Epic 2 - Cadastro de Câmeras e Conectividade](architecture/epic-2-camera-registry-and-connectivity.md)
- [Epic 3 - Segurança e Auditoria](architecture/epic-3-security-and-audit.md)
- [Epic 4 - Observabilidade e Prontidão de Release](architecture/epic-4-observability-and-release-readiness.md)
- [Epic 5 - Persistência e Recuperação](architecture/epic-5-persistence-and-recovery.md)
- [Epic 6 - Endurecimento do Onboarding de Câmera](architecture/epic-6-camera-onboarding-hardening.md)

## Decisões Complementares
- [ADR-001 - Monólito Modular Local-First](architecture/adr-001-local-first-monolith.md)
- [Governança de Dados 4BPM](architecture/data-governance.md)

## Boundaries Principais
- `packages/camera-dashboard/web/` para apresentação
- `packages/camera-dashboard/server.js` para transporte
- `packages/camera-watchdog/src/runtime/` para comportamento da aplicação
- `packages/camera-watchdog/src/registry/` para persistência local
- `packages/camera-watchdog/src/probes/`, `recovery/`, `notifiers/` para adapters
- `bin/` para pontos de entrada CLI

## Entradas de Fonte
- `packages/camera-dashboard/server.js`
- `packages/camera-watchdog/src/runtime/dashboardRuntime.js`
- `docs/runbooks/`
- `docs/stories/`

## Regra de Arquitetura
Manter o servidor leve, manter a persistência explícita e preferir endurecimento incremental em vez de reescritas de framework.
