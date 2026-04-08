# Epic 2 - Cadastro de Câmeras e Conectividade

## Escopo
Criar e manter o inventário de câmeras, os perfis de modelo e as verificações de conectividade que protegem onboarding e ações manuais.

## Cobertura de Stories
- [4bpm-protocol-adapters-v4.md](../stories/4bpm-protocol-adapters-v4.md)
- [4bpm-real-rtsp-onvif-adapters-v5.md](../stories/4bpm-real-rtsp-onvif-adapters-v5.md)
- [4bpm-camera-registry-and-manual-actions-v6.md](../stories/4bpm-camera-registry-and-manual-actions-v6.md)
- [4bpm-camera-management-ui-v7.md](../stories/4bpm-camera-management-ui-v7.md)
- [4bpm-camera-connectivity-validation-v8.md](../stories/4bpm-camera-connectivity-validation-v8.md)
- [4bpm-safe-camera-save-v9.md](../stories/4bpm-safe-camera-save-v9.md)
- [4bpm-backend-guard-and-profiles-v10.md](../stories/4bpm-backend-guard-and-profiles-v10.md)

## Resultado Esperado
- o inventário de câmeras é a fonte de verdade
- a conectividade é validada antes de saves arriscados
- o suporte a protocolos é explícito e previsível
- ações manuais ficam disponíveis sem improviso

## Restrições
- manter o onboarding seguro
- evitar criar estado de câmera em mais de um lugar sem contrato claro
- manter os defaults de perfil consistentes com o runtime real

## Dependências
- probes de protocolo e adapters de recovery
- modelo de dados do dashboard

## Sinais de Sucesso
- o registry fica estável após save e restart
- o operador testa conectividade antes de confirmar uma câmera
- defaults de perfil reduzem setup manual repetido
