# Epic 6 - Endurecimento do Onboarding de Câmera

## Escopo
Exigir credenciais durante o onboarding e preservar um perfil confiável da câmera de campo para referência.

## Cobertura de Stories
- [4bpm-camera-auth-required-v16.md](../stories/4bpm-camera-auth-required-v16.md)

## Resultado Esperado
- o onboarding exige `IP`, `Login` e `Senha`
- a validação ONVIF usa credenciais reais
- existe um perfil de referência para validação em campo

## Restrições
- manter o caminho de onboarding explícito
- não permitir criação de câmera incompleta
- tratar o perfil de campo como referência prática, não como abstração universal

## Dependências
- registry de câmeras
- probes de protocolo
- validação de formulário do dashboard

## Sinais de Sucesso
- payloads inválidos de onboarding são rejeitados cedo
- o perfil de referência é salvo e reutilizado
- o operador tem um fluxo de onboarding previsível
