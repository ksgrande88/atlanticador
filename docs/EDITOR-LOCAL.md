# Editor local · base geométrica 0.2 / aplicativo 0.4

Consulte [Modos e fluxos 0.4](MODOS-E-FLUXOS.md) para a organização atual, importação, exportação, propostas locais e Mão Divina. Os controles geométricos abaixo permanecem aplicáveis. Afirmações de ausência dessas funções neste registro descrevem a entrega 0.2.

## Resultado

Implementação da interação detalhada para o mapa, usando dados fictícios e rascunhos locais. Não altera arquivos ou posições reais do exercício. Não há publicação de alterações ou envio de mensagens.

## Executar

No Windows, com Python 3.12, abra `start-atlanticador.cmd` e acesse <http://127.0.0.1:8787>. Alternativamente:

```powershell
py -3.12 serve.py
```

Em Linux/macOS: `python3 serve.py`. Não é necessário instalar pacotes para abrir o aplicativo. O servidor atende somente a própria máquina por padrão. Ele serve arquivos estáticos e não é o backend operacional.

## Ferramentas

| Ferramenta | Operação |
|---|---|
| Mão | Arrasta o mapa; clique simples numa feição a seleciona e ativa Seleção. |
| Seleção | Clique alterna a seleção; Ctrl + clique acumula; vazio limpa; retângulo exige conteúdo inteiramente dentro. |
| Símbolo | Abre o seletor; calungas usam posição real e depois posição gráfica; pontos simples ou imagens formam multiponto. |
| Linha | Cliques ou desenho livre por arrasto; botão direito, duplo clique ou Concluir encerram. |
| Área | Cliques ou desenho livre; clicar no primeiro ponto fecha; dispõe das mesmas ações de conclusão. |

Na revisão 0.4, ferramentas ficam na faixa superior e subferramentas se abrem abaixo da ferramenta ativa. Veja o [ambiente de camadas](MAPA-E-CAMADAS.md). No celular elas podem ocupar mais de uma linha para manter a navegação acessível.

### Calungas

Clique no desenho seleciona apenas sua apresentação. Arrastá-lo mantém a posição real. Clique no círculo/linha seleciona o conjunto; arrastá-lo move a posição e a apresentação juntas. O círculo tem uma área sensível maior que seu tamanho visual.

Há contorno tracejado da seleção e alça de tamanho. O tamanho é proporcional à escala geográfica, com proporção do símbolo preservada. Mudar o zoom não altera os dados de tamanho.

O seletor inicial oferece calungas simplificadas de Infantaria e Logística e seus escalões como texto. É uma base visual, não um catálogo militar normativo completo. SVG/PNG próprios permitem validar outros símbolos.

Calungas em multiponto podem ser habilitadas no seletor, como opção experimental. O conjunto é uma única feição; a interação operacional com várias ancoragens precisa de avaliação pelo usuário quando disponível.

### SVG, PNG e multiponto

O seletor recebe arquivos de até 2 MB. PNG aceita até 16 milhões de pixels. SVG é limitado a formas vetoriais passivas; scripts, eventos, imagens externas, elementos ativos e referências externas são removidos. SVGs que dependam de recursos removidos podem exigir simplificação antes do uso.

SVG monocromático permite mudar a cor; PNG e SVG multicolorido mantêm as cores originais. Tamanho e rotação são compartilhados pela camada. A rotação é em torno de cada símbolo, sem girar a distribuição dos pontos.

Adicionar pontos e Editar pontos são modos distintos. Na edição, os controles permitem mover ou excluir uma ocorrência mantendo a feição multiponto. Inserção pelo menu contextual é única e retorna à ferramenta anterior; pela ferramenta permanece disponível para adicionar mais.

### Linhas e áreas

- Feições independentes da mesma camada compartilham cor, opacidade, espessura, tracejado e demais propriedades visuais.
- Nome e descrição podem ser próprios de cada feição.
- Vértices podem ser incluídos, arrastados e excluídos.
- Nas extremidades de linha, clique simples oferece Mover/Continuar.
- Snap considera somente a mesma camada, sem conectar artificialmente as ocorrências de um multiponto.
- Suavização é visual e não altera os vértices.
- Linhas podem ter setas no início/fim/ambos.
- União é explícita, exige áreas conectadas da mesma camada e preserva eventuais buracos. Contato apenas por um ponto que resulte em partes separadas não gera um multipolígono.

