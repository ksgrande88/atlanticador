# Teste do Atlanticador 1.0 no Raspberry

O servidor usa somente Python 3.12+ e a biblioteca padrão. Os arquivos `auth.py`, `sources.py` e `serve.py` precisam estar juntos. A pasta `frontend` inclui a interface, o Leaflet e os demais leitores locais. O Raspberry deve ter acesso à internet para consultar os KMZ compartilhados no Drive.

## Atualização do código

Pare o servidor anterior com Ctrl+C. No Raspberry, dentro de `~/atlanticador`, confira `git status --short` e atualize com `git pull --ff-only origin main`. Se houver alterações locais, preserve-as antes de atualizar.

## Cadastro privado

O arquivo local `data/accounts.json` contém 52 membros DIREx e quatro tutores. Ele não integra o Git. A conta de teste do usuário é `majcasagrande`, com CPF como senha. Tutores: `majeschiletti`, `majarthur`, `celrocha` e `cfbarreto`, com a senha de tutoria previamente definida. Não há contas dos partidos.

Crie a pasta no RPi com `mkdir -p ~/atlanticador/data`. No Git Bash do Windows, envie o cadastro privado:

```bash
scp /d/Dropbox/Adriano/python/atlanticador/data/accounts.json ksgrande88@rpi5:~/atlanticador/data/accounts.json
```

O cadastro contém hashes individuais PBKDF2-SHA256 com salt e 600.000 iterações. O servidor nunca serve essa pasta. Não enviar o cadastro para GitHub, compartilhamentos públicos ou a pasta `frontend`.

## Executar

```bash
cd ~/atlanticador
python3 serve.py
```

Na primeira execução, a configuração padrão dos dois IDs vigentes do Drive é copiada de `config/sources.example.json` para `data/sources.json`, se ainda não houver uma configuração privada. O servidor busca os KMZ imediatamente e repete a consulta a cada 60 segundos. O navegador verifica o estado a cada 15 segundos. Uma alteração aparecerá normalmente em até cerca de 75 segundos mais o tempo de download e leitura; não é uma transmissão instantânea.

Mantenha o túnel já utilizado no Windows:

```bash
ssh -N -L 8787:127.0.0.1:8787 ksgrande88@rpi5
```

Abra `http://localhost:8787`. Para encerrar o acesso, use Sair; Ctrl+C encerra o servidor. Sessões expiram após oito horas e são encerradas se o servidor reiniciar.

## Fontes e sincronização

- Azul: `1rFI-TsoW67HshXTbv4zobHVeMLHNOYb0`, na subpasta Azul da pasta 5.
- Vermelho: `1RWAlworKyxPQ6ALAc9F6NnmSMGNP_uaO`, na subpasta Vermelho da pasta 5.
- Os arquivos originais não são alterados. O servidor guarda cópias validadas em `data/kmz-cache` e mantém a última versão válida se o download ou o XML falhar.
- As consultas seguem esses IDs, sem escolher automaticamente outro arquivo recém-criado na pasta. Os partidos devem atualizar os arquivos vigentes.
- A indicação GDH usa Brasília. Quando o Drive informa a data da fonte, ela é usada. Caso contrário, usa-se a hora em que o servidor recebeu o conteúdo novo; o detalhe aparece ao passar o cursor sobre a indicação.
- Os KMZ atuais são compartilhados para download por link. Se as permissões mudarem, a consulta poderá falhar e o cache será preservado.
- `--no-sync` usa somente o cache validado. `--data-dir /caminho` seleciona outra pasta privada. `--sync-interval 60` altera o intervalo, com mínimo de 30 segundos.

## Interface e limites desta etapa

O login é real, e os arquivos e APIs exigem sessão. DIREx e tutores visualizam os dois partidos; a aba DIREx é a visão conjunta. Importar, Exportar, Editar e Mão Divina ficam visíveis e inativos. Organização de camadas e visibilidade são preferências locais do usuário; não reescrevem os KMZ nem publicam edições.

O editor anterior fica preservado em `frontend/editor.html`, também protegido por login e sem link na interface principal. Seus testes usam contas fictícias isoladas.

O leitor exibe as geometrias e estilos suportados; não executa NetworkLinks nem carrega ícones externos arbitrários. Prefixos `ex:extension` não declarados nos metadados exportados pelo Google Earth são normalizados somente na memória de leitura. Avisos de leitura aparecem no detalhe do estado da sincronização.

Para publicar por HTTPS, configure um proxy com o cabeçalho Host preservado e execute com `--secure-cookie`. A implantação pública, TLS, serviço automático e contas dos partidos não estão incluídos nesta rodada.

