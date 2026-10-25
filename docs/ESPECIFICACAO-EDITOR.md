# Especificação de interação do editor

Consolidação das decisões de interação de 24 de outubro de 2026. Esta especificação complementa os requisitos gerais e o levantamento do groundstation. Onde detalha ou corrige uma proposta anterior, prevalece a decisão aqui registrada.

**Estado:** base geométrica implementada desde a interface local 0.2, com dados fictícios e rascunhos neste navegador. O backend decisório e a publicação compartilhada não fazem parte desta entrega. Calungas em multiponto permanecem experimentais. Consulte os [controles e limites da versão](EDITOR-LOCAL.md).

A organização em quatro modos e os fluxos posteriores estão consolidados em [Modos e fluxos 0.3](MODOS-E-FLUXOS.md). Esse documento prevalece para importação, exportação, troca de modo, propostas e rascunhos.

## 1. Organização visual e navegação

- Ferramentas principais à esquerda: Mão, Seleção, Inserção de símbolo/ponto, Inserção de linha e Inserção de área.
- Subferramentas expandem lateralmente à direita, na altura da ferramenta ativa.
- A organização funcional aproveita a referência dos menus do groundstation; o acabamento também incorpora a estética do Card DIREx.
- Navegação no canto superior direito, inspirada nos controles do Google Earth Pro, para zoom e giro.
- Bússola com ação de retornar o norte ao topo.
- Visão oblíqua bloqueada; giro no plano permitido. A vista é sempre de cima.

As subferramentas precisam permanecer acessíveis em telas pequenas. O comportamento quando o espaço disponível não comportar sua largura/altura ainda precisa de validação visual, preservando a relação com a ferramenta de origem.

## 2. Mão e seleção

### Mão

Arrastar movimenta o mapa. Sobre uma feição selecionável, o cursor assume a aparência de mão fechada. Um clique simples, sem arrasto, seleciona a feição e troca a ferramenta ativa para Seleção, preparando as operações seguintes.

A ferramenta Mão não desenha feições. Desenho livre por arrasto só existe na ferramenta de desenho apropriada.

### Seleção

- Um clique seleciona; outro clique simples no mesmo alvo desseleciona.
- Clicar em outra feição substitui a seleção.
- Ctrl + clique acrescenta ou retira elementos da seleção.
- Clicar no vazio limpa a seleção.
- Arrastar um retângulo de seleção alcança somente elementos inteiramente contidos.
- Um contorno tracejado enquadra o conjunto selecionado e acompanha a visualização.

Para mover uma calunga selecionada, pode-se selecionar primeiro e depois pressionar e arrastar. A edição de vértices também permite arrasto direto, como exceção específica.

Selecionar várias feições não habilita seu arrasto geográfico conjunto. Entre as operações de organização previstas no menu estão agrupar e modificar a sobreposição pela posição na lista.

## 3. Calunga, reta e círculo

A calunga tem uma coordenada real, representada por um pequeno círculo, e uma posição gráfica para seu desenho. Uma reta liga ambos.

### Inserção

1. O primeiro clique define a posição real/círculo.
2. O segundo posiciona o desenho da calunga, que pode ficar afastado.

Na inserção contextual, o ponto clicado no vazio fornece a referência geográfica. O menu de símbolos deve aparecer próximo desse ponto, com ajuste de sua posição ou da visualização quando necessário.

### Seleção e movimento

| Alvo | Resultado |
|---|---|
| Clique no desenho da calunga | Seleciona somente o desenho. |
| Arrasto do desenho selecionado | Reposiciona a representação gráfica, preservando a posição real. |
| Clique na reta ou no círculo | Seleciona todo o conjunto daquela calunga. |
| Arrasto do conjunto selecionado | Move coordenada real, reta e desenho juntos, preservando sua disposição relativa. |

Esse movimento do conjunto substitui a proposta inicial de manter o desenho parado ao arrastar o círculo.

O menu contextual inclui Mover, Selecionar tudo, Deletar e Alterar. Aqui, Selecionar tudo significa selecionar o conjunto daquela calunga, não todas as feições do mapa. A opção aparece desabilitada quando o conjunto já está selecionado.

