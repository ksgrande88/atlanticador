> **Validação completa local — 29 OUT 2026:** concluída a rodada autorizada após a publicação 0.9; ver [resultado e correções](VALIDACAO-MVP-1.0.md). As correções locais ainda não foram implantadas no RPi. As notas antigas abaixo sobre ausência de implantação, cadastro inicial e bloqueio manual descrevem etapas anteriores e não representam o estado atual: 0.9 foi implantada com 257 contas; o primeiro envio válido inicia a base oficial; a segunda aprovação efetiva o efeito, respeitando eventual GDH. Calungas já integram a Adição. A referência funcional atual está em [Efeitos DIREx](EFEITOS-DIREX.md).

> **Versao 0.9 — 29 OUT 2026:** candidata para apresentacao. Cfm compartilha apenas inimigos confirmados; hover mostra historico publico sucinto; D identifica alteracoes DIREx. Validacoes completas adiadas a pedido do usuario para a etapa anterior ao MVP 1.0.

> **Calungas — 29 OUT:** Adição usa catálogo local de 497 ícones centrais e motor recuperado do portal do Exército. O nome é formado pela composição, sem campo de nome livre; por exemplo, `33º BIMec` e `2ª Bda L`. A descrição atual está em [Efeitos da DIREx](EFEITOS-DIREX.md). Implementado e validado localmente; sem atualização do RPi.

> **Fluxo DIREx atualizado — 28 OUT:** Editar abre a box Efeitos ao lado de Camadas. Efeitos são compartilhados pela célula, recebem dois checks e entram em vigor na aprovação final ou no GDH real programado. A proposta da chefia já leva o primeiro check. Esta regra substitui a efetivação manual separada do fluxo anterior. Consulte [Efeitos da DIREx](EFEITOS-DIREX.md). Implementação local; sem commit/push e sem atualização do RPi nesta etapa.

> **Acesso por partido — 28 OUT:** CPF aplicado às correspondências nominais confirmadas e nove tutores habilitados: 151 contas habilitadas no total. Azul recebe somente Azul; Vermelho, somente Vermelho; DIREx/tutores, visão geral. Consulta anterior ao fechamento está autorizada apenas para testes locais com `--allow-party-preview` em loopback. O serviço do RPi permanece sem esta atualização. Consulte [Cadastro e perfis](PERFIS.md).

# ATLANTICADOR — referência de decisões e operação

Consolidado em 28 OUT 2026. Este arquivo reúne as decisões vigentes, seus fundamentos e as instruções necessárias para continuar o projeto. É a referência de estado atual; não é um histórico de alterações. Para abrir um novo sandbox, ler também [a passagem detalhada de 28 OUT](CONTINUIDADE-28-OUT-2026.md), que mapeia arquivos, testes, limitações e próximos passos. Atualizá-lo quando uma decisão mudar, preservando a justificativa e distinguindo implementação, teste local e confirmação no Raspberry.

## Produto e limites

O objetivo da versão 1.0 é disponibilizar um link web com login para visualizar os KMZ produzidos pelos partidos e a referência DIREx, navegar no mapa e mostrar ou esconder suas camadas. A interface em teste indica **Versão 0.5 / Situação e eventos**. A ampliação autorizada em 28 OUT incorpora controle oficial por eventos no menu Editar; não representa aceite final da 1.0 nem implantação automática no RPi.

Os KMZ são a fonte cartográfica. Tamanho, transparência, dispersão de símbolos e organização local da árvore servem à leitura e não reescrevem nem publicam alterações nos arquivos dos partidos. Isso mantém a responsabilidade sobre os dados com seus produtores.

Importar e Mão Divina ficam visíveis e inativos. Exportar oferece Imagem do mapa (PNG, GeoTIFF e KMZ) e Lista de coordenadas (CSV). Editar concentra o controle da situação oficial: fechamento manual, eventos, decisões, histórico e funções/publicação. A edição direta antiga não altera a situação oficial; `frontend/editor.html` permanece separado e é recusado para contas de partidos. A geração de calungas continua fora desta implementação.

O servidor usa Python 3.12+ e biblioteca padrão, com interface local em HTML/CSS/JavaScript e Leaflet. A solução dispensa uma instalação de dependências Python para executar no RPi. O aparelho confirmou Python 3.13.5 na implantação.

## Acesso e cadastro

| Perfil | Situação e acesso |
|---|---|
| DIREx | Implementado: visualiza Azul, Vermelho e a referência comum DIREx. |
| Tutor | Implementado: mesmo acesso geral de visualização. |
| Azul / Vermelho | Segregação implementada no servidor e testada com contas fictícias; cadastro real ainda não provisionado. Login de partido exige fechamento manual e conta explicitamente habilitada. Recebe apenas sua fonte e efeitos efetivados. |

A autorização pertence ao servidor. Esconder uma aba ou camada não protege dados que já foram entregues ao navegador; por isso, os arquivos, manifestos, ícones e APIs recusam fontes de outro partido. A DIREx comum não é entregue às contas de partidos. O perfil exibido é o da sessão, sem seletor livre de identidade.

O cadastro privado provisionado contém 52 membros DIREx e quatro tutores, incluindo `majcasagrande`. A planilha não é uma base de autenticação servida ao cliente: `data/accounts.json` guarda hashes PBKDF2-SHA256, com salt individual e 600.000 iterações. Planilha, CPFs, senhas, tokens, cadastro e caches permanecem fora do Git e de `frontend`.

- Login: prefixo do posto e nome de guerra, em minúsculas, sem espaços, acentos ou pontuação. Prefixos definidos: `tc`, `maj`, `cc`, `cf`, `cmg`; exceção confirmada para o tutor `celrocha`.
- DIREx usa CPF normalizado para 11 números, incluindo zeros iniciais, conforme determinação do usuário. Tutores usam a senha específica fornecida pelo usuário, mantida somente como hash na configuração privada.
- Tutores: `majeschiletti`, `majarthur`, `celrocha` e `cfbarreto`. ARTHUR é Maj Inf; não associar automaticamente ao Maj Cav ARTHUR MORAES.
- HARTUIQ recebe DIREx mesmo constando também em relação do Vermelho, por confirmação do usuário. Estrangeiros permanecem sem cadastro nesta etapa.

As sessões duram oito horas, ficam em memória e terminam se o servidor reiniciar. Sair revoga a sessão. Cookies usam HttpOnly e SameSite=Strict; o serviço publicado usa também Secure. Login e logout verificam a origem, e logout exige o token CSRF. Há limitação de tentativas. A validação de origem compara o Host: o proxy precisa preservá-lo.

## Fontes KMZ e atualização

Pasta 5 do Drive: `1sm14vWaRYa-8KLLzEQhhoBwiLF8GYelK` — Eqp Carta de Situação.

| Fonte vigente | ID do arquivo |
|---|---|
| Azul | `1rFI-TsoW67HshXTbv4zobHVeMLHNOYb0` |
| Vermelho | `1RWAlworKyxPQ6ALAc9F6NnmSMGNP_uaO` |
| DIREx — documentação comum | `1y5rv3sefQpWbgrDamqxCf6hOuSpZ2M1c` |

O arquivo de acompanhamento DIREx no Google Earth continua apontando para os dois IDs dos partidos. O arquivo **KMZ DIREx.kmz**, na raiz da pasta 5, é uma fonte independente com as 1.396 feições da documentação original e 84 feições na pasta Pontos de Interesse, sem posições operacionais dos partidos; não é o pequeno arquivo de NetworkLinks do acompanhamento. Os partidos devem atualizar os arquivos vigentes preservando os IDs; o servidor não escolhe automaticamente outro arquivo recém-enviado à pasta. Essa referência explícita evita carregar versões alternativas por nome ou data. A leitura pressupõe que os links autorizem o download; mudança de permissão pode interromper a atualização.

`config/sources.example.json` inicializa `data/sources.json` se a configuração privada não existir. Na primeira inicialização do código com três fontes, uma configuração com os dois IDs padrão dos partidos recebe a fonte DIREx, conservando nomes e outros parâmetros; a cópia anterior fica em `data/sources.before-direx.json`. Listas personalizadas de fontes não são substituídas nem migradas silenciosamente: nesses casos, acrescentar a entrada DIREx explicitamente após conferir a configuração. O servidor consulta as fontes ao iniciar e a cada 60 segundos; o navegador verifica o estado a cada 15 segundos. A atualização leva normalmente até cerca de 75 segundos mais download e processamento. É consulta periódica, não transmissão instantânea.

As cópias recebidas são validadas e mantidas em `data/kmz-cache`. Se o download ou a validação falhar, preservar a última versão válida e informar a falha, em vez de esvaziar o mapa. Os arquivos originais não são alterados. `--no-sync` usa o cache, `--data-dir` seleciona a pasta privada e `--sync-interval` aceita intervalo mínimo de 30 segundos.

