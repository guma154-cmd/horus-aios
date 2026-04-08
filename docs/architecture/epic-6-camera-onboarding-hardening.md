# Arquitetura Epic 6 - Endurecimento do Onboarding de Câmera

## Boundaries
- a validação de onboarding fica no runtime do dashboard e nos checks de input do servidor
- a autenticação ONVIF usa as credenciais fornecidas
- os defaults de perfil vêm do registry de perfis de modelo de câmera

## Contrato
Payloads incompletos de câmera precisam ser rejeitados antes de contaminarem o registry.

## Decisões-Chave
- exigir `IP`, `Login` e `Senha`
- manter os defaults de perfil explícitos
- permitir que o perfil de campo seja referenciado como template prático de runtime

## Riscos
- as premissas do perfil de campo ficarem frágeis se o ambiente de laboratório mudar
- o fluxo de save ignorar a validação de conectividade

## Validação
- onboarding incompleto é rejeitado
- o probe ONVIF recebe credenciais
- a câmera de referência pode ser armazenada no registry
