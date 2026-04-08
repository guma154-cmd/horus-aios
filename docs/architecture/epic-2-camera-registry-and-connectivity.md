# Arquitetura Epic 2 - Cadastro de Câmeras e Conectividade

## Boundaries
- o inventário fica em `registry/cameraRegistry.js`
- os perfis de modelo ficam em `registry/cameraModelProfiles.js`
- os probes de conectividade ficam em `probes/`
- a lógica de recovery fica em `recovery/`

## Contrato
O registry é a fonte de verdade da identidade da câmera e da intenção do operador. Os probes apenas observam. Os adapters de recovery só agem quando o runtime permite.

## Decisões-Chave
- manter atualizações de registry explícitas
- validar conectividade antes de salvar quando solicitado
- manter ações manuais ligadas a uma identidade clara de câmera

## Riscos
- divergência entre probes em ambientes diferentes
- validação fraca de input gerando dados ruins no inventário
- acoplamento entre defaults de perfil e suposições do runtime

## Validação
- testes de conectividade podem rodar sem salvar
- o registry sobrevive a restart
- ações manuais ficam registradas em auditoria
