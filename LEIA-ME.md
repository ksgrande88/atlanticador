# Atlanticador

O Atlanticador roda em um computador que hospeda o exercício. As pessoas abrem o sistema pelo navegador. Cada instalação tem seu próprio cenário e seus próprios dados.

## Para a IA que vai orientar a instalação

Pergunte primeiro se o Atlanticador vai rodar no computador do responsável pelo exercício ou em um servidor mantido pela seção de informática. Confirme o sistema operacional. Oriente o operador em linguagem simples, uma etapa por vez. Use a estrutura do pacote para adaptar as ações ao ambiente e só avance quando o operador confirmar o que apareceu na tela. Se precisar diagnosticar um problema, peça a mensagem exibida, sem solicitar senhas ou cadastros do exercício.

## No computador do administrador

O computador precisa de Python 3.12 ou posterior e de um navegador. Extraia o ZIP para uma pasta em que o responsável possa gravar. No Windows, o arquivo `start-atlanticador.cmd` inicia o servidor. Com o servidor rodando, o operador abre [o endereço local](http://127.0.0.1:8787) e encontra **Criar cenário**. Ele escolhe o nome do exercício, o login e uma senha de pelo menos 12 caracteres para o administrador mestre. Depois de entrar, deve ver o nome do cenário no mapa.

Para uso em grupo, o computador precisa continuar ligado e acessível aos participantes. Primeiro conclua a criação local. Depois combine com a TI o endereço e a liberação de acesso na rede apropriada.

## Em servidor mantido pela TI

A TI recebe o mesmo pacote. O ponto de entrada é `serve.py` no modo `--scenario`. A configuração inicial é feita no próprio servidor, pelo endereço local, antes da abertura do acesso pela rede. A TI pode usar uma sessão local ou um túnel que preserve esse endereço. Depois da criação, a TI define como executar o processo como serviço e entrega ao responsável pelo exercício o endereço de acesso. Com HTTPS no proxy, habilite `--secure-cookie` no Atlanticador.

O servidor usa a pasta `scenario-data` por padrão. A TI pode escolher um local persistente com `--data-dir`. Em ambos os caminhos, preserve a pasta de dados inteira em atualizações e backups. O arquivo de marcação oculto nessa pasta também faz parte da instalação. Após reiniciar, o sistema deve pedir login e abrir o cenário já criado.

## O que está disponível nesta etapa

Após entrar como administrador, abra **Editar → Configurar cenário**. Informe o nome de cada país e grave os KMZ iniciais dos dois partidos e da DIREx. Confira as camadas no mapa antes de fechar a situação inicial pelo fluxo de controle do exercício. Até o fechamento, um novo envio substitui o KMZ do mesmo destino. Os nomes e as bases gravadas fazem parte dos dados do cenário.

Em **Importar → Importar operadores**, baixe o modelo CSV. Preencha `login`, `nome` e `partido`. A coluna `email` é opcional e aparece no cadastro administrativo quando preenchida. Use `azul`, `vermelho`, `direx` ou `tutor` no partido. Para Azul e Vermelho, o perfil pode ser `leitor`, `adjunto`, `chefe` ou `comandante`. Para a DIREx, deixe o perfil vazio e use `leitor`, `adjunto`, `chefe_celula` `sch_direx` ou `ch_direx` em `funcao`. Informe a `celula` para adjuntos e chefes de célula. O perfil padrão é de leitura. Use `estrutura`, `secao` e `cargo` para registrar o vínculo. O modelo traz 12 exemplos fictícios. Substitua ou apague essas linhas antes de importar a lista real.

Confira a prévia e grave o lote. Baixe o CSV das senhas iniciais ou imprima as folhas por partido antes de sair da página. Entregue cada senha ao operador correspondente. A senha inicial usa os caracteres do login em outra ordem. Quando só existe um caractere repetido, o sistema gera uma senha aleatória. Cada pessoa define uma senha própria no primeiro acesso. Os partidos Azul e Vermelho entram após o fechamento da situação inicial.

Em **Importar → Criar unidades**, baixe o CSV modelo e preencha `partido`, `numero`, `unidade`, `latitude` e `longitude`. Em `unidade`, use uma designação como BECmb, Fragata ou ETA. Para tropas terrestres, as colunas `escalao`, `funcao` e `natureza` também permitem informar a composição. Um CSV pode conter até 200 unidades de vários partidos. Use a chave do partido (como `azul` ou `vermelho`) ou o nome cadastrado. O modelo traz exemplos terrestres, navais e aéreos. O motor gera o SIDC a partir dos campos preenchidos. Coordenadas são em graus decimais, e o separador ponto e vírgula permite usar vírgula decimal. Posição gráfica, rotação, tamanho e identificador explícito são opcionais.

Os CSVs anteriores com códigos continuam aceitos. No novo modelo, use a função **Busca de Alvos** para gerar a marca BA e a coluna opcional `forca=fn` para acrescentar o distintivo de Fuzileiros Navais. A DIREx acompanha os dois partidos e vê as tropas vermelhas como losangos hostis. Na aba do Vermelho, suas próprias tropas usam o retângulo azul.

Para unidades terrestres do conjunto `10`, `tamanho_px` controla a largura do quadro da calunga. O padrão é 56 px a 100% na escala do mapa.

Escolha o destino e confira os erros por linha. **Visualizar no mapa (temporário)** abre o lote como rascunho local. **Baixar rascunho** gera um JSON para conferência posterior.

Antes do fechamento, o administrador mestre pode usar **Salvar na base do cenário** no CSV conferido ou em um rascunho gerado por esta versão. O lote é incorporado à base do destino e preserva as demais camadas. Use o mesmo nome de arquivo e o mesmo destino para substituir o lote. Identificadores repetidos em outros lotes do partido são recusados. Faça a importação dos KMZ iniciais antes de gravar as tropas, pois o envio de um novo KMZ em **Configurar cenário** substitui toda a base daquele destino.

As tropas passam à situação oficial quando a base inicial é fechada.

## Shapefile

Em **Importar**, selecione um ZIP com um único Shapefile. Inclua `.shp`, `.dbf` e `.prj` com o mesmo nome. Se disponíveis, inclua `.shx` e `.cpg`. Para uma base fornecida em RAR, compacte os componentes em ZIP. O servidor precisa de **pyshp** e **Shapely 2.1** para esta função.

A prévia aceita WGS84, SIRGAS 2000 geográfico e Web Mercator. O importador converte as coordenadas para a visualização em WGS84 e simplifica a geometria para o mapa. O ZIP de origem deve ser preservado para trabalhos que exijam a precisão original. O mapa mostra a contagem de registros e de vértices da prévia. **Adicionar ao mapa** abre a camada localmente para conferência.

Em **Importar → Criar cenário**, a montagem abre em uma caixa à esquerda no mapa atual. Em **Criar Instituições**, DIREx e os partidos Azul e Vermelho aparecem de saída. Instituições adicionais são destinos locais de montagem e aparecem como grupos em Camadas, na visão DIREx. Seus nomes são guardados no navegador. Abaixo, os botões **Importar países da América do Sul** e **Importar estados do Brasil** carregam as bases simplificadas diretamente na DIREx. Essas camadas locais duram até recarregar a página. As bases prontas foram derivadas de Mundo e BR-estados.

## Medições no mapa

Abra **Medir** e escolha linha reta, caminho, raio, área retangular ou área de polígono. Para guardar um raio como área editável, use **Criar área circular** num cenário independente. As áreas adicionadas em **Criar cenário** são camadas guardadas neste navegador para o cenário e a conta em uso.
