# ATLANTICADOR

**Planejamento e condução de exercícios simulados · versão 3.0**

[Apresentação](#apresentação) · [Telas do programa](#telas-do-programa) · [Tutorial completo](#tutorial-completo) · [Reprodução com IA](#reprodução-do-programa-com-apoio-de-ia)

## Apresentação

ATLANTICADOR é uma plataforma de consciência situacional criada pela DIREx do Exercício AZUVER/2026 para arbitrar confrontos entre os EM Cj Az e Vm (nível operacional), bem como entre as FTC, a F Cj Gu Ciber, a F Cj Op Esp e o CLTO (nível tático).

Inicialmente baseado na extração de dados dos partidos em formato KMZ (Google Earth), por meio de links de rede automatizados, evoluiu para permitir à DIREx observar a situação de cada partido, implementar alterações e criar Problemas Militares Simulados.

Possui perfis diferenciados para tutores, DIREx e partidos, com atribuições individualizadas para Adj de Célula DIREx/Sç EM, Ch Célula/Sç, SCh DIREx/Ch EM e Ch DIREx/Cmt. No fluxo normal, as alterações na situação oficial passam por dupla aprovação para serem efetivadas.

Também possui um módulo de simulação de confrontos, com execução de múltiplas simulações e quatro modelos de degradação: dados médios de planejamento (DAMEPLAN), convenções do SACI/CombaTer, uma adaptação do SBE — Simulador Bagual de Entrevero, criado por alunos do CCEM 2024/2025 — e um modelo próprio do ATLANTICADOR, com variação aleatória nos resultados.

O software foi estruturado para funcionar em navegador (HTML e JavaScript), com servidor de aplicação e banco de dados (Python e SQL). Foi desenvolvido com auxílio de IA e preparado para replicação, manual ou assistida por IA, para apoiar jogos de guerra do escalão pelotão ao teatro de operações.

O nome ATLANTICADOR é uma alegoria ao sistema de comando e controle do Exército Brasileiro, o Pacificador, já que a AZUVER se desenvolve em um contexto fictício de operações conjuntas, com um teatro de operações que engloba todo o Atlântico Sul.

## Telas do programa

As cinco telas apresentam o contexto e os recursos do sistema. As capturas do ambiente AZUVER ilustram a demonstração histórica; o pacote distribuível inicia um exercício independente e vazio.

### Tela inicial

![Tela inicial](docs/apresentacao/inicio.webp)

A instalação de demonstração apresenta os acessos Atlanticador e AZUVER 2026. O primeiro abre o ambiente de testes; o segundo permite explorar um exemplo do exercício AZUVER. Essa tela de dois ambientes pertence à demonstração e não acompanha o ZIP padrão do exercício vazio.

### Ambiente AZUVER 2026

![Ambiente AZUVER 2026](docs/apresentacao/azuver-2026.webp)

Exemplo da carta de situação com as camadas dos partidos Azul e Vermelho, unidades, normas de comando e efeitos no mapa. Na demonstração, o visitante trabalha em uma cópia temporária e isolada.

### Cadastro inicial do administrador

![Cadastro inicial do administrador](docs/apresentacao/administrador.webp)

Uma instalação nova começa com a definição do nome do cenário e das credenciais do primeiro administrador. Esse responsável prepara o exercício e cadastra os demais operadores.

### Edição de normas de comando

![Edição de normas de comando](docs/apresentacao/normas-de-comando.webp)

As ferramentas de edição permitem preparar símbolos, linhas, áreas e inscrições em camadas privadas. Para integrar a situação oficial, essas camadas são encaminhadas por Efeitos → Normas de comando e seguem a aprovação correspondente.

### Motor de confrontos

![Motor de confrontos](docs/apresentacao/confrontos.webp)

A simulação reúne pareceres das células e compara quatro modelos: DAMEPLAN, CombaTer, SBE adaptado e ATLANTICADOR. O operador pode consultar a memória de cálculo, salvar ou aceitar a simulação e encaminhar a decisão para aprovação.

## Tutorial completo

As 21 etapas abaixo reproduzem os títulos, as explicações e as imagens do tutorial atual do aplicativo. Algumas capturas mostram uma disposição anterior de controles; os textos de cada etapa indicam essas diferenças.

### 1. Conheça o menu

![Conheça o menu](frontend/assets/tutorial/menu-superior.png)

Importar: prepara instituições, cenário, unidades e operadores, conforme sua permissão.

Exportar: salva imagens e camadas do mapa.

Editar: cria e ajusta desenhos em camadas privadas.

Medir: consulta distâncias, raios e áreas.

Efeitos: propõe alterações e acompanha sua aprovação e aplicação.

Confronto: reúne pareceres, simulação e decisão sobre um confronto.

Tutorial: consulta este guia. Sobre: apresenta a versão e as referências.

As boxes abrem lado a lado; quando falta espaço, as anteriores recolhem ao ícone. Camadas permanece à esquerda.

### 2. Importar: instituições, cenário e unidades

![Importar: instituições, cenário e unidades](frontend/assets/tutorial/importar-inicio.svg)

Ch DIREx, SCh DIREx e administradores autorizados da DIREx podem preparar o cenário. Crie as instituições e adicione estados ou países com as cores desejadas. As áreas podem ser combinadas ou ajustadas pelos vértices.

Para incluir tropas em lote, baixe o CSV modelo e preencha partido, unidade, subordinação e localização. Confira a prévia antes de adicionar ao mapa. Gravar na base inicial exige Ch DIREx, cenário independente e base ainda aberta.

### 3. Importar: operadores

![Importar: operadores](frontend/assets/tutorial/importar-operadores.jpg)

A importação de operadores aparece somente para Ch DIREx, abaixo de Criar unidades.

Baixe o CSV modelo, substitua os exemplos fictícios e confira o arquivo antes de gravar. As credenciais iniciais podem ser baixadas ou impressas em folhas separadas por partido, para entrega individual. As permissões de cada operador seguem o papel e o vínculo cadastrados.

### 4. Exportar: mapa ou camadas

![Exportar: mapa ou camadas](frontend/assets/tutorial/2.jpg)

Exporte a tela inteira ou delimite uma porção do mapa. Escolha todas as camadas visíveis ou apenas as camadas desejadas.

JPG e PNG geram imagens; GeoTIFF preserva a referência geográfica; KMZ leva as feições para outros visualizadores. PNG sem mapa-base e sem grade mantém o fundo transparente. A lista de coordenadas fica na mesma box.

### 5. Editar: criar e ajustar camadas

![Editar: criar e ajustar camadas](frontend/assets/tutorial/editar-inicio.png)

Operadores com permissão de edição podem criar desenhos privados. Dê um nome à camada; ela aparece em Camadas com o sufixo “- Menu Editar”. Nova camada inicia outro conjunto sem apagar o anterior.

Os grupos Manobra, Linhas, Pontos, Eixos, Coor Fogos e Mobilidade reúnem os modelos disponíveis. Escolha um desenho no catálogo e posicione-o no mapa. Texto e calungas também podem integrar a camada.

Na seleção, arraste o interior para mover, as bordas para alongar e os cantos para escalar. Alt + clique alcança a feição abaixo; Ctrl e Shift combinam seleções. Editar geometria ajusta vértices ou centro e raio de círculos. F2 renomeia o item selecionado.

A camada é privada do operador neste navegador; desenhar não altera a situação oficial.

### 6. Medir: distâncias, raio e áreas

![Medir: distâncias, raio e áreas](frontend/assets/tutorial/medir-inicio.jpg)

Todos os usuários com acesso ao mapa podem medir. O resultado aparece na minibox no alto do mapa.

Linha reta mede entre dois extremos ajustáveis; Caminho soma trechos. Raio mede do centro à borda. Área retangular e Área de polígono medem superfícies. Termine caminhos e polígonos com dois cliques ou botão direito. A DIREx pode transformar uma medição de raio em camada circular.

### 7. Efeitos: propor mudanças

![Efeitos: propor mudanças](frontend/assets/tutorial/3.jpg)

Efeitos coordena alterações da situação do exercício; Editar prepara desenhos privados.

Operadores autorizados elaboram propostas dentro do seu partido e vínculo. A DIREx revisa e decide sua aplicação. Um efeito pode reunir alterações de tropas e camadas de normas de comando. Rascunhos e propostas em aprovação ainda não são a situação oficial.

### 8. Efeitos: tipos de alteração

![Efeitos: tipos de alteração](frontend/assets/tutorial/4.jpg)

Adição inclui tropas; Movimentação altera posições; Degradação ajusta capacidade; Estado registra condições. Normas de comando permite selecionar camadas preparadas em Editar.

Combine as alterações necessárias no mesmo efeito e confira o conjunto antes de enviar.

### 9. Efeitos: inclusão de tropas

![Efeitos: inclusão de tropas](frontend/assets/tutorial/5.jpg)

Em Adição, monte o símbolo e informe os dados da tropa e sua subordinação. Essa inclusão pertence ao efeito e seguirá seu processo de aprovação.

Para apenas preparar um desenho privado, use Calungas em Editar.

### 10. Efeitos: posicionamento da tropa

![Efeitos: posicionamento da tropa](frontend/assets/tutorial/6.jpg)

Defina a posição no mapa ou pelas coordenadas e confira a identificação antes de incluir a tropa no efeito. A posição do símbolo pode ser deslocada para facilitar a leitura, mantendo a referência da tropa.

### 11. Efeitos: movimentação

![Efeitos: movimentação](frontend/assets/tutorial/7.jpg)

Selecione as tropas e indique seus destinos no mapa ou por coordenadas. Confira as movimentações propostas antes de enviar o efeito para aprovação.

### 12. Efeitos: degradação, recuperação e estado

![Efeitos: degradação, recuperação e estado](frontend/assets/tutorial/8.jpg)

Degradação ajusta a capacidade da tropa; uma recuperação efetiva acrescenta Rcp. Os estados se acumulam: Blq impede movimentação e Ntz impede emprego hostil. Rcp não apaga automaticamente as demais condições.

### 13. Efeitos: enviar para aprovação

![Efeitos: enviar para aprovação](frontend/assets/tutorial/9.jpg)

Confira descrição, alterações, partido de destino e momento previsto de aplicação. Envie a proposta para aprovação.

Na DIREx, o fluxo normal passa pela chefia responsável e pela aprovação final de SCh DIREx ou Ch DIREx. Propostas iniciadas por um partido passam também pela revisão interna antes de chegar à DIREx.

### 14. Efeitos: fluxo de aprovação

![Efeitos: fluxo de aprovação](frontend/assets/tutorial/fluxo-aprovacao.svg)

O partido prepara e revisa a proposta antes de encaminhá-la à DIREx. A DIREx revisa e aprova, devolve ou nega.

A aprovação não deve ser confundida com um rascunho salvo: a alteração só integra a situação oficial quando é efetivada, respeitando o momento de aplicação definido.

### 15. Efeitos: como ler a situação da tropa

![Efeitos: como ler a situação da tropa](frontend/assets/tutorial/10.svg)

A porcentagem mostra a capacidade remanescente. D identifica alteração realizada pela DIREx. Estados podem aparecer juntos, como Cfm / Ntz. Cfm torna a tropa visível também ao partido inimigo. Rcp registra recuperação sem apagar automaticamente os estados anteriores.

### 16. Editar → Efeitos: publicar normas de comando

![Editar → Efeitos: publicar normas de comando](frontend/assets/tutorial/editar-inicio.png)

![Editar → Efeitos: publicar normas de comando — fluxo de aprovação](frontend/assets/tutorial/fluxo-aprovacao.svg)

Os desenhos preparados em Editar permanecem privados até serem incluídos em um efeito.

Em Efeitos, escolha Normas de comando e selecione as camadas. Confira o partido de destino e envie para aprovação. O efeito guarda uma cópia: alterações posteriores na camada privada não mudam essa proposta.

Somente após as aprovações e a efetivação as normas passam a integrar a situação oficial e aparecem para o partido escolhido. O sufixo “- Menu Editar” identifica o trabalho privado; a cópia oficial publicada recebe o nome da camada.

### 17. Confronto: registro e conferência

![Confronto: registro e conferência](frontend/assets/tutorial/confronto-11-12.svg)

Crie o registro, descreva o confronto e selecione os itens analisados. Confira escalão e natureza de cada linha antes de confirmar. As avaliações e pareceres ficam no próprio fluxo de Confronto.

### 18. Confronto: pareceres

![Confronto: pareceres](frontend/assets/tutorial/confronto-13-14.svg)

Cada responsável registra o parecer da sua área na DIREx. Consulte as referências e justifique avaliações subjetivas. Se não houver responsável disponível, o operador autorizado de Movimento e Manobra pode usar Bypassar Célula com justificativa.

### 19. Confronto: Fogos e simulação

![Confronto: Fogos e simulação](frontend/assets/tutorial/confronto-15-16.svg)

Confira as linhas e respostas de Fogos antes de usar Simular Confronto. Na interface atual, o botão fica em destaque abaixo de Salvar rascunho; a imagem mostra sua disposição anterior.

### 20. Confronto: tela de simulação

![Confronto: tela de simulação](frontend/assets/tutorial/confronto-17.jpg)

Compare as colunas DAMEPLAN, CombaTer, SBE adaptado e ATLANTICADOR e consulte a Memória de cálculo.

Salvar simulação atual mantém o rascunho e a janela aberta. Aceitar simulação salva o resultado e abre as opções de reposicionamento. Voltar para confronto descarta mudanças posteriores ao último salvamento. Desfazer simulação retorna ao registro anterior preservando os pareceres.

### 21. Confronto: decisão final

![Confronto: decisão final](frontend/assets/tutorial/confronto-18.jpg)

Após aceitar a simulação, o reposicionamento e as observações são opcionais. Envie para aprovação quando houver alteração efetiva.

Confronto tem sua própria dupla aprovação, independente da fila de Efeitos. Clonar cria outro rascunho com a situação vigente.

## Reprodução do programa com apoio de IA

Este resumo descreve a implementação atual e os contratos que uma IA deve preservar ao instalar, adaptar ou reconstruir o Atlanticador. O ponto de partida é o [guia de distribuição](README-DISTRIBUICAO.md), complementado pelas [instruções para IA](INSTRUCOES-PARA-IA.md) e pelo código. As imagens da demonstração não substituem esses contratos.

### Instalação e modos de execução

A distribuição 3.0 requer Python 3.11 ou posterior. O núcleo distribuído utiliza a biblioteca padrão Python e componentes de navegador incluídos no pacote; não exige Node, build de frontend ou instalação de bibliotecas por suposição.

```sh
git clone https://github.com/ksgrande88/atlanticador.git
cd atlanticador
python3 serve.py --scenario
```

No Windows, use `Iniciar-Atlanticador.cmd`. A escuta padrão é `127.0.0.1:8787`. Abra o endereço informado pelo servidor, cadastre o primeiro administrador localmente e então configure a rede da instalação, se necessário.

| Modo | Comportamento |
| --- | --- |
| `--scenario` | Exercício permanente, vazio no primeiro uso; cadastro do administrador ou login. É o modo do ZIP distribuível. |
| `--distribution` | Instalação histórica com dois ambientes e um legado higienizado separado. Requer o acervo de legado que não acompanha o ZIP padrão. |
| `--explore` | Versão online: entradas Atlanticador e AZUVER. Dentro de Atlanticador, Começar do zero ou Carregar arquivo salvo, sem senha e com poderes completos por visitante. Salvar baixa o trabalho completo. [Detalhes](docs/MODO-ONLINE.md). |

`--data-dir` define o diretório de dados. `--host` e `--port` controlam a escuta. `--secure-cookie` é destinado ao acesso HTTPS; não o use na primeira configuração HTTP local. O endereço público e o proxy dependem de cada instalação: clonar ou atualizar o repositório não atualiza automaticamente um servidor em execução.

### Arquitetura e mapa do código

| Camada | Tecnologia e arquivos de referência |
| --- | --- |
| Servidor HTTP/API | Python, `http.server` / `ThreadingHTTPServer`; entrada em [serve.py](serve.py). |
| Interface | HTML, CSS e módulos JavaScript nativos em [frontend/](frontend/), com mapa Leaflet e componentes locais em `frontend/vendor/`. |
| Situação oficial | SQLite; [situation.py](situation.py) coordena persistência, transações e regras, com [structured_map.py](structured_map.py), [effect_workflow.py](effect_workflow.py) e [confrontations.py](confrontations.py). |
| Identidade e permissões | [auth.py](auth.py), [scenario_auth.py](scenario_auth.py), [scenario_users.py](scenario_users.py), [profiles.py](profiles.py) e [function_roles.py](function_roles.py). |
| Importação e bases | [scenario_sources.py](scenario_sources.py), [military_initial.py](military_initial.py), [geographic_import.py](geographic_import.py) e módulos `map-import` / `military-import` do frontend. |
| Cartografia e exportação | Módulos `cartographic-*`, `map-measure`, `map-export*`, `command-export`, `kml` e `utm` em `frontend/src/`. |
| Confrontos | [confrontations.py](confrontations.py), `confrontations.mjs`, `confrontation-models.mjs` e `confrontation-game.mjs`. |
| Relógio do exercício | [exercise_clock.py](exercise_clock.py) e `frontend/src/exercise-clock.mjs`. |
| Demonstração e legado | [distribution.py](distribution.py), com cópias temporárias e identidade de armazenamento separada por visitante. |

### Contratos funcionais a preservar

- **Autoridade no servidor:** partido delimita os dados; perfil, função, célula e vínculo delimitam operações. Nome, posto ou mera visibilidade de um botão não concedem poderes.
- **Três estados de trabalho:** desenho privado no navegador, proposta/rascunho e situação oficial no servidor são distintos. Ao enviar normas de comando, o efeito recebe uma cópia; editar depois o desenho privado não altera a proposta já enviada.
- **Fluxo:** preparar → conferir → encaminhar → revisar/aprovar → efetivar. Aprovação e agendamento não equivalem a efetivação. A base oficial só muda na etapa autorizada.
- **Aprovações:** no fluxo normal da DIREx há revisão pela chefia da célula e decisão final de SCh/Ch DIREx. Propostas dos partidos passam antes pela revisão interna correspondente ao vínculo. Uma mesma pessoa não conta como duas autoridades distintas. Confrontos possuem seu próprio fluxo de dupla aprovação.
- **Concorrência e histórico:** mantenha a verificação da revisão atual do registro e o histórico de decisões. Uma gravação baseada em versão antiga não deve sobrescrever silenciosamente o trabalho de outro operador.
- **Exceções administrativas:** Mão Divina e intervenções autorizadas não substituem o fluxo cotidiano e precisam manter o registro da intervenção.
- **Estados acumulados:** capacidade remanescente, confirmação (Cfm), bloqueio (Blq), neutralização (Ntz) e recuperação (Rcp) são informações distintas. Recuperar capacidade não apaga automaticamente as condições anteriores.
- **Confrontos:** preserve os quatro modelos, as avaliações por célula, as justificativas, a memória de cálculo, o rascunho e a decisão humana. Aceitar uma simulação não elimina a aprovação exigida para efetivar as alterações.
- **Relógio:** referência real de Brasília, data no jogo, dia D, velocidade e modos Corrido/Expediente. A contagem é automática; mudar a configuração visual do jogo não reprograma os horários reais dos efeitos.

### Dados, intercâmbio e persistência

| Conteúdo | Local ou formato |
| --- | --- |
| Exercício permanente | `scenario-data/`, ou `--data-dir`; inclui `situation.sqlite3` e arquivos privados de autenticação e apoio. |
| Desenhos privados e preferências | Armazenamento do navegador vinculado ao operador e ao cenário; não migra automaticamente com a conta. |
| Operadores e tropas em lote | CSVs conforme os modelos baixados no próprio aplicativo; confira a prévia antes de gravar. |
| Mapas e feições | KML/KMZ e formatos admitidos pela versão em uso; não presuma dependências de uma integração opcional para o núcleo distribuído. |
| Exportações | PNG, JPG, GeoTIFF (EPSG:3857), KMZ e CSV de coordenadas, conforme a ferramenta. A exportação não equivale a backup completo. |

Na reprodução, inicie sem contas, tropas, efeitos ou credenciais herdados. Preserve autenticação, sessões, verificações de origem/CSRF, isolamento dos partidos e regras de aprovação. Não altere o esquema SQLite nem conceda privilégios por logins históricos para contornar um erro de configuração.

Faça backup consistente do diretório do exercício e preserve também os desenhos privados importantes. O ZIP redistribuível contém o programa; não deve carregar `scenario-data/`, senhas, relatórios de credenciais, sessões, backups ou dados operacionais de outra instalação.

### Roteiro de reprodução

1. Leia este resumo, `README-DISTRIBUICAO.md`, `INSTRUCOES-PARA-IA.md` e os módulos de referência.
2. Identifique o modo pretendido: exercício permanente ou demonstração. Não dependa do legado para iniciar uma instalação vazia.
3. Inicie uma instância local em uma pasta de dados fictícia e separada; cadastre o administrador pela interface.
4. Reproduza mapa, camadas e ferramentas privadas; depois importação, permissões, propostas, aprovações, efetivação e histórico.
5. Confira o ciclo completo com contas fictícias de cada papel, incluindo devolução, revisão concorrente e visões dos partidos.
6. Integre os modelos de confronto e o relógio preservando seus contratos. Documente dependências realmente usadas.
7. Configure HTTPS, rede e serviço no destino escolhido e valide o endereço final. Uma verificação local não comprova o deploy remoto.

A escala de emprego mencionada no Sobre é uma finalidade do projeto, não uma garantia de capacidade ou desempenho em qualquer cenário.

## Documentação complementar

- [Guia completo da distribuição 3.0](README-DISTRIBUICAO.md)
- [Orientações para IA](INSTRUCOES-PARA-IA.md)
- [Modos e separação dos ambientes](docs/VERSAO-3.0.md)
- [Histórico e documentação anterior](docs/HISTORICO-README-DESENVOLVIMENTO.md)
- [Licença MIT](LICENSE)
