# Fluxo de Confrontos — atualização de 3 NOV 2026

O fluxo vigente exige identificação das tropas e os seis cálculos/pareceres, admitindo os bypasses autorizados com justificativa. Esses pré-requisitos liberam a simulação.

A janela usa **Simular novamente | Salvar simulação atual | Aceitar simulação**. Salvar guarda a rodada, parâmetros e ajustes no servidor, mantém o popup aberto e confirma no canto direito, sem aceitar. Reabrir recupera a experiência salva. Voltar para confronto, X e Esc descartam alterações posteriores ao último salvamento. Aceitar salva, registra aceitação e abre o reposicionamento opcional. Não há Conferir resultados nem checks individuais de posição. As duas aprovações por pessoas competentes distintas continuam obrigatórias. Os quatro botões ficam na mesma linha; Aceitar simulação tem destaque dourado e indica processamento. Clonar rascunho fica na barra, ao lado de Atualizar lista. Administração, adjuntos/chefia de Movimento e Manobra e Ch/SCh DIREx podem cancelar confrontos antes da efetivação, inclusive em aprovação da célula ou decisão da DIREx; essa permissão não concede edição à direção.

Cfm automático acompanha somente degradação positiva proposta neste confronto; zerar a perda remove apenas esse Cfm automático. O Cfm oficial anterior permanece. As operações são preparadas na ordem movimento, degradação, restauração, recuperação, estados, confirmação e destruição. A regra também vale para confrontos antigos ao validar. Não libera movimento de quem já estava bloqueado nem alteração de quem já estava destruído.

Observações são sempre opcionais no fluxo normal. Bypass, devolução, negação, Mão Divina e anulação conservam justificativas específicas. Confronto sem mudança real não pode avançar; recebe aviso e continua disponível para ajuste. Movimentos ao mesmo ponto e estados já presentes não simulam uma mudança.

Confrontos e Efeitos não compartilham filas, listas nem reconhecimento de pendências. A situação oficial é comum: revisões desatualizadas continuam impedindo sobrescrita. Atualizar tropas compara a base, conserva os pareceres antigos no histórico e devolve o confronto à preparação quando há mudanças.

Clonar cria um novo rascunho com tropas vigentes, identificação e cálculos copiados, sem reaplicar perdas nem copiar aceitação ou aprovações. Mudanças na base são avisadas e exigem reconfirmação dos cálculos. O original permanece intacto.

Clicar em um confronto enquadra as tropas e destaca o conjunto com caixas tracejadas piscantes. A seleção acompanha o trabalho e é limpa ao fechar ou trocar de confronto. Movimento reduzido usa destaque estático. Erros usam uma caixa comum à direita, acima da escala, visível sobre diálogos, por cinco segundos. Cada novo erro substitui o anterior.

Os registros históricos abaixo descrevem versões anteriores e não substituem este fluxo.

---

# Confronto — versão 2.0

Confrontos agrupam alterações arbitradas pelas pessoas. A versão 2.0 oferece
seleção de tropas, conferência de identificação, pareceres das células,
resultados manuais, reposicionamento e aprovação. Não calcula resolução militar
nem recomenda deslocamentos ou estados a partir das características das forças.

## Preparação

A situação oficial precisa estar estabelecida. Na aba Confronto, Movimento e
Manobra cria um registro com numeração por dia do jogo. Não há iniciativa
predefinida. Selecione os dois partidos, preencha a descrição e confira escalão,
natureza e tipo. As sugestões extraídas do nome são apenas preenchimento textual;
em caso de divergência com a fonte, o árbitro corrige os campos e confirma.

A numeração não reutiliza registros cancelados. Cada registro representa uma
execução independente; o sistema não impede vários confrontos no mesmo dia.

## Pareceres

Fogos, Logística, C2/GE/Ciber, Proteção e Operações Psicológicas têm campos de
parecer separados. Integrantes dessas células consultam os registros abertos e
respondem somente por sua área. Movimento e Manobra pode registrar bypass com
parecer e justificativa obrigatórios. Identidade, horário e revisão são gravados
pelo servidor. Alterar o contexto ou a seleção invalida os pareceres anteriores;
eles continuam no histórico de auditoria.

