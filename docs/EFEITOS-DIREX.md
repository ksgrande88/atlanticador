# Efeitos arbitrados pela DIREx — 28 OUT 2026

Esta entrega implementa o desenho e o fluxo definidos pelo usuário. Os partidos continuam somente em consulta; suas propostas próprias ficam para depois. Nada desta etapa implica implantação no RPi ou publicação no GitHub.

## Interface

Editar abre Efeitos imediatamente à direita de Camadas. Para adjuntos e chefes de célula, largura e altura acompanham Camadas. A lista começa com Adicionar efeito e Cancelar. Adicionar cria um rascunho compartilhado pela célula e coloca o cursor no nome. Cancelar, no topo, retira da lista um efeito negado da própria célula; o registro e a auditoria permanecem.

Adição, Movimentação, Degradação e Estado admitem seleção múltipla. Cada seleção abre uma box ao lado. A interface preserva os campos das outras ferramentas ao acrescentar uma alteração. Em telas menores, a área de boxes permite navegação horizontal. Durante o desenho ou escolha no mapa, as boxes são temporariamente ocultadas; Concluir ou Cancelar desenho as restaura.

A direção (SCh e Ch DIREx) usa a mesma largura de box dos demais perfis e recebe mais altura na lista interna de efeitos, sem ferramentas de criação. A largura da janela não é duplicada. Chefes de célula e direção dispõem de Negar, Devolver e Aprovar quando competentes. Um check verde identifica cada aprovação, com a pessoa no detalhe. Negado recebe X vermelho. Devolver retorna o efeito à célula e invalida as aprovações para permitir correção e nova decisão. Qualquer adjunto ou chefe da mesma célula pode corrigir um rascunho/devolvido; atualizações concorrentes exigem recarregar a versão vigente.

## Duas aprovações

| Proposta | Primeiro check | Palavra final |
|---|---|---|
| Adjunto | Chefe da própria célula | Ch ou SCh DIREx |
| Adjunto, com impedimento da chefia da célula | SCh DIREx | Ch DIREx |
| Chefe da célula | O envio da proposta já registra sua aprovação | Ch ou SCh DIREx |

Cada pessoa concede no máximo um check. O segundo precisa pertencer ao Ch ou SCh DIREx. A direção não recebe ferramentas de proposta nesta interface. Uma chefia de outra célula não edita nem aprova o efeito. Tutores e leitores não propõem ou decidem. Habilitar uma conta ou atribuir genericamente role=chefe/comandante não concede autoridade: a função decisória vigente no banco e o partido da sessão são revalidados no servidor.

O segundo check toma efeito automaticamente, sem botão adicional de efetivação. O campo opcional Tomar efeito a partir de (GDH) usa horário real de Brasília (-03:00), seguindo a convenção vigente do controle oficial. Em branco ou no passado: eficácia ao segundo check. No futuro: estado Agendado, com os dois checks, até o horário. O servidor verifica a fila a cada segundo e retoma agendamentos persistidos após reinício. Nunca usa o relógio acelerado do jogo para isso.

O GDH não dispensa aprovação. Antes de aplicar, o servidor revalida condições e revisões dos alvos e meios. Se a situação ou os efeitos relacionados mudarem, um agendamento fica em Conflito, sem aplicação parcial, e precisa voltar à célula para revisão. A decisão sobre efeitos pendentes relacionados exige conferência explícita e fundamento. Duas aprovações finais simultâneas não aplicam duas vezes a alteração.

Negar encerra o efeito, preservando o histórico. Antes da palavra final, a chefia competente pode negar ou devolver mesmo após seu primeiro check. Depois de duas aprovações, uma devolução ou negativa de agendamento/conflito cabe à direção.

## Conteúdo das ferramentas

