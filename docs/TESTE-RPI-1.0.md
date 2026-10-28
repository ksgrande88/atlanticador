# ATLANTICADOR — referência de decisões e operação

Consolidado em 27 OUT 2026. Este arquivo reúne as decisões vigentes, seus fundamentos e as instruções necessárias para continuar o projeto. É a referência de estado atual; não é um histórico de alterações. Atualizá-lo quando uma decisão mudar, preservando a justificativa e distinguindo implementação, teste local e confirmação no Raspberry.

## Produto e limites

O objetivo da versão 1.0 é disponibilizar um link web com login para visualizar os KMZ produzidos pelos partidos, navegar no mapa e mostrar ou esconder suas camadas. A indicação **“Versão 0.5 / Somente visualização”** é o rótulo aprovado para a interface em teste; não representa mudança da versão do pacote nem aceite final da 1.0.

Os KMZ são a fonte cartográfica. Tamanho, transparência, dispersão de símbolos e organização local da árvore servem à leitura e não reescrevem nem publicam alterações nos arquivos dos partidos. Isso mantém a responsabilidade sobre os dados com seus produtores.

Importar, Exportar, Editar e Mão Divina ficam visíveis e inativos. O submenu de ferramentas permanece. Edição, aprovação de propostas, composição/exportação e geração de calungas não integram o fluxo do MVP. O editor anterior está preservado em `frontend/editor.html`, protegido por login e sem ligação na interface principal.

O servidor usa Python 3.12+ e biblioteca padrão, com interface local em HTML/CSS/JavaScript e Leaflet. A solução dispensa uma instalação de dependências Python para executar no RPi. O aparelho confirmou Python 3.13.5 na implantação.

## Acesso e cadastro

| Perfil | Situação e acesso |
|---|---|
| DIREx | Implementado: visualiza Azul e Vermelho. |
| Tutor | Implementado: mesmo acesso geral de visualização. |
| Azul / Vermelho | Ainda sem contas e sem liberação nesta etapa. O requisito futuro é entregar somente os dados do próprio partido. |

A autorização pertence ao servidor. Esconder uma aba ou camada não protege dados que já foram entregues ao navegador; por isso, não habilitar partidos antes de implementar e testar a segregação dos arquivos e APIs. O perfil exibido é o da sessão, sem seletor livre de identidade.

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

O acompanhamento DIREx no Google Earth aponta para esses dois IDs. Os partidos devem atualizar os arquivos vigentes preservando os IDs; o servidor não escolhe automaticamente outro arquivo recém-enviado à pasta. Essa referência explícita evita carregar versões alternativas por nome ou data. A leitura pressupõe que os links autorizem o download; mudança de permissão pode interromper a atualização.

`config/sources.example.json` inicializa `data/sources.json` somente se a configuração privada não existir. O servidor consulta as fontes ao iniciar e a cada 60 segundos; o navegador verifica o estado a cada 15 segundos. A atualização leva normalmente até cerca de 75 segundos mais download e processamento. É consulta periódica, não transmissão instantânea.

As cópias recebidas são validadas e mantidas em `data/kmz-cache`. Se o download ou a validação falhar, preservar a última versão válida e informar a falha, em vez de esvaziar o mapa. Os arquivos originais não são alterados. `--no-sync` usa o cache, `--data-dir` seleciona a pasta privada e `--sync-interval` aceita intervalo mínimo de 30 segundos.

O GDH de sincronização usa Brasília. Quando disponível, exibe a data da fonte informada pelo Drive; caso contrário, a hora de recebimento da nova versão. O detalhe distingue os dois casos. O indicador deve comunicar a atualização dos dados, sem se confundir com o relógio do jogo.

## Fidelidade cartográfica e símbolos

Preservar árvore, geometrias e estilos suportados dos KMZ. Geometrias múltiplas podem gerar mais elementos de desenho que a quantidade de Placemark, sem representar duplicação da fonte.

O leitor não executa NetworkLinks nem importa GroundOverlay. Prefixos `ex:extension` ausentes na declaração de namespace de algumas exportações são normalizados somente na memória. Limites de ZIP/XML e validação protegem o servidor contra conteúdo inválido; avisos de leitura ficam no detalhe da sincronização.

