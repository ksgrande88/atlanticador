# Modelos de apoio ao Confronto

Cinco modelos sugerem a degradação em p.p. por tropa para um passo de 24 h. Nenhum é
aplicado sozinho: o operador marca uma coluna, edita se quiser e segue o fluxo de
conferência e aprovação. Código: `confrontation-models.mjs`. Memória de cálculo e
valores usados aparecem na popup.

## Composição de poder (comum aos cinco)

`PC = [(Σ coef × capacidade atual × visibilidade × terreno) + Σ coef de apoio de fogo] × média dos fatores`

Atacante usa o coeficiente ofensivo e defensor o defensivo (DAMEPLAN 3.7.5). PRC = PC
atacante ÷ PC defensor. Capacidade atual = 100 − degradação já registrada.

## Fichas

| Modelo | Regra | Distribuição entre tropas | Fora de 2:1 a 5:1 |
|---|---|---|---|
| DAMEPLAN puro | Linha tabelada mais próxima (3.7.9.5): 35/18, 25/20, 20/25, 18/35. A escolha da linha é convenção do sistema. | Igual para todas | Linha extrema, com aviso |
| DAMEPLAN — base doutrinária | Interpolação linear entre as linhas | ±40%, média ponderada pelo poder preservada | Não previsto: arbitrar |
| CombaTer | Faixas em degraus (e retas abaixo de 2:1); pesos por missão: principal 55%, secundário 35%, apoio de fogo 10%, com redistribuição quando falta uma missão; 65% na manobra em defesa com apoio de fogo | Sem sorteio | Faixas do programa |
| SBE adaptado | Dados (maior de N para o atacante, maior de 2 para o defensor), bônus de natureza (ponderado pelo poder) e de posição, matriz 9×9, bônus de fogo e GE/Ciber, teto 33 | ±40% ponderada | Não se aplica |
| ATLANTICADOR | PRC ÷ coeficiente da posição (1,00; 80÷70; 80÷50, igual para fortificada), degradação contínua | ±40% ponderada | Prolongamento linear, com aviso |

## Convenções do exercício (não constam dos manuais)

- Posição organizada: pelo menos 5 dias de preparo. Coeficiente 80÷50 = 1,60 e 80÷70 = 1,14 para a sumariamente organizada, derivados das faixas de operacionalidade do DAMEPLAN 3.7.9.6.2.
- Enquadramento do DAMEPLAN puro à linha mais próxima.
- Apoio de fogo sugerido: brigada leve ou motorizada GAC 105; mecanizada GAC 155 AR; blindada GAC 155 AP. Proposta editável, a confirmar com a célula de Fogos.
- SBE: proporção dos dados somente com manobra; a categoria de fogo mais forte de cada lado vale uma vez; arredondamento matemático.
- A degradação é lida em p.p. da capacidade total e limitada à capacidade que a tropa ainda tem.

## Fontes

DAMEPLAN CE 5-80 (2025), itens 3.7.4, 3.7.5, 3.7.9.4 a 3.7.9.6. CombaTer: `CFrmCombateDirex.cpp` (desgaste por missão e redução proporcional). SBE: site Simulador Bagual de Entrevero (matriz e regras conferidas no código da página). A matriz do SBE é obra de terceiros: confirmar a autorização de uso antes de publicar.
