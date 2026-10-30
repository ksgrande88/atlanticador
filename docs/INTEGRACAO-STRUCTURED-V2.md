# Integração structured-v2 — 29 OUT 2026

## Estado da entrega

Implementação local na branch `integration/structured-v2`, checkout isolado `atlanticador-integration`, baseada em `ca157d07b76c2a6d27e2dfe22e30ae8915867e19` de `ksgrande88/atlanticador`.

Fechamento com commit/push na branch de integração autorizado na continuação de 30 OUT 2026. Main e origin/main permanecem na base; a implantação no Raspberry é uma etapa separada. A seção final registra a regressão de fechamento. Não houve deploy, acesso ao Raspberry, alteração de banco operacional ou de SSH, Tailscale, Caddy, Certbot e firewall. Nenhum dado de produção foi copiado para os testes.

## Comparação do pacote

Os caminhos `/mnt/data` não existem nesta máquina Windows. Os anexos foram recuperados pelo chat referenciado e localizados também em Downloads. Os 43 arquivos do manifesto SHA-256 conferem.

Os cinco hashes originais de BASE.json diferem dos blobs Git em bytes, mas a reconstrução dos originais pela aplicação reversa do patch confirma exatamente os hashes registrados. Os cinco originais são iguais ao HEAD após normalizar CRLF/LF. Não há divergência semântica nos arquivos alterados pelo pacote; o patch aplica sem conflitos e o resultado coincide com os arquivos completos fornecidos. Detalhes em [base-comparison.json](integration-structured-v2/base-comparison.json).

## Alterações integradas

- Backend e frontend structured-v2/schema 2: base inicial KMZ e atualizações oficiais por JSON autorizado.
- Movimento e degradação absolutos; adições; adversários confirmados; símbolos sanitizados; conservação da cena anterior diante de dados inválidos.
- Captura durável de estado/efeitos por revisão na mesma transação da efetivação.
- Materialização estruturada alterada em relação ao pacote: captura de um trabalho, geração KMZ fora da transação e do bloqueio principal, confirmação atômica por revisão. Limite do lote capturado no início; novas aprovações ficam para a próxima chamada. Falha conserva trabalhos restantes e mantém os concluídos.
- Verificação de status no commit evita publicação duplicada quando outro materializador já concluiu a revisão. Um bloqueio específico serializa materializadores da mesma instância; consultas e aprovações continuam disponíveis durante a geração.
- Instrumentação: `Server-Timing: app;dur=...` mede processamento até os cabeçalhos HTTP; `performance.getEntriesByName('atlanticador-refresh')` guarda a última duração de consulta/aplicação/painel no navegador. Nenhuma dessas medidas equivale à apresentação final de pixels. O benchmark separa aprovação, CPU, leitura/codificação, tamanho de payload e banco.

O modo continua opt-in por `--structured-map`, restrito a loopback. Não foi promovido a padrão nem liberado para interfaces públicas. A geração histórica permanece sob demanda; não foi criado serviço ou trabalhador de fundo. O caminho legado conserva sua materialização transacional para compatibilidade.

## Validação concluída

Dez cenários específicos de navegador/servidor, substituindo a seleção genérica nesta intervenção conforme docs/TESTES-RAPIDOS.md. Todos passaram, sem erros JavaScript:

1. Sessão obrigatória, segregação, fila privada e adversário não confirmado.
2. Aprovação real de movimento/degradação sem geração ou download KMZ.
3. Calunga, linha, área, seta e camada por JSON.
4. Confirmações e sanitização sem liberar base adversária.
5. Movimento/degradação posteriores do adversário confirmado.
6. Persistência e reabertura de quatro revisões.
7. Falha na segunda materialização: primeira concluída, três pendentes.
8. Histórico, retomada e idempotência.
9. Reabertura em modos legado e estruturado.
10. JSON inválido conserva cena; HEAD/condicional preservam segregação.

