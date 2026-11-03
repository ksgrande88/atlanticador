# Propostas dos partidos — 31 OUT 2026

Editar permite criar propostas sem modificar a situação oficial. A origem é extraída do cadastro autenticado: partido e comando (TO, FTC, Ciber, Op Esp ou CLTO). Estruturas desconhecidas e contas de consulta não recebem autoridade de edição. Não há promoção de contas nem alteração de credenciais.

## Preparação e aprovação do partido

O rascunho é compartilhado pela seção de origem e pela chefia do mesmo comando. O autor seleciona por checkbox pelo menos uma célula DIREx destinatária. ChEM/Cmt pode revisar essa seleção antes do envio à DIREx.

TO e FTC exigem duas aprovações distintas: Ch Seção e ChEM **ou** Cmt. A criação enviada pelo Ch Seção já contém seu primeiro check. Na ausência da chefia, ChEM/Cmt pode dar o primeiro check, mas outra pessoa da direção deve concluir. Ciber, Op Esp e CLTO exigem apenas uma aprovação superior; ChEM/Cmt pode criar e enviar sua própria proposta.

Após iniciar o ciclo, o conteúdo não pode ser editado, devolvido ou cancelado. A chefia competente pode negar. Uma correção de conteúdo exige outra proposta. Alterações quantitativas, movimento e estados só podem atingir elementos do próprio partido. Uma nova calunga inimiga pode ser proposta para registrar contato confirmado; o servidor impõe Cfm e não permite usar esse caminho para alterar tropas inimigas existentes.

Cada comando vê suas propostas. Todos os integrantes do TO também veem as de FTC, Ciber, Op Esp e CLTO subordinados. O partido oposto não recebe as propostas ou suas decisões internas. FAC/FNC não são habilitadas por esta entrega.

## Atendimento pela DIREx

As células selecionadas veem a proposta enviada, com fonte azul ou vermelha conforme a origem. Elas selecionam blocos inteiros: Adição, Movimentação, Degradação (inclui recuperação quantitativa) e Estado. Não há edição dos valores propostos ou seleção de operações individuais dentro de um bloco.

Abrir uma proposta ou marcar checkboxes não reserva blocos. Confirmar o acolhimento cria atomicamente um efeito DIREx imutável na célula que o acolheu, com a indicação de origem preservada. O adjunto encaminha ao Ch Célula e à direção; o acolhimento pelo Ch Célula já contém seu primeiro check. O efeito só modifica o mapa na aprovação final, respeitando o GDH programado. Mão Divina mantém as autorizações já existentes e pode atuar no efeito DIREx derivado, nunca diretamente na proposta do partido.

Blocos restantes continuam disponíveis às outras células; uma proposta integralmente acolhida sai das demais filas, enquanto os efeitos derivados prosseguem. Uma transação com revisão impede acolhimento duplicado, inclusive quando duas células decidem simultaneamente. A rejeição de um bloco por uma célula não impede outra destinatária de acolhê-lo; a rejeição torna-se definitiva quando todas recusam, ou quando a direção decide. Se o efeito derivado for negado no fluxo DIREx, o bloco termina negado, sem devolução ao partido.

Se blocos de uma mesma proposta atuarem sobre a mesma tropa, as revisões são atualizadas apenas para considerar blocos irmãos já implementados. Uma mudança externa à proposta continua gerando conflito, sem aplicação parcial silenciosa.

## Acompanhamento

O registro original do partido acompanha: Aprovação interna → Enviada para DIREx → Aprovada parcial/total → Implementada parcial/total. O campo `terminal` distingue implementação parcial ainda em atendimento de encerramento parcial. Os destinos finais são Negado, Implementada parcial e Implementada total. Auditoria nominal e fundamentos são preservados.

## Validação e operação