Deletar exclui a feição inteira, inclusive quando somente o desenho estiver selecionado. Sobre produto publicado, a exclusão permanece uma proposta explícita sujeita ao fluxo decisório.

## 4. Entrada pela ferramenta e pelo menu contextual

### Pela ferramenta

O seletor permite escolher/configurar o símbolo. A posição no mapa é indicada pelo clique. Após concluir a inserção, a ferramenta permanece disponível para inserir outra ocorrência.

### Pelo botão direito no vazio

Abre o menu local, que inclui Inserir símbolo e usa o mesmo seletor da ferramenta. O menu deve ficar intuitivamente próximo do local indicado.

Essa entrada realiza uma inserção por acionamento e retorna à ferramenta anteriormente em uso. Para inserir novamente pelo menu contextual, abre-se um novo menu.

A camada ativa é o destino quando compatível. Escolher outro tipo de geometria cria uma nova camada. Escolher outro símbolo pela inserção também cria uma nova camada; mudar o símbolo da camada existente é uma ação de Alterar.

## 5. Pontos e multiponto

- Pontos podem usar SVG ou PNG.
- A feição multiponto é única e corresponde a uma camada de pontos com configuração comum.
- Todos os pontos dessa camada compartilham símbolo, tamanho, rotação e cor aplicável.
- SVG monocromático permite troca de cor.
- A rotação gira cada símbolo no próprio centro; não gira a distribuição geográfica dos pontos.
- O tamanho acompanha a escala do mapa, inclusive para calungas.
- O tamanho é ajustado por alça no mapa, preservando a proporção original.
- Selecionar o multiponto realça seus pontos, sem equivaler a selecionar cada ponto individualmente.
- A edição permite incluir, mover e excluir pontos individuais sem desmembrar a feição.

### Subferramentas

Multiponto terá subferramentas distintas de Adicionar pontos e Editar pontos. A separação evita que o mesmo clique tenha simultaneamente a função de editar e acrescentar uma ocorrência.

No modo de adição pela ferramenta, cada clique acrescenta um ponto à feição até finalizar. Pelo menu contextual do vazio, acrescenta uma vez; outra inserção requer novo menu.

Novo multiponto significa nova camada. Calungas podem excepcionalmente formar multipontos, mas a interação entre suas retas, círculos e edição coletiva precisa ser testada antes de ser considerada resolvida.

## 6. Linhas e áreas

Cada camada contém um único tipo de geometria. Ao terminar uma linha ou área e iniciar outra, ela entra na mesma camada. Se não houver uma continuidade/unificação explícita, será outra feição, com nome e descrição próprios.

A aparência é compartilhada pelas feições da camada.

### Desenho

- Cliques sucessivos criam vértices.
- Duplo clique finaliza.
- Botão direito durante o desenho também finaliza.
- Clicar no primeiro vértice fecha a área.
- Manter pressionado e arrastar gera um fluxo de vértices, para desenho livre.

O botão direito tem comportamento dependente do estado: finaliza um desenho ativo; fora desse estado, abre as opções contextuais pertinentes.

### Edição

Clicar na linha ou em seus vértices abre a ferramenta de edição e realça os vértices. A edição permite incluir, deslocar e excluir vértices.

Um vértice pode ser arrastado diretamente ou ser selecionado antes do arrasto. Nas extremidades de linhas, clique simples abre um menu com Mover e Continuar, evitando confundir deslocamento com extensão da linha.

O snap considera vértices e segmentos próximos somente da mesma camada.

## 7. Aparência de linhas e áreas

Propriedades previstas:

- Cor, transparência, espessura e tracejado do contorno.
- Cor e transparência do preenchimento das áreas, independentes do contorno.
- Arredondamento/suavização somente visual, preservando a geometria efetiva.
- Linhas com seta no início, no fim, em ambas as extremidades ou sem seta.

Essas propriedades pertencem à configuração compartilhada da camada; nome e descrição continuam disponíveis por feição independente.

## 8. Envolvimento vertical

Nome definido para o efeito inicialmente chamado de twist. É uma torção visual da linha/seta, como fita, sem modificar seu trajeto geográfico.

