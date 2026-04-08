# Governança de Dados 4BPM

## Objetivo
Definir a política atual de dados do 4BPM de forma prática, com foco em operação local-first, persistência em arquivos e recuperação segura.

## Princípios
- Não introduzir banco novo nesta fase.
- Tratar o estado operacional como dado local versionado e recuperável.
- Preferir mudanças aditivas e retrocompatíveis.
- Validar o shape dos arquivos antes de escrever ou restaurar.
- Manter backup e restore como operações explícitas e autenticadas quando houver `OPS_API_TOKEN`.

## Artefatos de Dados Locais

| Arquivo | Finalidade | Conteúdo esperado | Observações |
|---|---|---|---|
| `.aios/camera-registry.json` | Inventário de câmeras | Lista de câmeras, credenciais de onboarding, perfil, watchdog, recuperação e modo de manutenção | É a fonte de verdade do cadastro local. |
| `.aios/audit-events.json` | Trilha de auditoria | Eventos operacionais, ação, alvo, metadata e timestamp | Deve funcionar como log append-only com retenção. |
| `.aios/runtime-state.json` | Estado runtime operacional | Incidentes, watchdog actions, notificações, amostras de telemetria e estado por câmera | É o snapshot que sustenta doctor, backup e restore. |
| `.env` | Configuração sensível local | Tokens e variáveis operacionais | Não é estado de domínio; é configuração de execução. |

## Contrato Mínimo do `runtime-state.json`

O arquivo precisa continuar sendo um objeto JSON no formato mínimo abaixo:

```json
{
  "incidents": [],
  "watchdogActions": [],
  "notifications": [],
  "telemetrySamples": [],
  "statusByCameraId": {}
}
```

### Regras do contrato
- `incidents` deve ser um array.
- `watchdogActions` deve ser um array.
- `notifications` deve ser um array.
- `telemetrySamples` deve ser um array.
- `statusByCameraId` deve ser um objeto.
- O arquivo deve continuar legível mesmo se campos opcionais forem adicionados depois.
- O `ops:doctor` precisa falhar quando o arquivo estiver ausente, inválido ou com shape incompatível.

## Versionamento Lógico de Schema

O 4BPM deve tratar schema de dados como uma versão lógica, separada da versão da aplicação.

### Regra prática
- Todo arquivo persistido deve poder evoluir com `schemaVersion` ou equivalente lógico quando houver mudança estrutural relevante.
- Mudanças aditivas são preferíveis.
- Mudanças destrutivas exigem migrador, backup e validação prévia.
- A leitura deve aceitar versões antigas enquanto a compatibilidade for possível.

### Quando subir versão lógica
- inclusão de novos campos obrigatórios
- alteração de significado de campo existente
- mudança de estrutura de arrays/objetos persistidos
- split ou merge de entidades persistidas
- mudança de chave primária lógica ou do índice de referência

### Diretriz de compatibilidade
- Leitores devem tolerar ausência de campos novos.
- Escritores devem preservar a informação necessária para leitura futura.
- Nenhum arquivo deve ser considerado descartável por padrão.

## Backup e Restore

Backup e restore são mecanismos operacionais, não conveniências.

### Backup
- O backup deve capturar a visão operacional suficiente para recuperação.
- Hoje o payload de backup precisa cobrir:
  - câmeras cadastradas
  - estado runtime
  - auditoria recente
  - dados mínimos de observabilidade úteis para análise
- O backup deve ser executado como ação explícita e revisável.

### Restore
- Restore só deve ocorrer após validação do payload.
- O restore precisa rejeitar payload incompleto ou estruturalmente inválido.
- Quando houver `OPS_API_TOKEN`, restore deve exigir autenticação.
- Restore não pode aplicar parcialmente um estado inválido sem sinalizar erro.

### Regra operacional
- Antes de qualquer alteração estrutural em dados, gerar snapshot/backup.
- Após restore, executar `ops:doctor` ou smoke equivalente para validar o ambiente.

## Compatibilidade Retroativa

A regra do 4BPM é retrocompatibilidade por padrão.

### O que isso significa
- Um snapshot antigo deve continuar legível sempre que possível.
- Mudanças novas devem ser aditivas primeiro.
- Campos desconhecidos não devem quebrar a leitura.
- Valores ausentes devem ter fallback explícito.

### O que evitar
- renomear campos sem migrador
- remover campos consumidos por doctor, backup ou dashboards
- mudar forma de serialização sem versão lógica
- depender de estado efêmero para reconstruir dados persistidos

## Responsabilidades por Camada

- `cameraRegistry` controla o inventário persistente de câmeras.
- `auditLogRepository` controla eventos de auditoria.
- `runtimeStateRepository` controla o snapshot operacional do runtime.
- `DashboardRuntime` orquestra leitura, escrita e backup/restore.
- `ops:doctor` valida se os arquivos essenciais continuam consistentes.

## Regras Operacionais

- Não criar banco novo para resolver o estado atual.
- Não duplicar a mesma verdade em mais de um repositório sem motivo claro.
- Não tratar arquivo JSON como detalhe descartável.
- Não liberar mudança de dados sem backup e teste de leitura/escrita.
- Não aceitar mudança de schema sem documentação e critério de compatibilidade.

## Validação Recomendada

- `npm run test:runtime-state-store`
- `npm run test:audit-store`
- `npm run test:ops-backup-restore`
- `npm run test:ops-persistence`
- `npm run test:ops-doctor`

## Decisão Atual

O 4BPM continua com persistência local file-based. A camada de dados deve evoluir com versionamento lógico, validação de contrato e compatibilidade retroativa. Migrar para banco novo agora seria ruído operacional sem ganho proporcional.
