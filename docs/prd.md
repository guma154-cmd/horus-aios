# PRD 4BPM

Este é o índice canônico do PRD. Os documentos detalhados ficam em `docs/prd/`.

## Tese do Produto
O 4BPM é um centro de operação local-first para câmeras IP Intelbras. Ele reduz risco operacional manual ao combinar CLI, observabilidade e dashboard sobre a mesma verdade de runtime.

## Shards Canônicos
- [Epic 1 - Operação do Dashboard](prd/epic-1-dashboard-operations.md)
- [Epic 2 - Cadastro de Câmeras e Conectividade](prd/epic-2-camera-registry-and-connectivity.md)
- [Epic 3 - Segurança e Auditoria](prd/epic-3-security-and-audit.md)
- [Epic 4 - Observabilidade e Prontidão de Release](prd/epic-4-observability-and-release-readiness.md)
- [Epic 5 - Persistência e Recuperação](prd/epic-5-persistence-and-recovery.md)
- [Epic 6 - Endurecimento do Onboarding de Câmera](prd/epic-6-camera-onboarding-hardening.md)

## Entradas de Fonte
- `docs/stories/`
- `docs/runbooks/`
- `docs/frontend/`

## Restrições do Produto
- Seguir `CLI First -> Observability Second -> UI Third`.
- Reaproveitar as stories existentes em vez de inventar escopo novo.
- Manter a direção operacional brownfield atual.

## Regra de Decisão
Se uma feature futura conflitar com os shards do PRD ou com as stories existentes, a story deve ser refinada ou o PRD deve ser atualizado antes de continuar a implementação.