A atribuição funcional de Operações Psicológicas deve estar cadastrada como
`operações psicológicas` ou `op psico`. O sistema não presume que outra célula
seja equivalente. A direção pode usar a administração de funções existente.

## Resultados e posições

Os árbitros registram degradação ou recuperação em pontos percentuais, com uma
casa decimal, e escolhem explicitamente eventuais alterações de estado. A
capacidade exibida resulta apenas da aplicação aritmética dos valores digitados;
ela não determina automaticamente Ntz, Blq ou movimento.

Os estados existentes permanecem sujeitos às regras de Editar Efeito. A tela
não remove automaticamente marcações nem altera essas regras globais.

Reposicionar tropas permite selecionar cada tropa, indicar destino no mapa ou
manter posição e conferir individualmente. O resumo das alterações fica visível.
Após salvar posições e valores, use Conferir resultados. Uma edição posterior
exige nova revisão. O mapa oficial só muda após a decisão final.

## Aprovação

Adjuntos enviam para a chefia de Movimento e Manobra. A chefia pode encaminhar
com sua aprovação inicial. A decisão final cabe ao SCh/Ch DIREx, por pessoa
distinta. Sem chefia disponível, o SCh pode dar a primeira aprovação e outra
pessoa da direção conclui. A direção pode devolver ou negar, com fundamento.

A decisão final valida novamente a revisão de todas as tropas e aplica um único
efeito vinculado, reutilizando `effect_validate` e `effect_apply`. O registro passa
a integrar a lista de efeitos; suas decisões permanecem na aba Confronto para
preservar a consistência entre os dois registros. Repetir a aprovação não aplica
novamente os valores.

Efeitos pendentes com tropas em comum precisam ser conferidos e a decisão
fundamentada. Conflitos de revisão impedem a aplicação do bloco inteiro.

As contas já autorizadas para Mão Divina conservam esse poder na aba Confronto,
incluindo criação e preparação para o administrador sem mudar sua célula de
origem. Efetivação imediata e anulação exigem fundamento. A intervenção não
ignora dados inválidos, revisões desatualizadas ou dependências posteriores.

## Integração e operação

Esta entrega parte de `6d7cf8d`, que contém o ciclo parcial das camadas e a
importação administrativa, e inclui a degradação decimal já presente na base.
Não adiciona dependências de execução.

A nova tabela SQLite é criada de forma aditiva na inicialização, sem substituir
cadastros ou a situação oficial. Testes usam dados temporários fictícios.
Publicar no GitHub não equivale a atualizar o Raspberry. Para atualizar, use o
procedimento existente `tools/deploy_structured.py --update-only`, com os hashes
completos da base confirmada e da entrega, backup e verificação do serviço.

## Fora desta entrega

- Aplicação automática à situação oficial de qualquer valor, sorteio ou indicação de movimento dos modelos.
- Gravação dos parâmetros, da semente e da memória de cálculo da popup.
- Reposição automática de pessoal ou material.
- Leitura dos documentos privados como arquivos de execução do produto.

## Ajustes de interface e modelos de simulação

A caixa de Confronto tem 1,5 vez a largura de Efeitos, limitada ao espaço da
tela. Sua abertura interrompe a edição e recolhe Camadas ao ícone expansível.
A lista fixa conserva seleção e marcas nominais das duas aprovações. Campos
seguem o tema escuro; iniciativa usa dois seletores exclusivos, sem padrão.
O deflagrador é interno, sem campo na tela. A seleção de tropas usa diretamente
os mesmos cliques, modificadores e retângulo de seleção das ferramentas de Efeitos,
sem separar a coleta por partido. A iniciativa determina a ordem de apresentação.

Simular Confronto abre uma popup com cinco modelos aplicados às mesmas tropas e aos
mesmos parâmetros: DAMEPLAN puro, DAMEPLAN — base doutrinária, CombaTer, SBE
adaptado e ATLANTICADOR. Cada coluna segue somente a regra do seu modelo (ver
CONFRONTO-MODELOS.md). Os parâmetros ficam no painel da própria popup, com valores
propostos e editáveis: coeficientes do catálogo Nossas Forças pelo escalão, natureza
e tipo conferidos, apoio de fogo sugerido pela natureza da brigada, posição defensiva,
visibilidade, terreno, GE/Ciber e nove fatores multiplicadores (neutros por padrão).
Tropa sem coeficiente no catálogo exige valor manual, e sem ele as colunas ficam em
branco com a razão indicada. A memória de cálculo mostra, por modelo, os valores
usados. O cabeçalho do SBE tem ligação para o site de referência.

