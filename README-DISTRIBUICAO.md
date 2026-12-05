# Atlanticador 3.0

O Atlanticador é uma carta de situação para preparar e conduzir exercícios simulados. Reúne mapa, símbolos militares (calungas), camadas geográficas, desenhos de normas de comando, medições, propostas de alteração, aprovação de efeitos e confrontos. O Tutorial do aplicativo apresenta as ferramentas em imagens; este documento orienta a instalação, a preparação do exercício e a preservação do trabalho.

Extraia o pacote completo antes de iniciar. O Atlanticador funciona no navegador, servido pelo computador do administrador ou por um servidor da seção de informática. Precisa de Python 3.11 ou mais recente; os componentes do navegador já acompanham o pacote.

No Windows, abra **Iniciar-Atlanticador.cmd**. Nos demais sistemas, a IA ou a TI pode iniciar `python3 serve.py --distribution`. Abra o endereço informado na inicialização. Não é necessário instalar Node, bibliotecas Python ou cadastrar serviços de e-mail para usar o sistema.

## Obter pelo GitHub

Repositório oficial: [ksgrande88/atlanticador](https://github.com/ksgrande88/atlanticador).

O repositório permanece **privado**. Somente pessoas autorizadas pelo proprietário conseguem acessá-lo. O endereço não concede acesso por si só e não deve conter senha nem token. Quem recebe o ZIP completo pode usar o programa sem Git ou conta no GitHub.

Para a IA ou a TI preparar uma cópia pelo Git, com Git instalado e acesso autorizado:

```sh
git clone https://github.com/ksgrande88/atlanticador.git
cd atlanticador
```

Depois leia `README-DISTRIBUICAO.md` e `INSTRUCOES-PARA-IA.md`. No repositório, o README principal também reúne documentação de desenvolvimento e versões anteriores; para iniciar a versão distribuível, use **Iniciar-Atlanticador.cmd** no Windows ou `python3 serve.py --distribution`.

Para conferir a versão de uma cópia obtida pelo Git:

```sh
git log -1 --oneline
git status --short
```

Antes de atualizar uma instalação, preserve os dados e verifique se há alterações locais. Em uma cópia limpa, a IA ou a TI pode usar `git pull --ff-only`. Se houver mudanças locais ou divergência, examine-as primeiro; não use comandos de descarte para forçar uma atualização. Atualizar o código não atualiza automaticamente um servidor que esteja rodando nem transfere os dados privados entre máquinas.

## Estrutura das pastas e arquivos

A pasta extraída reúne o programa e o acervo de estudo. Os dados do exercício novo são criados ao utilizar o sistema e ficam separados dos arquivos distribuídos.

```text
Atlanticador-3.0/
├── Iniciar-Atlanticador.cmd       Abertura no Windows
├── iniciar_atlanticador.py        Iniciador do servidor e do navegador
├── serve.py                      Entrada do servidor
├── outros arquivos .py           Regras, autenticação, importação e persistência
├── frontend/
│   ├── inicio.html               Tela com os dois ambientes
│   ├── viewer.html               Estrutura da carta de situação
│   ├── src/                      Interface, estilos e ferramentas
│   ├── assets/                   Brasões, imagens, símbolos e tutorial
│   └── vendor/                   Componentes de terceiros e suas licenças
├── distribution/
│   └── legacy/                   Acervo AZUVER higienizado, sem contas originais
├── docs/                         Guias complementares incluídos no pacote
├── README.md                     Este guia de uso e instalação
├── INSTRUCOES-PARA-IA.md          Orientações para a IA de apoio
├── AGENTS.md                     Orientações para agentes de programação
├── VERSION                       Identificação da versão
├── LICENSE                       Licença do projeto
└── DISTRIBUTION-MANIFEST.json     Inventário de integridade do pacote
```

Ao criar o exercício, o servidor acrescenta `distribution-data/scenario/`, salvo se outra pasta tiver sido indicada em `--data-dir`. Ela guarda o banco `situation.sqlite3` e os demais arquivos privados de autenticação, controle e apoio criados pelo sistema. Não organize esses arquivos manualmente nem edite o SQLite para cadastrar operadores: use os recursos do aplicativo.

O legado contém seu próprio manifesto, o banco compactado e os recursos cartográficos necessários. Ao abrir um experimento, o servidor descompacta uma cópia em sua área temporária. Não extraia esse banco por cima do banco do exercício permanente.

Há três lugares de armazenamento que o operador precisa distinguir:

- **Servidor:** contas, atribuições, base oficial, efeitos, decisões e configuração do exercício.
- **Navegador:** desenhos privados e determinados rascunhos e preferências locais. Não acompanham automaticamente uma mudança de computador.
- **Downloads do operador:** CSVs, credenciais, rascunhos e exportações que ele decidiu salvar.

As pastas de desenvolvimento, relatórios de teste e dados de usuários não integram o ZIP distribuível. Se a instalação veio do repositório, podem existir outras pastas, como `tests/`, `tools/` e arquivos históricos; isso não altera a separação entre programa, dados privados e legado.

## Como o sistema funciona durante o exercício

O navegador apresenta a carta e envia ao servidor as operações autorizadas. O servidor autentica a conta, verifica partido e função, registra propostas e decisões e mantém a situação oficial. Esconder ou mostrar uma camada na tela é uma escolha de visualização; não muda a autoridade do usuário.

O fluxo básico é **preparar → conferir → encaminhar → revisar/aprovar → efetivar → consultar a situação oficial**. Uma ação pode permanecer apenas no navegador, tornar-se rascunho no servidor ou modificar a base após a aprovação. A mensagem e o estado exibidos pelo aplicativo indicam em qual etapa o trabalho está.

Por exemplo: desenhar uma linha em Editar cria trabalho privado; selecionar essa camada em Efeitos → Normas de comando gera uma cópia para o processo de decisão; somente a efetivação incorpora o resultado à situação oficial. Alterar depois a linha privada não altera silenciosamente a cópia já encaminhada.

## Escolha na abertura

**Atlanticador — Novo cenário** cria um exercício independente, inicialmente sem tropas, efeitos, propostas ou usuários herdados da AZUVER. Na primeira entrada, cadastre o administrador geral com login, senha e confirmação. O mapa abre centrado em Brasília. Somente após esse primeiro cadastro, a box Importar abre diretamente em Importar operadores. Nos acessos seguintes aparece o login normal.

O cenário novo permanece salvo neste servidor, em `distribution-data/scenario`. Importe operadores, unidades e áreas usando os modelos e recursos da box Importar. Conclua a preparação da base oficial para liberar o ingresso dos partidos. Mantenha as permissões e aprovações do exercício; os poderes livres do legado não se aplicam a esse ambiente.

**AZUVER 2026 — Legado** abre sem senha, com um visitante de poderes completos, inclusive aprovações e Mão Divina. O acervo de estudo não contém os cadastros nem as credenciais originais. Cada sessão recebe uma cópia independente: alterações de um visitante não aparecem para os outros.

Atualizar com F5, voltar à abertura ou alternar entre os cartões mantém o experimento. **Encerrar experimento** descarta sua cópia. A sessão expira após oito horas; encerrar ou reiniciar o servidor também encerra os experimentos. Uma nova sessão começa novamente do original. A exportação permite guardar um resultado antes de sair.

## Computador do administrador ou servidor da TI

No computador do administrador, crie o primeiro usuário pelo endereço local informado. Para um exercício com vários operadores, o computador precisa permanecer ligado e acessível durante a atividade.

Em uma instalação da TI, faça esse primeiro cadastro no próprio servidor antes de habilitar o acesso pela rede. Depois a TI configura endereço, HTTPS e inicialização do serviço, conforme sua estrutura. O Atlanticador admite esse uso sem depender do Raspberry da AZUVER. As regras de primeira configuração e a opção `--secure-cookie` estão em `serve.py`; não remova essas proteções para contornar uma configuração de rede.

O administrador deve providenciar cópias consistentes de `distribution-data/scenario`, com o serviço parado ou usando backup SQLite. Essa pasta guarda os dados privados do novo exercício: não a inclua em pacotes de distribuição. Experimentos do legado são temporários e não entram nesse backup.

## Para pedir ajuda a uma IA

Forneça a pasta extraída e peça que leia **INSTRUCOES-PARA-IA.md** antes de configurar o ambiente. Informe se o uso será local ou com apoio da TI. A IA deve explicar as escolhas em linguagem simples, preservar os dados existentes e verificar o resultado no navegador.

Sem internet, os mapas-base externos podem não aparecer. As ferramentas e os arquivos locais continuam disponíveis. As atribuições e licenças dos componentes acompanham o pacote.

## Entenda a instalação

A máquina que inicia o programa é o servidor. O administrador e os demais operadores usam o navegador para acessá-la. Extraia o ZIP inteiro para uma pasta própria: não execute de dentro do compactador nem separe `serve.py` das pastas que o acompanham.

No Windows, o iniciador tenta abrir o navegador automaticamente. Mantenha sua janela aberta durante o uso; Ctrl+C encerra o servidor. O endereço local padrão é **http://127.0.0.1:8787/**. Esse endereço aponta para o próprio computador e não serve como link para os colegas em outras máquinas. Para acesso pela rede, a TI ou a IA precisa configurar o endereço adequado.

Cada instalação tem seu próprio exercício permanente. Copiar somente o programa para outra máquina não transfere o exercício preparado. Em instalações obtidas por Git, confira se o acervo higienizado `distribution/legacy` também está presente.

| Decisão | Computador do administrador | Servidor da TI |
| --- | --- | --- |
| Quem mantém ligado | O administrador, durante a atividade. | A equipe responsável pelo servidor. |
| Acesso dos operadores | Depende da configuração da rede e do endereço dessa máquina. | A TI fornece o endereço e configura o acesso. |
| Dados e backup | Ficam sob responsabilidade do administrador. | A direção define os responsáveis junto à TI. |
| Dependência do Raspberry da AZUVER | Nenhuma. | Nenhuma. |

## Primeiro cadastro: do cenário vazio à abertura do exercício

Cadastre o primeiro administrador no próprio servidor pelo endereço local. O login aceita de 3 a 40 caracteres, com letras sem acento, números, ponto, hífen ou sublinhado. Sugestões: `sgtciclano` ou `capbeltrano`. A senha deve ter de 12 a 128 caracteres; guarde essa credencial.

A autoridade administrativa pertence ao responsável pelo cadastro inicial. Não é necessário nem correto reutilizar nomes de usuários históricos da AZUVER para obter poderes.

Uma sequência de preparação é:

1. Importe os operadores e confira partido, atribuições e credenciais.
2. Organize as instituições e áreas geográficas do cenário.
3. Importe as tropas e confira símbolos, posições, partidos e subordinações.
4. Grave na base inicial o que deve compor a situação oficial de abertura.
5. Confira as visões e autoridades dos participantes com contas de teste.
6. Conclua a preparação e o fechamento da base pelas funções do aplicativo. O ingresso dos partidos depende dessa liberação.

Adicionar um rascunho ao mapa não conclui a preparação da base. Confira o conteúdo efetivamente gravado antes de liberar o exercício.

Depois de criado o administrador, o cartão Novo cenário conduz ao exercício existente. Ele não apaga a base nem cria outro exercício a cada clique. Para manter exercícios independentes, organize instâncias com pastas de dados distintas, com auxílio da IA ou da TI.

## Importar operadores: modelo, conferência e credenciais

O bloco fica em **Importar**, abaixo de Criar unidades. Sua presença depende da permissão de importar usuários; o administrador inicial tem esse acesso. Um operador sem essa permissão não verá o bloco.

Baixe **o modelo fornecido pelo próprio aplicativo**, substitua as linhas fictícias e salve como CSV UTF-8. Escolha o arquivo, clique em **Conferir arquivo**, examine a prévia e somente então use **Gravar usuários**. Corrija as linhas indicadas antes de tentar novamente. O arquivo deve ter até 120 KB e conter no máximo 100 operadores por lote.

O modelo atual contém `login`, `nome`, `partido`, `email`, `perfil`, `posto`, `funcao`, `celula`, `estrutura`, `secao` e `cargo`. Nem todos são preenchidos em todos os casos. Preserve o cabeçalho baixado: propostas de simplificação discutidas fora do aplicativo não substituem o formato que esta versão efetivamente lê.

| Informação | Finalidade no modelo atual |
| --- | --- |
| Login e nome | Identificar a conta e a pessoa. |
| Partido | Separar o acesso: os exemplos usam `direx`, `azul` e `vermelho`. |
| Perfil | Indicar a autoridade funcional nos exemplos dos partidos: adjunto, chefe ou comandante. |
| Posto | Registrar o posto militar; sozinho, não concede autoridade. |
| Função e célula | Definir a atribuição da DIREx, conforme os exemplos de adjunto, chefia de célula, subchefia e chefia da DIREx. |
| Estrutura, seção e cargo | Descrever a vinculação e o cargo nos exemplos dos partidos. Texto livre não deve ser presumido como concessão de novos poderes. |
| E-mail | Registrar contato. Preencher o campo não configura envio automático de mensagens. |

Após gravar, baixe ou imprima as credenciais iniciais **antes de recarregar a página**. Entregue cada credencial ao destinatário correto. O relatório contém senhas e é um documento privado: não o inclua no pacote compartilhado com colegas.

Confira as permissões efetivas nas atribuições do sistema. Criar uma instituição adicional no mapa não cria automaticamente outro partido de autenticação ou uma nova cadeia de aprovação.

## Importar mapas e arquivos geográficos

Abra **Importar**, escolha a aba de destino e selecione o arquivo no campo de importação. Aguarde a leitura, confira os avisos e a quantidade de feições e use Adicionar ao mapa quando a prévia estiver correta. O mesmo campo trata arquivos militares CSV e os formatos geográficos compatíveis; as ações disponíveis dependem do conteúdo e da autorização.

| Origem | O que a versão lê | O que conferir |
| --- | --- | --- |
| Google Earth e programas compatíveis | KML e KMZ com pontos, linhas e polígonos. | Pasta/camada de destino, geometria e símbolos. Links de rede não devem ser presumidos como sincronização permanente na importação local. |
| Sistemas de informação geográfica | GeoJSON/JSON geográfico compatível. | Coordenadas geográficas em WGS84, ordem longitude/latitude e limites da área. |
| Rascunho Atlanticador | JSON de rascunho reconhecido pelo aplicativo. | É adicionado como grupo independente; não restaura nem publica automaticamente a situação de origem. |
| Shapefile | ZIP contendo `.shp`, `.dbf` e `.prj` de mesmo nome; arquivos auxiliares podem acompanhar. | Projeção, conversão para WGS84 e eventual simplificação da geometria. Exige suporte adicional no servidor. |
| Modelo de tropas | CSV militar fornecido pela própria versão. | Partido, designação, símbolo, posição e mensagens de validação. |

KML, KMZ e GeoJSON têm limite de leitura de 20 MB; o KMZ também tem limite de conteúdo descompactado. Símbolos incorporados compatíveis são aproveitados, mas ícones externos ou ausentes podem gerar avisos. Um KML visualmente correto no Google Earth pode depender de arquivos que não o acompanharam: confira o resultado no Atlanticador.

**Shapefile é opcional:** a conversão requer `pyshp` e Shapely 2.1 no servidor. O uso básico do Atlanticador não exige essas bibliotecas. Se essa opção for necessária, peça à IA ou à TI que prepare o ambiente; não instale dependências para os demais formatos por suposição. O conversor recebe ZIP de até 24 MB e limita o volume e a complexidade dos dados extraídos.

Um mapa-base, como Ruas ou Topográfica, é o fundo da carta selecionado na barra inferior. Um KML com tropas ou um polígono importado é uma camada de feições sobre esse fundo. A exportação GeoTIFF não significa que exista importação de qualquer imagem TIFF, PDF ou carta digitalizada: esses materiais precisam de preparação e georreferenciamento adequados fora desse fluxo.

A importação comum serve à montagem e à visualização local. Ela não substitui a gravação da base inicial nem contorna a aprovação de alterações oficiais. O botão de gravação de tropas tem requisitos próprios e não é um gravador genérico de todo arquivo geográfico. As bases geográficas oferecidas em Criar cenário possuem seu fluxo específico de seleção e edição.

## Instituições e áreas geográficas

Em **Criar Instituições**, informe o nome e use Adicionar. A lista mostra as incluídas. Instituições vinculadas à base têm restrições de remoção. A organização visual da montagem e a autorização dos usuários são assuntos distintos.

Em **Criar cenário**, busque por sigla, estado ou país, confira a seleção no mapa, escolha cor e transparência e adicione. As bases oferecidas incluem estados brasileiros e países da América do Sul. A lista de áreas permite retomar e remover itens da montagem.

Unir, Subtrair e Intersecção combinam áreas selecionadas. Editar ajusta a geometria e Criar permite desenhar uma área própria. Confira os limites antes de incorporá-los ao exercício. A representação cartográfica auxilia a preparação, mas não define as regras do exercício por si só.

## Importar tropas: como preencher e conferir

Baixe o CSV em **Criar unidades**. O preenchimento habitual usa nomes e abreviaturas militares legíveis; o motor de calungas forma os símbolos sem exigir códigos SIDC.

| Campo | Orientação |
| --- | --- |
| `partido` | Informe a vinculação da tropa e confira a aba de destino na interface. |
| `numero` | Número ou identificação da unidade, conforme o exemplo. |
| `escalao`, `funcao`, `natureza` | Descrição separada, como B / Infantaria / Mecanizada. |
| `unidade` | Nome ou sigla reconhecida, como BECmb, 5 RCMec, Fragata ou ETA. Siga os exemplos para não duplicar o número. |
| `latitude`, `longitude` | Graus decimais; no Brasil, normalmente negativos. Não coloque coordenadas UTM nesses campos. |
| `subordinacao` | Informação do superior representada no símbolo. Confira a identificação e o resultado visual; esse texto não substitui a verificação de uma árvore organizacional. |

O modelo utiliza ponto e vírgula entre campos e traz exemplos com vírgula decimal. Salve em UTF-8 para conservar os acentos. O leitor aceita arquivos de até 250 KB; divida lotes maiores.

Confira os avisos de cada linha e a prévia dos símbolos. Abreviaturas reduzidas em conjunto podem ser ambíguas. O motor contempla referências terrestres, navais, de fuzileiros navais e aéreas; o reconhecimento de uma designação não dispensa a conferência de escalão, natureza e modificadores.

Há três ações com destinos diferentes:

- **Adicionar ao mapa:** inclui o resultado como rascunho local para inspeção.
- **Gravar tropas na base inicial:** quando autorizado e disponível, incorpora as tropas à base do servidor.
- **Baixar rascunho:** guarda um arquivo do trabalho local.

Ver a tropa na tela não comprova que ela foi gravada na situação oficial.

## Menus e organização do trabalho

| Menu | Uso principal |
| --- | --- |
| Importar | Montar instituições e áreas, importar unidades e, com autorização, operadores. |
| Exportar | Gerar imagens ou dados do mapa e de camadas escolhidas. |
| Editar | Preparar desenhos, textos, símbolos e normas de comando em camadas privadas. |
| Medir | Medir linha reta, caminho, raio, área retangular ou poligonal. |
| Efeitos | Propor, revisar, aprovar e efetivar alterações na situação do exercício. |
| Confronto | Registrar e arbitrar confrontos conforme o fluxo de autoridade. |
| Tutorial | Consultar explicações e imagens das ferramentas. |
| Sobre | Consultar autoria, histórico e informações do projeto. |

Camadas organiza a visualização: expanda a árvore, marque o que deve aparecer, selecione e renomeie itens quando permitido. Recolher uma box mantém seu ícone acessível. As boxes se acomodam no espaço disponível e podem recolher para evitar sobreposição.

## Camada, feição e encaminhamento para Efeitos

Em Editar, dê nome à camada e use Criar camada. Ela aparece em Camadas com a indicação ` - Menu Editar`. Nova camada permite iniciar outra montagem sem apagar a anterior. Cada linha, seta, área, ponto ou texto é uma **feição da camada**; a camada reúne esses elementos para organização e encaminhamento.

Os grupos Manobra, Linhas, Pontos, Eixos, Coor Fogos e Mobilidade oferecem modelos visuais. Clicar numa miniatura inicia o desenho. Setas e roda do mouse percorrem o carrossel. Consulte o manual aplicável para o emprego das convenções.

A barra permite selecionar, ajustar geometria, mover, cortar, unir, suavizar e transformar. Cor, espessura e transparência atuam sobre a seleção. F2 renomeia itens e Esc cancela gestos em andamento. As dicas dos botões e o Tutorial detalham as ferramentas.

O trabalho privado fica no navegador, separado por operador e cenário. **Não aparece automaticamente para outros operadores nem acompanha o usuário para outro computador.** Limpar os dados do navegador pode apagá-lo. Exporte o trabalho que precisar guardar ou transferir.

Para encaminhar desenhos, abra **Efeitos → Normas de comando**, selecione as camadas e confira o destino. O efeito recebe uma cópia independente: alterar depois a camada privada não muda a cópia encaminhada. A situação oficial só muda após aprovação e efetivação. A camada privada continua identificada como trabalho do Menu Editar.

## Perfis: quem vê, prepara e decide

**Partido** define o âmbito dos dados. **Perfil e função** definem a autoridade dentro desse âmbito. **Posto militar** e **nome do cargo**, isoladamente, não concedem poderes. As opções abaixo descrevem o funcionamento atual; o modelo CSV baixado é a referência de preenchimento.

| Partido | Acesso básico |
| --- | --- |
| `azul` | Visão e propostas autorizadas do partido Azul. |
| `vermelho` | Visão e propostas autorizadas do partido Vermelho. |
| `direx` | Situações dos partidos e da direção, com ferramentas conforme a atribuição. |
| `tutor` | Consulta geral, sem poderes de alteração por esse perfil. |

| Perfil/função | Papel no trabalho |
| --- | --- |
| Leitor | Consulta; não prepara alterações por essa atribuição. |
| Adjunto de partido | Prepara propostas na vinculação reconhecida. |
| Chefe de seção do partido | Revisa propostas da seção, conforme seu comando. |
| Ch EM / comandante do partido | Autoridade final interna do partido, conforme o enquadramento cadastrado. |
| `adjunto` da DIREx | Prepara rascunhos da célula atribuída. |
| `chefe_celula` da DIREx | Chefia da célula e primeira aprovação de seu fluxo. |
| `sch_direx` e `ch_direx` | Autoridades de decisão final da direção, conforme a operação. |
| Administrador inicial | Administração do exercício e recursos administrativos explicitamente autorizados, inclusive relógio e Mão Divina. |

Na importação atual, a DIREx usa `funcao` e, para adjunto e chefe de célula, precisa da `celula`. Os partidos usam `perfil` e sua vinculação. O tutor é leitor. Para DIREx, deixe `perfil` vazio e siga os exemplos de função; para os partidos, siga os exemplos de perfil e deixe a função de DIREx vazia. Não trate esses campos como sinônimos.

A vinculação dos partidos é interpretada pela estrutura e pelo cargo. O código atual reconhece os enquadramentos TO/EM Cj, FTC, Ciber, Op Esp e CLTO. Uma estrutura arbitrária não garante uma cadeia de aprovação própria para cada brigada ou divisão; se ela não for reconhecida, o operador pode ficar em consulta. Use os exemplos atuais e confira o perfil efetivo depois do cadastro. Não altere o banco para tentar forçar esse enquadramento.

A importação de operadores é reservada a `ch_direx`; a importação de mapas é disponibilizada à DIREx com atribuição final ou autorização administrativa. Gravar tropas na base inicial exige cenário independente, base ainda aberta e chefia da DIREx. A disponibilidade do botão é conferida pelo servidor: ver uma box não concede autorização adicional.

### Como funciona a aprovação

No fluxo normal da DIREx, o adjunto ou a chefia prepara e envia o rascunho da célula. A primeira aprovação cabe à chefia da célula e a decisão final à autoridade SCh/Ch DIREx. Quando a chefia encaminha o próprio rascunho, sua aprovação inicial pode ser registrada no envio; não é necessário repetir o mesmo clique. Uma pessoa não pode preencher duas aprovações contando como pessoas distintas.

Quando a proposta nasce no partido, há primeiro a revisão interna do partido e depois o tratamento pela célula destinatária da DIREx. Nos enquadramentos TO/FTC, o fluxo interno usa duas aprovações; nos enquadramentos menores Ciber, Op Esp e CLTO, o sistema admite uma decisão interna final. O encaminhamento à DIREx não efetiva sozinho a proposta: os blocos acolhidos seguem o fluxo da direção. Por isso a expressão “quatro aprovações” descreve o encadeamento completo de certos casos, e não uma regra idêntica para todos os perfis e propostas.

A proposta pode ser devolvida ou negada; o estado e o histórico mostram o que ocorreu. Mudanças após revisão podem exigir nova aprovação. Uma decisão que exige a revisão atual do registro não deve ser repetida contra uma versão antiga: recarregue e confira a alteração de outro operador.

**Rascunho**, **em aprovação**, **aprovado**, **agendado** e **efetivado** não são equivalentes. A situação oficial muda na efetivação; uma alteração com início futuro pode ficar agendada. O relógio configurável é a referência visual do jogo e não muda os agendamentos reais dos efeitos.

Mão Divina e intervenções administrativas são exceções autorizadas, registradas no histórico, e não o procedimento cotidiano. O visitante do legado possui poderes ampliados apenas na sua cópia temporária. Antes do exercício, confira o fluxo com contas fictícias de cada função e verifique o resultado na situação oficial e nas visões dos partidos.

### Cadastro e primeiro ingresso dos operadores

O cadastro inicial cria somente o administrador. Os demais operadores são incluídos pelo CSV conferido em Importar operadores. Login já existente é apontado como conflito; o importador não deve ser usado para sobrescrever silenciosamente uma conta.

O sistema normalmente gera senhas iniciais a partir de uma permutação dos caracteres do login, conforme a convenção desta versão, e exige a troca no primeiro acesso. Baixe ou imprima a relação logo após a gravação, antes de atualizar a página. A impressão organiza a entrega por partido. Preserve o relatório como informação privada. O CSV atual de operadores não possui coluna de senha escolhida pelo administrador.

Depois do cadastro, confira as atribuições e conclua a base oficial para permitir o ingresso dos partidos. A conta criada e a atividade liberada são etapas distintas. Se o operador não enxergar a ferramenta esperada, confira primeiro partido, perfil, função e vinculação, além da fase do exercício. O campo e-mail registra contato; não envia credenciais automaticamente nem configura um provedor de mensagens.

## Medir e exportar

Na barra inferior, **Copiar coordenadas** abre uma box no topo central. Clique no mapa para selecionar um ponto ou arraste para delimitar uma área. Geo copia latitude e longitude em graus decimais com sinal; UTM copia fuso, hemisfério e valores em metros com sinal explícito. No padrão UTM, as coordenadas do hemisfério sul também utilizam valores positivos. Para áreas, são copiados os quatro cantos identificados como NO, NE, SE e SO. Esc ou o botão de fechar encerra a ferramenta. Se o navegador bloquear a cópia automática, o texto aparece selecionado para copiar com Ctrl+C.

Medir oferece linha reta, caminho, raio, área retangular e poligonal. Uma medição na tela não significa que uma nova feição oficial foi gravada. Quando houver opção de converter a medição em área, confira a geometria e seu destino.

Na exportação, confira enquadramento, dimensão, conteúdo e opções de mapa-base, grade e escala. Você pode exportar o mapa ou escolher camadas específicas.

| Formato | Uso e observações |
| --- | --- |
| PNG | Imagem; sem mapa-base, pode preservar transparência. |
| JPG | Imagem opaca; áreas sem conteúdo ficam brancas. |
| GeoTIFF | Imagem georreferenciada em Web Mercator, EPSG:3857. |
| KMZ | Transporte de conteúdo geográfico; a aparência em outros programas pode variar. |
| CSV de coordenadas | Relação de coordenadas, na seção específica de exportação. |

Abra o resultado no programa de destino para conferi-lo. Dimensão maior não cria detalhe ausente no mapa-base ou nos símbolos de origem. A exportação não substitui o backup completo do exercício.

## Relógio automático do exercício

O relógio acompanha automaticamente a hora real de Brasília. O administrador configura o calendário, a velocidade e o modo clicando no relógio superior direito. **Salvar configuração** aplica os ajustes; não existem início ou pausa manuais.

A **data real de referência** corresponde à **data no jogo** e ao **dia D** informados. Esse vínculo permite representar outro calendário no exercício. Não altere a referência apenas por abrir a box: ela identifica o início da contagem. Antes dessa data, o relógio aguarda o calendário.

No modo **Corrido**, o tempo real desde a meia-noite da referência é multiplicado pela velocidade, continuamente. Ao meio-dia do primeiro dia, 0,5× mostra 06h e 1,5× mostra 18h. Quando o tempo acumulado atravessa 24h, avançam a data e o dia D do jogo.

No modo **Expediente**, configure início, término e dias da semana em horário de Brasília. A contagem parte de 00h no início do expediente, com a velocidade escolhida. Das 08h às 16h a 3×, às 12h reais são 12h no jogo; às 16h, o dia encerra em 24h. O visor aguarda o próximo expediente, que começa automaticamente em 00h do dia D seguinte. Dias da semana desmarcados não abrem outro dia de jogo. Se a velocidade atingir 24h antes do término, o visor fica limitado a 24h até encerrar aquele expediente; o próximo dia só abre no próximo expediente. Com velocidade menor, o dia encerra no horário de jogo alcançado.

A configuração é compartilhada com os operadores e permanece no servidor. Abrir ou fechar o navegador, salvar novamente ou reiniciar o serviço não reinicia a contagem. Configurações anteriores marcadas como pausadas passam a seguir esse modelo automático. Ajustar o relógio **não efetiva efeitos nem modifica seus registros de horário**. No legado, cada visitante altera apenas sua cópia; sem ajustes, mantém-se o calendário histórico da AZUVER.

## Capacidade e sessão do legado

Ao abrir o cartão do legado, o servidor prepara uma cópia temporária. A primeira abertura pode demorar durante essa preparação. Abas do mesmo navegador compartilham a escolha de ambiente; se uma aba informar que o ambiente mudou, retorne à abertura.

O limite padrão é de oito experimentos simultâneos por servidor. Cada um ocupa espaço próprio em disco, incluindo um banco descompactado. A TI pode ajustar a capacidade conforme os recursos disponíveis. O exercício permanente não é apagado quando você encerra um experimento do legado.

## Orientação para a TI

Entregue a pasta completa. Defina os responsáveis pelo servidor, endereço, HTTPS, inicialização automática e backup. Crie o primeiro administrador localmente **antes** de habilitar acesso pela rede ou cookies seguros.

A execução padrão escuta somente o próprio computador. A TI configura a escuta e a rede para atender outras máquinas, preferencialmente com HTTPS. Não utilize `--secure-cookie` no acesso HTTP local da primeira configuração.

| Opção | Finalidade |
| --- | --- |
| `--distribution` | Abrir o pacote com exercício permanente e legado isolado. |
| `--host` e `--port` | Definir endereço de escuta e porta; padrão `127.0.0.1:8787`. |
| `--data-dir` | Definir a pasta permanente; usar uma pasta própria e preservar seu conteúdo. |
| `--secure-cookie` | Usar cookies seguros quando servido por HTTPS. |
| `--legacy-dir` | Selecionar outro acervo previamente higienizado e validado, nunca dados operacionais. |
| `--legacy-limit` | Ajustar o máximo de experimentos simultâneos; padrão oito. |

Ao atualizar, preserve os dados e confirme o endereço realmente usado pelos operadores. A configuração da rede deve atender ao exercício e às regras da organização.

## Onde fica cada tipo de dado

| Conteúdo | Local e persistência |
| --- | --- |
| Exercício permanente | `distribution-data/scenario`, ou a pasta indicada em `--data-dir`; dados privados salvos no servidor. |
| Desenhos e rascunhos privados | Armazenamento do navegador, associado ao operador e cenário. |
| Acervo original do legado | `distribution/legacy`, incluído no pacote e validado por manifesto. |
| Experimentos do legado | Pastas temporárias independentes, descartadas ao encerrar, expirar ou reiniciar. |
| Exportações | Arquivos baixados pelo operador, no destino escolhido. |

Para backup completo, pare o serviço e copie a pasta do exercício permanente ou peça à TI uma cópia consistente pelo mecanismo de backup SQLite. Copiar apenas um banco aberto pode deixar alterações de fora. Preserve também os desenhos privados importantes do navegador.

Antes de substituir arquivos do programa, mantenha uma cópia recuperável dos dados. Nunca inclua a pasta permanente, relatórios de credenciais ou backups privados no ZIP enviado aos colegas.

O aplicativo avisa quando há mais de 5.000 símbolos pelo risco de lentidão. É uma referência de uso, não garantia para qualquer equipamento. Vértices, áreas complexas, imagens e camadas visíveis também influenciam a fluidez. Organize o cenário e exiba o necessário para a atividade.

## Pedido inicial à IA e suporte

Você pode pedir: “Leia as instruções deste pacote e me ajude a iniciar o Atlanticador no meu computador. Explique as escolhas em linguagem simples, preserve qualquer exercício existente e confira a abertura no navegador.” Para uso na TI, acrescente a necessidade de acesso por outras máquinas e quem cuidará da hospedagem.

Dentro do ZIP, `AGENTS.md` também apresenta as orientações para agentes de programação. A IA deve verificar os arquivos reais, distinguir exercício permanente de experimento temporário, utilizar os modelos CSV do aplicativo e preservar autenticação e aprovações. Alterações e testes devem usar cópias ou dados fictícios.

Ao pedir suporte, informe a versão, o ambiente escolhido, a ação e a mensagem exibida. Uma captura ajuda; oculte senhas e dados pessoais. Uma dúvida de interface normalmente não exige compartilhar a base inteira.

## Leituras complementares

- **Tutorial**, no aplicativo: orientação visual das ferramentas.
- [Guia de edição cartográfica](docs/EDICAO-CARTOGRAFICA.md): camadas, seleção, normas, texto e exportação.
- [Separação dos ambientes 3.0](docs/VERSAO-3.0.md): distribuição e isolamento do legado.
- [Instruções para IA](INSTRUCOES-PARA-IA.md): instalação e manutenção.

As convenções auxiliam a representação. Planejamento, arbitragem e conferência doutrinária permanecem sob responsabilidade da direção do exercício.