Ícones PNG externos referenciados pelos KMZ são obtidos pelo servidor, exigem sessão e ficam restritos às referências extraídas do arquivo validado e aos provedores admitidos. Não oferecer uma URL arbitrária para download. As imagens são solicitadas conforme a área visível; o cache privado de ícones é revalidado após 24 horas e o navegador pode reutilizá-las por uma hora. Uma imagem indisponível recebe marcador discreto de contorno. Esse caminho é necessário para representar calungas com seus desenhos e textos incorporados.

**Exceção fundamentada de apresentação:** larguras KML acima de 5 na Logística Azul são limitadas a 5 na tela. A fonte examinada tinha 23 linhas com largura 100 e outras 34 com largura 5, causando faixas desproporcionais. O limite é restrito a essa camada; preservar a largura original nos dados e não aplicar correção global ao Vermelho ou a outras linhas.

Na renderização, contornos brancos KML nomeados como “(contorno)” ficam sob o traço correspondente de mesmo nome-base, tipo e grupo, quando são mais largos que ele. A fonte do Vermelho usa pares desse tipo para linhas, setas e elipses: inverter sua sobreposição encobre o miolo escuro e faz a feição parecer branca. Corrigir a ordem de desenho, mantendo cores, espessuras, dados e a ordem das demais camadas.

Na aba conjunta DIREx, os ícones do Azul conservam a apresentação original e os símbolos terrestres retangulares azuis do Vermelho recebem moldura de inimigo em losango vermelho. Isso identifica os partidos porque ambos os KMZ apresentam suas próprias tropas em azul. A conversão é feita no navegador, em memória e com cache por imagem: extrai o desenho interno sem girá-lo, substitui a moldura, conserva seu tracejado quando reconhecido e reposiciona os amplificadores externos para acomodar o losango. Preserva os elementos de escalão e hastes de comando; não modifica os arquivos nem as coordenadas. A proporção de imagem derivada é respeitada na renderização. As abas próprias conservam os símbolos originais. Imagens sem moldura terrestre retangular reconhecível, como rótulos de rios e terreno, ficam intactas; não aplicar recoloração genérica nem inventar equivalência de moldura aérea/naval. A identificação parte da origem do arquivo, não reclassifica semanticamente cada estimativa de inteligência.

Os mapas-base recebem `Referrer-Policy: strict-origin-when-cross-origin`, também configurada no Leaflet. A origem da aplicação acompanha o pedido dos mapas sem divulgar o caminho da página; remover essa referência causou bloqueio do provedor OSM.

## Interface e leitura de muitas camadas

O Card-DIREx é a referência visual. Login, menus e cabeçalho mantêm o acabamento metálico, os degradês e a transparência aprovados, para preservar continuidade entre as telas.

No login, fundo e sete emblemas são os mesmos arquivos do card; a camada de escurecimento é `#07101c40`. Posições e dimensões responsivas dos seis emblemas laterais acompanham o card, inclusive no celular. Compactar o conteúdo central e adaptá-lo à altura útil, sem esconder conteúdo para disfarçar rolagem. A autenticação e uma mensagem de erro devem continuar cabendo nas resoluções de notebook verificadas.

O cabeçalho exibe símbolo DIREx, ATLANTICADOR, subtítulo aprovado, versão em amarelo, identidade/perfil, Dia no Jogo, Hora no Jogo e DIREx AZUVER 2026. O suporte de senha aponta para `https://wa.me/5548991759586`.

- Camadas é a área principal de trabalho: busca, abas DIREx/Azul/Vermelho, linhas compactas de 22 px, área interna ligeiramente mais clara e margens. DIREx é a visão conjunta.
- O painel vai até próximo do rodapé. O redimensionamento acompanha o ponteiro sem a transição de abertura; o acabamento tem base opaca para impedir vazamento visual pela borda.
- Agrupar/desagrupar e setas precisam ser evidentes. A engrenagem abre as mesmas ações do menu de contexto. Menus de ações cabem sem barras de rolagem; a árvore pode rolar para comportar muitas camadas.
- No desktop, rodapé em uma linha: Mapa Base e controles de grade à esquerda, coordenadas ao centro e sincronização à direita. Em telas pequenas, permitir reorganização em linhas para manter leitura e acesso.
- GEO e UTM do cursor aparecem simultaneamente, com espaço reservado e última leitura preservada ao passar o mouse pelos menus. Isso evita deslocamento da interface e perda desnecessária da referência.
- Zoom e rotação ficam em uma coluna no alto à direita, com espaço para as coordenadas das bordas. A escala tem três segmentos quadriculados, fundo dos controles e unidade fora da barra, à direita.

