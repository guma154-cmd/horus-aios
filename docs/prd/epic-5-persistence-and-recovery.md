# Epic 5 - Persistência e Recuperação

## Escopo
Manter o runtime state durável, suportar backup e restore e validar persistência após restart.

## Cobertura de Stories
- [4bpm-runtime-persistence-and-dr-v15.md](../stories/4bpm-runtime-persistence-and-dr-v15.md)
- [4bpm-persistence-validation-v17.md](../stories/4bpm-persistence-validation-v17.md)
- [4bpm-ops-doctor-runtime-state-v17.md](../stories/4bpm-ops-doctor-runtime-state-v17.md)

## Resultado Esperado
- o runtime state sobrevive a reinícios
- backup e restore são operacionais e autenticados
- o smoke de restart prova que o sistema é realmente recuperável

## Restrições
- manter a persistência local-first por enquanto
- evitar comportamento destrutivo no restore
- manter o doctor alinhado com o runtime state persistido de verdade

## Dependências
- repositório de runtime
- repositório de auditoria
- ops doctor

## Sinais de Sucesso
- o smoke de restart passa em diretório isolado
- o restore é validado pelo doctor
- o drift de runtime-state é detectado antes do handoff