Os dez cenários de `tests/test_party_proposals.py` cobrem hierarquia, alternativas de aprovação, pequenas forças, destinatários, segregação, imutabilidade, atendimento parcial, rejeição, simultaneidade e contato inimigo Cfm. `tests/party-proposals-browser-check.mjs` percorre o fluxo real da interface com contas e KMZ fictícios e gera capturas desktop/mobile. Nenhum teste usa os bancos operacionais.

Implantar frontend e backend juntos, com backup pelo procedimento `tools/deploy_structured.py --update-only`. Não é necessária migração de dados: propostas e efeitos derivados usam a tabela de efeitos existente. O mapa, as contas, os históricos e a configuração de acesso existentes são preservados.

## Perfil administrativo de teste por partido

Somente o administrador DIREx marcado no cadastro pode selecionar Azul/Vermelho para atuar como Ch Seção do TO daquele partido, visualizando também os subordinados. Pode criar, editar e enviar propostas próprias, com o primeiro check implícito de chefe. A aprovação superior continua exigindo outra pessoa. A sessão e o login originais são mantidos na auditoria; não são criadas contas, e o perfil de teste não recebe Mão Divina ou funções de direção. Ao retornar à aba DIREx, o painel volta às funções originais. O servidor verifica essa autorização tanto na leitura como na escrita; outras contas não podem escolher um partido diferente.

A seleção da aba não altera a afiliação dos símbolos para observadores DIREx/tutores: tropas vermelhas continuam representadas como losangos vermelhos. O próprio partido Vermelho vê suas tropas como retângulos azuis; contatos inimigos confirmados mantêm a afiliação hostil. A apresentação é aplicada em memória e na exportação, sem alterar os KMZ de origem.

As calungas vermelhas recebem tamanho de moldura normalizado pela mediana visual das calungas azuis, preservando o ajuste geral de tamanho. A normalização compensa margens do arquivo de ícone e escalas heterogêneas de origem, sem modificar os KMZ.

## Destinatários operacionais

A seleção segue os nove grupos do ATLANTICADOR: Mov Man, Fogos, Intlg, Op Esp, Targeting, Proteção, C2/GE/Ciber, Com Soc/Op Info/As Civ e Logística. C2 e GE e Ciber recebem conjuntamente C2/GE/Ciber; Informações e Inteligência recebem Intlg; Comunicação Social, Manobra Informacional e Ass Civ e DICA recebem Com Soc/Op Info/As Civ. Carta Situação, Célula Branca, Mensagem e Coordenação não são opções destinatárias. A direção conserva sua visibilidade superior. O acolhimento continua gerando o efeito na célula funcional de quem o assumiu, seguindo a cadeia de aprovação existente.

Nomes antigos reconhecidos de destinatários são apresentados no respectivo grupo, sem reescrever o banco durante consultas. A rejeição é contabilizada pelo grupo operacional, evitando que subcélulas sejam tratadas como destinatários separados.

## Adição e seleção no teste administrativo

O carregamento do catálogo e do motor tem limite de espera. Uma falha aparece dentro da box Adição com opção de nova tentativa; não permanece indefinidamente como Carregando. O partido da proposta vem da aba de teste, independentemente do carregamento do catálogo. A seleção no mapa informa quantas feições foram selecionadas e explica quando o objeto não está disponível ao partido. Não há ampliação de autorização para alterar inimigos ou referências DIREx.

## Desempenho do desenho e das ferramentas

A referência de tamanho usa uma amostra limitada a 12 ícones azuis, em vez de solicitar análise de todos os símbolos, inclusive em camadas ocultas. Pontos distantes da tela são descartados antes de decodificar e converter sua imagem. Reconstruções da cena preservam a identidade dos recursos de imagem imutáveis, mantendo o cache do renderizador durante a edição; metadados e estados continuam sendo cópias independentes.

O ensaio isolado `tests/symbol-startup-performance-browser-check.mjs`, com 400 símbolos azuis ocultos e 400 vermelhos fora da tela, registrou 1.200 carregamentos de imagem na versão anterior e 12 após a correção. É uma medição sintética do trabalho de imagens, não uma medição do tempo de login na rede operacional. A comparação opcional PERF_BASELINE exige salvar a versão anterior de renderer.mjs em output/admin-party-view/baseline-renderer.mjs.

