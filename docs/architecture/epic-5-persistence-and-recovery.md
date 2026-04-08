# Arquitetura Epic 5 - Persistência e Recuperação

## Boundaries
- a persistência do runtime fica em `registry/runtimeStateRepository.js`
- backup e restore são operações do runtime expostas pelo servidor
- o smoke de restart é um check de comportamento, não um teste unitário sintético

## Contrato
O runtime state precisa sobreviver a restart e poder ser restaurado de forma controlada. Os backups devem capturar contexto suficiente para recuperação operacional.

## Decisões-Chave
- manter a persistência file-based nesta fase
- validar o shape do runtime na leitura
- manter o restore autenticado quando a proteção por token estiver ativa

## Riscos
- writes não atômicas corrompendo JSON
- drift entre snapshot de runtime e registry
- restore alterando mais do que o esperado

## Validação
- o smoke de restart verifica persistência
- o doctor valida presença e shape do runtime-state
- os endpoints de backup/restore funcionam pelo serviço vivo