- Adição: calunga composta por conjunto, natureza, escalão, número/designação, transversal, modificadores 1/2, PC/força-tarefa e subordinação numérica opcional. Não solicita nome livre: a composição gera o nome, como `33º BIMec` e `2ª Bda L`; o servidor o recalcula. Prévia sempre visível, com designação inferior esquerda e subordinação em negrito à direita. Motor local derivado do portal do Exército e catálogo de 497 ícones centrais, incluindo RH gráfico; ver `frontend/vendor/calunga/README.md`. Opções não certificam todas as combinações doutrinárias. Dois cliques indicam posição real e gráfica. Linhas, polígonos, setas e camadas mantêm seus controles.
- Movimentação: seleção múltipla por busca ou clique, destino no mapa ou GEO/UTM. Um conjunto é transladado preservando posições relativas. Em calungas adicionadas, a posição gráfica acompanha a real preservando o deslocamento entre ambas.
- Degradação: percentual adicional, com atual, adicional e resultante exibidos. É acumulada e limitada a 100%; 100% não equivale automaticamente a destruído.
- Estado: neutralizado, bloqueado/barrado, destruído ou operacional/recuperado. Bloqueado impede movimentação; neutralizado impede movimentação e emprego; destruído exige recuperação antes de nova alteração. Recuperação informa degradação residual de 0 a 99 e não apaga o histórico.

Uma mesma feição admite movimentação, degradação e estado no mesmo efeito. Há uma alteração de cada categoria por feição, evitando duplicações acidentais. Todas entram em uma transação. Acrescentar ao efeito e salvar o rascunho não muda a situação oficial.

Os dados gerais incluem evento deflagrador, GDH do registro, descrição sumária interna, resumo público opcional, meios empregados e GDH opcional de eficácia. O rol de deflagradores começa com os exemplos existentes e conserva as opções cadastradas; reaproveita nomes já existentes em vez de criar cópias idênticas.

## Árvore e arquivos

Cada rascunho cria uma camada identificada pelo efeito, dentro de seu deflagrador, na árvore DIREx. Pré-visualizar no mapa habilita as cópias propostas, identificadas como rascunho/agendamento, para análise; as feições oficiais e o banco permanecem inalterados. As camadas de prévia começam ocultas e podem ser controladas na árvore. Ao efetivar, as cópias de trabalho dão lugar aos dados oficiais. Os rascunhos de outra célula não são expostos aos demais adjuntos/chefes. A direção tem visão de acompanhamento.

Quando entra em vigor, o efeito gera a estrutura Efeitos DIREx → Evento deflagrador → Efeito nos snapshots. Novas feições são incorporadas à fonte de destino; a DIREx mantém a camada do efeito e referências das alterações. Referências não são desenhadas por padrão para evitar sobreposição desnecessária das posições de origem. O espelho continua preservando os arquivos dos partidos e seus recursos. Fontes e manifestos seguem a segregação implementada.

Partidos recebem somente efeitos próprios já efetivados e o resumo público; não recebem rascunhos, agendamentos, aprovações, célula ou tramitação nominal. As camadas futuras são visíveis apenas no espaço de trabalho autorizado da DIREx. O upload automático do espelho no Drive continua pendente e não é alegado como concluído.

## Persistência e teste

O novo fluxo usa effect_records no mesmo SQLite privado. As tabelas e os históricos anteriores permanecem preservados. As leituras históricas antigas continuam; a API de escrita antiga retorna 410 para impedir um segundo fluxo decisório concorrente. As rotas atuais são GET/POST /api/control/effects e POST /api/control/effects/ID/revise ou decision, com autenticação, origem e CSRF.

O fechamento manual continua obrigatório para enviar alterações oficiais. É possível preparar rascunhos e adições antes dele. Não realizar fechamento da base real para repetir os testes: os ensaios usam fontes e contas fictícias em diretórios separados.

