# Arquitetura Epic 3 - Segurança e Auditoria

## Boundaries
- a autorização é aplicada na camada HTTP
- os eventos de auditoria são anexados pelo runtime e persistidos no repositório
- os caminhos de escrita ficam explícitos e estreitos

## Contrato
Quando `OPS_API_TOKEN` estiver configurado, as rotas críticas de escrita exigem autenticação. Os eventos de auditoria precisam ser persistidos e consultáveis.

## Decisões-Chave
- manter a validação de token opcional quando o token não existir
- auditar todas as ações críticas do operador
- manter endpoints de leitura abertos por padrão

## Riscos
- enforcement inconsistente de auth entre rotas de escrita
- drift de auditoria se o runtime registrar eventos em mais de um lugar

## Validação
- chamadas de escrita não autorizadas retornam `401`
- o endpoint de consulta de auditoria retorna eventos recentes
- o arquivo de auditoria persiste após restart