### Abertura e atualização do editor

Rascunhos sem alterações geométricas não criam camadas de prévia nem obrigam a reconstruir o mapa. Revisões de texto, categorias e auditoria não invalidam a prévia. A lista de tropas é renovada quando muda a revisão oficial do mapa ou o contexto de partido, em vez de ser baixada novamente a cada revisão de um rascunho. As respostas GET de efeitos e elementos recebem gzip quando negociado pelo navegador. A árvore de camadas indexa os filhos por pai durante o desenho e deixa de percorrer descendentes de cada feição individual.

Em ensaio local com 8.675 feições, criar efeito caiu de aproximadamente 535 para 124 ms. A abertura inicial permaneceu próxima de 3,5 s no ensaio local; esse resultado não reproduz os 13 s relatados no acesso remoto e não comprova a resolução do tempo total de abertura. `REALISTIC_KMZ=caminho node tests/realistic-perf-probe.mjs` executa o diagnóstico sobre cópias isoladas, sem credenciais ou bancos reais.

## Correções após testes de operação — 31 OUT

Calungas, linhas, polígonos e setas têm prévia durante o posicionamento/desenho, que permanece ao concluir o desenho. Adicionar ao efeito apenas registra os dados; a prévia temporária é substituída por uma única representação registrada. Sair do efeito, trocar de partido ou cancelar limpa as prévias temporárias. Os botões manuais de prévia foram retirados.

A seleção não troca a aba, não modifica visibilidade de camadas nem desloca o mapa. Operações sobre tropas usam somente a representação oficial com estado visual temporário, sem clonar a tropa em outra camada; isso elimina marcações de degradação sobrepostas e mantém estados já existentes, sem criar Cfm ao mover. Coordenadas de destino são exibidas com seis casas, mantendo a posição completa internamente. Polígono recebe o nome sugerido Novo polígono.

Degradação e recuperação admitem incrementos de 0,1 ponto percentual até 100,0, com arredondamento a uma casa. Valores não finitos, booleanos e precisão superior a uma casa são recusados. A geração KMZ conserva o valor numérico exato e usa a imagem de capacidade inteira mais próxima para os antigos overlays raster; o navegador mostra o percentual com uma casa decimal.

Qualquer autor pode cancelar seu efeito ainda não aplicado ou agendado pela raiz da lista, preservando a auditoria. Cancelar uma proposta em atendimento encerra seus derivados ainda pendentes; efeitos já aplicados/agendados continuam sujeitos à decisão da direção, sem reversão silenciosa do mapa.

A consulta somente leitura à base do Raspberry identificou representações da 31ª Bda Inf L (Amv) na camada operacional Vermelho, em medidas de manobra e na documentação DIREx/VERMELHO. Não houve exclusão de feições legítimas. A referência documental recebe afiliação hostil na visão DIREx, e camadas ocultas continuam ocultas durante seleção.


## Menu e consulta — 3 NOV 2026

Todos os perfis veem Importar, Exportar, Editar, Confronto, Tutorial e Sobre. Botões sem permissão permanecem visíveis e desabilitados. Partidos com atribuição reconhecida usam Editar para propostas; contas leitoras ou estruturas desconhecidas não criam propostas. Importar e Confronto ficam desabilitados para os partidos. O servidor mantém a segregação de fontes e os bloqueios de escrita, independentemente dos botões. Propostas só chegam às células destinatárias depois da aprovação interna; seu acolhimento continua sujeito ao fluxo oficial DIREx.

Carta Situação consulta a tela existente de Confronto e seu histórico, sem criar, editar, simular, responder pareceres ou decidir. Não recebe Mão Divina. A hierarquia dos partidos permanece: TO/FTC com duas aprovações distintas (chefia e ChEM/Cmt), Ciber/Op Esp/CLTO com uma aprovação superior.