## Refinamentos de layout e símbolos

- Menus usam o mesmo degradê RGBA do painel central do Card-DIREx; cabeçalho reduzido em 20%.
- Camadas ocupa a altura até o rodapé, e o arrasto de largura não aplica a transição de abertura.
- GEO/UTM mantêm campos de largura fixa e a última posição quando o cursor entra nos menus.
- Zoom e navegação ficam verticais no alto à direita, com margem para as coordenadas da borda.
- A grade tem On/Off/Auto, além da seleção UTM/GEO. Off mantém as coordenadas nas bordas; Auto mostra linhas a partir do zoom 5. Em GEO, zoom 5 usa intervalos de 5°, e as linhas acompanham a graduação da borda.
- Símbolos PNG de links Google Drive e Google Maps presentes nos próprios KMZ podem ser carregados pelo servidor. A lista de referências é derivada do arquivo validado, exige login e não aceita endereços arbitrários. O cache privado fica em `data/icon-cache`, com revalidação após 24 horas; o navegador pode reutilizá-los por uma hora.
- Apenas os símbolos na área visível são solicitados. Uma imagem realmente ausente na fonte recebe um pequeno marcador de contorno, nunca o círculo branco ampliado usado anteriormente. Passe o cursor sobre ele para identificar a indisponibilidade.

## Validação

```bash
python3 -m unittest discover -s tests -p test_server.py -v
npm test
```

Os fluxos antigos de navegador continuam disponíveis por `npm run test:browser`, usando Playwright e as variáveis de runtime documentadas nos próprios testes.

## Ajuste de largura na Logística Azul

A fonte Azul possui 23 linhas em Logística com largura KML 100 (por exemplo, Limite ZA–ZI, EPT e EAT), enquanto as outras 34 linhas dessa camada usam 5. Na visualização, o Atlanticador limita essas larguras a 5. O KMZ e a largura original continuam preservados; a correção se aplica somente à apresentação da Logística Azul.

No desktop, o rodapé usa uma linha: Mapa Base e controles UTM/GEO/grade à esquerda, coordenadas ao centro e sincronização à direita. Em telas pequenas, as informações se distribuem em linhas para permanecerem legíveis. O zoom fica acima dos controles de rotação, na coluna direita, com margem para as coordenadas da borda. Banners usam menor opacidade, e Camadas usa maior opacidade.

## Ampliação temporária das feições

O controle Tamanho, no rodapé do painel Camadas, amplia símbolos e textos visíveis de 50% a 300%. Os botões −/+ ajustam em passos de 10%; clicar na porcentagem restaura 100%. O texto desenhado dentro dos PNGs das calungas aumenta junto com a imagem. O controle não desloca coordenadas, não amplia áreas geográficas, não muda as larguras das linhas nem o zoom do mapa e não grava alterações no KMZ. A ampliação vale durante a página atual e volta a 100% ao recarregar.

A grade geográfica usa o mesmo intervalo angular nas linhas verticais e horizontais. O rodapé identifica On/Off/Auto como Grades e usa fontes maiores.

O painel Camadas usa borda metálica com base opaca de 4 px; os controles de zoom e rotação foram reduzidos proporcionalmente a 70% do tamanho anterior.

Ao lado de Tamanho, a barra Transparência varia de 0% (aparência original) a 100% (feições ocultas). As opacidades originais são respeitadas. Clicar na porcentagem restaura 0%, e recarregar também restaura a aparência original. O mapa-base e a grade não são afetados.

## Dispersão de símbolos sobrepostos

Ao clicar em símbolos próximos ou sobrepostos, eles se abrem em estrela, com linhas de ligação às posições originais. Todos os grupos usam setores iguais de 360°/N e se ajustam à área disponível. Clicar em um símbolo aberto mostra seu nome; clicar no mapa, pressionar Esc, mover o mapa ou mudar as camadas recolhe a dispersão. Somente a posição gráfica temporária é alterada: as coordenadas originais e o KMZ permanecem iguais.

A escala gráfica usa três segmentos em preto e branco e o mesmo fundo dos botões de navegação.

A dispersão reconhece cliques nos símbolos e em seus nomes, mesmo quando uma linha ou outra feição intercepta o clique. Símbolos pequenos usam uma vizinhança mínima de 32 px para identificar agrupamentos próximos.

As graduações da grade usam margens menores e uma camada visual acima das feições para manter os números legíveis nas bordas. A unidade da escala fica à direita da barra graduada.

## Cabeçalho e calendário do jogo

