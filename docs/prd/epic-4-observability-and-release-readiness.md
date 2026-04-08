# Epic 4 - Observabilidade e Prontidão de Release

## Escopo
Tornar o sistema observável, repetir bootstrap e checks do doctor de forma consistente e transformar prontidão de release em algo objetivo.

## Cobertura de Stories
- [4bpm-observability-and-release-v14.md](../stories/4bpm-observability-and-release-v14.md)

## Resultado Esperado
- a saúde de runtime, protocolos e watchdog fica visível
- o operador consegue bootstrap de estado local de forma determinística
- a prontidão de release pode ser verificada por um único comando do doctor

## Restrições
- manter o caminho de validação próximo do runtime real
- evitar duplicar checks em muitos lugares
- fazer observability ser útil para operação, não apenas para desenvolvimento

## Dependências
- runtime do dashboard
- API de health/observability
- runbook e handoff

## Sinais de Sucesso
- observability fica legível na UI e via API
- bootstrap inicializa o ambiente sem passos ad hoc
- checks do doctor refletem a superfície operacional real
