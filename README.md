# Horus AIOS

Centro de operacoes local-first para cameras 4BPM, com foco em CLI, observabilidade e operacao segura.

## Regras do projeto

- Siga a `Constitution` em [`.aios-core/constitution.md`](.aios-core/constitution.md).
- Priorize sempre `CLI First -> Observability Second -> UI Third`.
- Trabalhe por stories em [`docs/stories/`](docs/stories/).
- Nao invente requisitos fora dos artefatos existentes.
- Antes de concluir uma entrega, atualize checklist, file list e status da story.
- Rode sempre `npm run lint`, `npm run typecheck` e `npm test` quando houver alteracao de codigo.
- Em mudancas de operacao, rode tambem `npm run validate:structure`, `npm run validate:agents`, `npm run ops:bootstrap` e `npm run ops:doctor` quando aplicavel.
- Para a GUI, valide o fluxo real com a bancada ou com o smoke de navegador.

## Estrutura principal

- `.aios-core/` - framework AIOS e scripts de validacao
- `bin/` - entrypoints de CLI
- `packages/` - modulos compartilhados e runtime da aplicacao
- `tests/` - testes automatizados
- `docs/` - PRD, arquitetura, QA, stories e runbooks
- `.github/workflows/` - CI e release governance

## Comandos comuns

- `npm run validate:structure`
- `npm run validate:agents`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run test:dashboard-smoke`
- `npm run test:onvif-probe`
- `npm run test:ops-doctor`
- `npm run test:ops-persistence`
- `npm run ops:bootstrap`
- `npm run ops:doctor`

## AIOS

Os agentes canônicos do projeto ficam em `.aios-core/development/agents/` e sao espelhados no fluxo do Codex.

- `aios-master` - orquestracao
- `aios-pm` - visao de produto
- `aios-po` - backlog e aceite
- `aios-architect` - arquitetura
- `aios-data-engineer` - dados e persistencia
- `aios-devops` - repositorio, CI/CD, tags e releases
- `aios-qa` - estrategia de testes
- `aios-ux-design-expert` - UX/UI e design system

## Versionamento

- Branch principal: `main`
- CI: GitHub Actions em `.github/workflows/ci.yml`
- Release governance: GitHub Actions em `.github/workflows/release.yml`
- Tags seguem o padrao `vX.Y.Z`

## Documentacao

- [`docs/prd.md`](docs/prd.md)
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/qa/README.md`](docs/qa/README.md)
- [`docs/runbooks/`](docs/runbooks/)
- [`docs/stories/`](docs/stories/)

## Inicio rapido

1. Instale as dependencias do AIOS core.
2. Rode os validadores basicos.
3. Suba a GUI ou execute o watchdog conforme a story em andamento.
4. Use a story como fonte de verdade para alterar comportamento.