O visualizador usa o símbolo da DIREx, a indicação “Versão 0.5 / Somente visualização” em duas linhas douradas e o acabamento arredondado da barra de ferramentas. Essa é a versão exibida na interface, sem alterar a versão do pacote.

Referência consultada: apresentação “Apres Regra do Jogo 2026 (versão para EM Cj e F Cte)_ATUALIZAR_22 OUT”, slide 20, https://docs.google.com/presentation/d/1EkB1n5TK9qeeC5gK8NQtjfKBc9LPiHbjAhP8msjUQwc/edit.

O slide associa 29 e 30 OUT reais às mesmas datas no jogo, faz pausa de 31 OUT a 2 NOV e associa 3, 4 e 5 NOV reais a 31 OUT, 1 e 2 NOV no jogo. O banner segue as referências do slide: 29 OUT = X−2; 30 OUT = X−1; 3 NOV = X+1; 4 NOV = X+2; 5 NOV = X+3. O “X figurado” em 2 NOV não é uma jornada de jogo e permanece na pausa. Antes das jornadas aparece “Pré-jogo”, durante a pausa “Pausa” e depois “Encerrado”. Datas e horários seguem Brasília; a página atualiza o relógio a cada segundo e ao voltar à aba.

Conforme orientação do usuário, nas jornadas ativas a Hora no Jogo permanece 00:00 antes das 08h reais. De 08h até antes de 16h, cada minuto real equivale a três minutos de jogo: 08h → 00h, 09h → 03h, 12h → 12h e 15h → 21h. Às 16h volta a 00:00, permanecendo assim fora da jornada. Nos dias sem jornada prevista permanece 00:00.

## Direção das feições na estrela e aviso

O dispersor calcula o ponto médio das coordenadas de tela originais e ordena as feições pela direção em relação a ele. As posições expandidas dividem o círculo em setores de 360°/N. A associação preserva a ordem angular e escolhe a rotação com menor comprimento total das ligações; pares que ainda se cruzem por distâncias diferentes ou ajuste às bordas são trocados quando isso encurta as ligações. Em posições exatamente coincidentes, a chave da feição resolve os empates de forma estável. Isso não altera posições nem atributos dos KMZ.

O aviso fica à esquerda da escala, no canto inferior direito. Avisos de dispersão e nomes de feições abertas desaparecem após três segundos ou imediatamente ao recolher a estrela. Mensagens de erro mantêm sua duração própria e não são apagadas pelo recolhimento.

## Animação do zoom

A camada SVG de feições e as linhas da grade acompanham a transição do Leaflet (250 ms, com a mesma curva de aceleração). A animação transforma o desenho já existente; não reconstrói todas as feições a cada quadro. No término, as posições são redesenhadas na projeção final e os símbolos retomam seu tamanho de tela original. Durante a transição, o desenho completo aumenta ou diminui temporariamente. As coordenadas nas bordas e a interface permanecem fixas. Funciona também com o mapa girado e com “Sem base”. O zoom continua recolhendo a estrela. Os KMZ e suas coordenadas não são alterados.

Validação: a medição em navegador confirmou posições intermediárias durante o zoom e restauração do tamanho dos ícones; os 24 fluxos de visualização passaram. O desempenho com os KMZ completos no Raspberry ainda depende de conferência no aparelho.

## Login fiel ao Card-DIREx e compacto

O login usa os mesmos arquivos de fundo e emblemas do card publicado (identidade dos oito arquivos conferida byte a byte), a mesma camada de escurecimento #07101c40, as mesmas dimensões/posições responsivas dos seis emblemas laterais e o mesmo degradê, transparência, sombra e borda metálica do painel central. Os emblemas laterais permanecem visíveis no celular, como no card. O botão Entrar usa o acabamento dos botões do card.

Somente o conteúdo central é compactado: margens entre título, subtítulo, campos, botão e ajuda são menores, e o emblema central se adapta à altura útil do navegador. Não há bloqueio artificial da rolagem: o conteúdo efetivamente cabe nas resoluções conferidas. Em telas ainda menores ou com ampliação adicional, a página continua permitindo acesso ao restante do conteúdo.

Validação em navegador: 1920×1080, 1366×768, 1366×650, 1280×600, 1093×550, 1093×530, 390×760, 360×640 e 320×568, incluindo a mensagem de erro e a autenticação. Comparação com o card publicado confirmou composição externa e acabamento em desktop, tablet e celular. Executar tests/login-browser-check.mjs com o ambiente de Playwright; ATLANTICADOR_CARD_REFERENCE pode apontar para uma cópia HTML do card para repetir a comparação visual de propriedades e posições.
