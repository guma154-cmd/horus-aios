# UX Review Checklist - 4BPM Ops Center

Use esta checklist antes de aprovar mudanças no dashboard.

## 1. Legibilidade e Hierarquia
- [ ] O título da tela deixa claro onde o operador está.
- [ ] O status crítico aparece primeiro, sem competir com elementos secundários.
- [ ] KPIs, alertas e ações têm ordem visual consistente.
- [ ] O texto principal é legível em 2 segundos sem esforço.
- [ ] Não há blocos com excesso de texto ou ruído visual.

## 2. Estados de Alerta
- [ ] `Operacional`, `Degradado`, `Instável` e `Offline` estão diferenciados por texto, cor e ícone.
- [ ] Estado crítico tem maior destaque que estado normal.
- [ ] Ação manual, recuperação e manutenção estão visualmente separadas.
- [ ] Existe confirmação clara para ações destrutivas ou irreversíveis.
- [ ] O usuário entende o que está acontecendo e o que fazer em seguida.

## 3. Mobile e Responsividade
- [ ] A tela continua utilizável em viewport estreita sem perder ações principais.
- [ ] Botões e alvos de toque têm área confortável para uso mobile.
- [ ] Tabelas ou listas longas não quebram a leitura em telas pequenas.
- [ ] Filtros e busca continuam acessíveis sem rolagem excessiva.
- [ ] O conteúdo crítico não fica escondido abaixo da dobra.

## 4. Acessibilidade
- [ ] O contraste de texto e fundo é suficiente.
- [ ] Cor não é o único sinal de status.
- [ ] Existe foco visível para navegação por teclado.
- [ ] Labels e botões deixam claro o que cada ação faz.
- [ ] Alertas e estados importantes podem ser entendidos sem depender de cor.

## 5. Consistência Visual
- [ ] Tipografia, espaçamento e bordas seguem o sistema visual existente.
- [ ] Ícones e badges usam o mesmo padrão em toda a tela.
- [ ] Componentes repetidos se comportam da mesma forma.
- [ ] Não há estilos novos sem justificativa funcional.
- [ ] O layout mantém aparência de operação crítica, não de dashboard genérico.

## Regra de Aprovação
- [ ] Se houver falha em 3 ou mais itens acima, a mudança não deve ser aprovada sem ajuste.
