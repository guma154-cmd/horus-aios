# SKILLS_INDEX

Base operacional carregada para o projeto 4BPM (watchdog, telemetria e automação de câmeras IP Intelbras).

## Fonte primária
- Origem: `C:\Horus\4bpm_camera_skills\skills`
- Cópia operacional: `C:\Horus\skills`
- Total de skills carregadas: 11
- Atualizado em: 2026-04-08

## Inventário de Skills

| Skill | Função principal | Quando usar |
|---|---|---|
| `4bpm_camera_project_orchestrator` | Orquestrar arquitetura, prioridades, decisões e roadmap do projeto | Em decisões transversais, planejamento de etapas e coordenação entre módulos |
| `camera_watchdog_architect` | Definir arquitetura técnica modular de watchdog/telemetria/recovery | Ao desenhar módulos, fronteiras, dependências e evolução técnica |
| `camera_protocol_specialist` | Validar e classificar protocolos (ICMP, CGI, RTSP, ONVIF, SNMP) por confiabilidade | Em testes de conectividade real, prova de vídeo e decisão de protocolo por função |
| `watchdog_logic_engineer` | Projetar lógica de detecção, debounce, cooldown e auto-recuperação segura | Ao definir regras de incidentes, thresholds, reboots e prevenção de loop |
| `camera_registry_manager` | Estruturar cadastro, descoberta automática e inventário de câmeras | Ao implementar onboarding, edição, flags de capacidade e revalidação |
| `camera_telemetry_backend` | Estruturar backend, API, workers, banco e histórico operacional | Ao implementar serviços, contratos, persistência e processamento concorrente |
| `camera_dashboard_frontend` | Definir dashboard web operacional (desktop/mobile) | Ao projetar telas, componentes, estados e UX focada em operação |
| `telegram_ops_notifier` | Padronizar mensagens operacionais claras para Telegram | Em alertas, tratativas automáticas, normalização e comunicação com supervisão |
| `incident_timeline_analyst` | Organizar timeline de incidentes com causa provável e impacto | Na análise pós-incidente, auditoria e redução de tempo de diagnóstico |
| `camera_model_profile_builder` | Criar perfis por modelo para capacidades e estratégia de watchdog | Ao suportar novos modelos Intelbras e ajustar comportamento por dispositivo |
| `deployment_and_ops_engineer` | Definir implantação, atualização, backup, restore e operação contínua | Em preparação de ambiente, runbooks operacionais e confiabilidade em produção |

## Critério de resolução de conflito entre skills
1. Confiabilidade operacional
2. Simplicidade
3. Modularidade
4. Rastreabilidade

## AIOS Agent Layer

Os agentes abaixo sao a camada de orquestracao e especializacao do framework AIOS no repositório.
Eles reutilizam as definicoes em `.aios-core/development/agents/` e sao expostos via
`.codex/skills/aios-*`, `.codex-local/skills/aios-*` e `.github/agents/*.agent.md`.

| Persona | Shortcut | Uso principal |
|---|---|---|
| Orion | `@aios-master` | Orquestracao central, coordenação entre agentes e validacao final |
| Morgan | `@pm` | PRD, estrategia de produto e epicos |
| Pax | `@po` | Backlog, historias e aceite |
| Aria | `@architect` | Arquitetura tecnica |
| Dara | `@data-engineer` | Banco de dados, schema e migracoes |
| Gage | `@devops` | DevOps, CI/CD e release |
| Quinn | `@qa` | QA, testes e validacao |
| Uma | `@ux-design-expert` | UX/UI e design system |
