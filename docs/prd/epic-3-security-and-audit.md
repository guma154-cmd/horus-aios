# Epic 3 - Segurança e Auditoria

## Escopo
Proteger caminhos críticos de escrita com controle por token quando configurado e manter uma trilha de auditoria durável para ações operacionais.

## Cobertura de Stories
- [4bpm-deploy-and-ops-v11.md](../stories/4bpm-deploy-and-ops-v11.md)
- [4bpm-security-and-audit-v12.md](../stories/4bpm-security-and-audit-v12.md)
- [4bpm-audit-persistence-v13.md](../stories/4bpm-audit-persistence-v13.md)

## Resultado Esperado
- as escritas podem ser protegidas sem quebrar a operação local
- o histórico de auditoria continua disponível após reinícios
- as ações operacionais ficam rastreáveis para suporte e revisão do NOC

## Restrições
- a autenticação precisa continuar opcional quando o token não estiver configurado
- manter o fluxo operacional simples para deploy local
- persistir eventos de auditoria sem crescimento infinito do arquivo

## Dependências
- caminhos de escrita do runtime do dashboard
- repositório local de auditoria
- documentação de runbook

## Sinais de Sucesso
- escritas não autorizadas falham de forma clara
- consultas de auditoria ficam disponíveis via API
- o operador consegue validar o fluxo de segurança no campo
