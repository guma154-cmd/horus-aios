# Padrões de Código

## 1. Regras Gerais
- Seguir `.aios-core/constitution.md`
- Manter as mudanças limitadas à story e à boundary de runtime atual
- Preferir código simples e explícito em vez de abstração sem valor
- Evitar efeitos colaterais escondidos

## 2. Estilo de Linguagem e Módulos
- Usar CommonJS no código atual
- Manter funções pequenas e nomeadas pelo comportamento
- Preferir helpers puros para transformação e validação
- Manter entry points finos e mover regras para módulos de runtime ou repositório

## 3. Regras de Persistência
- Tratar arquivos JSON locais como dados críticos
- Validar payloads antes de escrever
- Usar escrita atômica ao alterar repositórios
- Manter mudanças de schema compatíveis com versões anteriores quando possível

## 4. Tratamento de Erros
- Falhar de forma explícita em input operacional inválido
- Retornar erros estruturados nas APIs
- Não esconder erros atrás de fallbacks silenciosos, a menos que isso seja uma decisão explícita de design

## 5. Regras de Segurança
- Proteger operações de escrita com `OPS_API_TOKEN` quando habilitado
- Nunca registrar segredos em log
- Exigir credenciais nos fluxos de onboarding de câmera

## 6. Regras de Teste
- Atualizar ou criar testes para toda mudança de comportamento
- Manter testes operacionais próximos do comportamento real do runtime
- Preferir testes determinísticos em vez de cobertura end-to-end lenta ou instável

## 7. Regras de Documentação
- Atualizar checklist e file list da story antes de fechar a story
- Manter runbooks alinhados com o comportamento operacional
- Tratar documentação como artefato de produto, não como complemento