Verificações: 60 testes Python, 67 testes de lógica JavaScript, 24 fluxos do visualizador, seis cenários de isolamento de partidos, teste do cadastro e 14 cenários de efeitos em navegador. Incluem desenho real, caminhos de aprovação, retorno compartilhado, negativa/retirada, combinação de alterações, agendamento automático, persistência, conflitos e concorrência. Layout conferido em desktop e celular. O tempo de geração com os KMZ completos no RPi permanece sem medição nesta entrega.


Nome inicial: `Efeito N - Célula` (por exemplo, `Efeito 1 - Fogos` e `Efeito 7 - Mov Man`). A numeração é por célula, contando todos os efeitos criados, inclusive renomeados, negados e retirados da lista. É atribuída pelo servidor na criação. Renomear efeito fica na barra superior e edita o nome na própria lista enquanto o rascunho ou efeito devolvido é editável; o campo inferior redundante foi removido. Nomes anteriores permanecem preservados.


## Calungas — implementação de 29 OUT 2026

O número/designação identifica a unidade; a natureza, o escalão e os modificadores formam o nome. Exemplos: batalhão de infantaria + mecanizado + 33 = **33º BIMec**; brigada de infantaria + leve + 2 = **2ª Bda L**. A subordinação não integra o nome. Para tipos sem abreviatura específica usa-se o nome do catálogo. As abreviaturas próprias ainda podem precisar de ajustes de nomenclatura para casos particulares.

As opções e o motor são locais e carregados apenas ao abrir Adição. O servidor permanece em Python padrão, sem Node, navegador ou biblioteca gráfica no RPi. Armazena composição, SIDC e SVG passivo validado; recusa scripts, URLs e elementos ativos. O KMZ incorpora os SVG e as molduras amiga/inimiga nativas, preservando os textos. Calungas anteriores continuam compatíveis. Não houve alteração dos KMZ dos partidos, aplicação de efeitos de teste na base real ou atualização do RPi.

Validação: 497 ícones centrais e variantes de modificadores e nomes, conferência visual de RH/leve/selva/mecanizada, importação/exportação KMZ com texto e moldura nativa, além do fluxo de efeitos e testes de regressão. Não é certificação de todas as combinações possíveis.


Boxes recolhíveis (29 OUT): barra antiga retirada; cada box tem ícone, recolher e X. Editar abre Camadas e Efeitos. Marcar uma ferramenta recolhe Camadas e as outras ferramentas; o usuário pode abrir outras manualmente. Recolher ou fechar preserva os campos durante a sessão da página. Cancelar no rodapé descarta apenas o preenchimento ainda não incluído, mantendo as alterações já incluídas no efeito. Recarregar conserva apenas os dados salvos. Conferência limitada a esta navegação e ao layout; regressão completa antes do commit final.


Selecao e movimento em edicao: o catalogo somente de leitura e os identificadores estaveis tambem ficam disponiveis antes do fechamento, sem modificar os arquivos-fonte ou a situacao oficial. A busca ignora acentos e aceita varios termos. Selecoes piscam em ciclo de 1 segundo, incluindo ao recolher a box; Cancelar encerra a selecao e a previa daquela ferramenta. O destino indicado e desenhado imediatamente na tela, com translacao preservando geometria e deslocamento grafico. A gravacao do movimento na situacao oficial continua dependente das aprovacoes.


## Conclusão das ferramentas, decisões e prévia do aprovador

Degradação e recuperação quantitativa funcionam nos campos laterais e nos campos sobre o mapa. Enter nos campos laterais inclui o saldo no efeito; no controle do mapa, Enter ou **Concluir degradação** inclui o saldo e encerra a seleção. OK permite incluir e continuar selecionando. Os dois conjuntos de campos ficam sincronizados; os valores são limpos somente depois da persistência. Entradas inválidas ou seleção vazia deixam a ferramenta aberta e mostram a orientação no próprio controle.

