# Edição cartográfica — versão 2.9

O menu segue Importar, Exportar, Editar, Medir, Efeitos, Confronto, Tutorial e Sobre. Editar prepara trabalho privado; Efeitos recebe cópias para revisão, aprovação e aplicação oficial.

## Camadas privadas

Dê um nome à camada e clique em Criar camada. O campo fica travado no nome escolhido e o botão passa a Nova camada. A camada aparece em Camadas com o sufixo ` - Menu Editar`; Nova camada limpa o formulário, sem apagar o trabalho anterior. Selecionar uma camada em Camadas retoma seu conteúdo. F2 renomeia itens e grupos sem diálogo. Camadas privadas podem ser excluídas, com recuperação por Desfazer.

Os desenhos ficam no navegador, separados por operador e cenário. Não sincronizam automaticamente entre computadores. Nenhum arquivo ou dado de contas faz parte desse armazenamento cartográfico.

## Ferramentas e seleção

A barra vertical fica acoplada à direita de Editar. Os submenus abrem à direita e contêm até cinco ações. As boxes abertas ocupam posições sem sobreposição; as mais antigas recolhem ao ícone quando falta espaço. Camadas permanece à esquerda.

Selecionar permite clique ou retângulo, Ctrl para alternar e Shift para acrescentar. Na moldura, arrastar o interior move, as bordas alongam em uma direção e as bolinhas dos cantos escalam proporcionalmente. Alt + clique alterna entre feições sobrepostas. Cada gesto pode ser desfeito; Esc cancela o gesto em andamento.

Editar geometria reúne vértices e círculos: nos desenhos livres ajusta pontos; no círculo ajusta centro e raio. Ctrl/Shift e retângulo permitem selecionar vários vértices. O sinal + insere um ponto que acompanha o cursor até o próximo clique; Esc cancela. Os vértices são pequenos, vazados e visíveis sobre o traçado.

Suavizar é um toggle: arredonda pelos pontos médios, sem alças de Bézier na interface; ao desligar, restaura a geometria anterior. Mover, girar ou alongar preserva a posição correspondente do original. Após cortar uma curva, cada trecho mantém sua própria referência, sem restaurar a linha inteira.

A tesoura mostra uma mira no ponto de corte e divide a linha ou curva com um clique. Os dois trechos ficam selecionados, com todos os vértices visíveis, incluindo as pontas coincidentes. Para retirar um trecho intermediário, corte duas vezes e exclua o trecho. Unir linhas escolhe as pontas próximas; união, subtração e intersecção de áreas preservam furos e componentes separados.

Girar manualmente está na barra, em Transformar, no botão direito e no duplo clique. Quatro puxadores com setas curvas giram a moldura junto do desenho. O centro de giro é móvel e não desloca o objeto. Cor, espessura e transparência alteram imediatamente a seleção. O ímã ativa ou desativa o encaixe em vértices próximos.

## Normas e calungas

O carrossel reúne 44 modelos entre linhas, áreas e pontos nos grupos Manobra, Linhas, Pontos, Eixos, Coor Fogos e Mobilidade. Clicar em um grupo leva seu primeiro modelo ao topo; setas e roda do mouse percorrem os desenhos sem rolar o mapa. Clicar na miniatura inicia o desenho. A referência do manual fica na dica de cada modelo. O catálogo não substitui os manuais nem automatiza decisões de emprego doutrinário.

Manobra inclui Objetivo, RIPI e núcleos ocupados ou preparados de Pel, Cia, Btl e Rgt. Os núcleos novos têm 32 vértices e dimensões iniciais ajustáveis de frente × profundidade: 500×400 m, 2150×1250 m, 6000×4500 m e 4000×5000 m. São médias gráficas da tabela de núcleos do CE 5.80 (2025), §3.2.2. O objetivo não traz a letra O; marcas de escalão dos núcleos ficam acima do contorno.

Coor Fogos contém LSAA, LCAF, AFL, LRF, ARF, AFP e QIA/QIV/QIP. As medidas permissivas usam preto e as restritivas vermelho; QI usa retângulo preto hachurado, independentemente do nome azul/verde/púrpura. Inscrições e marcas permite definir comando, GDH, restrições e altitudes. Referências: MD33-C-01 (2021) e EB70-MC-10.346 (2017), §3.6.3.

Calungas abre seu próprio formulário privado, com composição, partido e organização superior. O posicionamento informa as posições real e gráfica. Não abre nem cria um efeito por si só.

## Texto

Texto é uma feição independente da camada. Sua box estreita oferece fonte, tamanho, cor, transparência, contorno, negrito e entrelinhas. O contorno automático usa branco em letras escuras e escuro nas claras; pode ser desligado ou escolhido manualmente. Mover, girar, duplicar e excluir funcionam como nas demais feições. As alterações aparecem diretamente no mapa. Não há prévia duplicada dentro da box.

## Aprovação e exportação

Em Efeitos → Normas de comando, selecione as camadas privadas e confira o partido de destino. A proposta guarda cópia independente; editar o original depois não muda o que já foi encaminhado. A publicação segue o fluxo existente, incluindo as revisões do partido quando aplicáveis, e só altera a situação oficial após as aprovações e a efetivação. Não há migração do esquema SQLite nesta versão.

Exportar permite mapa ou camadas específicas em JPG, PNG, GeoTIFF e KMZ. PNG e GeoTIFF sem mapa-base preservam transparência; JPG usa fundo branco. Coordenadas CSV têm uma seção própria. A exportação KMZ materializa corredores, marcas e hachuras em coordenadas na escala atual e incorpora símbolos. A aparência em programas externos pode variar. O espelho oficial também guarda metadados para recuperar os estilos no Atlanticador.

Limites mantidos: 200 alterações por efeito e 2000 posições por geometria, incluindo furos. Curvas são amostradas ao publicar. Confira ligações e transformações em grandes extensões antes de encaminhar.

Nenhum código C++/Qt do Mapper foi incorporado.
