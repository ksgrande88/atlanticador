# Reaproveitamento dos menus e inserção de feições

## Diretriz

O groundstation é fonte de reaproveitamento funcional, além de referência visual. A implantação de waypoints será adaptada à inserção de calungas, linhas e polígonos no ATLANTICADOR. O acabamento do Card DIREx complementa essa organização.

**Situação atual:** o editor local 0.2 já adapta os fluxos de inserção, ancoragem/desenho deslocado, cancelamento e histórico do planejador. Os componentes React não foram incorporados: a lógica foi portada para módulos JavaScript independentes. Consulte [Editor local](EDITOR-LOCAL.md) para a implementação e seus limites.

As decisões posteriores sobre seleção, desenho e menus estão consolidadas na [especificação do editor](ESPECIFICACAO-EDITOR.md). Ela prevalece sobre propostas iniciais quando houver refinamento da interação.

## Código examinado

Referência: [drone-groundstation, commit f0f8f8a](https://github.com/ksgrande88/drone-groundstation/tree/f0f8f8a3466b511def73bde6a60dea8b896c151d).

| Fonte | Responsabilidade existente | Adaptação prevista |
|---|---|---|
| `frontend/src/components/MissionMenu.jsx` | Seleção de ferramenta, implantação em duas etapas, inserção repetida, cancelamento e gerenciamento dos planos. | Menu de inserção de feições e indicação clara do estado da ferramenta. |
| `frontend/src/components/MissionLayer.jsx` | Símbolo deslocado da coordenada real, ponto de ancoragem, linha de ligação e remoção por menu de contexto. | Representação da calunga com posição geográfica independente de sua posição gráfica; remoção sujeita às regras do ATLANTICADOR. |
| `frontend/src/hooks/useMission.js` | Modelo da missão, inclusão de pontos/zonas e pilha de snapshots para desfazer inclusão e limpeza. | Estado do rascunho cartográfico, operações explícitas e desfazer das edições locais. |
| `frontend/src/components/LayersMenu.jsx` | Menus recolhíveis, seleção de área retangular, cancelamento e estados de importação/exportação/gerenciamento. | Organização dos menus de camadas e feições, com ferramentas que não competem entre si. |

O código de origem usa React. O ATLANTICADOR atual usa JavaScript simples. O reaproveitamento deverá extrair ou portar a lógica útil, deixando documentada a origem, sem introduzir React apenas para manter os componentes JSX originais.

## Menus

Preservar a experiência funcional do planejador:

- Menu compacto que permite acessar as ferramentas essenciais.
- Menu expandido para configuração da feição e organização do trabalho.
- Separação entre inserir/editar e gerenciar o conjunto de dados.
- Estado visível de ferramenta ativa, com instrução do próximo gesto.
- Cancelamento acessível em computador e celular.
- Cliques, toques e rolagem no painel sem produzir pontos involuntários no mapa.
- Uma ferramenta de inserção ativa por vez, com limpeza dos ouvintes e da prévia ao trocar ou cancelar.
- Organização adaptada ao celular, preservando espaço para posicionar as feições.

Os rótulos passam a representar o domínio cartográfico: calunga, linha, polígono, camada e rascunho. Decolagem, pouso e alvo da missão não devem ser mantidos apenas por existirem no planejador original.

## Calungas: posição real e posição gráfica

No groundstation, a implantação existente ocorre em duas etapas:

1. Primeiro clique/toque: fixa a coordenada real do ponto.
2. Uma linha de prévia acompanha o cursor a partir dessa ancoragem.
3. Segundo clique/toque: fixa a posição visual do símbolo deslocado.
4. O símbolo permanece ligado à posição real por uma linha. No desenho persistido do groundstation essa ligação é contínua; a prévia é tracejada.

Essa lógica é candidata prioritária para as calungas. Ela permite afastar o desenho para não encobrir a posição ou outros símbolos próximos.

A coordenada da tropa deve continuar sendo a da ancoragem. Mover somente o desenho não pode deslocar a tropa nem produzir uma alteração operacional fictícia. Mover a coordenada real e ajustar a posição gráfica precisam ser operações distintas na interface e no modelo.

### Interação definida para seleção e movimento

A posição geográfica também pode ser alterada. O ponto de ancoragem será representado por um **pequeno círculo na extremidade da linha** que o liga à calunga.

| Alvo do clique/toque | Seleção e movimento |
|---|---|
| Desenho da calunga | Seleciona a representação gráfica para reposicioná-la. Arrastá-la altera sua posição visual e atualiza a linha de ligação, preservando a coordenada da tropa. |
| Reta ou pequeno círculo | Seleciona o conjunto daquela calunga. Arrastá-lo move posição real, reta e desenho juntos, preservando sua disposição relativa. |

Um contorno tracejado deve enquadrar o conjunto selecionado. A extensão do contorno acompanha os componentes selecionados e seus movimentos, incluindo vários elementos quando houver seleção conjunta. O alvo ativo — símbolo ou posição geográfica — deve ficar perceptível antes de começar o arrasto.

O contorno de seleção é um elemento temporário da interface. Deve ser atualizado com zoom e movimentação do mapa, sem ser gravado como parte da geometria cartográfica nem exportado como uma área.

**Propostas de implementação:** ampliar a área sensível do pequeno círculo para facilitar o toque, preservando seu tamanho visual; permitir cancelar o movimento e desfazê-lo como uma operação de rascunho. A proposta inicial de mover apenas o círculo com o desenho parado foi substituída pela decisão de mover o conjunto.

Reposicionar a tropa continua sujeito ao fluxo de decisão quando modifica uma situação publicada. A distinção dos alvos não concede permissão para editar conteúdos protegidos da DIREx.

O modo de inserção repetida do waypoint também pode servir à colocação de várias calungas em sequência, permanecendo ativo até cancelamento. A adoção e o comportamento padrão desse modo devem ser validados na interface.

## Linhas e polígonos

O planejador de origem oferece pontos, uma sequência de rota e zonas retangulares. Não foi encontrado nesses componentes um editor pronto de linhas e polígonos livres com todos os recursos necessários ao ATLANTICADOR.

Portanto, será preciso ampliar o mecanismo de desenho:

| Feição | Fluxo de adaptação proposto |
|---|---|
| Calunga | Escolher símbolo e atributos; posicionar ancoragem; posicionar representação gráfica; concluir a feição. |
| Linha | Inserir vértices sucessivos; acompanhar prévia; desfazer o último vértice; concluir com pelo menos dois pontos distintos. |
| Polígono | Inserir vértices; acompanhar prévia; desfazer o último vértice; fechar e validar uma área com pelo menos três vértices distintos. |

Calungas independentes não devem ser conectadas automaticamente por uma rota, como ocorre com waypoints de uma missão. Uma linha ou itinerário é uma feição própria e explícita.

Reposicionar feições e editar vértices são requisitos da adaptação. Não devem ser apresentados como recursos já encontrados no `MissionLayer.jsx`: nesse componente examinado, os marcadores não estão configurados como arrastáveis.

## Desfazer, cancelamento e exclusão

O `useMission.js` mantém uma pilha de até vinte snapshots para desfazer inclusões e limpeza do plano. A remoção individual examinada não chama a mesma captura de snapshot; esse detalhe precisa ser corrigido ou redesenhado na adaptação, para que a experiência de desfazer seja consistente.

O cancelamento do desenho deve retirar a prévia e seus eventos sem criar uma feição parcial. Desfazer um vértice durante o desenho e desfazer uma operação já concluída são ações relacionadas, mas têm estados diferentes.

A remoção direta por clique direito do groundstation não pode apagar silenciosamente uma feição publicada no ATLANTICADOR:

- Em rascunho, a remoção é uma edição local, explícita e reversível.
- Sobre a situação publicada, a exclusão gera uma proposta explícita e segue o fluxo decisório.
- Feições da DIREx continuam protegidas das edições dos partidos.
- Desfazer na interface não revoga sozinho uma decisão já publicada; essa mudança exige o procedimento correspondente.

## Integração com o modelo de aprovação

As ferramentas manuais devem produzir o mesmo tipo de proposta gerado pelo ingresso de KMZ ou pela interpretação de GeoTIFF. Não haverá uma via de publicação imediata apenas porque a feição foi desenhada dentro do sistema.

O desenho poderá ser demonstrado inicialmente com rascunhos locais e dados fictícios, identificados como tal. Isso não substitui persistência no servidor, autorização por função, encaminhamento, revisão ou publicação.

## Critérios para a próxima entrega funcional

1. O menu permite escolher calunga, linha ou polígono e informa o gesto esperado.
2. O usuário consegue cancelar sem deixar prévias ou eventos órfãos.
3. O desenho funciona com mouse e toque, inclusive com botões de concluir/cancelar acessíveis no celular.
4. A ancoragem real da calunga é preservada quando sua representação gráfica é deslocada.
5. Linhas e polígonos são entidades próprias, com validação de seus vértices.
6. Ações do painel não criam pontos no mapa por propagação de eventos.
7. Desfazer restaura o estado anterior, inclusive após remoção de um rascunho.
8. Nenhuma edição local modifica automaticamente o produto publicado nem aparece à DIREx como aprovação concluída.
9. A ancoragem tem um pequeno círculo selecionável na ponta da linha de ligação.
10. Arrastar a calunga selecionada sozinha altera apenas sua posição gráfica; selecionar pela reta/círculo e arrastar move coordenada real e representação gráfica juntas.
11. Um contorno tracejado enquadra o conjunto selecionado e acompanha seus movimentos.
