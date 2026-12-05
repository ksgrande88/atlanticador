# Atlanticador 3.0 — distribuição

A entrega ZIP final contém somente o Atlanticador, sem acervo AZUVER, e inicia com `serve.py --scenario`. A abertura apresenta o cadastro inicial ou o login sobre o mapa centrado em Brasília. O exercício permanente fica em `scenario-data` e não acompanha o ZIP. O iniciador Windows abre esse modo automaticamente.

O suporte a dois ambientes e ao legado higienizado permanece no código do repositório para a instalação histórica, mas **não integra o ZIP**: não são incluídos o banco do legado, seu manifesto, seus ícones de acervo ou a tela de escolha dos dois cartões. A documentação abaixo sobre `--distribution` descreve esse modo separado, não o procedimento de instalação do pacote entregue.

## Abertura e identidade

- Atlanticador usa seu brasão próprio, sem referências à AZUVER no cabeçalho dos novos exercícios. O histórico permanece no Sobre.
- AZUVER 2026 — Legado mantém o brasão e a identidade do exercício original.
- O login e o cadastro inicial aparecem sobre a interface vazia, escurecida, com Brasília ao centro. Nenhuma API de feições é consultada antes da autenticação.
- O administrador é criado uma única vez. Importar operadores abre automaticamente somente após esse cadastro; a navegação subsequente é normal.

## Separação dos ambientes

`--distribution` usa dados permanentes em `distribution-data/scenario` e exige um legado higienizado. A seleção dos cartões usa cookies HttpOnly e SameSite=Strict; operações de abertura verificam a origem. O acesso às funções do experimento requer um identificador aleatório de sessão, mantido pelo servidor.

Cada experimento recebe uma cópia física independente do legado, sem hardlinks, e uma identidade exclusiva para os caches e rascunhos do navegador. A sessão dura oito horas. F5 e alternância entre ambientes a preservam. Encerramento, expiração e reinício do servidor a invalidam. Não se cria automaticamente uma sessão substituta ao consultar um identificador inválido ou expirado.

O visitante tem poderes completos na sua cópia, inclusive criação, edição, aprovação livre e Mão Divina. Essas adaptações ficam em `ExperimentSituation` e no tratamento explícito do experimento na interface. As regras de autenticação e aprovação de `Situation` continuam sendo usadas no exercício permanente.

Nos novos exercícios, a autoridade administrativa é vinculada ao responsável pelo cadastro inicial, registrado nos metadados existentes. Nomes de usuários históricos da AZUVER não concedem privilégios. A troca de ambiente em uma aba também invalida consultas antigas de outra aba, evitando misturar os dados dos dois ambientes.

Há um limite padrão de oito experimentos simultâneos por processo para conter o consumo de disco. A TI pode ajustá-lo com `--legacy-limit`, conforme a capacidade do servidor; uma sessão nunca reutiliza a cópia de outro visitante. Os dados temporários ficam separados do diretório permanente.

## Conteúdo distribuível

O exportador lê uma cópia SQLite consistente, reconstrói apenas as tabelas permitidas de mapa, efeitos, propostas, confrontos e histórico e higieniza as referências pessoais. Contas, papéis nominais, sessões, bloqueios, registros de acesso, relatórios de credenciais e backups não são exportados. A fila de publicação externa fica vazia.

O manifesto verifica todos os arquivos do legado e rejeita arquivos adicionais, caminhos externos, links simbólicos e tabelas privadas ou desconhecidas. O banco pode ser comprimido para transporte e é descomprimido somente em cópias temporárias. A inicialização não aceita uma pasta operacional no lugar desse acervo.

`tools/build_distribution.py` prepara o ZIP a partir do código atual e do legado já validado. A documentação pública da distribuição substitui o README de desenvolvimento dentro do ZIP. O ZIP não inclui a pasta permanente do exercício, ambientes virtuais, relatórios de teste nem dados operacionais originais.

## Validação

Conferências dirigidas cobrem exportação sem credenciais, criação e poderes do visitante, separação entre visitantes e entre ambientes, F5, retorno pelos cartões, descarte e expiração, integridade do original, primeiro administrador e instalação em uma pasta limpa. O conjunto principal de dez testes é executado ao concluir a implementação funcional. Os resultados finais ficam no relatório de preparação local.

## Ajustes finais de uso

O relógio configurável é automático: corrido pela hora real multiplicada pela velocidade ou expediente com início, término e dias da semana, encerrando cada dia e retomando no próximo. O administrador define a referência entre calendário real, data do jogo e dia D. Não é necessário iniciar ou pausar manualmente e esse relógio não altera o agendamento real dos efeitos.

O novo exercício não cria uma camada vazia de normas de comando. Camadas privadas são criadas pelo operador; padrões antigos vazios são limpos preservando conteúdo existente. A cópia de coordenadas oferece ponto ou quatro cantos de área em Geo decimal com sinal ou UTM com fuso e hemisfério. O zoom tem passos intermediários de meio nível. As boxes de relógio e Sobre foram conferidas sem rolagem, e os botões de Efeitos e Confronto receberam alinhamento em colunas.

O README da distribuição descreve estrutura de pastas, GitHub privado e clone autorizado, preparação do exercício, perfis e aprovação, cadastro de operadores, importação de mapas e preservação dos dados.
