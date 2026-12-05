# Histórico do README de desenvolvimento

Conteúdo anterior à reorganização da página principal. Este documento inclui registros históricos e instruções superadas; para a versão atual, consulte o [README principal](../README.md) e o [guia de distribuição](../README-DISTRIBUICAO.md).

---

> No servidor de demonstração (`--explore`), os dois cartões são temporários: Atlanticador abre cadastro simulado e cenário vazio com importação de operadores; AZUVER 2026 abre o acervo padrão com DIREx pleno, sem login. A senha simulada não é armazenada. Isso não altera a instalação normal nem o ZIP vazio.

> O ZIP público de distribuição contém somente o Atlanticador vazio e inicia com `--scenario`, sem acervo AZUVER. O modo histórico com legado permanece separado no repositório.

> Para instalar ou operar a distribuição 3.0, leia o [guia completo](../README-DISTRIBUICAO.md): estrutura de pastas, dados privados, mapas, cadastro de operadores, perfis, aprovações e ferramentas. No ZIP, esse guia é o próprio README.md.

> Versão 3.0 · abertura com novo exercício e legado AZUVER por sessão. [Instalação da distribuição](../README-DISTRIBUICAO.md) · [Orientações para IA](../INSTRUCOES-PARA-IA.md) · [Separação dos ambientes](../docs/VERSAO-3.0.md). Distribuição com exercício independente e legado temporário.

> Versão 2.9 · edição cartográfica, camadas privadas, normas de comando, texto, medições e exportação por camadas. [Notas da versão](../docs/VERSAO-2.9.md) · [Guia de edição](../docs/EDICAO-CARTOGRAFICA.md).

> Versão 2.6 · medições no mapa, áreas circulares editáveis e impressão de credenciais por partido.

> Versão 2.1 · criação de cenários independentes, edição de áreas e importação de usuários e unidades por CSV. [Guia de instalação e uso](../LEIA-ME.md).

> Versão 2.0: confrontos com arbitragem humana, pareceres das células e aprovação vinculada aos efeitos. [Uso](../docs/CONFRONTO-2.0.md) · [Contrato de dados](../docs/CONFRONTO-CONTRATO-DE-DADOS.md). Inclui os ajustes de camadas e importação de `6d7cf8d`.

> Versão 1.2: cache privado de bases, atualização diferencial e navegação com desenho retido. [Detalhes e limites](../docs/VERSAO-1.2.md).

# ATLANTICADOR

**Sistema de apoio à representação e ao controle da situação operacional em exercícios simulados.**

O ATLANTICADOR reúne visualização de informações geográficas, organização de camadas e registro de efeitos sobre a situação do exercício, com mecanismos de revisão e aprovação. O projeto está em desenvolvimento e a documentação distingue recursos disponíveis de funcionalidades em evolução.

> **Estado de publicação:** repositório privado durante o exercício AZUVER 2026. A publicação pública será decidida após seu encerramento. Não incluir dados operacionais, credenciais, informações pessoais ou arquivos reais do exercício na versão pública sem revisão prévia.

## Visão geral

- **Mapa e camadas:** visualização de informações geográficas, incluindo dados KMZ/KML, conforme os recursos disponíveis na versão em uso.
- **Efeitos:** preparação de alterações, movimentações e mudanças de estado, com fluxo de aprovação documentado.
- **Exportação:** recursos para obtenção de imagens e dados da situação representada.
- **Acesso:** perfis e autenticação de usuários na versão em teste.

## Documentação e execução

- [Escopo do MVP 1.0](../docs/ESCOPO-1.0.md)
- [Instalação e teste no Raspberry Pi](../docs/TESTE-RPI-1.0.md)
- [Acessos e publicação](../docs/ACESSOS-E-PUBLICACAO.md)
- [Efeitos da DIREx](../docs/EFEITOS-DIREX.md)
- [Dependências](../docs/DEPENDENCIAS.md)

A documentação detalhada e o histórico de decisões estão preservados abaixo. Antes da publicação pública, revisar links externos, dados de exercícios, contas, arquivos geográficos e configurações de infraestrutura.

## Licença

Distribuído sob a [licença MIT](../LICENSE). É permitida a cópia, modificação e redistribuição nos termos dessa licença.

---

## Histórico e documentação detalhada

> **Acessos e publicação — 31 OUT 2026:** card e mapa são servidos pelo Raspberry a partir deste repositório. O GitHub Pages do Card-DIREx permanece como ponte do Bitly principal para Cloudflare; o alternativo usa IPv6. Consulte [Acessos e publicação](../docs/ACESSOS-E-PUBLICACAO.md) para o fluxo único de atualização. Os destinos no Bitly são preservados.

> **Versao 0.9 — 29 OUT 2026:** candidata para apresentacao. Cfm compartilha apenas inimigos confirmados; hover mostra historico publico sucinto; D identifica alteracoes DIREx. Validacoes completas adiadas a pedido do usuario para a etapa anterior ao MVP 1.0.

> **Calungas — 29 OUT:** Adição usa catálogo local de 497 ícones centrais e motor recuperado do portal do Exército. O nome é formado pela composição, sem campo de nome livre; por exemplo, `33º BIMec` e `2ª Bda L`. A descrição atual está em [Efeitos da DIREx](../docs/EFEITOS-DIREX.md). Implementado e validado localmente; sem atualização do RPi.

> **Fluxo DIREx atualizado — 28 OUT:** Editar abre a box Efeitos ao lado de Camadas. Efeitos são compartilhados pela célula, recebem dois checks e entram em vigor na aprovação final ou no GDH real programado. A proposta da chefia já leva o primeiro check. Esta regra substitui a efetivação manual separada do fluxo anterior. Consulte [Efeitos da DIREx](../docs/EFEITOS-DIREX.md). Implementação local; sem commit/push e sem atualização do RPi nesta etapa.

> **Acesso por partido — 28 OUT:** CPF aplicado às correspondências nominais confirmadas e nove tutores habilitados: 151 contas habilitadas no total. Azul recebe somente Azul; Vermelho, somente Vermelho; DIREx/tutores, visão geral. Consulta anterior ao fechamento está autorizada apenas para testes locais com `--allow-party-preview` em loopback. O serviço do RPi permanece sem esta atualização. Consulte [Cadastro e perfis](../docs/PERFIS.md).

> **Continuidade em outro sandbox:** leia [CONTINUIDADE-28-OUT-2026.md](../docs/CONTINUIDADE-28-OUT-2026.md) para o estado da entrega, os testes e as pendências de publicação/implantação.

> **Ampliação autorizada em 28 OUT, publicada em `bb4276f`:** Editar reúne fechamento manual e controle oficial por eventos, com aprovação e histórico. Espelho DIREx gerado localmente; publicação no Drive aguarda autorização e integração da fila. Consulte as decisões vigentes em [TESTE-RPI-1.0.md](../docs/TESTE-RPI-1.0.md).

> **1.0 em teste:** entrada com autenticação no servidor, visualização dos KMZ Azul/Vermelho com sincronização periódica, grades UTM/GEO e novo layout. Contas dos partidos ainda não habilitadas. [Instalação e teste no Raspberry](../docs/TESTE-RPI-1.0.md). O editor 0.4 foi preservado em `frontend/editor.html`; o conteúdo histórico abaixo descreve essa versão anterior.

# ATLANTICADOR

> **Escopo vigente do MVP: versão 1.0.** Visualização dos KMZ dos partidos, controle de camadas e acesso por login/senha. Consulte [Escopo da versão 1.0](../docs/ESCOPO-1.0.md). O visualizador 1.0 está em teste; as funções ampliadas descritas abaixo pertencem ao editor anterior.

> **Pacificar não é UMA solução.**
>
> **EGN · ECEME · ECEMAR**

## Abrir o aplicativo local · versão 0.4

Na interface principal, **Exportar** tem duas ferramentas: **Imagem do mapa** (PNG em alta resolução, GeoTIFF georreferenciado ou KMZ das camadas visíveis/selecionadas) e **Lista de coordenadas** (CSV de pontos com nome, fonte, camada e coordenadas GEO/UTM, com recorte opcional pelo enquadramento). Linhas e áreas entram no KMZ e nas imagens, mas ficam fora da lista de coordenadas. **Importar, Editar e Mão Divina** permanecem visíveis e inativos nesta etapa. O editor anterior está preservado em `frontend/editor.html`. A árvore é organizada em País Azul, País Vermelho e DIREx.

