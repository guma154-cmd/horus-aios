# Arquitetura Epic 1 - Operação do Dashboard

## Boundaries
- a UI fica em `packages/camera-dashboard/web/`
- o transporte HTTP fica em `packages/camera-dashboard/server.js`
- o runtime continua sendo a fonte do snapshot entregue ao dashboard

## Contrato
O dashboard renderiza o snapshot do runtime e não é dono das decisões de negócio. Ele deve apenas transformar dados de API em um layout amigável para operação.

## Decisões-Chave
- manter a UI estática e fina
- manter os payloads de resposta previsíveis
- preferir shapes de API pequenos e explícitos em vez de uma grande camada de estado no frontend

## Riscos
- pressupostos desatualizados na UI se o payload do runtime mudar sem atualização de contrato
- lógica demais no handler do servidor se os boundaries não forem mantidos explícitos

## Validação
- o dashboard carrega a partir do servidor de preview
- KPIs operacionais ficam visíveis
- o layout permanece legível em mobile e desktop
