# ATLANTICADOR 1.2 — carregamento e navegação

## Comportamento

- Arrasto desloca os SVG existentes; reconstituição ao terminar ou exceder 192 px de margem. A margem desenhada é de 256 px. A grade continua alinhada durante o movimento. Ferramentas de desenho conservam seu tratamento próprio dos gestos.
- Zoom conserva a transição existente. Rotação e redimensionamento encerram o arrasto retido antes de recalcular.
- Seleção e marcas de edição usam sobreposição própria. Grupos que conservam geometria, estilo e enquadramento são reaproveitados nas atualizações.
- Pontos, linhas e áreas fora do enquadramento são descartados para desenho. Linhas e anéis usam redução visual de até 1,25 px conforme o zoom. Edição, coordenadas oficiais e exportação conservam todos os vértices.
- Sessão, estado e fontes são conferidos antes de exibir dados; fontes/estado são consultados em paralelo. Bases dos partidos são lidas em paralelo.
- A estrutura da base, já interpretada, fica em IndexedDB por conta, partido e conjunto de fontes autorizado, com validade de sete dias. Sem IndexedDB, a leitura convencional continua funcionando. Logout e encerramento detectado da sessão limpam o cache do perfil.
- A recarga com a mesma base reaplica o estado absoluto atual, sem baixar o KMZ. A estrutura salva e suas imagens passam novamente pela validação original; não há dispensa de sanitização de SVG.
- Mudou a base: um índice por identidade oficial permite buscar somente modelos alterados. Originais modificados ou removidos deixam de participar da visualização antes de entrar a substituição. O KMZ completo é então baixado, interpretado e salvo em segundo plano. Se a diferença não puder ser validada, conserva-se a última visualização completa até a base nova estar pronta.
- O servidor valida sessão, permissão da fonte e versão também nas rotas diferenciais. Respostas grandes dessas rotas admitem gzip.
- A descompactação roda em Worker. A interpretação KML é dividida em trechos com cessão à interface. DOMParser e sanitização SVG permanecem nas APIs DOM do navegador; não foram contornados.

## Validação

Os testes usam contas, bancos e bases descartáveis. `tests/run_browser_suite.py` executa todos os roteiros autônomos; o roteiro de snapshot operacional depende de cópia explícita, não inferida. O ensaio opcional `tests/startup-v12-probe.mjs` aceita REALISTIC_KMZ para medir abertura fria, recargas e reconstruções durante o arrasto. Medições locais não equivalem a tempos garantidos pelo Cloudflare ou em computadores diferentes.

## Limites

A primeira abertura ainda precisa baixar e interpretar a base completa. O cache depende da origem: IPv6 direto e Cloudflare têm armazenamentos separados. O usuário precisa recarregar a página para receber o código 1.2. Dados do cache não são uma fonte oficial e nunca substituem a conferência online de sessão, permissões e estado.

## Resultado do fechamento

- Python: 187 testes aprovados, com os três opcionais de navegador habilitados.
- JavaScript: 81 testes aprovados.
- Navegador: 28 roteiros autônomos aprovados, incluindo desktop, celular, permissões, efeitos, exportação, zoom e cache.
- Ensaio local com 8.675 feições: recargas com cache em aproximadamente 2,1 s e zero alterações na lista de elementos SVG durante o arrasto curto. A abertura fria permanece mais custosa; estes números não representam a conexão de produção.
- A regressão encontrou e permitiu corrigir destaque residual no reaproveitamento visual e prévia mantida indevidamente após efetivação. Testes antigos foram ajustados às regras já vigentes de estados acumulados, decimais e estrela restrita a calungas.