### Grades

O mapa-base inicial é OpenTopoMap (Topográfica); Ruas e Sem base continuam disponíveis durante a sessão. O relevo topográfico é a referência inicial escolhida pelo usuário.

UTM/GEO escolhe a referência. Grades On/Off/Auto controla as linhas: On as mantém, Off as oculta e Auto as mostra a partir do zoom 5. As coordenadas nas bordas permanecem com Off. No modo geográfico, zoom 5 usa intervalos de 5°; os dois eixos usam o mesmo intervalo angular para evitar meridianos menos frequentes que paralelos. A graduação fica acima das feições para continuar legível.

### Tamanho e transparência

Os dois controles ficam lado a lado no rodapé de Camadas e afetam somente a apresentação:

- Tamanho: 50–300% para símbolos e textos, incluindo texto dentro das imagens. Passos de 10%; clicar no valor restaura 100%. Não amplia áreas geográficas nem larguras de linhas.
- Transparência: 0% mantém a aparência original; 100% oculta as feições. Passos de 5%; clicar no valor restaura 0%. Respeitar opacidades da fonte; mapa-base e grade não são afetados.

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
- Validações locais já executadas: autenticação/servidor, leitura dos KMZ reais, 24 fluxos do visualizador e testes de calendário e dispersão. Os testes de navegador usam contas fictícias isoladas e evitam download em massa de mapas-base.
- Login verificado sem rolagem, inclusive com erro, em 1920×1080, 1366×768, 1366×650, 1280×600, 1093×550, 1093×530, 390×760, 360×640 e 320×568. A composição foi comparada ao card publicado e inspecionada visualmente.
- Pendências: confirmar reinício/autonomia dos serviços e acesso de fora da rede; aprofundar a conferência da fluidez do zoom e da legibilidade com KMZ completos no RPi; implementar e validar segregação no servidor antes de cadastrar partidos; definir endereço permanente se necessário.

Para repetir as verificações locais pertinentes:

```bash
python3 -m unittest discover -s tests -p test_server.py -v
npm test
node tests/viewer-browser-check.mjs
node tests/login-browser-check.mjs
```

Os testes de navegador precisam de Playwright, navegador e Python disponíveis, ou das variáveis `ATLANTICADOR_PLAYWRIGHT_MODULE`, `ATLANTICADOR_BROWSER_PATH` e `ATLANTICADOR_PYTHON`. Os testes antigos do editor continuam disponíveis por `npm run test:browser`. Em `login-browser-check.mjs`, `ATLANTICADOR_CARD_REFERENCE` pode apontar para uma cópia HTML do card para repetir a comparação.

## Continuidade dos trabalhos

O usuário informou ter atualizado e testado no RPi em 27 OUT, com avaliação positiva. Isso registra o teste de uso no aparelho, mas não substitui as verificações específicas de reinício, acesso por dados móveis ou desempenho em todas as situações.

Para a próxima sessão, prevista para 28 OUT: ampliar os testes, explorar a abertura de algumas abas/áreas da interface, avaliar importação e edições simples e conferir a versão mobile em aparelho real. Importação e edição são possibilidades a avaliar; não ativá-las nem ampliar silenciosamente o escopo do visualizador.

Fluxo de trabalho combinado: executar ajustes e testes localmente; criar commits e enviá-los ao GitHub somente quando o usuário autorizar. Manter neste Markdown as decisões fundamentadas e os limites de validação. O commit de encerramento de 27 OUT foi solicitado expressamente.

Validação local em 28 OUT: contornos escuros sobre o halo, OpenTopoMap inicial e moldura de inimigo do Vermelho na visão conjunta passaram na conferência de navegador e pixels, preservando amplificadores e a cena original ao alternar abas. Na cópia local do KMZ Vermelho foram reconhecidos e convertidos 38 símbolos terrestres; cinco rótulos azuis não militares foram preservados. A comparação visual incluiu infantaria tracejada e posto de comando. Também passaram 52 testes de lógica e 24 fluxos do visualizador. A implantação desses ajustes no RPi depende de atualizar sua cópia do repositório e recarregar o navegador; a validação local não confirma essa instalação remota.