A versão 0.3 acrescenta prévia/importação vetorial KMZ/KML/GeoJSON e rascunho portátil, desconflitação básica por feição, composição independente para PNG/PDF com recorte/grade/ajustes de símbolos e fontes, exportação KMZ/GeoJSON, revisão de proposta local congelada e rascunho isolado da Mão Divina. Todos os exemplos são fictícios. **Sem autenticação, encaminhamento a aprovadores, publicação compartilhada, sincronização ou reconhecimento de GeoTIFF.**

No Windows com Python 3.12, execute `start-atlanticador.cmd` e abra <http://127.0.0.1:8787>. Ou use `py -3.12 serve.py`. Em Linux/macOS: `python3 serve.py`. Sem React ou instalação de pacotes para abrir o aplicativo.

Leia [modos, roteiro de teste e limites da versão 0.4](../docs/MODOS-E-FLUXOS.md), [controles de edição](../docs/EDITOR-LOCAL.md), [especificação geométrica](../docs/ESPECIFICACAO-EDITOR.md) e [dependências](../docs/DEPENDENCIAS.md). O [primeiro mapa](../docs/PRIMEIRO-MAPA.md) é registro histórico. A consolidação abaixo descreve a visão do produto; a implementação verificável está discriminada no documento da versão atual.

A versão 0.4 reorganiza o mapa: cabeçalho e rodapé compactos, ferramentas superiores, árvore retrátil à esquerda e importação em três divisões (Pendente, Manter e Importar), com seleção em bloco e arrasto. Corrige leitura de StyleMap, cores/transparências e ícones PNG/SVG incorporados de KMZ. Veja [mapa, camadas e roteiro de teste](../docs/MAPA-E-CAMADAS.md) e [como abrir e atualizar no Raspberry](../docs/RASPBERRY.md). O KMZ real precisa ser conferido novamente; não há promessa de fidelidade integral ao Earth.

![Mapa ATLANTICADOR 0.4, com dados fictícios e árvore compacta](../docs/mapa-0.4.jpg)

*Mapa de demonstração, sem mapa-base externo na captura. Os três ramos e as estimativas usam dados fictícios.*

## 1. Finalidade deste documento

Este Markdown consolida a concepção do ATLANTICADOR discutida para o exercício AZUVER: problema atual, requisitos do mapa, ingresso de dados, representação dos partidos, aprovação, publicação, intervenção da DIREx, mensagens, tempo do exercício, hospedagem e organização do desenvolvimento.

É uma base de requisitos e decisões para o repositório. Não declara funcionalidades implementadas, capacidade comprovada de infraestrutura nem adoção institucional do sistema.

**Data da consolidação:** 24 de outubro de 2026; atualização do mapa, ambiente de camadas e instalação no Raspberry em 26 de outubro de 2026.