Registro: [validacao.json](integration-structured-v2/validacao.json). Captura em `output/structured59/adicoes-e-inimigos-confirmados.png`, inspecionada visualmente: elementos próprios e confirmados aparecem com afiliações distintas; o cenário pequeno tem rótulos sobrepostos e não certifica fidelidade cartográfica geral. A primeira tentativa foi impedida pelas restrições de conexão loopback; a execução permitida concluiu os dez cenários. A suíte completa foi reservada para eventual pedido de commit.

## Benchmark controlado

Mesma máquina, fontes sintéticas determinísticas, três partidos, 80% pontos/20% linhas, SVG incorporado pequeno, oito aprovações finais por configuração. Compara o modo KMZ e structured-v2 do mesmo código integrado. Não é comparação com um servidor de produção nem com o Raspberry. Medianas:

| Elementos totais | Aprovação KMZ | Aprovação JSON | Leitura/codificação KMZ | Leitura/codificação JSON |
|---:|---:|---:|---:|---:|
| 300 | 51,159 ms | 10,392 ms | 1,102 ms | 2,580 ms |
| 4.500 | 682,821 ms | 118,116 ms | 1,159 ms | 20,906 ms |

Na carga maior, aprovação aproximadamente 82,7% menor neste ensaio. O custo de geração/exportação foi adiado, não eliminado. O tempo de leitura do KMZ acima lê arquivo já gerado; sua geração está incluída na aprovação. Nenhuma coluna mede rede, descompactação no navegador ou pixels.

Custos na carga maior, após oito revisões e antes de materializar o histórico:

- Payload Azul: KMZ comprimido 43.420 bytes; JSON não comprimido 262.647 bytes. Não são formatos equivalentes em compressão/conteúdo: o KMZ contém base/geometria; JSON usa a base já carregada.
- Banco: 3.395.584 bytes no modo KMZ; 11.780.096 bytes no estruturado. A fila guarda estados completos; não foi implantada retenção automática.
- Consulta estruturada enquanto geração histórica estava deliberadamente suspensa: 19,77 ms. Aprovação concorrente também concluiu antes de liberar a geração.
- O lote processou apenas as oito revisões iniciais, conservou a nona pendente, materializou-a depois e repetiu sem duplicação.

Resultados completos, CPU e p95: [benchmark.json](integration-structured-v2/benchmark.json). Com oito amostras, p95 corresponde praticamente ao máximo observado; não é estimativa robusta de cauda. O tamanho do banco é medido antes da materialização histórica para comparar o custo da aprovação/fila. Não foi medido RSS/pico de memória nem crescimento de longo prazo.

## Reprodução

Dependências: Python padrão, Node >=20 e Playwright/Chromium para navegador. Usar dados descartáveis e servidor loopback. O benchmark gera seus próprios dados:

```powershell
$env:PYTHONUTF8='1'
# Em ambientes com TEMP restrito, configurar TEMP e TMP para uma pasta gravável de teste.
python tests/benchmark_structured.py
$env:ATLANTICADOR_PYTHON='CAMINHO_DO_PYTHON'
$env:ATLANTICADOR_PLAYWRIGHT_MODULE='CAMINHO_DO_PLAYWRIGHT'
$env:ATLANTICADOR_BROWSER_PATH='CAMINHO_DO_CHROME'
node tests/structured-full-browser-check.mjs
```

No ambiente desta execução foi usado Python 3.14.6, Node 24.19.0 e Chrome 156. Os testes de navegador encerram servidor/navegador e removem apenas seu diretório temporário validado.

## Reversão e próximos limites

Para comparação local, executar sem `--structured-map`. O código integrado consegue abrir o banco estruturado no modo legado e materializar revisões capturadas; isso foi validado. Não presumir que um binário antigo saiba materializar essa fila nova. Para futura reversão de produção: manter backup consistente do banco e da versão, ou materializar a fila com o código novo antes de voltar ao antigo. Como produção não foi alterada, não há reversão operacional a executar agora.