### Envolvimento vertical

Disponível no menu contextual e na subferramenta de linha. Usa três vértices, cruza as laterais no segundo e segue normal depois do terceiro. Vértices intermediários são inseridos quando necessário, sem prolongar a linha. Há somente um por linha; mover seus vértices acompanha o efeito, excluir um dos três o remove. O efeito também pode ser desfeito pelo menu.

## Propriedades

Alterar oferece prévia, Aplicar e Cancelar. Clicar fora mantém o painel. A prévia não grava alterações no histórico ou armazenamento até Aplicar. Para modificar geometria ou trocar de ferramenta enquanto o painel estiver aberto, aplique ou cancele primeiro.

Os controles de aparência afetam a camada. Editar apenas a opacidade preserva as cores da perspectiva; cores específicas podem ser escolhidas explicitamente no painel.

## Árvore

A ordem dos itens determina a sobreposição. ↑/↓ movimentam uma posição dentro do grupo. Arrasto permite ordenar ou colocar em grupos; a área Soltar na raiz retira do grupo. Camadas e grupos podem ser renomeados pelo botão de propriedades. Ctrl + clique nos nomes permite selecionar várias camadas para Agrupar.

Agrupar preserva as feições e sua ordem, sem unir geometrias. As setas não são apresentadas em feições individuais.

## Navegação e toque

O canto superior direito contém zoom, giro, bússola/N e enquadramento. A vista é sempre vertical: o motor não oferece inclinação ou vista oblíqua. O giro não altera as coordenadas das feições.

No celular, toque prolongado no vazio abre o menu; sobre objeto, ativa seleção múltipla. Toque no vazio encerra esse modo. Concluir, Desfazer ponto e Cancelar permanecem acessíveis durante o desenho. Duplo toque também conclui.

## Histórico e salvamento

Ctrl+Z desfaz; Ctrl+Y/Ctrl+Shift+Z refazem. Delete exclui; Esc cancela a operação ou limpa a seleção. Os atalhos de edição não capturam digitação em campos.

O histórico mantém até 100 operações na sessão. O estado é salvo no armazenamento local do navegador, separadamente para Azul, Vermelho e DIREx. Recarregar restaura o rascunho; a pilha de desfazer não é persistida.

Exportar baixa um GeoJSON com indicação de rascunho, camadas, propriedades e geometrias. Não é publicação e não é exportação KMZ. Ainda não há reimportação desse GeoJSON pela interface. Se o armazenamento do navegador ficar indisponível ou cheio, o editor avisa para exportar; os dados ainda ficam na sessão em memória.

## Validação

```sh
npm test
```

Os testes de modelo não exigem dependências. Cobrem histórico, multiponto, seleção contida, perspectiva, proteção, snap, validação de geometrias, união, ordenação, envolvimento e exportação.

Para o teste de integração:

```sh
npm install --no-save playwright
npx playwright install chromium
npm run test:browser
```

O teste inicia o servidor local, usa computador e celular em Chromium e controla a rede dos mapas-base para não depender de serviços externos. Exercita os fluxos por cliques, arrasto, teclado e toque. Ele não substitui homologação em aparelhos físicos e não mede a carga de 300 usuários.

As variáveis opcionais `ATLANTICADOR_PYTHON`, `ATLANTICADOR_PLAYWRIGHT_MODULE` e `ATLANTICADOR_BROWSER_PATH` permitem usar runtimes locais de teste já instalados. `ATLANTICADOR_SCREENSHOTS` define uma pasta de capturas de teste.

## Limites materiais

A troca de perspectiva é um demonstrador, não autenticação. A proteção das camadas DIREx é uma regra local de interface nesta entrega. O servidor de aprovação, permissões por função, distribuição de atualizações, importação de KMZ/GeoTIFF e reconhecimento de imagem ainda precisam ser implementados antes de uso operacional.

Os mapas-base exigem Internet. SVGs, controles e bibliotecas do editor estão incluídos localmente. Consulte as [dependências e licenças](DEPENDENCIAS.md).

