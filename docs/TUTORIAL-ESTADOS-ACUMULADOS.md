# Tutorial visual e estados acumulados — 31 OUT 2026

## Tutorial

Dez telas, acionadas por Tutorial no menu superior. Imagem à esquerda e explicação à direita no computador; empilhamento no celular. Moldura metálica e fundo azul/vermelho seguem as caixas do aplicativo. A área da imagem é transparente, sem faixas pretas do visualizador; as nove capturas originais foram preservadas.

Setas, seleção direta de etapa e deslize percorrem as telas sem navegação circular. Anterior fica desabilitado em 1/10 e Próxima em 10/10. Zoom, Esc e retorno do foco continuam disponíveis.

A imagem 10 é um SVG sintético em frontend/assets/tutorial/10.svg, sem dados operacionais. Explica capacidade remanescente após degradação, D de alteração DIREx, combinação de estados e compartilhamento Cfm com o inimigo.

## Regras expressas pelo usuário

- Estados se acumulam e são exibidos com ` / ` entre as siglas, sem duplicação.
- Cfm: confirmação persistente; torna o objeto visível também para o inimigo.
- Ntz: incapaz de ser empregado como meio hostil. Não impede movimento por si só.
- Blq: incapaz de movimentar. Não impede emprego por si só.
- Ntz e Blq podem coexistir.
- Rcp: anotação de que houve recuperação de degradação. Qualquer recuperação quantitativa efetiva, mesmo de 1 ponto percentual, acrescenta Rcp obrigatoriamente.
- Rcp não retira Ntz, Blq ou Cfm; permanece como anotação após novas degradações.
- Destr permanece irreversível: conserva as anotações anteriores e impede alterações posteriores, conforme o contrato existente.
- A aplicação de efeitos continua exigindo as duas aprovações.

## Representação

O campo `conditions` acumula as siglas de estado em forma normalizada, sem repetição. `confirmed` continua explícito e independente. `condition` permanece como campo de compatibilidade para a condição predominante (Destr, Ntz, Blq, Rcp, Cfm, degradação ou operacional); as restrições consultam os estados acumulados.

Registros anteriores sem `conditions` são interpretados a partir de `condition` e `confirmed`, sem migração destrutiva. Não se reconstrói automaticamente todo o histórico antigo de estados que não tenha sido preservado nesses campos.

Catálogo, transporte JSON, prévias, renderizador e metadados KMZ preservam a lista. O espelho inimigo mantém Cfm e as demais marcações após novas alterações. Em um mesmo efeito podem coexistir operações de estados diferentes; repetir a mesma ação de estado no formulário substitui só aquela ação, sem apagar as outras.

## Validação limitada a dez cenários

1. Sintaxe dos cinco arquivos Python e oito módulos JS alterados.
2. Cfm → degradação → Ntz → Blq → recuperação de 1 p.p.; persistência e segunda aprovação obrigatória.
3. Ntz permite mover e impede emprego; Blq impede mover mesmo após Rcp; estados distintos no mesmo efeito.
4. Cinco estados preservados no catálogo, JSON, KMZ próprio e espelho inimigo confirmado.
5. Renderizador real exibe capacidade, D e cinco siglas separadas por barras.
6. Dez imagens carregam, seleção de etapa e limites sem retorno circular.
7. Layout em computador e celular, imagem larga/estreita e fundo transparente.
8. Zoom, redução, Esc e retorno do foco.
9. Conferência do ajuste do espaço vertical no celular e dos textos finais das regras.
10. Paridade servidor/prévia JS em quatro sequências de estados e degradação/recuperação.

Cenários 2–4 concluíram as verificações; a impressão final do relatório no console Windows falhou ao codificar uma seta Unicode. Não foram repetidos por causa dessa falha de apresentação. Cenários 1 e 5–10 produziram relatório de aprovação. Não foi executada a suíte completa nem qualquer teste sobre dados operacionais.

Mudanças locais. Sem commit, inclusão no PR do Sobre ou implantação no RPi nesta etapa.