**Repositório informado:** [ksgrande88/atlanticador](https://github.com/ksgrande88/atlanticador).

### Como interpretar o texto

- **Definido:** decisão estabelecida na conversa.
- **Proposta técnica:** caminho recomendado para materializar a decisão, sujeito à implementação e validação.
- **Pendente:** detalhe ainda necessário, sem decisão fechada.
- **Posterior ao MVP:** adiamento explícito ou ampliação ainda não incorporada.

Onde uma proposta técnica complementa uma decisão, ela não deve ser confundida com requisito já aprovado. As referências ao exercício de 2026 servem como fonte de regras e exemplos; datas e pessoas não devem ser fixadas no código.

## 2. Identidade e propósito

**Nome definido:** ATLANTICADOR.

O nome surgiu de uma ideia do proponente, como jogo de palavras com PACIFICADOR e com o Atlântico. O subtítulo deve preservar a grafia e a ênfase: **“Pacificar não é UMA solução.”** A ordem de apresentação das escolas será sempre **EGN, ECEME e ECEMAR**.

O ATLANTICADOR será uma plataforma de inserção, consolidação, revisão e publicação de dados geográficos de exercício. A carta de situação é sua interface principal. A DIREx precisa acompanhar o produto efetivamente aprovado de cada partido, com clareza sobre posições próprias, estimativas do adversário e intervenções da direção.

O sistema deve reduzir o trabalho de manter versões monolíticas de KMZ e permitir contribuições distribuídas sem perder o controle decisório do comandante.

Não é somente um visualizador de arquivos. A concepção inclui edição no mapa, geração de símbolos, importação, interpretação de imagens georreferenciadas, desconflito e aprovação. Ferramentas externas continuam podendo produzir dados para ingresso no sistema.

## 3. Situação atual e motivação

### 3.1. Fluxo existente com Google Earth

O fluxo atual usa KMZ hospedados no Google Drive, com links de rede e atualização periódica. Em essência:

1. Cada partido produz e mantém seu KMZ.
2. O arquivo é atualizado no Drive preservando sua identidade e seu link.
3. Um KMZ de acompanhamento contém links para os arquivos dos partidos.
4. Os computadores consumidores consultam novamente os links, no exemplo atual a cada 60 segundos.

A manutenção exige cuidado com o arquivo correto, substituição e versões. O tutorial original orientava substituir o arquivo de mesmo nome; operacionalmente, o requisito é preservar a identidade do arquivo no Drive. Apenas colocar outro arquivo com nome igual não é uma garantia suficiente de continuidade do link.

O conjunto de referência reúne os partidos Azul e Vermelho. A estrutura de trabalho inclui documentação do exercício e áreas como Movimento e Manobra, Fogos, Inteligência, Operações Especiais, Targeting, Proteção, C2/GE/Ciber, Comunicação Social/Operações de Informação/Assuntos Civis e Logística. Há materiais de logística em organização própria que precisam ser considerados no levantamento dos dados.

### 3.2. Limitações observadas

- O KMZ único transfere ao partido o trabalho de coordenar e controlar versões.
- A substituição de arquivos completos não fornece, por si, aprovação por objeto ou camada.
- Não existe desconflito confiável entre contribuições simultâneas apenas pela troca de arquivos.
- O acesso direto por URL do Drive encontrou limitação no teste do aplicativo móvel.
- O KMZ foi aberto após download manual, mas as subcamadas dos partidos não puderam ser expandidas de modo operacionalmente útil.
- A abertura do arquivo não demonstrou atualização periódica funcional naquele aplicativo.

Esse teste tornou a solução móvel impraticável para o uso pretendido. O novo sistema deverá receber atualizações sem exigir que cada consumidor baixe manualmente um novo KMZ.

### 3.3. Google Earth e continuidade

A preocupação com mudanças no Google Earth motivou a busca de alternativas. É preciso distinguir encerramento de novas distribuições, suporte e funcionamento de instalações existentes. A referência discutida foi a interrupção de novos downloads do Earth Pro em 25 de junho de 2027; isso não deve ser registrado como prova de desligamento de todas as instalações nessa data.

O ATLANTICADOR deve justificar-se pelo fluxo de colaboração e aprovação, independentemente desse calendário de produto.

## 4. Escopo do MVP

### 4.1. Incluído

- Mapa web acessível por computador e celular.
- Camadas e subdivisões expansíveis.
- Atualização compartilhada da situação publicada.
- Importação de KML/KMZ.
- Inserção e edição manual no mapa.
- Geração e posicionamento de calungas e outros símbolos militares.
- Ingresso de GeoTIFF georreferenciado.
- Interpretação de símbolos, posições, áreas, setas e itinerários presentes nesses GeoTIFF, com revisão humana.
- Tela de desconflito.
- Aprovação por camada, subdivisão e item, inclusive operações em bloco.
- Hierarquia de encaminhamento por seção, ChEM e CMT.
- Publicação imediata, retida para liberação ou programada no tempo do exercício.
- Perspectivas distintas de Azul, Vermelho e DIREx.
- Intervenções profundas da DIREx, provisoriamente chamadas de **Mão Divina**.
- Fluxo decisório próprio da DIREx.
- Opção de gerar mensagem padronizada e colocá-la na pasta de partida no momento adequado.
- Histórico de alterações, decisões e publicações.
- Controles de acesso por partido e função.

O escopo é deliberadamente ambicioso. A orientação é avançar nessa direção e rever a abrangência diante de dificuldades concretas, sem retirar antecipadamente interpretação de GeoTIFF ou intervenção da DIREx do MVP.

### 4.2. Posterior ao MVP ou não definido

- Navegação histórica do mapa por linha do tempo: pode ficar para depois. O histórico que a sustentará deve existir desde o início.
- Chat interno: as consultas e esclarecimentos serão verbais. Observações formais de devolução permanecem no fluxo.
- Reconhecimento universal de qualquer imagem, fotografia ou captura de tela: não prometido; o formato inicial é GeoTIFF.
- Eliminação completa das ferramentas externas: não é condição para o MVP.
- Envio automático de mensagens por Zimbra ou outros canais: não definido nem autorizado como parte da integração inicial.
- Rastreamento da localização do operador: não solicitado.

## 5. Conceitos centrais

| Conceito | Significado |
|---|---|
| Partido | Organização do exercício, inicialmente Azul ou Vermelho. |
| Seção | Área responsável pelo trabalho e pela análise intermediária. |
| Camada | Agrupamento temático com visibilidade e aprovação controláveis. |
| Subdivisão | Pasta ou agrupamento interno de uma camada. |
| Item | Símbolo, tropa, ponto, área, linha, seta, itinerário ou outro objeto geográfico. |
| Situação publicada | Versão efetiva e autorizada para o público correspondente. |
| Proposta | Alteração ainda em preparação, revisão, aprovação ou espera de publicação. |
| Estimativa | Representação do adversário produzida por um partido; não equivale à posição própria publicada pelo outro. |
| Intervenção DIREx | Alteração autorizada pela direção, com precedência e proteção próprias. |
| Tempo real | Relógio civil utilizado na operação e na auditoria. |
| Tempo de jogo | Relógio do exercício, usado para eficácia de situações e programação. |

O sistema deve manter separados: identidade do partido, autoria da informação, perspectiva do observador, posição própria, estimativa adversária e estado de aprovação. A aparência no mapa não pode ser a única forma de armazenar essas distinções.

## 6. Usuários, funções e permissões

### 6.1. Contas por função

Para o MVP, a organização será por contas de função. O ambiente pressupõe confiança interna, mas as permissões entre partidos e entre estados de aprovação devem ser efetivas.

A auditoria identifica a função autenticada. Se uma conta for compartilhada, ela não comprova qual pessoa física executou a ação. A evolução para contas individuais vinculadas a funções permanece possível.

Os partidos devem ter credenciais independentes. Não usar senhas previsíveis que apenas troquem o nome ou a cor do partido. A autorização deve ocorrer no servidor, inclusive no recebimento de dados em tempo real e no acesso a arquivos.

### 6.2. Visibilidade

| Informação | Visibilidade definida |
|---|---|
| Situação própria efetiva e publicada | Consultável pelos integrantes autorizados do mesmo partido. |
| Propostas pendentes | Respectiva seção e funções de supervisão autorizadas. |
| Pendências de todas as seções | ChEM, CMT e operador de mensagens, conforme suas atribuições. |
| Produto do partido para a DIREx | Somente o produto acabado que entrou em vigor. |
| Alteração aprovada para o futuro | Oculta da DIREx até entrar em vigor. |
| Posição própria real do adversário | Não acessível ao partido apenas por existir no banco. |
| Estimativas produzidas pelo próprio partido | Visíveis segundo as permissões de suas camadas. |
| Camada da DIREx destinada ao partido | Visível após inclusão efetiva; não editável pelo partido. |

O operador de mensagens deve poder consultar amplamente para identificar problemas e perguntar aos responsáveis. Visibilidade não concede poder de decisão sobre o conteúdo.

## 7. Fluxo decisório dos partidos

### 7.1. Encaminhamento

Os Deltas — D1, D2, D4 e demais funções aplicáveis — e o ChEM formam o nível intermediário de aprovação.

1. O subordinado prepara a proposta e a encaminha à sua chefia de seção.
2. Na ausência da chefia, encaminha ao ChEM.
3. Chefes de seção e ChEM analisam, devolvem, aprovam o que lhes compete ou encaminham ao CMT.
4. Somente esse nível intermediário encaminha ao CMT; o subordinado não salta diretamente para ele no fluxo normal.
5. A publicação respeita a decisão, a versão aprovada e o momento de eficácia escolhido.

O CMT permanece responsável pelas decisões. Decisões acessórias podem ser delegadas; decisões nucleares exigem sua aprovação.

### 7.2. Decisões acessórias e nucleares

A classificação é semântica e subjetiva. Pouca quantidade de mudança e baixo impacto podem indicar matéria acessória. Muitas tropas envolvidas, deslocamentos para locais distantes e troca de priorização são indícios de necessidade de aprovação máxima.

Não foram definidos limites automáticos de distância, quantidade de tropas ou impacto. O MVP deve apoiar o julgamento humano, não decidir a competência por uma fórmula inventada.

Chefes de seção podem aprovar e permitir a publicação das matérias acessórias dentro de sua competência. Matérias nucleares seguem ao CMT. O ChEM também exerce o nível intermediário e resolve movimentos de itens entre seções.

### 7.3. Operador de mensagens

Protocolista, encarregado de mensagens e operador do Zimbra são a mesma função neste desenho. Entende-se que opera sob ordem. Pode liberar a publicação autorizada, mas essa capacidade não transforma o operador em autoridade decisória sobre o mérito.

O registro deve distinguir a autoridade que decidiu da função que executou a publicação.

### 7.4. Devolução e correção

- O aprovador pode devolver individualmente itens da árvore ou um conjunto selecionado.
- A devolução admite observação para orientar a correção.
- Qualquer integrante autorizado da mesma seção pode corrigir e reapresentar.
- Esclarecimentos podem ocorrer verbalmente; não será necessário um módulo de conversa para viabilizar esse fluxo.
- O reapresentado deve preservar o vínculo com o que foi devolvido e com sua base de comparação.

## 8. Aprovação, publicação e vigência

Aprovar e publicar são ações distintas. O aprovador deve ter opções para:

1. Aprovar com entrada em vigor imediata.
2. Aprovar e manter aguardando liberação.
3. Aprovar para entrada em vigor em data e hora do jogo.
4. Devolver itens para correção.
5. Encaminhar ao nível superior quando necessário.

A versão aprovada deve permanecer identificável e congelada para aquela decisão. Alterar seu conteúdo exige nova análise; a aprovação não deve acompanhar silenciosamente um rascunho que continua mudando.

Enquanto uma proposta não entrar em vigor, a situação anterior permanece publicada. A DIREx não recebe rascunhos, pendências ou conteúdo futuro do partido por antecipação.

### 8.1. Aprovação em árvore

A interface deve abrir árvores de camadas, subdivisões e itens, com botões ao lado para ações individuais. Checkboxes e botões gerais permitem selecionar e operar blocos. A seleção de um agrupamento alcança seus descendentes; a interface deve indicar seleção parcial quando apenas parte deles estiver marcada.

Pode haver aprovação por camada e dentro dela. Um grupo de alterações que precise valer em conjunto deve ser tratado como bloco vinculado: sua publicação só ocorre quando as condições de aprovação do conjunto forem atendidas.

**Proposta técnica:** representar explicitamente os vínculos do bloco para evitar publicar metade de uma mudança que depende da outra metade.

### 8.2. Conflito com alteração posterior

Se uma proposta foi preparada sobre um item e esse item mudou antes de sua publicação, será necessária nova revisão contra a situação vigente. Isso também vale para propostas já aprovadas e programadas para o futuro.

A aprovação de uma versão antiga não autoriza sobrescrever automaticamente uma situação mais recente.

## 9. Camadas e organização do trabalho

As camadas iniciais devem partir da estrutura efetivamente usada no AZUVER, validada com os arquivos e responsáveis. São permitidas subdivisões.

Deltas, ChEM e CMT podem criar camadas e subdivisões conforme a organização aprovada. Os demais podem propor uma nova camada ao encaminhar o trabalho. A autoridade pode aceitar a criação ou direcionar o conteúdo para uma camada existente.

Os nomes e a localização na árvore ajudam a identificar a seção responsável e o encaminhamento. Entretanto, mudanças de nome não devem apagar histórico ou criar uma identidade técnica totalmente nova.

**Proposta técnica:** usar identificadores internos estáveis para itens, camadas e subdivisões, mantendo nomes como atributos visíveis. A regra de correspondência por nome continua valendo no ingresso de arquivos externos.

A documentação comum do exercício, quando repetida em arquivos dos partidos, deve ser tratada de modo a evitar apresentação duplicada desnecessária.

## 10. Regras de ingresso, substituição e exclusão

### 10.1. Correspondência por nome

Para uma importação, a correspondência considera o nome dentro da mesma pasta ou subdivisão de destino.

| Situação recebida | Tratamento |
|---|---|
| Mesmo nome na mesma subdivisão | Proposta de substituição do item existente. |
| Nome novo | Proposta de inclusão. |
| Item existente ausente no arquivo recebido | Nenhuma exclusão implícita. |
| Exclusão solicitada explicitamente | Proposta de exclusão pelo fluxo decisório. |
| Nomes duplicados no mesmo destino | Desconflito antes de prosseguir com os itens envolvidos. |
| Nome ou caminho diferente sem declaração de mudança | Não inferir automaticamente renomeação ou movimentação. |

Substituições e exclusões devem permitir visualizar o estado vigente e o proposto lado a lado.

### 10.2. Ações explícitas

Exclusão, renomeação e movimentação são ações explícitas e seguem o processo decisório. A ausência de um item em uma nova carga não autoriza removê-lo.

O ChEM resolve a movimentação entre seções, sem exigir um circuito adicional de dupla aprovação entre ambas.

### 10.3. Importação não equivale a publicação

O arquivo recebido gera propostas. O sistema deve preservar a origem da carga e permitir revisar o que será incluído, substituído ou excluído antes da entrada em vigor.

O mesmo nome em perspectivas diferentes não torna os objetos equivalentes: a posição própria de uma tropa e a estimativa adversária sobre ela são informações distintas.

## 11. Formas de inserção de dados

### 11.1. KML e KMZ

KML/KMZ permanecem formas de ingresso, permitindo aproveitar o trabalho produzido em Google Earth, QGIS ou outras ferramentas. Uma carga pode conter várias camadas e pastas.

O levantamento deve identificar geometrias, atributos, estilos, ícones, imagens incorporadas ou externas e links de rede existentes. O suporte exato aos recursos do KML precisa ser testado com os arquivos reais, sem presumir compatibilidade integral de qualquer extensão.

**Proposta técnica:** preservar o arquivo original e um relatório da interpretação, vinculados às propostas geradas. Evitar que links externos importados contornem permissões ou provoquem buscas irrestritas no servidor.

### 11.2. Inserção manual e calungas

O usuário deve poder escolher ou gerar um símbolo e posicioná-lo no mapa. A geolocalização mencionada é a posição do símbolo da tropa, não a posição do operador do sistema.

Haverá um repositório de símbolos disponível, com possibilidade de uma plataforma gerá-los na hora. A biblioteca e a norma de simbologia específicas ainda precisam ser escolhidas.

Os dados mínimos discutidos para tropa incluem:

- Nome ou identificação.
- Posição.
- Partido.
- Força.
- Escalão.
- Natureza.

**Subordinação não é campo obrigatório no MVP.** Outros atributos podem ser acrescentados após validação do catálogo de símbolos e dos dados existentes.

Também entram áreas, setas, itinerários e outros símbolos militares. A edição manual produz propostas sujeitas às mesmas regras de aprovação das importações.

**Complemento definido:** o reaproveitamento do groundstation deve abranger os menus e a funcionalidade de inserção de feições no mapa. Os controles de implantação de waypoints serão adaptados para calungas, linhas e polígonos. A origem funcional é o planejador do groundstation, além da referência estética já estabelecida.

**Direção de adaptação:** selecionar a ferramenta, posicionar no mapa com prévia e instrução visível, concluir ou cancelar e permitir desfazer. Para calungas, aproveitar a separação entre coordenada real e posição visual do símbolo ligado por uma linha. A adaptação detalhada, seus limites e a distinção entre funções existentes e novas constam em [Reaproveitamento dos menus e inserção de feições](../docs/REAPROVEITAMENTO-GROUNDSTATION.md).

**Interação definida:** um pequeno círculo na extremidade da linha marca a posição geográfica da tropa. Clicar/tocar na calunga seleciona somente seu desenho; clicar/tocar na reta ou no círculo seleciona o conjunto daquela calunga. Arrastar somente o desenho preserva a coordenada real; arrastar o conjunto move posição real, reta e desenho juntos. Um contorno tracejado enquadra o conjunto selecionado. Consulte a [especificação detalhada do editor](../docs/ESPECIFICACAO-EDITOR.md), que consolida as decisões posteriores ao primeiro mapa.

### 11.3. GeoTIFF e interpretação

O formato de imagem definido para o MVP é GeoTIFF. O objetivo vai além de exibir a imagem georreferenciada: reconhecer calungas, quais são e onde estão, além de outros símbolos militares, áreas, setas e itinerários.

São operações diferentes:

1. Ler o georreferenciamento e exibir a imagem em sua posição.
2. Interpretar o conteúdo visual.
3. Converter as detecções em propostas geográficas.
4. Resolver ambiguidades e correspondências com objetos existentes.
5. Submeter o resultado ao fluxo decisório.

O reconhecimento não deve publicar automaticamente uma interpretação incerta. A qualidade precisa ser medida com amostras reais, incluindo resolução, rotação, símbolos sobrepostos e estilos variados.

**Pendente:** método de reconhecimento, catálogo inicial, limites de tamanho e resolução, métricas de qualidade e comportamento quando a imagem não permitir interpretação confiável.

## 12. Tela de desconflito

A revisão da interpretação e das correspondências deve concentrar-se nos conflitos e ambiguidades. Não se deseja obrigar o operador a confirmar manualmente todo objeto que não apresenta conflito.

A tela deve permitir entender o que foi recebido e como isso se relaciona com o conteúdo existente. Para substituições e exclusões, a comparação será lado a lado, com mapas sincronizados em posição e escala.

**Proposta de apresentação:**

- Referência visual da imagem ou arquivo de origem.
- Objeto vigente e objeto proposto.
- Nome, localização, camada de destino e origem da proposta.
- Indicação de reconhecimento incerto ou de correspondência ambígua.
- Foco correspondente nos dois mapas ao selecionar um item.

**Propostas de ações a validar na implementação:** associar ao existente e propor substituição; manter ambos com nomes distintos; corrigir identificação, posição ou destino; descartar o item proposto.

O sistema não deve resolver silenciosamente nomes duplicados, inferir uma exclusão por ausência nem confundir a estimativa de um partido com a posição própria do outro.

## 13. Simbologia e perspectiva

### 13.1. Visão dos partidos

Cada partido se enxerga segundo a semântica de força amiga:

| Observador | Força própria | Inimigo estimado |
|---|---|---|
| Azul | Retângulos azuis. | Losangos vermelhos. |
| Vermelho | Retângulos azuis. | Losangos vermelhos. |

Logo, a mesma cor não identifica universalmente o mesmo partido em todas as telas. A renderização depende de quem observa.

### 13.2. Visão da DIREx

A DIREx precisa distinguir imediatamente o partido e a natureza da informação:

| Conteúdo observado pela DIREx | Representação definida |
|---|---|
| Posição própria publicada pelo Azul | Retângulo azul. |
| Posição própria publicada pelo Vermelho | Losango vermelho. |
| Estimativa do Azul sobre o Vermelho | Losango vermelho com efeito de estimativa. |
| Estimativa do Vermelho sobre o Azul | Retângulo azul com efeito de estimativa. |

O símbolo da posição própria do Vermelho na DIREx é **losango vermelho**, preservando a decisão final da discussão.

“Posição real”, neste documento, significa a posição própria publicada como referência do partido. Não pressupõe que o sistema tenha uma verdade física independente e automática sobre tudo o que ocorre no exercício.

### 13.3. Efeito para estimativas

Somente tracejado foi considerado pouco claro. A preferência é um efeito esbranquiçado, de menor intensidade visual, com traços diagonais mais escuros. A identidade da força e a leitura do símbolo devem permanecer compreensíveis.

Ao passar o mouse, aparece **“Estimado pelo adversário”**. O comportamento visual de hover deve seguir a referência do KMZ atual e também ser aplicado às áreas e às calungas em geral.

**Pendente:** inspecionar o estilo efetivo dos KMZ para reproduzir o efeito com fidelidade. **Proposta técnica:** no celular, oferecer seleção por toque como equivalente ao hover.

Uma estimativa não deve ser vinculada automaticamente a um objeto real apenas porque tem o mesmo nome ou está próxima dele. Correspondências incertas precisam permanecer explícitas.

## 14. Interface do mapa

### 14.1. Direção visual

Menus e painéis terão inspiração visual no projeto drone-groundstation: organização compacta, painéis recolhíveis, linguagem visual escura e ações destacadas. A referência é a parte visual e a experiência dos menus; instrumentos de pilotagem e telemetria não são requisitos do ATLANTICADOR.

**Complemento definido:** mesclar também elementos da estética do Card DIREx, valorizando o esmero de sua composição e acabamento. As duas referências devem orientar uma identidade coerente para o ATLANTICADOR.

**Proposta de aplicação:** aproveitar do card a identidade visual, a hierarquia, o tratamento dos botões e o acabamento dos containers; do drone-groundstation, a organização dos painéis e controles sobre o mapa. Transparências, imagens de fundo e efeitos devem ser adaptados à leitura cartográfica, especialmente nas telas de aprovação. Os detalhes visuais devem ser conferidos no card vigente antes de sua reprodução.

O mapa será a tela principal. A opção discutida é mapa 2D, com OpenTopoMap como referência de mapa-base, na linha do MonitorFPV. Um globo CesiumJS não é necessário para iniciar este MVP.

**Proposta técnica:** avaliar Leaflet como motor do mapa. A escolha final deve considerar o volume real de objetos, estilos militares, edição, rasters e desempenho em celular.

### 14.2. Elementos funcionais

- Árvore de camadas realmente expansível até os itens.
- Controle de visibilidade por camada e subdivisão.
- Seleção individual e por agrupamento.
- Ações de aprovação e devolução ao lado dos elementos pertinentes.
- Ações gerais para o conjunto selecionado.
- Indicação clara de estado: vigente, proposto, devolvido, aprovado aguardando ou programado.
- Comparação lado a lado entre vigente e proposto.
- Tratamento específico das estimativas.
- Avisos claros para conflitos e intervenções protegidas.

O desenho não deve expor ao usuário detalhes de infraestrutura que não ajudem sua decisão operacional.

### 14.3. Posição das ferramentas e navegação

Revisão após o teste: ferramentas principais na faixa superior do mapa; subferramentas abaixo da ferramenta ativa. Árvore compacta, retrátil e ajustável à esquerda. A importação substitui temporariamente essa árvore por Pendente, Manter e Importar. Navegação de zoom e giro no canto superior direito, inspirada nos controles do Google Earth Pro. A vista é sempre vertical, com visão oblíqua bloqueada e giro permitido. A bússola permite retornar o norte ao topo.

A [especificação do editor](../docs/ESPECIFICACAO-EDITOR.md) reúne as regras de seleção, desenho, multiponto, envolvimento vertical, propriedades, árvore, atalhos e toque. A versão local 0.2 implementa essa interação sobre rascunhos. As limitações e a validação estão no [registro da entrega](../docs/EDITOR-LOCAL.md).

## 15. DIREx e Mão Divina

### 15.1. Organização decisória

A DIREx também tem fluxo próprio. O organograma deve usar seus títulos reais, com a equivalência funcional:

| DIREx | Equivalência no fluxo |
|---|---|
| Ch DIREx | Autoridade final, equivalente ao CMT. |
| S Ch DIREx | Coordenação intermediária, equivalente ao ChEM. |
| Chefias de células | Análise e encaminhamento intermediários. |
| Protocolista/operador de mensagens | Preparação e liberação sob ordem. |

O organograma de referência contém coordenação, apoio de E1/E4 e adjunto, equipe de mensagens, carta de situação, informações e células especializadas. Entre as áreas identificadas estão Célula Branca, Inteligência, C2 e GE, Ciber, Operações Especiais, Logística/CLTO, Comunicação Social/Fotos, Manobra Informacional, Assuntos Civis/DICA, Fogos, Processamento de Alvos/Targeting, Proteção e Movimento e Manobra.

Proteção abrange referências como Engenharia, DAAe, QBRN e PE. A equipe de informações utiliza referências como SIPLOM e APOLO. Esses nomes orientam o levantamento; não representam integrações automáticas já definidas.

As funções devem ser configuráveis. Nomes pessoais do exercício corrente não devem ser fixados no modelo do sistema.

### 15.2. Intervenção excepcional

A funcionalidade provisoriamente denominada **Mão Divina** entra no MVP. Permite alterações profundas da DIREx, inclusive sobre a situação de um partido.

Não constitui uma conta sem controle decisório. As intervenções respeitam o fluxo interno da DIREx e mantêm registro da decisão.

Camadas ou conteúdos da DIREx apresentados ao partido não podem ser editados por ele. Quando a inclusão entra em vigor, aparece; quando a exclusão entra em vigor, desaparece.

A intervenção precisa ter precedência sobre uma importação posterior. Reenviar um KMZ antigo não pode restaurar automaticamente o que a DIREx excluiu ou sobrescrever sua determinação.

### 15.3. Tentativa de recriação

Se o partido tentar recriar um item excluído por intervenção da DIREx:

1. O sistema apresenta um pop-up informando a restrição.
2. O caso é encaminhado diretamente à DIREx, como exceção.
3. O item não reaparece na situação publicada antes da decisão e da entrada em vigor correspondentes.

**Pendente:** detalhar como identificar a mesma entidade quando o partido altera nome ou geometria. A proteção não deve depender exclusivamente de coincidência literal de nome.

**Proposta técnica:** manter autoria, estado anterior, justificativa, vínculo com a intervenção, decisão e eficácia como registros estruturados, além da representação no mapa.

## 16. Mensagens e integração com a pasta de partida

Deve existir a opção de gerar mensagem segundo o modelo disponível na pasta da equipe de mensagens. A geração não precisa ser obrigatória para toda alteração.

O texto deve poder ser revisado no contexto da decisão. O modelo de referência prevê aprovação do Ch DIREx, que não deve ser substituída por uma autorização genérica inventada na implementação.

### 16.1. Momento de saída

A mensagem correspondente só deve ir para a pasta de partida quando a intervenção entrar em vigor. Aprovar hoje uma intervenção futura não deve colocar antecipadamente sua mensagem em circulação.

Se a publicação ficar retida por conflito ou impedimento, a mensagem correspondente também deve permanecer retida.

O sistema prepara e disponibiliza o documento; o operador continua responsável pelo processamento nos canais do exercício. Não há requisito de enviar automaticamente por Zimbra.

### 16.2. Estrutura e nome do arquivo

O levantamento do modelo inclui campos como De, Para, C/C, Assunto, Referência, GDH, corpo e anexos.

Padrões de nomenclatura de referência:

```text
Nr ordem_Tipo de Doc_Remetente_GDH
PMSnúmero_Tipo de Doc_Nr ordem_Remetente_GDH
```

**Pendente:** confirmar extensão, formatação exata, numeração, campos obrigatórios, tratamento de anexos e exceções, confrontando a implementação com o modelo vigente.

**Proposta técnica:** vincular mensagem e intervenção por identificador; registrar estados de geração e entrega; permitir nova tentativa sem duplicar documentos. Não pressupor uma transação única entre banco local e Google Drive.

## 17. Tempo do exercício

### 17.1. Relação entre relógios

A regra central é **3 horas de jogo para 1 hora real**, para acomodar o dia simulado no expediente.

O material usa referências P/Papa para o tempo real e J/Juliet para o jogo. Neste sistema, esses rótulos devem ser tratados como referências operacionais do exercício, sem presumir uma conversão comum de fuso horário.

Exemplo de correspondência diária apresentado nas regras:

| Hora real | Hora de jogo |
|---|---|
| 08:00 P | 00:00 J |
| 09:00 P | 03:00 J |
| 10:00 P | 06:00 J |
| 11:00 P | 09:00 J |
| 12:00 P | 12:00 J |
| 13:00 P | 15:00 J |
| 14:00 P | 18:00 J |
| 15:00 P | 21:00 J |
| 16:00 P | 24:00 J |

Essa tabela não basta para calcular todo o exercício: há pausas, dias sem atividade e saltos de calendário.

### 17.2. Calendário e controle

As referências de 2026 incluem 29 e 30 de outubro como dias iniciais, interrupção de fim de semana e feriado, e retomada em novembro com a data do jogo defasada em relação à civil. As indicações de dia X e dia figurado precisam ser conferidas no calendário aprovado antes da configuração operacional.

O GRUCONJ é referência para sincronização dos relógios e tratamento dos saltos/acelerações, conforme as regras do jogo, inclusive o item 6.4.2.1 citado no levantamento.

**Proposta técnica:** relógio de jogo autoritativo no servidor, com calendário, fator de avanço, pausas e saltos configuráveis. Cada cliente recebe a mesma referência; não calcula a eficácia apenas com o relógio local do celular.

**Pendente:** mapear a permissão concreta de ajuste de relógio para as funções da DIREx/GRUCONJ e definir tratamento de correções retroativas, retomada após queda e passagem por horários programados.

### 17.3. Eficácia e auditoria

- A programação de uma alteração usa data e hora de jogo.
- O histórico registra também o instante real da ação.
- Uma alteração futura permanece oculta da DIREx até entrar em vigor.
- Uma retomada do servidor não deve publicar cegamente versões em conflito.
- A interface deve deixar claro qual relógio está sendo usado.

As regras de mensagens mencionam corte às 14h30 para processamento no mesmo dia de jogo e encaminhamento para D+1 após esse horário. A aplicação exata deve ser configurada conforme o procedimento vigente, sem estender automaticamente esse corte a toda alteração cartográfica.

## 18. Estados e histórico

**Proposta de modelo de estados**, a validar na implementação:

| Estado | Efeito |
|---|---|
| Rascunho | Em preparação pela seção. |
| Encaminhado | Disponível para análise da chefia competente. |
| Devolvido | Exige correção ou nova apresentação. |
| Encaminhado ao nível superior | Aguarda decisão de ChEM/CMT ou equivalente. |
| Aprovado aguardando liberação | Decidido, sem eficácia externa ainda. |
| Aprovado programado | Aguarda data e hora de jogo. |
| Bloqueado por conflito | Exige revisão contra o estado vigente. |
| Publicado/efetivo | Compõe a situação visível ao público autorizado. |
| Substituído ou excluído | Saiu da situação corrente, preservando o histórico. |

Esses estados são uma proposta de implementação das regras, não nomes obrigatórios da interface.

O registro deve permitir recuperar origem, função autora, revisões, base utilizada, autoridade aprovadora, publicador, observações formais, momentos reais e de jogo, substituições, exclusões e intervenções.

Exclusão da situação atual não deve apagar a trilha de auditoria. O período de retenção e os responsáveis por exportação e guarda ainda precisam ser definidos.

## 19. Arquitetura e reaproveitamento

### 19.1. Projeto drone-groundstation

O projeto [drone-groundstation](https://github.com/ksgrande88/drone-groundstation) foi usado como referência de interface e arquitetura. O levantamento apontou React/Vite/Leaflet no frontend, componentes e utilitários geográficos, além de serviços Python e partes específicas de telemetria, mapas locais e empacotamento móvel.

A recomendação foi **começar no novo repositório e reaproveitar seletivamente**, em vez de herdar integralmente um fork com funções de estação de drone que não pertencem ao problema.

Possíveis reaproveitamentos, após verificar dependências e licença:

- Cálculos e utilitários de coordenadas, como referências a `geo.js` e `utm.js`.
- Menus de camadas e planejamento, incluindo estados compacto, expandido e de gerenciamento.
- Fluxo funcional de inserção de waypoints, adaptado para calungas, linhas e polígonos, com cancelamento, prévia e desfazer.
- Separação entre a coordenada geográfica da feição e a posição visual de seu símbolo ou identificação.
- Padrões de painéis e adaptação a telas pequenas.
- Experiência com grades e mapas, respeitando sua dependência do motor utilizado.

Não são requisitos: telemetria CRSF, UDP de aeronave, instrumentos de voo, navegação e acompanhamento de missões de aeronave, pipeline de APK e integrações nativas próprias do drone. O menu de planejamento e a lógica de inserção da missão continuam sendo fontes de reaproveitamento, adaptados ao domínio cartográfico do ATLANTICADOR.

O projeto de referência não forneceu um fluxo pronto de aprovação, versionamento de situação e publicação de KMZ para reaproveitamento direto. Retentar a busca de uma fonte após falha também não equivale a atualizar periodicamente uma camada que já carregou com sucesso.

### 19.2. Componentes propostos

| Componente | Direção discutida | Situação |
|---|---|---|
| Interface | JavaScript no navegador, mapa 2D e painéis inspirados no drone. | Direção definida; framework a fechar. |
| Motor de mapa | Leaflet como candidato. | Proposta técnica. |
| Backend | Python 3.12. | Ambiente disponível e direção de implementação. |
| Framework HTTP | FastAPI como candidato. | Proposta técnica. |
| Banco | Banco persistente transacional; PostgreSQL e possível PostGIS. | Proposta técnica, dimensionamento pendente. |
| Arquivos | Armazenamento persistente de originais, rasters e documentos. | Necessidade definida; arranjo a fechar. |
| Reconhecimento | Processamento separado do atendimento de mapas e aprovações. | Proposta técnica. |
| Atualização dos clientes | Distribuir alterações autorizadas sem recarga manual de arquivos. | Requisito; protocolo a escolher. |
| Google Drive | Documentação e integração de mensagens. | Uso previsto; autenticação e permissões pendentes. |

Apps Script executa JavaScript no servidor, não hospeda diretamente um backend Python. Pode auxiliar integrações, mas não foi escolhido como núcleo da aplicação.

O Drive não deve ser o único mecanismo de controle de concorrência e estado decisório do novo sistema.

### 19.3. Separações recomendadas

- Modelo dos dados geográficos e de sua proveniência.
- Permissões e encaminhamento.
- Revisões e decisões.
- Situação publicada e distribuição de atualizações.
- Arquivos e interpretação de imagens.
- Relógio de jogo e programação.
- Documentos e integração com a pasta de partida.

Essa separação ajuda a preservar o mesmo fluxo de decisão independentemente da origem: KMZ, edição manual ou GeoTIFF.

## 20. Hospedagem e infraestrutura

### 20.1. Preferência: servidor da escola

A preferência mais recente é utilizar infraestrutura da escola. O levantamento público do site da ECEME indicou estrutura de TI, serviços de rede e sistemas institucionais, mas não revelou capacidade efetivamente disponível, política de instalação, acesso externo ou autorização de hospedagem para o projeto.

Não se deve inferir CPU, memória, capacidade de usuários ou possibilidade de instalar Python apenas pelo site público.

**Proposta inicial de homologação:** solicitar uma VM Linux com aproximadamente 4 vCPU, 8 GB de RAM e 100 GB de armazenamento expansível. Isso é um ponto de partida para teste, não um mínimo comprovado nem garantia para 300 usuários.

Precisam ser confirmados com a TI:

- Ambiente de homologação e responsável técnico.
- Disponibilidade de Python 3.12 e banco persistente.
- Execução contínua de serviço web e processamento em segundo plano.
- HTTPS e mecanismo escolhido para atualização em tempo real.
- Acesso das três escolas e, quando necessário, de fora da rede local.
- Rotas entre Internet, redes institucionais e eventuais ambientes EBNet.
- Acesso permitido aos mapas-base e ao Google Drive.
- Armazenamento, backup, recuperação e atualização da aplicação.

Nenhuma implantação ou configuração desse servidor foi realizada nesta discussão.

### 20.2. Alternativa local: Lenovo

Equipamento informado: Lenovo 15ALC6, Ryzen 7 5700U, 16 GB de RAM, SSD de 512 GB, Windows e Python 3.12. O computador pertence à esposa do proponente e seu uso foi considerado possível.

É um candidato a ambiente de desenvolvimento e homologação local. A capacidade efetiva para os picos pretendidos depende de teste e do espaço livre no SSD.

Para servir continuamente, precisa permanecer ligado e conectado. Hibernação ou suspensão interrompem o atendimento. A configuração de tampa fechada, energia, ventilação, inicialização dos serviços e recuperação após reinício deve ser tratada caso essa alternativa seja adotada.

### 20.3. Raspberry Pi

Também está disponível um Raspberry Pi 5 com 2 GB de RAM e Ethernet, ainda sem a preparação de hospedagem discutida. Fonte adequada, refrigeração e armazenamento persistente precisam ser considerados.

Pode ser avaliado para uma função leve e contínua. Não existe validação de que suporte o conjunto completo de espectadores, editores e reconhecimento de imagens simultaneamente.

Separar reconhecimento para o laptop é uma possibilidade técnica, mas cria dependência de ele estar ligado; a fila teria de suportar indisponibilidade do processador de imagens.

### 20.4. Conexão doméstica

Plano informado de 300 Mb/s. O teste feito no celular, longe do roteador, mostrou download final de cerca de 36,7 Mb/s; a captura do upload mostrou aproximadamente 40,02 Mb/s durante o teste. Não é uma medição final comprovada do upload cabeado disponível ao servidor.

Ethernet no servidor reduz a influência do Wi-Fi, mas ainda é necessário medir upload cabeado, estabilidade, latência sob carga e condição de acesso externo, inclusive eventual CGNAT.

O número comercial de download do plano não representa automaticamente sua capacidade de servir dados a usuários externos.

### 20.5. Alternativas em nuvem

Foram discutidas opções gratuitas ou com franquia, incluindo serviços com suspensão por inatividade, serviços que exigem cadastro de cobrança e Oracle. Não foi escolhido um provedor em nuvem.

Condições comerciais, gratuidade e exigência de cartão precisam ser verificadas novamente no momento de uma eventual contratação; este documento não fixa uma promessa de hospedagem gratuita.

## 21. Carga e desempenho

Metas de uso informadas:

| Perfil | Pico desejado |
|---|---|
| Espectadores acompanhando a situação em tempo real | 300 simultâneos. |
| Aprovação e edição no mapa | Até 50 usuários. |
| Operação com imagens | Até 10 usuários. |

**Pendente:** confirmar se esses grupos se sobrepõem e se dez operadores de imagens significam dez uploads, dez interpretações em execução ou dez pessoas em etapas diferentes.

Não foi adotado como requisito um servidor de grande porte. As estimativas iniciais excessivas foram questionadas; a direção é medir uma implementação eficiente antes de justificar aumento de hardware.

### Propostas para viabilizar a carga

- Servir o aplicativo estático com cache.
- Distribuir alterações incrementais em vez de reenviar toda a situação a cada ciclo.
- Renderizar os objetos no navegador, respeitando o desempenho de celulares.
- Separar processamento pesado de imagens da resposta a consultas e aprovações.
- Limitar tamanho, resolução e quantidade de trabalhos simultâneos de reconhecimento após medir amostras.
- Evitar multiplicar downloads de rasters completos por todos os espectadores.
- Controlar reconexões para não causar um pico de carga após queda da rede.

### Validação necessária

O ensaio deve representar os volumes reais de objetos e arquivos, os três públicos e suas permissões. Deve incluir abertura simultânea do mapa, atualização de posições, aprovações concorrentes, ingresso de imagens e reconexão após interrupção.

Latência aceitável de atualização, tempos de análise, tamanho dos dados e limites de memória ainda precisam ser acordados. “Tempo real” não foi convertido em obrigação de atualização a cada segundo.

## 22. Git e organização do projeto

O repositório deve guardar código, documentação, migrações e instruções de instalação. O objetivo é permitir desenvolvimento controlado, revisão e recuperação de versões da aplicação.

Não colocar em Git senhas, tokens, arquivos de configuração com segredos, dumps do banco, backups nem dados operacionais do exercício por padrão.

**Proposta de organização inicial:**

```text
README.md
docs/
  requisitos.md
  decisoes/
frontend/
backend/
workers/
migrations/
tests/
deploy/
.env.example
.gitignore
```

A estrutura é sugerida, não uma árvore já criada.

### Prática de trabalho proposta

- Manter `main` utilizável.
- Criar branches para mudanças relevantes.
- Registrar decisões técnicas e alterações do escopo.
- Revisar antes de incorporar mudanças que afetem permissões, aprovação ou publicação.
- Marcar versões de instalação com tags.
- Fazer backup e planejar migrações antes de atualizar a instância em uso.
- Usar dados sintéticos ou amostras autorizadas para testes.

Git versiona o software. A trilha de versões das situações, decisões e publicações do exercício pertence à aplicação e ao banco; não deve depender de cada usuário fazer commits.

Não foi definida implantação automática a cada commit.

## 23. Regras de integridade e proteção

Os controles abaixo materializam requisitos já discutidos ou são propostas técnicas necessárias para preservá-los:

| Regra | Origem |
|---|---|
| Rascunhos do partido não podem vazar para a DIREx antes da eficácia. | Requisito definido. |
| Partido não edita camada da DIREx. | Requisito definido. |
| Exclusão depende de ação explícita e decisão. | Requisito definido. |
| Aprovação se refere a uma versão identificada. | Necessidade do fluxo de revisão. |
| Proposta desatualizada exige nova análise. | Regra de concorrência discutida. |
| Publicador e autoridade decisória são registrados separadamente. | Separação de funções definida. |
| Conteúdo recebido deve respeitar permissões e destinos. | Proposta técnica para garantir o isolamento. |
| Arquivos compactados e rasters precisam de limites e validação. | Proposta técnica para um ingresso robusto. |
| Recuperação de backup deve preservar histórico e estado de publicação. | Proposta técnica de operação. |

O objetivo não é criar burocracia paralela: é impedir que um detalhe de importação, reconexão ou edição anule a decisão humana.

## 24. Critérios de aceite funcionais

Estes cenários transformam a discussão em verificações observáveis. Não são testes já executados.

| ID | Cenário | Resultado esperado |
|---|---|---|
| AC-01 | Importar item de mesmo nome na mesma subdivisão. | Gerar proposta de substituição, sem publicação automática. |
| AC-02 | Importar item de nome novo. | Gerar proposta de inclusão no destino adequado. |
| AC-03 | Reimportar camada sem um item anteriormente existente. | Manter o item vigente; ausência não exclui. |
| AC-04 | Solicitar exclusão explícita. | Encaminhar para decisão e permitir comparação com o estado vigente. |
| AC-05 | Receber nomes duplicados no mesmo destino. | Exigir desconflito dos itens envolvidos. |
| AC-06 | Subordinado encaminhar proposta. | Destinar à chefia da seção; na ausência, ao ChEM. |
| AC-07 | Matéria identificada como nuclear. | Exigir encaminhamento pelo nível intermediário ao CMT. |
| AC-08 | Devolver apenas um ramo da proposta. | Preservar as decisões dos demais itens conforme os vínculos do conjunto. |
| AC-09 | Aprovar para horário futuro. | Manter situação anterior visível e futura oculta da DIREx até a eficácia. |
| AC-10 | Publicar proposta cuja base foi alterada. | Bloquear a aplicação silenciosa e exigir revisão contra a situação atual. |
| AC-11 | Mover item entre seções. | Permitir resolução pelo ChEM. |
| AC-12 | Acessar como Azul e como Vermelho. | Cada um vê sua própria força como azul/retângulo e sua estimativa inimiga como vermelho/losango. |
| AC-13 | Acessar como DIREx. | Mostrar posição própria Azul como retângulo azul e Vermelho como losango vermelho. |
| AC-14 | Exibir estimativas à DIREx. | Aplicar efeito esbranquiçado e hachuras, preservando a identidade do alvo estimado. |
| AC-15 | Passar o mouse sobre estimativa. | Mostrar “Estimado pelo adversário”. |
| AC-16 | Partido editar camada protegida da DIREx. | Impedir alteração pelo partido. |
| AC-17 | Partido tentar recriar item excluído pela DIREx. | Avisar por pop-up e encaminhar diretamente à DIREx, sem republicar. |
| AC-18 | Intervenção aprovada para o futuro com mensagem. | Colocar mensagem na pasta de partida somente quando a intervenção entrar em vigor. |
| AC-19 | Intervenção bloqueada por conflito. | Reter também sua mensagem de saída. |
| AC-20 | Importar GeoTIFF com reconhecimento ambíguo. | Apresentar ambiguidades no desconflito; não publicar interpretação incerta. |
| AC-21 | Abrir camada com subdivisões no celular. | Permitir expansão e controle úteis, superando a limitação observada no teste anterior. |
| AC-22 | Consultar uma API com função sem permissão. | Impedir acesso no servidor, mesmo sem usar a interface normal. |
| AC-23 | Publicar atualização válida. | Atualizar espectadores autorizados sem baixar manualmente um novo KMZ. |
| AC-24 | Auditar uma liberação pelo operador. | Identificar versão, autoridade aprovadora, função publicadora e tempos real/de jogo. |

## 25. Pontos ainda pendentes

### Produto e operação

1. Validar árvore inicial e destinos das cargas com os KMZ efetivamente usados.
2. Consolidar quais camadas cada função pode criar, analisar e publicar.
3. Definir como registrar ausência de chefia e substituição temporária de função.
4. Detalhar a vinculação de alterações que devem publicar juntas.
5. Definir tratamento de cancelamento de aprovação e de programação já existente.
6. Confirmar catálogo e norma de simbologia.
7. Inspecionar os estilos de hover e ícones dos KMZ.
8. Definir como reconhecer recriação de item protegido após mudança de nome ou posição.
9. Fechar o calendário do exercício e a autoridade sobre seus ajustes.
10. Validar mensagem, numeração e campos com a equipe de mensagens.

### Engenharia

1. Fechar biblioteca de mapa e framework da interface.
2. Escolher banco, esquema de dados e estratégia de armazenamento de rasters.
3. Escolher protocolo de atualização dos clientes.
4. Definir método e critérios de qualidade do reconhecimento de GeoTIFF.
5. Estabelecer limites de arquivos e concorrência do processamento.
6. Medir número de objetos e tamanho dos dados reais.
7. Definir autenticação e autorização da integração com Drive.
8. Preparar backup, restauração e migrações.
9. Medir carga e latência no ambiente candidato.
10. Validar disponibilidade de rede e permissões do servidor da escola.

Nenhum desses pontos deve ser preenchido com uma decisão automática apenas para aparentar fechamento do projeto.

## 26. Sequência de implementação proposta

Esta sequência organiza o trabalho sem retirar funcionalidades do escopo declarado do MVP.

1. **Base reproduzível:** estrutura do repositório, instalação local, configurações de exemplo e documentação.
2. **Mapa e identidade:** mapa 2D, árvore de camadas, contas por função e isolamento dos partidos.
3. **Modelo e publicação:** situação vigente separada de propostas, revisões, histórico e distribuição de atualizações.
4. **Ingresso KMZ:** leitura dos arquivos reais, inclusão/substituição e ações explícitas, com comparação.
5. **Fluxo decisório:** seção, ChEM, CMT, devolução individual, blocos e liberação sob ordem.
6. **Tempo e perspectivas:** relógio do jogo, programação e simbologia dos três públicos.
7. **Edição manual:** símbolos, posicionamento e geometrias submetidos ao mesmo fluxo.
8. **DIREx:** células, intervenção protegida, exceção de recriação e integração de mensagens.
9. **GeoTIFF:** exibição georreferenciada, interpretação e desconflito com amostras reais.
10. **Homologação:** validação funcional, teste de carga, backup e preparação do ambiente de operação.

O primeiro ciclo deve permitir demonstrar um caminho completo: inserir uma proposta simples, encaminhar, aprovar, publicar e observar a atualização autorizada em outro navegador. Isso reduz a incerteza do fluxo antes de ampliar o volume e a interpretação de imagens.

## 27. Referências do projeto

As referências abaixo registram os materiais associados à discussão. Elas não substituem a verificação da versão vigente e podem exigir as permissões adequadas. Não publicar conteúdo desses documentos ou arquivos operacionais em repositório público por consequência de estarem listados aqui.

### Código e organização

- [ATLANTICADOR — repositório](https://github.com/ksgrande88/atlanticador).
- [drone-groundstation — referência de código e interface](https://github.com/ksgrande88/drone-groundstation).
- [Card DIREx — portal de referência](https://ksgrande88.github.io/Card-DIREx/).
- [ECEME — site institucional](https://www.eceme.eb.mil.br/).

### Drive e carta de situação

- [Pasta de referência da DIREx](https://drive.google.com/drive/folders/1kDI1IJdi06V4jZGJFPpVdle7DWCR8BNG).
- [Pasta 5 — Equipe de Carta de Situação](https://drive.google.com/drive/folders/1sm14vWaRYa-8KLLzEQhhoBwiLF8GYelK).
- [Memento DIREx](https://docs.google.com/document/d/1dXyZkldmVLY4J8N_CLzulPDrf9yQOAC27flHxLlkFDQ/edit).
- [KMZ de acompanhamento](https://drive.google.com/file/d/1gmu7d9q5geqd47WuGI0bv1nF2SRHwwns/view).
- [Pasta Azul](https://drive.google.com/drive/folders/1U1dh7Rw002bkY-mKYju6quUe905zc_eA).
- [KMZ Azul](https://drive.google.com/file/d/1rFI-TsoW67HshXTbv4zobHVeMLHNOYb0/view).
- [Memento Azul](https://docs.google.com/document/d/1xDNxNG2MzOJ7trvp_PV-BaGtUnJefGX0JelMwAxEUj8/edit).
- [Pasta Vermelho](https://drive.google.com/drive/folders/1VfhAtBYDIQ9mLwAr8CzDWs0FcJpAAmYR).
- [KMZ Vermelho](https://drive.google.com/file/d/1RWAlworKyxPQ6ALAc9F6NnmSMGNP_uaO/view).
- [Memento Vermelho](https://docs.google.com/document/d/1zcZMTjcA2XQieqr6QhOZPZ0NQJTQNuJAlfKu2hAO-l0/edit).
- [Referência de logística/CLTO Azul](https://drive.google.com/drive/folders/1ZzYL9wTcchCORhjlKZd9HcwZ0utBLBjR).

### Mensagens, funções e regras

- [Equipe de Mensagens](https://drive.google.com/drive/folders/1qtHxn0tHT2_1bnTTN9R72rDqgUTeU73e).
- [Modelo de mensagem](https://drive.google.com/file/d/1vsf5IC0nCpbYsqIvkeWej5gUt0Kwh_S-/view).
- [Pasta de partida](https://drive.google.com/drive/folders/1qXxeEhYVOaiohxp-Jo9g00EY8n_SYrtr).
- [Referência de funções da DIREx](https://drive.google.com/file/d/1feHpEbACvQnSaQ91P9reoV5VJVUpETg0/view).
- [Apresentação das regras do jogo](https://docs.google.com/presentation/d/16DLlmEGr5ilfg2FQZzuzmQvfMjQCPcjP/edit).
- [Regras ECEMAR — referência para controle do tempo](https://drive.google.com/file/d/1CeoQAZ6RW_1lPRavB8bhbVG3Y-J-thSC/view).

### Referência de continuidade do Earth Pro

- [Discussão no suporte Google Earth sobre a distribuição do Earth Pro](https://support.google.com/earth/thread/448773864?hl=en).

## 28. Registro sintético das decisões centrais

| ID | Decisão |
|---|---|
| D-01 | Nome ATLANTICADOR; subtítulo “Pacificar não é UMA solução.” |
| D-02 | Ordem institucional de apresentação: EGN · ECEME · ECEMAR. |
| D-03 | Plataforma de ingresso e decisão geográfica, não apenas visualização de KMZ. |
| D-04 | KMZ é uma forma de ingresso, sem obrigação de continuar como unidade única de trabalho. |
| D-05 | Aprovação pode ocorrer por camada, subdivisão, item e bloco. |
| D-06 | DIREx vê o produto efetivo, sem acesso antecipado ao pendente ou futuro dos partidos. |
| D-07 | Chefias de seção e ChEM são o nível intermediário; somente esse nível encaminha ao CMT. |
| D-08 | Decisões nucleares exigem CMT; acessórias admitem delegação, com responsabilidade mantida. |
| D-09 | Protocolista, encarregado de mensagens e operador do Zimbra são uma função; pode liberar sob ordem. |
| D-10 | Mesmo nome no mesmo destino propõe substituição; nome novo propõe inclusão. |
| D-11 | Ausência não exclui; exclusão, renomeação e movimentação são ações explícitas. |
| D-12 | ChEM resolve movimentação entre seções. |
| D-13 | Substituições e exclusões admitem comparação lado a lado. |
| D-14 | Aprovador pode escolher publicação imediata, retenção ou programação. |
| D-15 | Relógio do exercício usa regra base de 3 horas de jogo por hora real, com calendário controlado. |
| D-16 | Consultas são verbais; observações de devolução integram o registro. |
| D-17 | Mão Divina entra no MVP, dentro do fluxo decisório da DIREx. |
| D-18 | Conteúdo da DIREx nos partidos é protegido de edição por eles. |
| D-19 | Recriação de exclusão da DIREx gera aviso e encaminhamento excepcional direto à DIREx. |
| D-20 | Mensagem opcional segue o padrão da equipe e só entra na partida na eficácia da intervenção. |
| D-21 | Ingresso manual e interpretação de GeoTIFF integram o MVP. |
| D-22 | Geolocalização refere-se à tropa/símbolo, não ao operador. |
| D-23 | Subordinação não é obrigatória no cadastro mínimo da tropa. |
| D-24 | Desconflito concentra conflitos e ambiguidades. |
| D-25 | Partidos se veem como amigos azuis; DIREx vê Azul em retângulos azuis e Vermelho em losangos vermelhos. |
| D-26 | Estimativas recebem efeito esbranquiçado e hachuras, com indicação no hover. |
| D-27 | A interface mescla referências visuais do drone-groundstation e do Card DIREx, preservando o acabamento do card e a organização funcional dos painéis do mapa. |
| D-28 | Novo repositório, com recomendação de reaproveitamento seletivo do projeto de drone. |
| D-29 | Hospedagem na escola é a preferência; capacidade e acesso ainda precisam ser confirmados. |
| D-30 | Linha do tempo de consulta histórica pode ficar para depois; registro histórico permanece necessário agora. |
| D-31 | Reaproveitar funcionalmente os menus e o fluxo de inserção do groundstation, adaptando waypoints para calungas, linhas e polígonos. |
| D-32 | Clique na calunga seleciona só o desenho; clique na reta/círculo seleciona o conjunto. Arrastar o desenho muda sua apresentação; arrastar o conjunto move também a posição real. Há contorno tracejado da seleção. |
| D-33 | Revisado após teste: ferramentas superiores, subferramentas abaixo, árvore compacta/retrátil à esquerda e navegação menor no canto superior direito. |
| D-34 | Visão oblíqua bloqueada, giro no plano permitido e bússola com retorno do norte ao topo. |

---

**Situação desta versão:** requisitos consolidados e demonstração local implementada. Os documentos de implementação distinguem as funções verificadas das integrações, fluxos compartilhados e infraestrutura ainda pendentes. Novas decisões devem atualizar este documento e registrar o motivo quando substituírem uma regra anterior.

