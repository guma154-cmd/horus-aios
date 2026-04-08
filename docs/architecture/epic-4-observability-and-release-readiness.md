# Arquitetura Epic 4 - Observabilidade e Prontidão de Release

## Boundaries
- observability vive nas APIs do runtime
- bootstrap é um helper de CLI
- doctor é um gate de release e um validador de smoke

## Contrato
O mesmo runtime state que alimenta o dashboard também precisa alimentar os checks de release. O doctor deve refletir o caminho operacional real, e não uma camada mockada.

## Decisões-Chave
- manter a validação próxima do comportamento de produção
- manter o bootstrap determinístico e idempotente
- manter os passos do runbook alinhados com a superfície real da API

## Riscos
- checks ficarem obsoletos se não estiverem ligados ao runtime vivo
- passos operacionais se distanciarem do código

## Validação
- a API de observability retorna resumo de runtime e protocolos
- o bootstrap inicializa o estado local
- o doctor só passa quando o serviço real está saudável
