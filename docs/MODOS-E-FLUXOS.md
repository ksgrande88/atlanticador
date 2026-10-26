# Modos e fluxos · 0.4

Decisões de modos de 25 de outubro, com revisão de interface/importação em 26 de outubro de 2026. Veja [Mapa e camadas](MAPA-E-CAMADAS.md) para o layout atual e [Raspberry](RASPBERRY.md) para a execução testada. Este documento prevalece sobre formulações anteriores sobre a troca de modos, composição de exportação, ingresso e rascunhos. O restante da interação geométrica permanece em [Especificação do editor](ESPECIFICACAO-EDITOR.md).

## O que esta versão entrega

Aplicativo estático local em JavaScript simples, servido por Python 3.12. Quatro modos sempre visíveis no canto superior esquerdo: **Importar, Exportar, Editar e Mão Divina**. O conjunto de ferramentas muda com o modo. Navegação mantém zoom e giro, sem visão oblíqua.

A árvore tem exatamente três ramos principais: **País Azul, País Vermelho e DIREx**. Estimativas pertencem ao ramo de quem as produziu. A simbologia mantém a perspectiva: na DIREx, posições reais do Azul são retângulos azuis e as do Vermelho losangos vermelhos; estimativas recebem preenchimento esmaecido/hachurado.

Esta entrega permite testar o percurso arquivo → prévia → desconflitação básica → rascunho → exportação → proposta local congelada. **Não há contas, autenticação, encaminhamento em rede, aprovação real ou publicação compartilhada.** O seletor de perspectiva demonstra a interface, não constitui uma barreira de segurança.

## Editar e trocar de modo

O editor detalhado na especificação permanece disponível, incluindo desenho, propriedades com prévia, seleção, geometria, grupos, estilos, calungas e histórico.

Sair de Editar não conclui, cancela ou descarta a operação. Linha em andamento, seleção e propriedades abertas permanecem em memória na sessão. Exportar permite gerar uma imagem de teste e retornar ao ponto de trabalho. Operações ainda incompletas de desenho não são feições exportáveis; os vértices já clicados permanecem disponíveis ao voltar ao editor. A prévia de propriedades aparece na composição sem aplicar essas propriedades ao rascunho persistido. Enquanto esse painel estiver pendente, a importação pode ser inspecionada, mas sua aplicação exige voltar a Editar e aplicar/cancelar as propriedades para evitar sobrescrita silenciosa.

O rascunho de trabalho fica salvo no navegador por perspectiva. É possível baixar um arquivo `.atlanticador.json` para preservação e posterior ingresso como camada/grupo. A preservação de uma operação aberta vale durante a sessão; o arquivo portátil guarda feições constituídas, não cliques de uma geometria ainda incompleta nem a pilha de desfazer.

## Importar

### Decisões de produto

- Um arquivo por vez; prévia sobre o mapa antes de aplicar.
- O arquivo entra como camada ou grupo de camadas, preservando nomes, ordem e árvore.
- No partido, o ramo de entrada é o próprio país. Na DIREx, começa em DIREx, permitindo escolher um dos países.
- O destino inicial do arquivo não limita a desconflitação: é possível aproveitar feições de várias camadas e destinar o resultado a camada nova ou existente.
- Sobreposição, antes/depois e lado a lado auxiliam a comparação.
- Aceitar importada ou manter existente por feição e em bloco; feições novas sem conflito vêm aceitas por padrão.
- Nome igual dentro do mesmo caminho gera uma correspondência para revisão. Duplicidade deixa a resolução pendente.
- Ausência de item no arquivo nunca significa exclusão. Excluir é uma ação explícita, posteriormente submetida ao processo decisório.
- Aplicar apenas as resolvidas é permitido. Pendências ficam fora da proposta.
- Desconflitação incompleta não é salva. Sair ou trocar de arquivo avisa antes de descartá-la.

A seleção para decidir a importação usa três árvores compactas no painel esquerdo: Pendente, Manter e Importar. Ctrl/Cmd e Shift selecionam blocos; arrasto ou os botões comuns transferem a decisão. Visibilidade é independente.

### Implementação e limites

Leitura de **GeoJSON em WGS84, KML vetorial, KMZ contendo KML e rascunhos Atlanticador**. Limites: arquivo/descompactado de até 20 MB, 5.000 camadas, 20.000 feições e 200.000 vértices. Não há envio do arquivo a um serviço de processamento.

KML/KMZ lê pastas, pontos, linhas, polígonos e buracos, nomes, descrições, StyleMap local, cores e transparências separadas, largura, opções de preenchimento/contorno e ícones PNG/SVG incorporados. Links de rede não são executados; GroundOverlay, ícones externos e parte dos estilos KML avançados não são reproduzidos nesta versão. Os avisos aparecem na prévia. O importador não promete equivalência visual integral com Google Earth Pro. GeoTIFF e reconhecimento de símbolos continuam especificados, sem implementação nesta entrega.

No aproveitamento para camada existente, exige-se tipo geométrico compatível. A aparência compartilhada da camada de destino prevalece. Os pontos de uma camada formam uma feição MultiPoint. A edição mais profunda da combinação ocorre no modo Editar depois da aplicação das feições resolvidas. Não existe ainda uma ferramenta de edição geométrica embutida na própria tela de desconflitação.

Lado a lado apresenta duas vistas vetoriais sincronizadas com o enquadramento geral, sem duplicar o mapa-base; zoom e giro continuam nos controles principais. Antes e Importação alternam o conjunto mostrado sobre o mapa principal. A prévia sobreposta não publica nem altera a cena de trabalho.

## Exportar

Objetivo: retirar rapidamente um trecho do mapa, na prática de trabalho inspirada no QGIS, sem montar um editor de layout.

