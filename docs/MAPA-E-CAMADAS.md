# Mapa e ambiente de camadas · 0.4

Revisão de 26 de outubro de 2026, a partir do primeiro teste no Raspberry e de um KMZ do AZUVER. Este documento substitui a disposição anterior de ferramentas à esquerda. A interação geométrica e os quatro modos continuam descritos em [Modos e fluxos](MODOS-E-FLUXOS.md).

![Mapa de demonstração e painel de camadas](mapa-0.4.jpg)

*Captura da versão 0.4 com dados fictícios, sem mosaico externo.*

## Organização implementada

| Região | Conteúdo |
|---|---|
| Cabeçalho compacto | Identidade, quatro modos e perspectiva; escolas na ordem EGN · ECEME · ECEMAR quando houver largura. |
| Faixa superior do mapa | Ferramentas horizontais; subferramentas abrem abaixo da ferramenta ativa. |
| Esquerda | Árvore de camadas, aberta inicialmente, retrátil e com largura ajustável pela borda ou pelas setas do teclado na borda focada. |
| Direita | Navegação menor, com norte, giro, zoom e enquadramento; painel de propriedades/símbolos ao lado. |
| Rodapé | Base, contagem e estado em faixa estreita. |

O mapa ocupa o espaço sob os painéis. Fechar Camadas amplia a área visível; o botão lateral permite reabri-las. A visão oblíqua permanece bloqueada. A fonte e os espaços internos foram reduzidos para ganhar linhas úteis, sem introduzir botões de ação em cada linha.

A árvore tem os ramos País Azul, País Vermelho e DIREx. Clique seleciona; Ctrl/Cmd acumula; Shift seleciona um intervalo visível. O checkbox controla a visibilidade independentemente da seleção. O triângulo expande e recolhe grupos. Duplo clique ou o botão de propriedades abre a edição. Botão direito oferece ações locais. Agrupar, desagrupar e as setas de sobreposição ficam numa barra comum.

Arrastar uma seleção no centro de um grupo coloca-a dentro dele. Soltar no topo/rodapé de uma linha insere antes/depois. A primeira camada da lista aparece à frente. Operações normais respeitam o ramo de origem. Agrupar camadas de subdivisões distintas utiliza o ancestral comum, preservando o ramo.

## Importação no mesmo ambiente

Durante a importação, o painel normal é substituído por três árvores: **Pendente**, **Manter** e **Importar**. A árvore original reaparece ao sair.

- Selecionar uma ou várias camadas/grupos e usar → Pendente / Manter / Importar transfere a decisão do bloco. Também é possível arrastá-lo para outra divisão.
- Grupos são repetidos como caminhos de navegação quando seus descendentes têm decisões diferentes. Transferir um grupo afeta somente seus itens na divisão de origem.
- Checkbox liga/desliga a prévia e não aceita nem rejeita a importação. A visibilidade escolhida acompanha as camadas novas aplicadas.
- As árvores permitem agrupamento, desagrupamento e reordenação. Essas operações alteram somente o material de entrada até Aplicar.
- Itens novos começam em Importar. Correspondências por nome/caminho começam pendentes. Manter preserva o atual; se o item era novo, ele fica fora da aplicação.
- Aplicar leva somente as feições aceitas ao rascunho. Ausência no arquivo e a decisão Manter nunca excluem o atual. Grupos vazios de itens não aproveitados não são inseridos.

Arquivo e destino ficam numa seção recolhível para deixar espaço às árvores. Antes, Importação, Sobrepor e Lado a lado continuam disponíveis. A desconflitação ainda não é persistida entre recargas; sair incompleta exige confirmação.

## Estilos do KML/KMZ

A leitura agora resolve Style e StyleMap local, usando a opção normal. Estilo inline substitui somente os atributos que declara. Cores ABGR são convertidas para RGB com alfa separado para traço, preenchimento, ícone e rótulo. A transparência do preenchimento não é multiplicada pela do traço. Largura, ausência de preenchimento/contorno, escala e giro do ícone são lidos. Ícones PNG/SVG incorporados no KMZ são procurados por caminho relativo; SVG é sanitizado. Pontos KML usam tamanho em tela, ajustável posteriormente e na exportação.

Limites: imagens externas, estilos em arquivos externos, ícones de formatos diferentes de PNG/SVG, GroundOverlay, NetworkLink, ícones especiais de linha, posicionamento hotspot e outros recursos avançados não têm equivalência completa. Sem ícone compatível, o ponto usa um círculo com sua cor. Rótulos de áreas/linhas ainda não são reproduzidos. GeoTIFF continua pendente. Destinar o aproveitamento a uma camada existente mantém o estilo compartilhado do destino.

A correção foi validada com KMZ fictício contendo StyleMap, cores e alfas diferentes, estilo inline e PNG incorporado. **O arquivo real do AZUVER não estava disponível neste ambiente; é necessária a conferência visual dele no próximo teste.** A transição de zoom observada pelo usuário fica para depois, conforme solicitado.

## Próximo teste manual

1. Atualizar o Raspberry conforme [execução no Raspberry](RASPBERRY.md) e recarregar o navegador com Ctrl+F5, preservando antes qualquer rascunho importante em arquivo.
2. Conferir cabeçalho, rodapé, ferramentas, navegação e a quantidade de linhas úteis na tela usada normalmente.
3. Selecionar camadas com Ctrl e Shift, agrupar, desagrupar, arrastar para um grupo e alterar sobreposição.
4. Importar novamente o KMZ do AZUVER; conferir países, cores, transparências e ícones, além dos avisos sobre recursos ainda incompatíveis.
5. Transferir uma seleção entre as três divisões, testar a visibilidade sem mudar sua decisão, comparar e aplicar somente o material escolhido.

Os dados do mapa de demonstração são fictícios. Não inserir KMZ reais do exercício, credenciais ou posições operacionais no repositório.