Marcar o cabeçalho de uma coluna copia seus valores, arredondados a uma casa decimal,
para a degradação arbitrada, que continua editável. Uma edição manual deixa a marca
parcial. A coluna Indicação de movimento (Avanço, Barramento, Retraimento ou
Manutenção, com Ntz sugerido) é só texto e acompanha as edições; para o DAMEPLAN puro
aparece "Não previsto". O resumo acompanha as edições; Simular novamente renova os
sorteios sem substituir silenciosamente a coluna final, e alterar um parâmetro
desmarca a coluna escolhida. Cancelar descarta as alterações locais da popup.
Conferir resultados e Reposicionar tropas conservam as etapas de revisão e aprovação
existentes. Nenhum resultado é aplicado automaticamente à situação oficial.

Mão Divina conserva a área de exceção dos Efeitos: dois botões largos, dourado
para efeito imediato e vermelho para anulação, desabilitados quando inaplicáveis.

## Validação da entrega

- Dez testes principais do repositório aprovados.
- Suíte Python: 194 testes, com 3 pulados, sem falhas.
- Suíte JavaScript: 81 testes aprovados.
- Novo roteiro de navegador: preparação, confirmação de identificação, bypass,
  valores decimais, destino por clique, revisão, chefia e direção, efeito único,
  isolamento dos partidos e revisão concorrente aprovados.
- Oito fluxos de camadas/importação e 16 verificações dos efeitos existentes
  aprovados no navegador, sem erros JavaScript.
- Capturas desktop/celular conferidas, com tabela rolável e rodapé desobstruído.

Essas verificações usam dados fictícios descartáveis. Não efetivam confrontos
ou efeitos de teste na situação operacional.


### Refinamentos do preenchimento

O botão Confronto faz parte do cabeçalho desde a carga inicial; a sessão informa
sua permissão sem esperar a leitura dos elementos do mapa. Ao criar um registro,
o nome fica em edição na própria lista, com foco automático. Um duplo clique
permite renomear depois. Não se repetem nome e revisão no formulário.

A conferência de identificação fica após as listas de tropas e abre no próprio
painel. Cada célula registra um número para Azul e outro para Vermelho. Os
campos têm ajuste numérico e não recebem escala ou valor doutrinário padrão.
Esses números são anotações auditáveis e não alteram os perfis fictícios.
Pareceres de texto anteriores permanecem preservados.

Na tela de reposicionamento, selecionar uma tropa ativa o mesmo destaque
piscante e tracejado de Editar Efeito. Escolher destino no mapa move a prévia
do calunga e mostra o trajeto; o mapa oficial permanece inalterado até a decisão
final. Conferido aparece junto dos controles de destino e permanência.

O fundamento é opcional na aprovação normal, obrigatório para devolver, negar,
intervir com Mão Divina ou reconhecer conflito com efeitos pendentes.


### Consulta de Carta Situação — 3 NOV 2026

Carta Situação pode abrir a lista e consultar confrontos. Sua permissão é somente `view`; `manage`, `chief`, `final`, `divine` e `respond` permanecem indisponíveis. A simulação fica desabilitada nessa consulta. O botão superior fica visível para todos, habilitado apenas quando autorizado; a API recusa consultas dos partidos e qualquer escrita sem função competente.

A lista mostra um check âmbar enquanto aguarda aprovação da célula, um check verde após a primeira aprovação e dois verdes quando efetivado. O check âmbar indica pendência, sem registrar uma aprovação inexistente.

Durante aprovação da célula ou decisão da DIREx, o cancelamento fica restrito à administração, chefia de Movimento e Manobra e direção. Adjuntos mantêm cancelamento apenas na preparação. Confrontos efetivados continuam exclusivos da anulação pela Mão Divina.