- **PNG e PDF** do enquadramento inteiro ou recorte retangular.
- Fundo sempre presente; não há opção de transparência.
- **KMZ e GeoJSON** como intercâmbio de dados.
- Aumentar/diminuir globalmente símbolos e fontes em controles independentes, só na composição.
- Seleção das camadas exclusiva da exportação; não altera a visibilidade de edição.
- Escolher rascunho atual ou quadro publicado de referência. Nesta demonstração, o quadro publicado é o conjunto inicial fictício, não um serviço operacional.
- Rascunho em imagem/PDF identificado com **RASCUNHO — NÃO PUBLICADO**. O quadro de referência é identificado como exemplo fictício.
- Legenda automática, escala, norte, identificação do exercício e grade de coordenadas opcionais, fixos no canvas.
- Grade em latitude/longitude ou UTM WGS84. UTM exige uma única zona e hemisfério no enquadramento; aproximar quando o aviso aparecer.
- Sem arrastar, redimensionar ou renomear itens de legenda. Nomes compridos são abreviados somente no desenho da legenda.
- Ajustes e camadas da composição separados por perspectiva, mantidos durante a sessão, com **Restaurar padrão**.
- DIREx pode combinar os três ramos na mesma composição.

Os controles, menus e alças de edição não entram na captura. As atribuições do mapa-base acompanham o recorte. PNG usa rasterização a 2× a resolução do canvas e PDF incorpora essa imagem; não é PDF vetorial/geoespacial. O mapa-base externo precisa estar carregado e permitir leitura pelo navegador. Não se deve esperar mapas offline nesta versão; **Sem base** permite testar sem mosaicos externos.

Dados KMZ/GeoJSON mantêm os tamanhos originais, sem aplicar os ajustes temporários de composição. KMZ exporta geometrias/árvore e estilos básicos: não preserva toda a aparência do editor, SVG/PNG de calungas ou seus deslocamentos. Use o formato de rascunho para fidelidade de edição.

## Rascunho portátil

O formato `.atlanticador.json`, versão 1, contém a cena de trabalho e a base de comparação: IDs, árvore, geometrias, estilos, símbolos incorporados, posições gráficas das calungas e metadados do envolvimento vertical. Imagens SVG/PNG são revalidadas na entrada. O arquivo identifica o conteúdo como rascunho.

Reimportar é **ingresso de dados como camada/grupo**, não restauração autoritativa do quadro publicado ou da situação compartilhada. Novas identidades internas evitam colisões ao importar a mesma contribuição mais de uma vez. A revisão não transforma o arquivo em produto aprovado.

## Proposta e Mão Divina

Enviar é sempre explícito e independente de salvar/exportar. É permitido selecionar parte das alterações. A versão enviada deve ficar congelada, mantendo uma cópia editável durante a sessão; o restante pode ser salvo como rascunho importável.

Na implementação local, o botão é **Gerar proposta local congelada**. Baixa um JSON com a base e as alterações selecionadas; o arquivo não vai a um aprovador. Inclusões, alterações e exclusões aparecem na revisão, com caixas individuais e seleção em bloco; detalhes Antes/Depois podem ser abertos. A cena continua editável depois da geração. Não há uma fila de aprovação que finja substituir o backend.

**Mão Divina** usa as ferramentas do editor, com escolha de ramo e camada afetados. Exibe aviso permanente e moldura própria. Ir diretamente a Exportar compõe o rascunho da intervenção; retornar a Editar recupera o rascunho normal. Tem rascunho e histórico separados da edição normal, persistidos localmente e exportáveis. A justificativa é obrigatória para gerar a proposta e pode cobrir todo o conjunto; itens podem ser retirados na revisão. O modo só é habilitado na perspectiva DIREx da demonstração.

No produto operacional, a intervenção seguirá o fluxo decisório da DIREx e só entrará em vigor após aprovação/liberação. Restrições dos partidos sobre camadas DIREx, autoria, delegações, concorrência, controle de versão e responsabilidade exigem verificação no servidor. Nenhuma dessas garantias é fornecida pelo bloqueio visual local.

## Testar manualmente

1. Abrir o aplicativo; escolher **Sem base** se os mosaicos não carregarem.
2. Em Editar, desenhar uma linha; trocar para Exportar antes de concluir; voltar e verificar a continuação.
3. Concluir uma feição. Abrir Trabalho local (▤), salvar rascunho e revisar a proposta local.
4. Em Exportar, variar símbolos/fontes, ligar grade e exportar PNG/PDF. Fazer um recorte. Voltar a Editar e conferir os tamanhos originais.
5. Importar o rascunho ou um KMZ vetorial pequeno; testar Antes, Importação e Lado a lado. Aplicar feições resolvidas ao rascunho e revisar a proposta.
6. Em Mão Divina, escolher País Azul, editar e justificar. Alternar com Editar e conferir a separação dos rascunhos.

## Validação automatizada

**Resultado desta entrega:** 34 testes de regras e 52 fluxos de navegador (29 de edição, 15 de modos e 8 de camadas/KML), todos aprovados.

`npm test` cobre regras de edição, perspectivas, árvore por país, fidelidade de GeoJSON/rascunho, identidades, correspondências, congelamento parcial, validação e conversão UTM.

`npm run test:browser` executa os fluxos anteriores do editor e os novos fluxos de modos no Chromium, desktop e celular emulado. Inclui geração real e leitura de PNG, PDF, KMZ, GeoJSON, rascunho e proposta local, recorte com dimensões verificadas, preservação de desenho ao trocar de modo e isolamento da Mão Divina.

Os testes não demonstram carga de 300 usuários, aprovação real, fidelidade de todo KML/KMZ, funcionamento de mosaicos externos nem uso em aparelhos físicos.

