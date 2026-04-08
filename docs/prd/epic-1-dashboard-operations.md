# Epic 1 - Operação do Dashboard

## Escopo
Entregar o shell operacional do dashboard, as superfícies de dados ao vivo e o layout básico de NOC usado no dia a dia.

## Cobertura de Stories
- [4bpm-ui-visual-foundation.md](../stories/4bpm-ui-visual-foundation.md)
- [4bpm-dashboard-shell-v1.md](../stories/4bpm-dashboard-shell-v1.md)
- [4bpm-dashboard-operations-v2.md](../stories/4bpm-dashboard-operations-v2.md)
- [4bpm-dashboard-live-data-v3.md](../stories/4bpm-dashboard-live-data-v3.md)

## Resultado Esperado
- hierarquia visual óbvia nos primeiros segundos de uso
- status crítico visível acima da dobra
- acesso rápido a incidentes, eventos e ações de câmera
- comportamento responsivo para desktop e mobile

## Restrições
- manter o dashboard alinhado ao guia visual operacional
- não introduzir UI decorativa que atrase o operador
- não mover a lógica operacional principal para o browser

## Dependências
- `phase1-watchdog-bootstrap`
- dados de snapshot de runtime do watchdog engine

## Sinais de Sucesso
- o operador lê a saúde da frota rapidamente
- cards de câmera e incidentes ficam visíveis sem busca
- a UI reflete a verdade do runtime sem atrito de refresh manual