Antes de promover: suíte completa na etapa de commit; fidelidade com bases heterogêneas reais em cópia autorizada; ensaio de memória/rede/concorrência prolongada e navegação móvel; decidir retenção da fila e liberação controlada do modo estruturado além de loopback. O benchmark cobre escala de quantidade, mas não representa símbolos grandes, todo KML ou as condições reais da rede/RPi. Não foi diagnosticada a causa dos seis segundos originais. Não há protocolo de deltas, cache independente de símbolos ou publicação automática no Drive.

## Continuação — 30 OUT 2026

### Correções e verificação de fidelidade

Comparação direta do extrator Python com `parseKML` executado no Chrome, em seis fontes fictícias. Todos passaram: cores/opacidade, sobrescrita inline, contorno com largura zero, StyleMap com somente highlight, limites numéricos de estilo e MultiGeometry com polígonos/vazios internos. Corrigidos três desvios do extrator: fallback para highlight, supressão de contorno quando largura zero e limites de largura/escala de rótulos. Texto de propriedades também é normalizado com trim como no importador.

Registro: [fidelity.json](integration-structured-v2/fidelity.json). Roteiro: `node tests/structured-fidelity-check.mjs`, com as mesmas variáveis de Python/Playwright/Chrome documentadas acima. A comparação cobre propriedades e coordenadas; não equivale a comparação de pixels de todas as fontes reais. Não foram lidos ou usados arquivos operacionais.

### Memória, crescimento e concorrência

Ensaio limitado com 4.500 elementos fictícios, 30 revisões, três leitores concorrentes e 60 consultas durante a materialização. Sem erros, reabertura correta e materialização repetida sem novos backups.

- Aprovação: mediana 116,0 ms; p95 163,4 ms.
- Consultas durante exportação sob concorrência: mediana 285,6 ms; p95 802,1 ms. A retirada da geração do bloqueio não elimina contenção de CPU, serialização das consultas e trabalho nas confirmações de cada revisão.
- Exportação das 30 revisões com leitores: 22,94 s nesta máquina.
- Memória residente: 50,0 MB inicialmente; 54,5 MB após 30 aprovações; 78,1 MB após exportações. Pico do processo: 108,3 MB. Esses números incluem intérprete, fixtures e gerador; não demonstram ausência de vazamento em operação prolongada.
- Banco antes da materialização: 14,3 MB em 10 revisões, 26,9 MB em 20, 39,7 MB em 30. Após snapshots: 46,3 MB, além de 5,46 MB em backups. MB decimal.

Registro: [resources.json](integration-structured-v2/resources.json). Reprodução: `python tests/structured_resources.py`. A fila cresce aproximadamente de forma linear neste volume; não foi introduzida exclusão/retencão automática do histórico. Este ensaio de dezenas de segundos não substitui teste de longa duração, múltiplos processos ou RPi.

### Compressão HTTP do estado do mapa

O custo de tráfego motivou uma otimização delimitada: somente respostas JSON de sucesso de `/api/map-state` a partir de 16 KiB são comprimidas em gzip nível 1 quando o cliente aceita. Mantidos `Vary: Accept-Encoding`, comprimento da representação correta, HEAD sem corpo e respeito a gzip;q=0. As demais rotas permanecem sem essa mudança. O cache privado/no-store existente continua aplicado.

Quatro verificações dirigidas passaram: integridade/descompressão/comprimento, identidade/rejeição explícita, equivalência dos cabeçalhos HEAD e wildcard/isolamento de outras rotas. Reprodução: `python tests/test_map_compression.py`.

Em uma amostra inicial de 4.500 elementos, 262.385 bytes tornaram-se 57.826 bytes (aproximadamente 78% menos), com mediana de 0,37 ms para comprimir em 30 amostras. Registro: [compression.json](integration-structured-v2/compression.json). O comparativo de 40.149 bytes em resources.json usa gzip padrão mais custoso, exclusivamente como referência; o servidor usa nível 1. Nenhum número mede tráfego real de internet.

Nesta continuação foram selecionadas seis conferências de fidelidade e quatro de HTTP, sem repetir a bateria anterior ou a suíte completa. Conferência de whitespace concluída sem erros. Main e produção continuam intactos; nenhuma alteração em serviços, nenhum commit ou push. Permanecem pendentes dados heterogêneos reais em cópia isolada, telas móveis, ensaio prolongado no ambiente alvo, decisão de retenção e liberação controlada além de loopback. A suíte completa continua reservada para pedido explícito de commit.

