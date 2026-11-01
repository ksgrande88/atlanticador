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

- Motor automático de resolução e comparação doutrinária de modelos.
- Sorteios de perdas e sugestões automáticas de manobra.
- Reposição automática de pessoal ou material.
- Leitura dos documentos privados como arquivos de execução do produto.

## Ajustes de interface e perfis fictícios

A caixa de Confronto tem 1,5 vez a largura de Efeitos, limitada ao espaço da
tela. Sua abertura interrompe a edição e recolhe Camadas ao ícone expansível.
A lista fixa conserva seleção e marcas nominais das duas aprovações. Campos
seguem o tema escuro; iniciativa usa dois seletores exclusivos, sem padrão.
O deflagrador é interno, sem campo na tela. A seleção de tropas usa diretamente
os mesmos cliques, modificadores e retângulo de seleção das ferramentas de Efeitos,
sem separar a coleta por partido. A iniciativa determina a ordem de apresentação.

Simular Confronto abre uma popup com cinco perfis abstratos: Muito Fácil, Fácil,
Médio, Difícil e Muito Difícil, graduados do ponto de vista do atacante. Esses
perfis usam apenas o lado de cada peça e sorteios de pontos fictícios. Não usam
natureza, escalão, material, terreno, proporções de forças ou doutrina, e não
atribuem estados nem sugerem movimentos. Não substituem os modelos militares
estudados anteriormente.

Escolher um perfil copia os valores para a coluna final editável. Uma edição
manual deixa sua marca parcial. O resumo acompanha as edições; Simular novamente
renova as alternativas sem substituir silenciosamente a coluna final. Cancelar
descarta as alterações locais da popup. Conferir resultados e Reposicionar tropas
conservam as etapas de revisão e aprovação existentes. Nenhum sorteio é aplicado
automaticamente à situação oficial.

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