**Concluir estado** confirma o estado para os elementos selecionados. Os atalhos Ntz/Blq/Destr/Rcp/Cfm substituem o estado proposto anterior da mesma feição, sem empilhar estados incompatíveis. Concluir após usar um atalho não duplica sua operação. Alterações quantitativas continuam sendo incrementos sucessivos no efeito, conforme a regra do servidor; não confundir esse comportamento com múltiplos estados categóricos.

**Concluir movimentação** inclui a movimentação na lista de alterações. Indicar o destino por clique também grava a proposta de movimento; a entrada numérica pode ser incluída pelo botão próprio. Repetir a indicação substitui o movimento proposto da mesma feição. A posição oficial permanece intacta até a aprovação final.

As alterações da lista são persistidas em sequência, esperando gravações anteriores terminarem. Remover usa o item efetivamente selecionado e preserva a posição de rolagem do detalhe e as ferramentas abertas; a interface não volta ao início após cada remoção. Uma falha de gravação não é apresentada como alteração concluída.

Enviar e decidir exibem texto de processamento, botão ocupado e animação durante a requisição, bloqueando repetição da mesma decisão. A interface confirma **Envio processado** ou **Aprovação processada** somente após uma resposta válida; a primeira aprovação já dada pela pessoa fica identificada por **✓ Aprovado**. A largura da direção permanece a padrão; a lista interna, mais alta.

Ao selecionar um efeito em aprovação, agendado ou em conflito, o chefe da célula, SCh ou Ch DIREx vê automaticamente seus elementos com ciclo de **1 segundo**, contorno tracejado e apresentação das coordenadas, degradação e estado propostos. A vista considera origem e destino para enquadrar movimentações. Adições também são exibidas e destacadas para análise, sem entrar no catálogo oficial. Fechar Efeitos encerra o destaque e recolhe as adições reveladas automaticamente para revisão; efetivar encerra a prévia e mostra a situação oficial resultante. A seleção para análise é somente apresentação no navegador, sem publicação de coordenadas ou efeitos.

O indicador **D** usa caixa menor, proporção natural do texto e não recebe o estiramento horizontal aplicado às legendas compostas. As demais marcações de degradação/estado mantêm sua apresentação.

### Respostas de erro e validação desta etapa

Uma resposta HTML do servidor/proxy não é interpretada diretamente como JSON nem mostrada como erro técnico de parser. A mensagem informa o código HTTP e que não foi possível confirmar a operação, orientando conferir o efeito antes de tentar novamente. Não há repetição automática de POST, pois o servidor pode ter processado uma requisição cuja resposta foi perdida. Falhas de autorização/validação em JSON continuam exibindo a orientação recebida.

O erro remoto apresentado pelo usuário foi uma resposta HTML no lugar de JSON. A origem específica no RPi/proxy não foi comprovada: uma tentativa de leitura dos logs via SSH não autenticou. O tratamento e a recuperação do botão foram testados localmente com HTTP 502 simulado; isso não prova que a causa do erro remoto esteja resolvida. Confirmar envio e aprovação na instalação remota após a publicação/atualização autorizada.

Validação local concluída: **72 testes de lógica JavaScript**, **16 cenários do fluxo de efeitos**, os testes de seleção/movimentação ao vivo e **16 verificações específicas dos controles e aprovadores** em `tests/effect-controls-browser-check.mjs`. A suíte específica cobre campos e Enter, conclusão, validação, estado sem repetição, movimentos na lista, remoção com rolagem preservada, HTML 502 sem repetição automática, animação/resultado, largura de Ch/SCh, prévia com movimento/degradação/estado, proporção do D e adições para análise. Usa contas e fontes fictícias e confirma que os dados oficiais só mudam no momento previsto pelas aprovações. Os testes de animação esperam a estabilização do redesenho, sem depender de um elemento SVG que já tenha sido substituído.

As correções desta seção permanecem locais até novo pedido de commit. Neste projeto, o pedido de commit inclui push, conforme instrução do usuário; a implantação no RPi é etapa separada. Não foram aplicados efeitos de teste em dados reais.