## Continuação móvel e entre processos — 30 OUT 2026

Corrigida sobreposição de regras responsivas em `effects-panel.css`: em telas até 800 px, a posição antiga empurrava o painel para além da largura da tela quando as camadas estavam abertas. O painel agora permanece a 10 px da margem, conservando comportamento desktop. O defeito foi reproduzido por falha real de clique, sem forçar interação. Após a correção, a aprovação pelo botão normal concluiu.

Quatro cenários dirigidos passaram em Chrome com tela 390 × 844, toque e emulação móvel: aprovação, confirmação/sanitização, atualização adversária e preservação da cena/autorização diante de JSON inválido. Foram usados 121 elementos por fonte (363 iniciais), com pontos, linhas e polígonos fictícios. A resposta real de map-state negociou gzip, foi decodificada corretamente pelo cliente e retornou Server-Timing. Registro: [mobile.json](integration-structured-v2/mobile.json).

Capturas em `output/structured-mobile-visual/aprovacao-mobile.png` e `adicoes-e-inimigos-confirmados.png`, ambas inspecionadas: painel dentro da tela e mapa acessível após recolher camadas; símbolos próprios e confirmados presentes. O painel de detalhes usa rolagem horizontal existente para acessar os demais quadros; não foi redesenhado. Não se trata de aparelho físico nem certificação de todos os tamanhos de tela.

Dois testes dirigidos adicionais comprovaram materialização entre processos independentes: ambos geraram a mesma revisão concorrente sem duplicar publicação; interromper um processo durante a geração manteve as duas revisões pendentes, e outra instância conseguiu retomá-las. A publicação inicial mais as duas revisões resultaram em três entradas, sem novas entradas na repetição. Roteiro: `python tests/test_structured_processes.py`. O primeiro executor carregou inadvertidamente 18 testes importados além dos dois pretendidos; os vinte passaram. A importação foi corrigida para evitar essa descoberta involuntária; não houve repetição da suíte.

Para reproduzir o recorte móvel, definir as variáveis de execução já documentadas e também `ATLANTICADOR_MOBILE=1`, `ATLANTICADOR_EXTRA_FEATURES=120`, `ATLANTICADOR_CHECKS=2,4,5,10` e um diretório separado em `ATLANTICADOR_TEST_ARTIFACTS`. A opção de quantidade aceita de zero a 5.000 elementos extras por fonte.

Main, produção e serviços permanecem intactos. Alterações continuam locais e sem commit/push. Os limites anteriores sobre bases reais, duração prolongada e ambiente Raspberry continuam válidos.

## Revisão de consultas com muitos adversários confirmados — 30 OUT 2026

Eliminada releitura e cálculo repetido do hash da mesma base para cada adversário confirmado. `_map_sources` reutiliza a tabela de modelos apenas dentro da consulta corrente; a autorização/seleção dos elementos e seus estados continuam sendo avaliados novamente a cada requisição. Não há cache de resposta entre usuários.

Comparação controlada contra uma cópia exata do módulo anterior à alteração, com 4.500 elementos fictícios e 1.000 adversários confirmados. O payload completo foi idêntico. Em oito amostras com cache de modelos aquecido: mediana de 67,48 ms antes e 28,79 ms depois (aproximadamente 57% menor neste ensaio). Movimento posterior apareceu na consulta seguinte; revogar a confirmação removeu o elemento imediatamente. Essas mutações foram feitas somente no banco descartável para isolar a leitura, não constituem ensaio do fluxo de aprovação.

Resultado: [confirmed-cache.json](integration-structured-v2/confirmed-cache.json). Reprodução local: `python tests/benchmark_confirmed_cache.py output/integration/structured_map-before-request-cache.py`. A cópia anterior está nos artefatos locais ignorados pelo Git. O arquivo de referência deve ser preservado para reproduzir exatamente esta comparação.