O GDH de sincronização usa Brasília. Quando disponível, exibe a data da fonte informada pelo Drive; caso contrário, a hora de recebimento da nova versão. O detalhe distingue os dois casos. O indicador deve comunicar a atualização dos dados, sem se confundir com o relógio do jogo.

## Controle da situação oficial — menu Editar

Referência atual dos controles e da revisão no mapa: [EFEITOS-DIREX.md — conclusão das ferramentas, decisões e prévia do aprovador](EFEITOS-DIREX.md#conclusão-das-ferramentas-decisões-e-prévia-do-aprovador). As correções de campos/Enter, rolagem, processamento, largura de Ch/SCh e D proporcional foram testadas localmente; ainda aguardam commit e implantação. O tratamento de HTML inesperado foi validado por simulação, sem confirmação da origem do erro remoto.


O fechamento previsto para a noite de **29 OUT 2026** é manual, exclusivo do SCh/Ch DIREx. Exige as três fontes válidas, confirmação digitada e comparação das versões apresentadas: se mudarem, a direção deve conferir novamente. Não há acionamento automático nem reversão pela interface. Os testes não fecharam a base real.

Antes do fechamento, as consultas dos KMZ continuam a cada 60 s no servidor e 15 s no navegador. Depois, o servidor deixa de incorporar alterações dos arquivos dos partidos e entrega os snapshots oficiais. O navegador continua consultando versões a cada 15 s; mudanças são recebidas somente após efetivação. Esse congelamento regula esta instalação do Atlanticador: não muda permissões de edição dos arquivos no Google Drive. A restrição no Drive deve ser aplicada separadamente no fechamento operacional.

No fechamento, os Placemark operacionais recebem IDs persistentes. As cópias de Documentação de Exercício dos partidos ficam fora do catálogo de efeitos; a referência comum é a fonte DIREx. As geometrias, estilos e recursos dos originais ficam preservados. Cada atualização gera snapshots dos partidos e um espelho DIREx com pasta Situação Oficial. Essa pasta do espelho é identificada e omitida pelo leitor web, pois o aplicativo já recebe as posições dos partidos separadamente; no Google Earth o espelho continua completo.

### Funções e decisões

As atribuições iniciais seguem as chefias explícitas do organograma fornecido (`00.FUNÇÕES_DIREx_AZUVER_2026_V6.pdf`, cujo conteúdo identifica V5, 14 OUT). MATOZO é Ch DIREx; CARNEIRO, SCh DIREx. Os integrantes das células recebem Chefe de Célula ou Adjunto conforme o documento. Chefias não indicadas não são presumidas. A direção pode ajustar função/célula em Editar → Funções e publicação; toda alteração é nominalmente registrada. CASAGRANDE permanece adjunto da coordenação, sem poder especial de teste. Tutores têm consulta geral, sem autoridade funcional de aprovação.

- Adjunto propõe → chefe da própria célula revisa → SCh ou Ch DIREx aprova.
- Chefe de célula propõe → SCh ou Ch DIREx aprova.
- Propostas da direção exigem outro integrante da direção para aprovar. Ninguém aprova a própria proposta; após revisão da célula, a aprovação final deve ser dada por outra pessoa. A direção pode suprir uma revisão de célula sem chefia, mantendo essa separação.
- Aprovação final e efetivação são ações distintas. Somente **Efetivar evento**, disponível à direção após aprovação, muda posições e condições. Propostas, devoluções, rejeições e versões anteriores ficam preservadas.

### Eventos, efeitos e conflitos

O evento registra modelo deflagrador, GDH próprio, descrição interna, resumo opcional para o partido e vários alvos com efeitos individualizados. Os modelos iniciais podem ser ampliados pela equipe. **Todos os horários são reais de Brasília**, incluindo GDH, registro, revisões, aprovação e efetivação; não usar o relógio acelerado do jogo.

As ações são mover (destino GEO), degradar (percentual adicional acumulado até 100), destruir, neutralizar e recuperar (degradação residual de 0 a 99). Destruído é uma condição explícita, distinta de atingir 100% de degradação. Neutralização não expira: bloqueia movimento e emprego até recuperação efetivada. A recuperação e as correções são novos eventos; não apagar o histórico.

O formulário possui **Meios empregados na ação**, para identificar tropas que executam fogos ou outras ações sem serem os alvos. O sistema confere condições e revisões desses meios, além das dos alvos. Identificar os meios envolvidos é responsabilidade do proponente; não há inferência automática a partir de texto livre. Meios neutralizados/destruídos são recusados. Uma recuperação no mesmo evento não libera previamente o emprego: precisa ter sido efetivada em outro registro.

Cada alvo/meio guarda a revisão da condição usada para propor. Se mudar antes da aprovação ou efetivação, a proposta deve ser revista. Propostas pendentes que compartilhem alvos ou meios são relacionadas; antes de efetivar, a direção precisa conferir a lista atual e registrar sua decisão sobre o conflito. A confirmação é vinculada às revisões das propostas. Todos os efeitos do evento entram em uma única transação: um conflito impede o conjunto, sem aplicação parcial. Efetivações simultâneas são serializadas e revalidadas.

O selo **Degrad N% / Destruído / Neutralizado**, amarelo e preto, fica junto do calunga sem substituir sua identificação ou sua cor de partido. Também é aplicado a linhas/áreas atingidas. Clicar no selo ou dar duplo clique na feição abre o histórico; a busca em Editar permite consultar elementos operacionais sem selo. O selo é incorporado ao espelho e ao KMZ exportado; PNG/GeoTIFF capturam a apresentação corrente. X/hachuras sobre o símbolo continuam como proposta a validar visualmente.

Partidos consultam apenas condição atual e efeitos efetivados dos próprios elementos, com o resumo público opcional. Não recebem propostas, descrição interna, responsáveis ou tramitação. DIREx/tutores têm consulta do fluxo nominal completo.

### Persistência, backups e publicação

`data/situation.sqlite3` guarda funções, situação, eventos, revisões, trilha nominal, snapshots e fila de publicação. Os registros de auditoria recusam UPDATE/DELETE. O arquivo é privado e não deve entrar no Git. `data/situation-backups/` recebe originais do fechamento e cópias datadas dos snapshots; manter também backups da base SQLite para recuperar o fluxo e não apenas o mapa. A versão corrente só é entregue após a transação concluir. Uma falha pode deixar uma cópia de segurança órfã, mas ela não se torna a situação servida.

**Escrita no Drive ainda não configurada**, por decisão expressa do usuário. Cada nova versão do espelho DIREx entra na fila persistente como pendente e pode ser baixada em Editar → Funções e publicação. Não há upload automático nem indicação falsa de publicação. A configuração posterior deve usar o ID DIREx vigente, preservar as versões anteriores e permitir repetir uma tentativa sem perder a fila. Antes da ativação operacional, configurar a autorização no RPi, implementar/conferir o consumidor dessa fila e confirmar a publicação por novo download. O fechamento de teste isolado não executa essa integração.

### Mapa técnico e roteiro de teste do controle

O núcleo está separado da interface: `situation.py` concentra regras e transações; `official_kmz.py`, os snapshots e o espelho; `function_roles.py`, a atribuição inicial das funções; `frontend/src/situation-ui.mjs`, as telas de Editar. `serve.py` aplica autenticação/origem/CSRF e encaminha as ações. `sources.py` troca a origem dos dados para os snapshots quando a situação fecha. `kml.mjs` lê a condição oficial e ignora as cópias do espelho; `renderer.mjs` desenha o selo. Os detalhes de arquivos, rotas e testes estão na passagem para novo sandbox.

O estado persistente usa SQLite privado com tabelas para metadados do fechamento, funções, elementos, bases originais, snapshots, versões correntes, eventos, auditoria, publicações e modelos deflagradores. As decisões são revalidadas sob transação de escrita; não confiar apenas na condição carregada pelo navegador. O histórico de um evento inclui os estados anteriores à revisão. As cópias ZIP derivadas têm metadados de empacotamento estáveis para evitar versões novas apenas pela passagem do relógio.

As leituras de controle são `GET /api/control/status`, `elements`, `events`, `events?element=ID`, `roles` e `publication/ID`. As escritas são `POST /api/control/freeze`, `triggers`, `roles`, `events`, `events/ID/revise` e `events/ID/decision`. A última recebe as ações enviar, aprovar, devolver, rejeitar e efetivar; revisões de evento e elemento são conferidas no servidor. Rotas de funções exigem direção; a publicação é interna; partidos não recebem o catálogo de modelos internos nem a fila.

Para ensaiar o funcionamento com a equipe, usar instalação/diretório de teste separado e contas fictícias de adjunto, chefe, direção e partido. Fechar fontes fictícias, propor uma degradação, conferir que o mapa ainda não muda, enviar, revisar pela célula, dar aprovação final por pessoa distinta e somente então efetivar. Conferir selo e histórico. Repetir com dois eventos pendentes no mesmo elemento; efetivar um e verificar que o outro exige revisão. Neutralizar um meio e tentar usá-lo em movimento/emprego; recuperar por novo evento antes de liberar. Testar devolução com motivo e revisão preservada; conferir por sessão de partido que a tramitação interna não chega ao cliente.

O formulário atual recebe destino GEO numérico: escolher destino por clique/arrasto no mapa é uma melhoria pendente. O selo textual foi implementado; não presumir aprovação visual de X/hachuras. Falta medir a geração dos snapshots e a experiência completa com ícones/mapa-base no RPi; o tempo de aproximadamente 5 s medido no Windows para o fechamento em cópias não é previsão de desempenho do aparelho. Os testes de snapshots completos bloqueiam downloads externos, portanto não medem o custo da rede de mapas/ícones.

Antes de ativar operacionalmente: revisar chefias e contas reais, fazer backup da base SQLite e dos arquivos, configurar credencial de escrita, implementar o consumidor da fila e confirmar a publicação no mesmo ID por download/hash. Só então executar o fechamento real autorizado. Manter o túnel funcionando durante atualizações de código; o reinício necessário é somente do serviço Atlanticador.

### Evidência e limites desta implementação

Validação local: 34 testes de servidor/regras, 67 testes de lógica, 24 fluxos do visualizador, testes de exportação e jornada de navegador com contas fictícias cobrindo fechamento, três responsáveis, aprovação separada da efetivação, selo, histórico nominal, segregação do partido, CSRF, fila e celular. Conflitos, concorrência real entre duas efetivações, atomicidade multialvo, recuperação, emprego bloqueado e auditoria imutável foram conferidos. Teste em cópias dos KMZ completos identificou 446 elementos operacionais Azul, 524 Vermelho e 1.480 DIREx; não fechou os dados de produção.

O usuário confirmou que, neste projeto, pedir “commit” inclui o envio ao GitHub. O commit de implementação `bb4276f` foi publicado em `origin/main`, com documentação de continuidade. A instalação no RPi continua sem confirmação desta versão. O servidor local atualizado foi iniciado em `http://localhost:8788/mapa`; conferir sua disponibilidade ao trocar de ambiente. Login HTTP 200 e API de controle sem sessão 401 foram verificados. A base real foi consultada em leitura e permanece aberta, com zero eventos. Não usar o fechamento real como teste.

## Fidelidade cartográfica e símbolos

Preservar árvore, geometrias e estilos suportados dos KMZ. Geometrias múltiplas podem gerar mais elementos de desenho que a quantidade de Placemark, sem representar duplicação da fonte.

O leitor não executa NetworkLinks nem importa GroundOverlay. Prefixos `ex:extension` ausentes na declaração de namespace de algumas exportações são normalizados somente na memória. Limites de ZIP/XML e validação protegem o servidor contra conteúdo inválido; avisos de leitura ficam no detalhe da sincronização.

Ícones PNG externos referenciados pelos KMZ são obtidos pelo servidor, exigem sessão e ficam restritos às referências extraídas do arquivo validado e aos provedores admitidos. Não oferecer uma URL arbitrária para download. As imagens são solicitadas conforme a área visível; o cache privado de ícones é revalidado após 24 horas e o navegador pode reutilizá-las por uma hora. Uma imagem indisponível recebe marcador discreto de contorno. Esse caminho é necessário para representar calungas com seus desenhos e textos incorporados.

**Exceção fundamentada de apresentação:** larguras KML acima de 5 na Logística Azul são limitadas a 5 na tela. A fonte examinada tinha 23 linhas com largura 100 e outras 34 com largura 5, causando faixas desproporcionais. O limite é restrito a essa camada; preservar a largura original nos dados e não aplicar correção global ao Vermelho ou a outras linhas.

Na renderização, contornos brancos KML nomeados como “(contorno)” ficam sob o traço correspondente de mesmo nome-base, tipo e grupo, quando são mais largos que ele. A fonte do Vermelho usa pares desse tipo para linhas, setas e elipses: inverter sua sobreposição encobre o miolo escuro e faz a feição parecer branca. Corrigir a ordem de desenho, mantendo cores, espessuras, dados e a ordem das demais camadas.

Na aba conjunta DIREx, os ícones do Azul conservam a apresentação original e os símbolos terrestres retangulares azuis do Vermelho recebem moldura de inimigo em losango vermelho. Isso identifica os partidos porque ambos os KMZ apresentam suas próprias tropas em azul. A conversão é feita no navegador, em memória e com cache por imagem: extrai o desenho interno sem girá-lo, substitui a moldura, conserva seu tracejado quando reconhecido e reposiciona os amplificadores externos para acomodar o losango. Preserva os elementos de escalão e hastes de comando; não modifica os arquivos nem as coordenadas. A proporção de imagem derivada é respeitada na renderização. As abas próprias conservam os símbolos originais. Imagens sem moldura terrestre retangular reconhecível, como rótulos de rios e terreno, ficam intactas; não aplicar recoloração genérica nem inventar equivalência de moldura aérea/naval. A identificação parte da origem do arquivo, não reclassifica semanticamente cada estimativa de inteligência.

Os mapas-base recebem `Referrer-Policy: strict-origin-when-cross-origin`, também configurada no Leaflet. A origem da aplicação acompanha o pedido dos mapas sem divulgar o caminho da página; remover essa referência causou bloqueio do provedor OSM.

A camada **Documentação de Exercício** é a referência original do caderno: conservar suas posições, nomes e simbologia. Deslocamentos das tropas pertencem às camadas operacionais. Quando houver uma edição equivocada da referência, recompor a documentação a partir da base preservada e recuperar as posições preparadas pelo partido em Mov Man, mantendo referências de estilos e imagens válidas e sem apagar trabalho operacional. Essa manutenção autorizada dos arquivos de origem é externa ao visualizador.

No KMZ Vermelho, a documentação original tem 1.396 feições. As 47 posições de tropas recuperadas ficam em **Mov Man → 0 · Dispositivo das tropas**, visíveis; Mov Man contém 337 feições e o arquivo completo, 1.920. As demais camadas operacionais foram preservadas. A publicação de origem foi conferida por download e hash, mantendo o ID do Drive para permitir a sincronização normal. Cópias de segurança e relatório de validação estão no espaço de trabalho da correção, fora do repositório.

## Interface e leitura de muitas camadas

O Card-DIREx é a referência visual. Login, menus e cabeçalho mantêm o acabamento metálico, os degradês e a transparência aprovados, para preservar continuidade entre as telas.

No login, fundo e sete emblemas são os mesmos arquivos do card; a camada de escurecimento é `#07101c40`. Posições e dimensões responsivas dos seis emblemas laterais acompanham o card, inclusive no celular. Compactar o conteúdo central e adaptá-lo à altura útil, sem esconder conteúdo para disfarçar rolagem. A autenticação e uma mensagem de erro devem continuar cabendo nas resoluções de notebook verificadas.

O cabeçalho exibe símbolo DIREx, ATLANTICADOR, subtítulo aprovado, versão em amarelo, identidade/perfil, Dia no Jogo, Hora no Jogo e DIREx AZUVER 2026. O suporte de senha aponta para `https://wa.me/5548991759586`.

- Camadas é a área principal de trabalho: busca, abas DIREx/Azul/Vermelho, linhas compactas de 22 px, área interna ligeiramente mais clara e margens. DIREx é a visão conjunta. Nela, as raízes ficam na ordem fixa **País Azul → País Vermelho → DIREx**; no mapa, a fonte DIREx é desenhada sob as fontes dos partidos, independentemente da ordem de download ou de preferências antigas.
- O painel vai até próximo do rodapé. O redimensionamento acompanha o ponteiro sem a transição de abertura; o acabamento tem base opaca para impedir vazamento visual pela borda.
- Agrupar/desagrupar e setas precisam ser evidentes. A engrenagem abre as mesmas ações do menu de contexto. Menus de ações cabem sem barras de rolagem; a árvore pode rolar para comportar muitas camadas.
- As janelas e o submenu de exportação usam borda sólida metálica de 4 px como base, impedindo que botões/transparência apareçam fora do contorno. O seletor Mapa Base tem largura suficiente para mostrar **Topográfica** inteira, sem truncamento. O rodapé foi conferido em dez larguras de 320 a 1.920 px, sem sobreposição entre grupos; em larguras menores que 1.321 px, distribuir os grupos em linhas para manter leitura. O rodapé separa o rótulo **Mapa Base** do seletor e mostra **Coordenadas** antes do botão UTM/GEO. No celular, reorganizar os grupos para manter leitura e acesso sem transbordamento. No desktop, rodapé em uma linha: Mapa Base e controles de grade à esquerda, coordenadas ao centro e sincronização à direita. Em telas pequenas, permitir reorganização em linhas para manter leitura e acesso.
- GEO e UTM do cursor aparecem simultaneamente, com espaço reservado e última leitura preservada ao passar o mouse pelos menus. Isso evita deslocamento da interface e perda desnecessária da referência.
- Zoom e rotação ficam em uma coluna no alto à direita, com espaço para as coordenadas das bordas. A escala tem três segmentos quadriculados, fundo dos controles e unidade fora da barra, à direita.

### Seleção inicial a cada abertura

Cada nova abertura começa na aba DIREx, com **Mov Man** do Azul e do Vermelho selecionadas e, na fonte DIREx, somente **Documentação de Exercício → 0 LIMITES E ÁREAS**. Habilitar também os ancestrais dessas pastas; as demais camadas começam desmarcadas. O enquadramento inicial usa as feições operacionais visíveis dos partidos, evitando afastar o mapa para incluir toda a documentação nacional e referências extracontinentais. O botão de enquadrar mantém sua função sobre todas as feições visíveis.

Essa seleção volta em toda abertura, por determinação expressa do usuário, para oferecer uma situação de partida comum. Durante a sessão, preservar os valores de visibilidade escolhidos pelo usuário quando os KMZ atualizam; não reaplicar o padrão a cada consulta de sincronização. Organização e nomes locais continuam sendo preferências independentes. Arquivos personalizados sem as pastas reconhecidas mantêm a visibilidade declarada na fonte, evitando uma tela vazia por falta de correspondência.

### Referência única na visão conjunta

Na aba DIREx (visão conjunta AZUVER), a documentação aparece somente na fonte DIREx. As pastas Documentação de Exercício dos partidos e suas descendentes ficam ocultas tanto na árvore como no desenho. Nas abas Azul e Vermelho, os arquivos próprios continuam completos, incluindo a documentação e suas preferências de visibilidade. Alternar abas não altera arquivos, posição de camadas nem os valores de visibilidade guardados para cada fonte. O reconhecimento usa o caminho de origem, para uma renomeação local não reintroduzir as cópias.

A separação evita desenhar duas bases repetidas por cima da manobra e mantém a referência original sob as operações. A fonte DIREx participa das mesmas consultas periódicas, cache válido, autenticação e indicação GDH. A ausência ou falha da nova fonte deve aparecer no estado de sincronização; não confundir a remoção das duplicações da visão com exclusão de dados dos partidos.

A ativação no RPi requer o código novo de servidor e um reinício somente de `atlanticador.service` após o pull, para liberar as rotas DIREx e aplicar a migração da configuração padrão. O túnel não precisa reiniciar. O arquivo no Drive já existe; o código foi publicado no GitHub no commit de implementação `bb4276f`, mas sua instalação no RPi ainda precisa ser realizada e verificada.

### Submenu de exportação e imagem do mapa

**Exportar** apresenta duas ferramentas: **Imagem do mapa** e **Lista de coordenadas**. A primeira reúne PNG, GeoTIFF e KMZ conforme solicitação expressa do usuário. O submenu fecha ao escolher a ferramenta, clicar fora ou pressionar Esc; as janelas permitem cancelar. A exportação ocorre no navegador e não reescreve o servidor ou as fontes.

PNG e GeoTIFF usam o enquadramento corrente, com a rotação, camadas, símbolos, tamanho e transparência de apresentação. Os menus não entram na imagem. A opção de incluir grade e escala começa ativada; a escala mantém o comprimento correspondente à distância indicada. Atribuições do mapa-base permanecem na imagem. Resoluções de largura: 2.048, 4.096 (padrão) e até 8.192 pixels; a proporção é mantida e a dimensão efetiva aparece antes de baixar. Limitar o raster a 24 milhões de pixels e 8.192 pixels por lado para conter o consumo de memória no equipamento do usuário. Esse limite pode reduzir a largura pedida, especialmente em telas altas.

Vetores e textos são renderizados na resolução final. Tiles de mapa-base e imagens raster de calungas mantêm o detalhe da fonte: ampliar o arquivo não cria informação nova. Reutilizar somente o enquadramento/nível já carregado, sem buscar tiles em zoom superior, baixar regiões para uso offline ou fabricar detalhe. As imagens são incorporadas antes da composição em canvas. Caso uma imagem falhe, informar a falha e oferecer nova tentativa ou “Sem base”, em vez de entregar um mapa com conteúdo ausente. Cancelar aborta as requisições em andamento. A composição e compressão consomem memória/CPU do navegador, não do RPi.

**Desenhar porção do mapa** fecha temporariamente a janela e permite arrastar um retângulo sobre o mapa, com mouse ou eventos de ponteiro. Durante a seleção, esconder painéis/controles que encobririam o mapa e suspender somente as interações que estavam ativas. Concluir reabre a janela com a dimensão do recorte; Esc ou Cancelar recorte restaura a janela sem substituir a escolha anterior. A área mínima é 80 × 60 pixels. Há ações para redesenhar e voltar à tela inteira. Mover, girar ou redimensionar o mapa invalida o recorte anterior, porque sua referência é a posição na tela. O recorte aplica-se a PNG/GeoTIFF, não à seleção de camadas do KMZ.

Na exportação recortada, deslocar também os tiles e o viewBox dos vetores; não apenas cortar uma captura ampliada depois de renderizar. A resolução é calculada para a proporção do retângulo. Recalcular a escala no centro da porção e usar seus cantos reais na matriz geográfica do GeoTIFF, inclusive com rotação. Grade fora do retângulo fica cortada como o restante da imagem; os rótulos originalmente nas margens externas do mapa não são reposicionados como uma nova moldura.

GeoTIFF usa RGBA com compressão Deflate, sistema projetado **EPSG:3857 (Web Mercator)**, **PixelIsArea** e transformação afim completa em ModelTransformationTag para conservar também a rotação. Não aplicar somente um retângulo norte-acima a uma imagem girada. A geração segue os campos do [GeoTIFF 1.1 do OGC](https://docs.ogc.org/is/19-008r4/19-008r4.pdf); não depende de programa ou biblioteca adicional no servidor.

KMZ exporta feições vetoriais, não uma captura raster. Permite **Camadas visíveis** ou **Selecionadas na árvore** (incluindo descendentes visíveis de grupos selecionados). Respeitar a aba, busca, ancestrais ocultos e supressão das cópias de documentação. Seleção vazia desabilita o download; não incluir outros ramos silenciosamente. Exportar pontos, linhas e áreas, árvore de pastas, nomes/descrições, cores/estilos KML suportados e coordenadas originais. Incorporar os símbolos como PNG no ZIP, incluindo a moldura inimiga do Vermelho na visão DIREx; não deixar dependências de sessão ou `/api/icons/`. Tamanho/transparência ficam registrados na cópia, enquanto a dispersão em estrela não desloca as coordenadas. Mapa-base e grade não integram o KMZ vetorial; traços, setas e outros efeitos sem equivalência KML podem variar no Google Earth.

Validação local: download de PNG 4.096 px; GeoTIFF 2.048 px com verificação da matriz girada, centro em metros, GeoKeys e pixels descomprimidos; leitura independente pelo Pillow; KMZ autocontido reimportado com pontos, linhas, áreas e ícones, conferidos também por pixels azuis/vermelhos. Testes usam tiles sintéticos para evitar baixar mapas em massa e cobrem seleção vazia, seleção de grupo, falha de imagem, cancelamento e layout desktop/celular. PNG e GeoTIFF foram inspecionados visualmente. O recorte foi testado por arrasto real no navegador, com dimensões do PNG e origem geográfica do GeoTIFF girado conferidas; leitura independente do raster recortado e cancelamento também foram verificados. Consultas HEAD pontuais confirmaram CORS nos endpoints atuais OpenTopoMap/OSM, sem constituir garantia futura de disponibilidade dos provedores. Os testes de animação devem ser executados isoladamente quando dependem de duração de quadros; um teste concorrente apresentou instabilidade de tempo e passou na execução isolada, sem alteração no código do zoom.

### Exportação da lista de pontos

**Exportar → Lista de coordenadas** abre uma janela para baixar CSV com nome, fonte, caminho da camada, índice do ponto e coordenadas geográficas decimais e UTM WGS84 (fuso, hemisfério, leste e norte). A unidade de linha é cada posição pontual: geometrias multiponto geram uma linha por posição. Não deduplicar pontos iguais de camadas distintas, porque o usuário autorizou referências repetidas e elas pertencem a contextos diferentes. Linhas e áreas nunca entram na lista.

Usar a cena da aba atual depois da aplicação da busca e dos controles de visibilidade, incluindo os ancestrais. Camadas ocultas, cópias de documentação suprimidas na visão conjunta e pontos com opacidade zero ficam excluídos. Por padrão, a lista inclui todos os pontos dessas camadas, mesmo fora do trecho do mapa na tela. A opção **Somente pontos no enquadramento atual** restringe pelas âncoras projetadas na área do mapa, considerando a rotação. A contagem e o arquivo são calculados da cena corrente; lista vazia desabilita o download.

Exportar sempre a coordenada original da feição, sem usar a posição temporária do símbolo em estrela ou deslocamento de rótulo. Latitudes fora da cobertura UTM conservam GEO com campos UTM vazios. O CSV usa UTF-8 com BOM, separador ponto e vírgula e vírgula decimal para abrir no Excel em português; textos provenientes do KMZ recebem proteção contra interpretação como fórmula. O arquivo é gerado no navegador, sem modificar ou enviar os KMZ.

Validação local: testes unitários cobrem seleção, coordenadas, multipontos, duplicações, valores inválidos, latitudes polares, CSV e fórmulas. Teste de navegador confere o download real, filtros, recorte/rotação, cancelamento, lista vazia, transparência e dimensões desktop/celular; os 24 fluxos existentes do visualizador continuam passando. Exportação publicada no GitHub com a implementação `bb4276f`; instalação e teste no RPi ainda pendentes.

### Grades

O mapa-base inicial é OpenTopoMap (Topográfica); Ruas e Sem base continuam disponíveis durante a sessão. O relevo topográfico é a referência inicial escolhida pelo usuário.

UTM/GEO escolhe a referência. Grades On/Off/Auto controla as linhas: On as mantém, Off as oculta e Auto as mostra a partir do zoom 5. As coordenadas nas bordas permanecem com Off. No modo geográfico, zoom 5 usa intervalos de 5°; os dois eixos usam o mesmo intervalo angular para evitar meridianos menos frequentes que paralelos. A graduação fica acima das feições para continuar legível.

### Tamanho e transparência

Os dois controles ficam lado a lado no rodapé de Camadas e afetam somente a apresentação:

- Tamanho: 50–300% para calungas e objetos e seus textos, incluindo texto dentro das imagens. Passos de 10%; clicar no valor restaura 100%. Não amplia áreas geográficas nem larguras de linhas.
- Transparência: 0% mantém a aparência original; 100% oculta somente linhas e áreas. Calungas e objetos permanecem visíveis, clicáveis e disponíveis na lista de coordenadas. A mesma separação vale para o KMZ exportado. Passos de 5%; clicar no valor restaura 0%. Respeitar opacidades da fonte; mapa-base e grade não são afetados.

Ambos voltam ao padrão ao recarregar. São recursos temporários de leitura, independentes de zoom e da edição de dados.

### Dispersão em estrela

Reconhecer grupos próximos ao clicar no símbolo ou no nome, mesmo quando outras geometrias interceptam o clique. Para símbolos pequenos, a seleção usa vizinhança mínima de 32 px.

Calcular o ponto médio das posições originais e ordenar as feições pela direção em relação a ele. Distribuir os destinos em setores de 360°/N, escolhendo a associação circular de menor comprimento total das ligações. Trocar pares que ainda se cruzem quando isso encurta as ligações. A finalidade é manter a direção geral de cada feição e reduzir cruzamentos, sem prometer eliminação em qualquer configuração. Empates em posições coincidentes têm resolução estável; o conjunto se ajusta à área disponível.

As ligações apontam para as posições originais; somente a posição gráfica é temporária. Clicar em uma feição expandida mostra seu nome. Clique no mapa, Esc, movimento, zoom, rotação e mudança de camadas recolhem a estrela. **Fechar a estrela ao dar zoom é comportamento esperado.**

O aviso fica ao lado da escala, no canto inferior direito, e desaparece em três segundos ou ao recolher a estrela. Recolher a estrela não deve apagar um aviso de erro independente.

### Suavização do zoom

O salto observado decorria de tempos diferentes: o Leaflet animava o mapa-base por cerca de 250 ms e a camada SVG só mudava de posição ao final. No teste isolado, um ícone conservou 32 px de largura, mas sua posição mudou 125 px de uma vez.

A decisão é transformar o desenho existente junto com o mapa, usando os mesmos 250 ms e a mesma curva de aceleração. Não reconstruir milhares de feições a cada quadro. No término, redesenhar na projeção final e restaurar o tamanho de tela dos símbolos. O desenho cresce ou diminui temporariamente durante a transição; esse retorno de tamanho é um limite conhecido da solução escolhida. Coordenadas nas bordas e controles permanecem fixos.

Validado em navegador com mapa girado e com Sem base. A fluidez dos KMZ completos no RPi ainda requer confirmação no aparelho; não confundir aprovação do teste isolado com medição de desempenho real.

## Calendário e hora do jogo

Seguir o slide 20 de [Regras do Jogo](https://docs.google.com/presentation/d/1EkB1n5TK9qeeC5gK8NQtjfKBc9LPiHbjAhP8msjUQwc/edit), com referências confirmadas pelo usuário:

| Dia real de 2026 | Dia no jogo | Referência exibida |
|---|---|---|
| 29 OUT | 29 OUT | X−2 |
| 30 OUT | 30 OUT | X−1 |
| 31 OUT a 2 NOV | Sem jornada | Pausa |
| 3 NOV | 31 OUT | X+1 |
| 4 NOV | 1 NOV | X+2 |
| 5 NOV | 2 NOV | X+3 |

O “X figurado” de 2 NOV não cria uma jornada ativa. Antes das jornadas, mostrar Pré-jogo; depois, Encerrado.

Nas jornadas ativas, usar Brasília: até 08h reais, 00:00 no jogo; entre 08h e antes de 16h, cada minuto real equivale a três minutos de jogo. Exemplos: 08h → 00h; 09h → 03h; 12h → 12h; 15h → 21h. Às 16h volta a 00:00 e permanece assim fora da jornada. Em dias sem jornada, 00:00. Atualizar a cada segundo e ao voltar à aba, independentemente do fuso do visitante. O relógio é calculado no navegador, portanto depende de o relógio do dispositivo estar correto.

## Implantação e acesso externo

Configuração realizada com o usuário em 27 OUT 2026; esta consolidação não executou nova inspeção remota. O código está no GitHub em `ksgrande88/atlanticador`; cópia Windows em `D:\Dropbox\Adriano\python\atlanticador` e cópia RPi em `/home/ksgrande88/atlanticador`. Nem todo commit enviado ao GitHub está automaticamente instalado no RPi.

O servidor foi confirmado ativo como `atlanticador.service`, habilitado para iniciar com o sistema. O túnel foi configurado como `atlanticador-tunnel.service` e gerou o link externo. Ambos foram configurados para independência dos terminais SSH e recuperação de falha. O reinício completo do aparelho ainda não foi confirmado nesta sessão.

| Serviço | Execução configurada |
|---|---|
| `atlanticador.service` | `/usr/bin/python3 -u /home/ksgrande88/atlanticador/serve.py --secure-cookie` |
| `atlanticador-tunnel.service` | `/usr/local/bin/cloudflared tunnel --no-autoupdate --url http://127.0.0.1:8787` |

As unidades ficam em `/etc/systemd/system/`, executam como `ksgrande88` e são habilitadas em `multi-user.target`. O servidor usa `WorkingDirectory=/home/ksgrande88/atlanticador`, `Restart=on-failure`, `RestartSec=5` e `UMask=0077`. O túnel espera a rede/servidor e usa `Restart=always`, `RestartSec=10`.

**Cloudflare Tunnel** publica HTTPS e encaminha para o servidor restrito a `127.0.0.1:8787`, sem abertura de portas no modem. **Tailscale + SSH** é o caminho de administração remota do RPi; o visitante do site não precisa instalar Tailscale. A conta do servidor é `ksgrande88` e o hostname é `rpi5`. O último IP Tailscale conhecido é `100.72.95.20`; confirmar a conectividade antes de diagnosticar a aplicação.

Foi escolhido Quick Tunnel gratuito para o teste, pois ainda não há domínio próprio. O endereço `trycloudflare.com` é temporário, muda quando o túnel reinicia e não tem garantia de disponibilidade. Um endereço fixo por esse caminho requer domínio próprio. Manter RPi ligado, conectado à rede e com internet para acessar de fora.

O link está no primeiro item de Cartas/KMZ do Card-DIREx: **Atlanticador - Jogo de Guerra ao vivo**, no repositório `ksgrande88/Card-DIREx`. Se o endereço mudar, atualizar esse destino; o card não descobre o novo link automaticamente.

### Administração no RPi

No Git Bash do Windows, entrar com `ssh ksgrande88@rpi5`. Os comandos abaixo são executados **dentro do RPi**:

```bash
systemctl status atlanticador atlanticador-tunnel --no-pager
journalctl -u atlanticador -n 50 --no-pager
journalctl -u atlanticador-tunnel -b --no-pager | grep 'https://.*trycloudflare.com' | tail -n 1
```

Para atualizar, preservar alterações locais antes de prosseguir se o primeiro comando as mostrar:

```bash
cd ~/atlanticador
git status --short --branch
git pull --ff-only origin main
```

Mudanças apenas em HTML/CSS/JavaScript: recarregar o navegador com Ctrl+F5. Mudanças no servidor ou no cadastro: reiniciar **somente** o servidor com `sudo systemctl restart atlanticador`, o que encerra sessões existentes. Não reiniciar o túnel para atualizar a aplicação: isso troca desnecessariamente o link temporário.

O cadastro não vem pelo Git. Para sua transferência inicial, criar `~/atlanticador/data` no RPi; em outra janela, **no Git Bash do Windows**, usar:

```bash
scp /d/Dropbox/Adriano/python/atlanticador/data/accounts.json ksgrande88@rpi5:~/atlanticador/data/accounts.json
```

Uma transferência posterior substitui o cadastro remoto: conferir antes se ele possui alterações a preservar. Para teste local de desenvolvimento, `python3 serve.py` sem `--secure-cookie` usa HTTP em loopback. A implantação pública usa o serviço com `--secure-cookie`; não usar o login HTTP de um túnel SSH como verificação desse cookie HTTPS.

## Evidências e próximos critérios de validação

- O acesso público apresentou a tela de login; sem sessão, as APIs de sessão e de ambos os KMZ responderam 401. O usuário confirmou funcionamento e agilidade no link externo. O teste específico por dados móveis ficou pendente por falta de sinal.
- Validações locais já executadas: 19 testes de servidor/configuração, 66 testes de lógica, 24 fluxos do visualizador, conferência de cartografia e teste específico das três fontes. Este último cobre árvore, sobreposição, abas próprias, seleção inicial a cada abertura, preservação da escolha durante atualização, recarga e celular. A conferência com os KMZ reais encontrou 12.770 elementos de desenho nas três fontes, uma única documentação na árvore e nenhuma cópia de referência dos partidos no desenho conjunto; a composição foi inspecionada visualmente. Os testes de navegador usam contas fictícias isoladas e evitam download em massa de mapas-base.
- Login verificado sem rolagem, inclusive com erro, em 1920×1080, 1366×768, 1366×650, 1280×600, 1093×550, 1093×530, 390×760, 360×640 e 320×568. A composição foi comparada ao card publicado e inspecionada visualmente.
- Pendências: confirmar reinício/autonomia dos serviços e acesso de fora da rede; aprofundar a conferência da fluidez do zoom e da legibilidade com KMZ completos no RPi; provisionar os partidos somente após conferir suas contas e o fechamento; autorizar escrita no Drive e validar publicação antes da ativação operacional; definir endereço permanente se necessário.

Para repetir as verificações locais pertinentes:

```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
npm test
node tests/viewer-browser-check.mjs
node tests/login-browser-check.mjs
node tests/cartography-browser-check.mjs
node tests/direx-source-browser-check.mjs
node tests/point-export-browser-check.mjs
node tests/map-export-browser-check.mjs
node tests/situation-browser-check.mjs
```

Os testes de navegador precisam de Playwright, navegador e Python disponíveis, ou das variáveis `ATLANTICADOR_PLAYWRIGHT_MODULE`, `ATLANTICADOR_BROWSER_PATH` e `ATLANTICADOR_PYTHON`. Os testes antigos do editor continuam disponíveis por `npm run test:browser`. Em `login-browser-check.mjs`, `ATLANTICADOR_CARD_REFERENCE` pode apontar para uma cópia HTML do card para repetir a comparação.

## Conferência da manobra informacional

A imagem dos pontos 1–28 e estruturas A/B foi confrontada com nomes, caminhos e descrições dos 1.396 Placemark da referência DIREx. Há correspondências para cidades, instalações, sindicatos, focos étnicos, enchentes, MPL e PCS; a presença de um lugar não comprova automaticamente que a função atribuída pelos planos também esteja representada. Não foram localizados AOGI COBRA, a usina ITÁ, a rede de micro-ondas de Azul, as emissões de TV do sudoeste de TOPÁZIO e as estruturas integradas de evacuação/Ass Civ dos planos. Outros pontos têm correspondência parcial. O relatório detalhado está no espaço AZUVER em `output/atlanticador-1.0/conferencia-manobra-informacional.md`. Essa conferência registra a base original anterior à incorporação. Por instrução posterior do usuário, foi criada no mesmo KMZ uma pasta independente **Pontos de Interesse**, admitindo repetição de feições, sem alterar a documentação-base.

### Pontos de Interesse

A pasta **Pontos de Interesse**, na raiz do KMZ DIREx, reúne os temas 1–28 e as estruturas A/B do quadro de manobra informacional de 21 OUT 26, versão 2. São 84 novas feições (incluindo múltiplas localidades por tema, referências dos órgãos e fluxos marítimos esquemáticos), totalizando 1.480 Placemark. Os marcadores numerados e A/B usam PNG incorporado ao KMZ. A pasta fica acima da documentação na ordem de apresentação para os símbolos não serem encobertos pelos preenchimentos territoriais.

Quando existe uma feição correspondente, a posição é copiada da base. Órgãos previstos em cidades usam referência urbana, sem alegar posição exata da instalação. ITÁ/SC, os pontos de entrada dos corredores em TUPI PAULISTA/REGISTRO e a região de influência de TV têm localização aproximada explicitada; o marcador da rede de micro-ondas de AZUL usa RIBEIRÃO BONITO como referência regional, sem inventar sítios ou traçado. As estruturas A/B são referências funcionais: não foram desenhados itinerários de evacuação ou corredores rodoviários sem traçado confirmado. A informação temática vem do documento de exercício fornecido, não de verificação de instalações reais.

A pasta começa desmarcada para preservar a seleção inicial de Mov Man + Limites e Áreas. Ativá-la não depende de alterações no código. O arquivo foi substituído no mesmo ID do Drive, com cópia de segurança da versão anterior, preservação integral do conteúdo da documentação original e conferência por download/hash. A abertura e ativação no visualizador foram testadas com conta fictícia, incluindo símbolos incorporados e ordem de desenho. O aparecimento no RPi depende de ele já estar executando a versão que inclui a terceira fonte DIREx; não confundir a publicação do KMZ com atualização do programa remoto.

## Continuidade dos trabalhos

O usuário informou ter atualizado e testado no RPi em 27 OUT, com avaliação positiva. Isso registra o teste de uso no aparelho, mas não substitui as verificações específicas de reinício, acesso por dados móveis ou desempenho em todas as situações.

Para a próxima sessão, prevista para 28 OUT: ampliar os testes, explorar a abertura de algumas abas/áreas da interface, avaliar importação e edições simples e conferir a versão mobile em aparelho real. Importação permanece adiada. A edição oficial por eventos foi expressamente autorizada em 28 OUT, conforme as regras abaixo.

Fluxo de trabalho combinado: executar ajustes e testes localmente e aguardar o usuário pedir commit. Conforme confirmação expressa do usuário, “commit” inclui criar o commit e enviá-lo ao GitHub; não exigir uma autorização adicional para o push correspondente. A implantação no RPi continua sendo uma etapa separada. Manter neste Markdown as decisões fundamentadas e os limites de validação. O commit de encerramento de 27 OUT foi solicitado expressamente.

Validação local em 28 OUT: contornos escuros sobre o halo, OpenTopoMap inicial e moldura de inimigo do Vermelho na visão conjunta passaram na conferência de navegador e pixels, preservando amplificadores e a cena original ao alternar abas. Na cópia local do KMZ Vermelho foram reconhecidos e convertidos 38 símbolos terrestres; cinco rótulos azuis não militares foram preservados. A comparação visual incluiu infantaria tracejada e posto de comando. Também passaram 52 testes de lógica e 24 fluxos do visualizador. A implantação desses ajustes no RPi depende de atualizar sua cópia do repositório e recarregar o navegador; a validação local não confirma essa instalação remota.


## Cards dos partidos e primeiro ingresso — 29 OUT 2026

Implementação local, ainda sem publicação no GitHub/RPi: páginas públicas `/azul` e `/vermelho`, cada uma com seu símbolo original extraído do slide 8 da apresentação `1EkB1n5TK9qeeC5gK8NQtjfKBc9LPiHbjAhP8msjUQwc`. Azul: Comando Operacional Conjunto Cobra. Vermelho: Guardião Vermelho. A apresentação foi somente lida. Os cards reutilizam o fundo, as cores e o acabamento do login existente, com aviso explícito de que os partidos por enquanto NÃO FAZEM ALTERAÇÕES no jogo.

O popup inicial informa login no formato posto+nome (`majfulano`) e senha inicial como CPF de 11 dígitos, sem pontuação, preservando zeros à esquerda. Fechar pelo botão ou Escape solicita ao servidor uma janela de primeiro ingresso de 30 segundos e só então fecha o popup. A janela é um token aleatório em cookie HttpOnly, SameSite Strict, limitado ao partido e consumido na autenticação inicial. A contagem visual usa relógio monotônico; a decisão de expiração é do servidor. Alterar o relógio/JavaScript do navegador não prorroga o prazo. Senha incorreta não consome a janela. Regra final, alterada a pedido do usuário: login válido com senha errada bloqueia a conta; ao expirar, o login válido informado também é bloqueado até liberação da DIREx. O login é acompanhado durante o preenchimento, sem guardar a senha. Campo vazio ou login desconhecido não bloqueia terceiros por aproximação. Não é necessário enviar o formulário para o bloqueio por prazo: o servidor verifica as janelas a cada segundo.

**Limite da medida:** o prazo não comprova identidade: quem já conhece CPF alheio pode tentar usá-lo. A regra expressamente escolhida pelo usuário também permite a alguém bloquear outra conta sabendo apenas seu login; isso foi informado antes da implementação. Não apresentar o prazo como garantia contra personificação. Não houve inclusão de outro fator ou alteração da forma de provisionar os CPFs.

Uma conta Azul/Vermelho com `password_kind=cpf` autenticada recebe sessão restrita de até dez minutos e o popup **TROCA DE SENHA OBRIGATÓRIA**. Não é possível dispensá-lo por Escape. O servidor bloqueia dados, módulos do mapa e operações enquanto a senha não for trocada, inclusive em chamadas diretas, não apenas na interface. A nova senha precisa ter de 8 a 128 caracteres e diferir da inicial; a interface exige confirmação. Os horários da janela não limitam a digitação da nova senha: os 30 segundos são para autenticar, contados desde o fechamento das instruções.

A nova senha é armazenada somente como hash PBKDF2 com sal aleatório, no cadastro SQLite quando migrado, ou no JSON por substituição atômica quando não migrado. Preservam-se perfis e vínculos existentes. A troca invalida sessões anteriores e renova token e CSRF. Uma segunda sessão pendente não pode sobrescrever uma senha já trocada. Nos acessos seguintes usa-se a senha pessoal, sem prazo de 30 segundos nem nova exigência de troca. DIREx e tutores não recebem essa exigência.

As regras existentes de habilitação dos partidos, fechamento e segregação das fontes não foram flexibilizadas. Estas alterações não habilitam contas, não mudam funções nem efetuam qualquer evento ou confirmação real. Cadastro operacional e banco real não foram modificados. O RPi precisa receber o código e reiniciar somente `atlanticador.service`; não reiniciar o túnel. Trocas feitas no RPi passam a integrar seu banco/cadastro local, não o Git nem automaticamente outro servidor.

Validação dirigida em dez cenários com contas fictícias: páginas/ícones públicos, exigência da janela, expiração e vínculo ao partido, bloqueio antes da troca, persistência JSON e SQLite, validação/CSRF, duas sessões concorrentes, DIREx preservada e segregação após troca, e fluxo real de navegador. A persistência SQLite passou após corrigir o fechamento da conexão; repetiu-se somente esse caso. Conferência visual desktop 1366x768 e móvel 390x844. Testes permanentes: `tests/test_first_entry.py`; o cenário de navegador requer `ATLANTICADOR_BROWSER_CHECKS=1`, `ATLANTICADOR_NODE`, `ATLANTICADOR_PLAYWRIGHT_MODULE` e, se necessário, `ATLANTICADOR_CHROME`. Suíte completa reservada ao commit.


## Fechamento da versão 1.0 — 29 OUT 2026

Autorização explícita do usuário: commit online e atualização do RPi5 para v1.0. A identificação da interface e o pacote passam a 1.0/1.0.0. O commit reúne os ajustes de efeitos, prévia dos aprovadores, persistência de operações, marca D, recolhimento dos painéis, prioridade da fila de aprovação, card DIREx preservado e a nova entrada dos partidos. Seleção da direção: efeitos com um check vêm primeiro, dois checks ao final; zero checks não aparece na lista de Ch/SCh. O botão OK no rodapé das ferramentas apenas recolhe e preserva o preenchimento.

A raiz `/` agora apresenta um card de redirecionamento DIREx/Azul/Vermelho. O login anterior da DIREx foi preservado em `/login`; o card de links autenticado permanece em `/direx`. Os partidos usam `/azul` e `/vermelho`. O cabeçalho Cartas/KMZ foi preservado no card DIREx e somente ATLANTICADOR no primeiro link recebe ênfase.

### Bloqueios e liberação

`data/access.sqlite3` guarda bloqueios ativos, motivos e histórico nominal de liberação. É um banco privado separado da situação oficial e fica fora do Git. Guarda identidade funcional, partido, motivo e horários; não guarda CPF, senha, corpo da requisição ou token de janela em texto aberto. O token de janela é armazenado por hash. O histórico mostra as 500 ocorrências mais recentes na interface/CSV, mas os registros anteriores permanecem no banco.

A regra de senha errada aplica-se às contas dos partidos, inclusive depois da troca de senha. DIREx e tutores mantêm o controle anterior de tentativas. O prazo de 30 segundos se destina ao primeiro ingresso, ainda com CPF. O login válido preenchido é informado ao servidor conforme a digitação; atualizações fora de ordem são descartadas. Campo apagado/inválido ou de outro partido não gera bloqueio por tempo. Autenticar corretamente consome a janela. Bloqueios persistem após reiniciar o servidor e revogam sessões existentes da conta. Janelas expiradas identificadas também são verificadas pelo servidor após reinício. A sincronização do campo depende de o navegador conseguir enviar a identificação ao servidor; não é possível ao servidor ler um campo que nunca lhe foi transmitido.

Consulta em **Editar → Funções e publicação → Relatório de contas bloqueadas**, reservada a Ch/SCh DIREx. Exibe nome, posto, login, partido, motivo e horário de Brasília; permite baixar CSV e liberar a conta. A liberação mantém a senha e o histórico, registra nominalmente o responsável e cancela janelas antigas relacionadas. Não habilita cadastro desativado nem atribui poderes. Reabrir as instruções, sozinho, não libera uma conta bloqueada.

### Verificação de publicação e instalação

Suíte de commit: **94 testes Python e 72 testes JavaScript aprovados**. Os 19 roteiros de navegador `.mjs` passaram, além dos dois fluxos novos executados pela suíte Python (primeiro ingresso/troca e bloqueio/relatório/CSV/liberação). As cópias privadas dos KMZ completos renderizaram 12.882 feições, catálogo Azul 446/Vermelho 524/DIREx 1.480, zero espelhos duplicados e zero erros JavaScript. As falhas de rótulos/caminhos de testes anteriores foram atualizadas conforme os comportamentos aprovados, sem remover verificações funcionais. Somente os casos que falharam foram repetidos.

A tentativa de SSH para `ksgrande88@100.72.95.20` chegou ao servidor mas recebeu `Permission denied (publickey,password)`. Não há chave SSH local nem sessão de terminal autenticada disponível para este chat. Portanto a instalação remota permanece pendente de autenticação, independentemente do commit/push. O túnel Cloudflare não foi reiniciado; não modificar o endereço público ao atualizar o aplicativo.

Após autenticar no RPi:

```bash
cd ~/atlanticador
git status --short --branch
git pull --ff-only origin main
sudo systemctl restart atlanticador
systemctl status atlanticador --no-pager
git log -1 --oneline
curl -fsS http://127.0.0.1:8787/ | head -c 200
```

Conferir árvore limpa antes do pull; não usar reset ou sobrescrever dados locais para resolver divergência. Os três destinos de entrada devem responder HTTP 200; a interface autenticada deve mostrar Versão 1.0. Não copiar cadastro ou banco do PC sobre o RPi: senhas pessoais e bloqueios pertencem ao cadastro de cada instalação. Guardar `access.sqlite3` junto dos backups privados, além de `situation.sqlite3` e do cadastro, usando backup SQLite quando o serviço estiver ativo.


## Administrador de demonstração — majcasagrande — 29 OUT 2026

O usuário confirmou que sua conta é **majcasagrande / Maj CASAGRANDE** e autorizou uma exceção para aprovar e observar imediatamente a própria alteração. Os efeitos existentes no RPi foram expressamente identificados como oficiais: não apagar, reabrir ou substituir a base para demonstrar. A reconciliação dos KMZ atualizados permanece uma questão separada; este ajuste não retoma a sincronização e não modifica automaticamente nenhum efeito.

A permissão privada `admin_demo=true` preserva a função e célula originais. Ela só permite **Aprovar e efetivar agora · Admin** nos efeitos do próprio autor, ainda em rascunho/devolvido/em aprovação, com a situação já fechada. Não permite efetivar efeitos de outra pessoa, ignorar revisões, desconsiderar conflitos pendentes nem antecipar agendamentos futuros. Conflitos continuam exigindo conferência e fundamento. Os demais integrantes mantêm o fluxo de duas pessoas. A exceção tem identificação própria no efeito, aprovação marcada como `admin_override` e histórico nominal de efetivação administrativa; não simula duas aprovações distintas.

A capacidade é derivada do cadastro privado no servidor, e não de atributos enviados pelo navegador. Revogar o atributo retira o poder nas requisições seguintes. `scripts/admin_demo.py` habilita/revoga após backup privado em `data/account-backups/`, preserva vínculos e credenciais e registra o operador. Não enviar esses backups ao Git. A permissão não expira sozinha: revogar ao concluir a demonstração.

Habilitação local executada somente para majcasagrande, sem efetivar efeito operacional. Dez testes dirigidos aprovados (incluindo navegador com conta sintética). Suíte de commit após o ajuste: 104 testes Python e 72 JavaScript aprovados. O RPi ainda exige autenticação SSH; mudar a conta local não habilita a conta remota.

No RPi, após publicar este ajuste:

```bash
cd ~/atlanticador
git pull --ff-only origin main
python3 scripts/admin_demo.py majcasagrande --enable
sudo systemctl restart atlanticador
```

Recarregar o navegador. Criar um efeito, preencher sua descrição e alterações; usar **Aprovar e efetivar agora · Admin**. A alteração é oficial e tem efeito real: o programa não escolhe nem executa uma alteração de demonstração por conta própria. Para revogar:

```bash
cd ~/atlanticador
python3 scripts/admin_demo.py majcasagrande --disable
```

Não reiniciar o túnel. Não copiar cadastro ou banco local sobre o RPi.


## Incorporação excepcional de novas camadas após fechamento — 29 OUT 2026

O usuário confirmou a chegada de Op Esp Azul e Ass Civ Vermelho aos KMZ do Drive, ainda ausentes no Atlanticador. Conferência das fontes: Azul atualizado em 29 OUT às 11h50min57s de Brasília, SHA-256 `8fcf8aff5a6113ecec65c5bb3b3b8bd6912098795b98fa5afa9daa0785836ef3`, com **11 feições** na pasta `Op Esp`; Vermelho atualizado às 13h07min10s, SHA-256 `0304fffd37e83eb2bdf837a6be893239c53ee93341ba942faf15cd663023118d`, com **3 feições** em `Com Soc/Op Info/As Civ`. Ambas as pastas estavam vazias na base local congelada. O congelamento impede novas consultas ao Drive; isso continuou válido após conceder admin de demonstração.

Foi preparado `scripts/import_official_layers.py` para uma incorporação controlada **somente em camadas antes vazias ou ausentes**, sem reabrir a situação. O comando não reindexa as feições antigas: isso é essencial porque o identificador original depende de ordinal, caminho e nome, e uma reindexação completa poderia desvincular efeitos e histórico. Somente os novos elementos recebem IDs; estilos e recursos usados são incorporados com prefixo próprio para evitar colisões. A origem é lida da configuração privada existente, sem aceitar URLs arbitrárias do navegador.

Por padrão, executa somente conferência; `--apply` aplica. Antes da escrita, gera backup SQLite consistente e cópia do KMZ anterior em `data/situation-backups/`. A transação insere os novos elementos e recompõe os snapshots dos partidos e o espelho DIREx, preservando os estados oficiais existentes. Os IDs de propostas pendentes permanecem válidos. Caso a publicação dos snapshots falhe, a transação é revertida. Recusa camadas de destino já preenchidas, pastas ambíguas, IDs em colisão, estilos/recursos ausentes e fontes alteradas durante a conferência. Não substitui nem reconcilia camadas já preenchidas.

Validação: dez testes dirigidos aprovados, incluindo preservação de estado e aprovação pendente após importação; suíte Python de commit com **114 testes aprovados**. Ensaio com os KMZ reais em uma cópia temporária acrescentou as 14 feições e manteve idênticos os 2.629 elementos anteriores. Em seguida, aplicação autorizada na instalação local: 11 + 3 feições importadas. A comparação da base aplicada com o backup confirmou byte a byte os registros anteriores de todos os 2.629 elementos; nenhum efeito oficial foi descartado ou alterado.

A aplicação local não atualiza o RPi. Após publicar o script, executar no próprio RPi:

```bash
cd ~/atlanticador
git pull --ff-only origin main
python3 scripts/import_official_layers.py --layer "azul:Op Esp" --layer "vermelho:Com Soc/Op Info/As Civ" --apply
```

O script baixa os dois KMZ configurados e aplica as duas camadas em uma transação. Conferir a saída com as contagens esperadas. Se uma pasta já estiver preenchida no RPi, ele recusa a substituição; não contornar a proteção removendo dados. O servidor consulta os snapshots no banco e o navegador deve receber a nova versão na próxima consulta (ou ao recarregar a página); não é necessário reiniciar o túnel. Ativar as respectivas pastas na árvore para desenhá-las: a importação não altera as preferências de visibilidade da sessão.

Não houve aplicação no RPi por este chat, pois a autenticação SSH automática continua indisponível. Não atribuir atualização remota à aplicação local. O congelamento permanece ativo: outras alterações futuras dos KMZ não passarão automaticamente a valer na situação oficial. A reconciliação de camadas existentes exige um fluxo próprio, preservando os efeitos já efetivados.


## Ajustes finais antes da divulgação — 29 OUT 2026

Pedido explícito: capacidade restante no símbolo, desfazer somente os efeitos de demonstração indicados, exigir troca de senha da DIREx no próximo acesso, commit geral e implantação no RPi. **Validação desta rodada limitada às verificações simples a pedido do usuário, inclusive na etapa de commit**; não executar novamente a suíte completa.

### Capacidade restante

O valor interno continua representando degradação acumulada de 0–100. A marca visual passa de `(-10%)` para **90%**, calculada como `100 − degradação`. Isso vale para o mapa, prévia e símbolos dos KMZ oficial e exportado pelo navegador. Os PNG `remaining-0.png` a `remaining-100.png` são ativos estáticos, sem nova dependência no servidor. Uma tropa sem degradação continua sem selo percentual para não poluir a carta; Ntz/Blq/Destr/Cfm mantêm suas indicações próprias.

### Reversão específica da demonstração

O usuário indicou visual e nominalmente **Efeito 2 - Coordenação** e **Efeito 1 - Mov Man**, ambos em vigor no RPi. O comando `scripts/revert_demo_effects.py` atua somente nesses nomes, exige identificação única e mantém os registros, aprovações e auditoria; muda o estado do efeito para **Revertido**, registrando responsável e horário. Restaura posição, degradação, condição e confirmação anteriores. Remove apenas adições pertencentes ao efeito revertido, se não houver alteração ou dependência posterior. Gera backup SQLite consistente antes da escrita.

Não reduz a revisão interna dos elementos: incrementa-a para que propostas antigas sejam obrigadas a revisar a situação. Suprime a marca D residual quando não havia uma alteração oficial anterior à demonstração, mantendo os registros históricos. Os nomes e percentuais na lista não são apagados do histórico. O comando recusa a reversão se houver alteração oficial posterior no mesmo elemento ou dependência de uma adição; assim não desfaz arbitrariamente outros efeitos. Não modifica os novos elementos Op Esp Azul/Ass Civ Vermelho.

Esses efeitos não estão efetivados com os mesmos nomes na instalação local; as imagens do usuário se referem ao RPi. Por isso não foi simulada uma reversão na base operacional local. O fluxo foi exercitado apenas com dados fictícios.

### Troca obrigatória de senha DIREx

`scripts/require_direx_passwords.py --apply` marca as contas DIREx para troca obrigatória, preservando os hashes atuais, as funções, o admin de majcasagrande e os vínculos. Não inclui tutores nem partidos. A campanha `direx-2026-10-29-final` é executada somente uma vez por instalação; repetir o comando não volta a exigir troca de quem já a concluiu. Há backup privado e auditoria. A marca é removida ao salvar a nova senha e o servidor bloqueia o mapa até concluir a troca. O prazo de 30 segundos dos partidos não se aplica à DIREx.

Aplicação local concluída: **54 contas DIREx** marcadas, sem redefinir senhas. A quantidade do RPi será informada pelo comando executado naquele aparelho. Reiniciar o servidor encerra as sessões em memória, fazendo a exigência aparecer no próximo login.

### Verificação e implantação

Passaram seis testes Python dirigidos (capacidade no KMZ, campanha JSON/SQLite, reversão de efeitos sobrepostos, proteção contra alterações posteriores e simulação sem escrita), um teste JavaScript específico da exportação e uma conferência visual de **90%** com ausência de marcações residuais no elemento restaurado. Nenhum teste destrutivo usou a base real. Não houve execução de todas as suítes.

O SSH automático para `ksgrande88@100.72.95.20` continua recusando autenticação e não há terminal SSH autenticado disponível nas janelas deste computador. A publicação do código não executa a manutenção do banco remoto. No RPi:

```bash
cd ~/atlanticador
git pull --ff-only origin main
python3 scripts/revert_demo_effects.py --effect "Efeito 2 - Coordenação" --effect "Efeito 1 - Mov Man" --apply
python3 scripts/require_direx_passwords.py --apply
sudo systemctl restart atlanticador
```

Conferir a saída da reversão antes de prosseguir. Se houver alteração posterior, ela deve ser reconciliada, sem contornar a proteção. Repetir a reversão concluída apenas informa que os efeitos já foram revertidos. Não reiniciar o túnel nem copiar o banco local sobre o RPi. Depois de reiniciar, entrar com a senha atual, escolher a nova senha e conferir as três tropas mostradas na captura do usuário, suas posições e a retirada de Cfm/degradação de demonstração. A capacidade restante será visível nas próximas degradações reais.
