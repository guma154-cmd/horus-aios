# ADR-001: Manter monólito modular local-first com persistência em arquivos

## Status
Aceita

## Contexto
O 4BPM já opera com CLI first, bootstrap simples, observabilidade local e persistência em `.aios` via JSON/arquivos. As entregas de persistência e recuperação mostraram que o valor deste ciclo está em reduzir atrito operacional, manter o fluxo previsível e validar tudo com `doctor` e smoke tests locais.

## Decisão
Vamos manter o projeto como um monólito modular local-first, com persistência file-based/JSON.
Não vamos introduzir microservices nem banco relacional neste ciclo.
Novas capacidades devem entrar como módulos internos do monólito, com contratos claros, sem fragmentar o runtime em serviços separados.

## Consequências
- Menor complexidade de deploy, bootstrap e recuperação.
- Operação local mais simples, com backup/restore e validação objetiva.
- Menos custo de coordenação e menos superfície de falhas do que uma topologia distribuída.
- Persistência continua fácil de inspecionar e recuperar, mas exige testes de smoke e atenção a writes atômicos.

## Quando reavaliar
Reabrir a decisão somente se surgirem necessidades reais de escala horizontal, múltiplos consumidores independentes, isolamento forte de domínios ou consultas relacionais que não sejam bem atendidas por arquivos locais.