A revisão também identificou que o método legado `Situation.decision` ainda publica diretamente, mas a rota HTTP antiga retorna 410 e instrui usar o controle de efeitos. Não foi reativado ou alterado esse fluxo descontinuado. O fluxo HTTP vigente usa `_after_effect` e a fila estruturada, conforme os ensaios anteriores.

Verificação de whitespace sem erros; main continua em ca157d07b76c2a6d27e2dfe22e30ae8915867e19. A integração permanece opt-in, local e sem commit. Esta rodada não promove o modo experimental a produção, não escolhe política de retenção e não executa a suíte completa reservada à etapa de commit. Os testes em RPi e dados heterogêneos reais continuam pendentes; não se deve anunciar validação operacional completa.


## Fechamento autorizado — 30 OUT 2026

Após anunciar a suíte completa e o commit/push na branch de integração como próxima etapa, o usuário determinou seguir. O fechamento preserva a instrução original de não alterar main nem produção: a publicação é exclusivamente na branch `integration/structured-v2`.

Regressão concluída sem falhas:

- Python: 126 métodos descobertos, 123 executados com sucesso e três inicialmente desativados por flags de navegador. Os opcionais de bloqueio de acesso e primeiro ingresso passaram depois por execução dirigida. O terceiro método apenas chama `admin-demo-browser-check.mjs`, aprovado junto aos demais roteiros, sem necessidade de repetir esse mesmo script.
- JavaScript: 72 testes aprovados.
- Navegador: 21 roteiros aprovados, incluindo os quatro do editor preservado, viewer, login, cartografia, fontes DIREx, exportações, situação, efeitos/controles, contrato MVP, segregação, perfis, painéis, edição ao vivo, ingresso, demonstração administrativa, dez cenários estruturados e seis comparações de fidelidade.
- O roteiro opt-in `official-snapshot-browser-check.mjs` não foi executado: exige cópias completas de snapshots oficiais que não fazem parte dos fixtures gerados. Isso mantém explícita a pendência de fidelidade com bases reais, além do RPi e do ensaio prolongado.

Registro estruturado: [closing-validation.json](integration-structured-v2/closing-validation.json). Logs detalhados ficam em `output/integration/`, ignorados pelo Git. A primeira revisão automática de permissão expirou antes de iniciar o comando; a repetição permitida executou normalmente. Nenhum teste falhou durante o fechamento.

`git fetch origin` confirmou main e origin/main na mesma base antes da publicação. O conjunto versionado contém código, testes e resultados sintéticos; bancos, contas, fontes KMZ e capturas locais ficam fora do commit. Não há merge, deploy, alteração de serviços ou publicação no Drive. O modo estruturado permanece opcional e restrito a loopback; esta branch não habilita sua utilização pública automaticamente.

## Preparação de transição IPv6 — 30 OUT 2026

A pedido do usuário, a migração do acesso público foi separada da evolução da aplicação. O modo estruturado em loopback já é compatível com um terminador HTTPS que recebe por IPv6; não foi necessário remover a restrição ou expor o Python. Cinco testes com proxy IPv6 local e backend IPv4 passaram, incluindo cookies, Origin/Host, CSRF, logout e segregação. O teste não termina TLS nem valida Caddy, certificado ou conectividade pública. Roteiro e sequência de transição/reversão em [TRANSICAO-IPV6.md](TRANSICAO-IPV6.md). Nenhum serviço ou acesso operacional foi alterado. O Cloudflare será retirado somente na etapa futura após a validação direta.

## Fechamento para implantação IPv6

A transferência completa foi autorizada pelo usuário após o ensaio visual no RPi. Correção de sessão/login, instrumentos portáteis e procedimento de implantação com backup/reversão seguem neste fechamento. O acesso HTTPS IPv6 e o novo redirecionamento Card-DIREx foram verificados. As verificações de release e a distinção entre publicação Git, alteração do card e execução operacional estão em [TRANSICAO-IPV6.md](TRANSICAO-IPV6.md) e [release-validation.json](integration-structured-v2/release-validation.json).
