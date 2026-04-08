# Pilha Tecnológica

## 1. Pilha do Workspace
- Node.js 18+ como mínimo
- npm 9+ como mínimo
- módulos CommonJS
- código de runtime em JavaScript com suporte de tooling em TypeScript no pacote core

## 2. Pilha de Runtime
- container Node.js 22 Alpine
- servidor HTTP nativo
- dashboard em HTML, CSS e JavaScript puro
- persistência local em arquivos sob `.aios/`

## 3. Pilha Operacional
- Docker
- Docker Compose
- configuração orientada por ambiente
- `OPS_API_TOKEN`
- variáveis de integração com Telegram
- variáveis de retenção de audit e runtime

## 4. Pilha de Qualidade
- ESLint
- typecheck em TypeScript para o pacote core
- testes baseados em Jest
- scripts de validação AIOS para estrutura e agentes

## 5. Pilha AIOS
- `.aios-core/` como runtime do framework
- `.codex/skills/` e `.codex-local/skills/` para ativação de agentes
- `docs/stories/` para execução orientada por stories
- `docs/runbooks/` para handoff operacional

## 6. Boundaries de Runtime Atuais
- `bin/` para entry points CLI
- `packages/camera-dashboard/` para transporte e entrega da UI
- `packages/camera-watchdog/` para runtime, registry e adapters
- `tests/` para gates de qualidade