- Disponível como subferramenta e no menu de botão direito.
- Usa três vértices consecutivos: o primeiro inicia a torção; no segundo cruzam-se os lados; no terceiro retoma-se o eixo e o desenho segue normal.
- O vértice escolhido é a referência inicial, utilizando os seguintes no sentido da linha.
- Quando faltarem vértices, o sistema insere intermediários automaticamente.
- Quando não houver trajeto suficiente depois do ponto escolhido, o efeito é encaixado no trecho final, sem prolongar nem alterar o trajeto geográfico.
- Há somente um envolvimento vertical por linha.
- O efeito acompanha a movimentação dos seus vértices.
- Excluir qualquer um dos três vértices remove o efeito.
- O menu permite Desfazer envolvimento vertical.

O encaixe no trecho final é a exceção à regra de começar exatamente no vértice escolhido. A inserção automática deve subdividir o traçado existente, preservando sua forma.

## 9. União de áreas

Unir é uma ação explícita do menu de botão direito, aplicada a áreas selecionadas da mesma camada. As áreas precisam se encostar; a operação não cria uma feição com partes desconectadas.

Agrupar na árvore não equivale a unir geometrias.

## 10. Painel Alterar

Alterar abre o editor de propriedades apropriado ao tipo. Para calungas, inclui o menu de símbolo; para linhas e polígonos, os controles pertinentes de aparência e edição.

Os ajustes têm prévia, com Aplicar e Cancelar:

- Aplicar mantém as alterações no rascunho.
- Cancelar restaura o estado anterior à edição do painel.
- Clicar fora mantém o painel aberto.

Aplicar não equivale a aprovar ou publicar.

## 11. Camadas, grupos e sobreposição

- Camadas podem ser agrupadas, renomeadas e editadas segundo seu tipo.
- A ordem da lista controla a sobreposição: os itens superiores são desenhados por cima.
- Arrastar na árvore permite reordenar, entrar em grupos ou sair deles.
- Setas visuais para cima/baixo deslocam uma posição por clique dentro do grupo atual.
- As setas se aplicam a camadas e grupos, não a feições individuais.
- Mover um grupo preserva a ordem interna.
- Agrupar cria uma pasta, sem fundir as geometrias.
- A pasta é criada na posição do item selecionado mais alto, preservando a ordem relativa dos itens agrupados.

Não haverá um conjunto separado de comandos Trazer para frente/Enviar para trás substituindo a organização pela árvore.

## 12. Teclado e reversibilidade

- Delete executa a exclusão explícita.
- Esc cancela a operação em andamento; sem operação ativa, limpa a seleção.
- Ctrl+Z desfaz.
- Ctrl+Y ou Ctrl+Shift+Z refaz.
- Desfazer/refazer abrange criação, movimento, exclusão e alterações de aparência ainda em rascunho.

As regras de entrada de texto e interação com painéis precisam impedir que um atalho de edição seja confundido com digitação em um campo. O limite da pilha de histórico ainda não foi fixado para o ATLANTICADOR.

## 13. Celular

- Toque prolongado no vazio abre o menu contextual.
- Toque prolongado iniciado num objeto ativa a seleção múltipla.
- Tocar no vazio encerra a seleção múltipla.
- Durante o desenho, há botões visíveis Concluir, Desfazer último ponto e Cancelar.
- Duplo toque também finaliza o desenho.

O acionamento dos menus precisa respeitar o estado da ferramenta para não confundir desenho livre com seleção/contexto. A interação de seleção e edição do multiponto em tela de toque permanece sujeita ao teste indicado pelo proponente.

## 14. Aprovação e limites

Todas as ferramentas produzem ou alteram rascunhos/propostas. Não substituem o encaminhamento, a decisão e a publicação definidos no projeto. Seleção, desenho ou Aplicar em um painel não podem alterar silenciosamente a situação publicada.

A proteção das camadas da DIREx e a exceção de tentativa de recriação de item excluído continuam vigentes.

## 15. Referências de navegação

- [Google Earth Pro — controles no canto superior direito e retorno ao norte](https://support.google.com/earth/answer/148186?hl=pt-BR).
- [MapLibre — referência técnica de controles independentes de rotação e inclinação](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/MapOptions/).

MapLibre foi uma referência de viabilidade na pesquisa. O editor 0.2 mantém Leaflet, com a extensão leaflet-rotate para giro no plano; não há controle de inclinação.
