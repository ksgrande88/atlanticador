# ATLANTICADOR — preparação para acesso direto por IPv6

Estado em 30 OUT 2026: integração structured-v2 publicada na branch `integration/structured-v2`, commit `ccd6d13`. A retirada do intermediário foi definida como etapa posterior à conclusão do IPv6 na conversa de rede. Este documento não executa implantação ou alterações de infraestrutura.

## Topologia de destino

Navegador → HTTPS no Caddy pelo IPv6 público → HTTP no Python em 127.0.0.1:8787 → SQLite.

O modo estruturado pode continuar restrito a loopback: essa restrição se aplica à interface em que o Python escuta, não ao endereço público pelo qual o Caddy recebe o usuário. Portanto, não é necessário liberar `--structured-map` em interfaces públicas, mudar o backend para `::` ou remover sua proteção de loopback. A resposta anterior que indicava necessidade dessa liberação estava imprecisa.

O proxy precisa preservar o Host original para a verificação Origin/Host já existente. Cookies continuam HttpOnly, SameSite=Strict e Secure quando a aplicação é servida por HTTPS. Não foi acrescentada confiança em X-Forwarded-Host/For/Proto.

## Validação local concluída

`tests/test_ipv6_proxy.py` cria contas/fontes/banco fictícios, um backend em 127.0.0.1 com modo estruturado e um proxy de teste em ::1, ambos em portas aleatórias. Cinco cenários passaram:

1. Login por nome de host, cookie Secure e JSON estruturado autorizado.
2. Host IPv6 entre colchetes com porta e Origin correspondente.
3. Rejeição quando o proxy perde o Host original ou recebe Origin diferente.
4. Sessão obrigatória, base adversária bloqueada em HEAD e fila privada.
5. CSRF e logout mantendo o contrato de mesma origem.

Reprodução: `python tests/test_ipv6_proxy.py`, em ambiente com loopback IPv6 disponível. Logs locais em `output/integration/ipv6-proxy.log`.

O proxy de teste usa HTTP e envia Origin HTTPS como um terminador TLS faria. Ele não é Caddy, não faz TLS, não acessa endereços públicos e não valida certificados. O teste comprova o contrato da aplicação entre IPv6 e IPv4; não comprova que o caminho externo está pronto.

## Coordenação com a conversa de rede

Foi lido somente o estado recente de “Acompanhar chat Azuver”. Havia evidência de SSH por IPv6 público e de Caddy em porta pública 443, com backend em 127.0.0.1:8787; a validação do acesso administrativo alternativo e do firewall ainda estava em andamento. Não confundir SSH ou uma porta em escuta com HTTPS funcional. Esses dados são um registro daquela conversa, não uma auditoria remota realizada aqui.

Esta frente não altera SSH, Tailscale, Caddy, Certbot, firewall, DNS ou o túnel Cloudflare e não envia comandos à outra conversa.

## Sequência de transição quando a rede estiver pronta

1. Validar o hostname definitivo por HTTPS direto, com certificado válido e acesso por uma rede externa. Conferir se o acesso direto exigirá IPv6 dos participantes; a conectividade de clientes somente IPv4 deve ser resolvida antes de retirar sua alternativa de acesso.
2. Ensaiar a branch estruturada numa instância separada e com dados de teste, preservando a instância atual. Manter o backend local e a publicação HTTPS, sem usar o banco operacional para efetivar eventos de teste. Medir aprovação, atualização visual, memória e exportação no RPi.
3. Preparar backup consistente do banco e dos arquivos privados necessários, da versão atual e da configuração de início da aplicação. Backups e contas ficam fora do Git. Sessões em memória terminam ao reiniciar a aplicação.
4. Depois da validação, integrar a branch e atualizar frontend/backend juntos. Alterar somente a aplicação na etapa autorizada, sem misturar a implantação com mudanças nos serviços de rede. Ativar o modo estruturado via configuração da aplicação, mantendo host loopback e cookies Secure.
5. Conferir login, origem/CSRF, fontes autorizadas, aprovação e atualização do mapa, exportações e recuperação, com dados de teste na instância separada e verificações não destrutivas na aplicação operacional.
6. Quando o caminho direto estiver estável, retirar o túnel/proxy Cloudflare numa etapa própria. A escolha do provedor DNS é uma decisão separada. Manter o caminho atual disponível até essa conferência e preparar sua reativação para reversão.

## Reversão

Não há alteração de produção a desfazer neste trabalho. Para uma implantação futura, não presumir que o binário antigo consiga processar a fila nova. Preservar backup consistente da versão/banco ou materializar a fila com o código integrado antes de voltar ao antigo. A mudança de caminho de rede precisa ter reversão própria, separada da reversão da aplicação.

## Pendências explícitas

- Conclusão e confirmação do HTTPS IPv6 público na conversa de rede.
- Conectividade das redes dos participantes, inclusive clientes sem IPv6.
- Ensaio de desempenho e fidelidade no RPi.
- Política de retenção do histórico capturado.
- Merge e implantação, ainda não executados.
- Retirada do intermediário, ainda não executada.

## Pacote de ensaio portátil — 30 OUT 2026

Foi tentada somente uma identificação remota pelo Tailscale, sem alterações. O host respondeu mas recusou autenticação não interativa (`Permission denied (publickey,password)`); por isso, nenhum comando de ensaio foi executado no RPi. Não foram buscadas senhas ou alteradas chaves.

Preparado `scripts/run_rpi_validation.py`: verifica hashes do pacote, recusa uso sobre checkout Git ou diretório com `data`, cria cópia temporária para os testes e grava relatório em destino novo. Executa dez smoke tests e benchmarks já existentes, sem tocar serviços, dados operacionais ou rede pública. O medidor de memória foi separado em `tests/runtime_metrics.py` e passou a ler VmRSS/VmHWM do /proc no Linux, mantendo os contadores Windows. Dois testes dirigidos da unidade/conversão e do processo corrente passaram.

Artefatos locais: `output/rpi-validation/atlanticador-rpi-lab.tar.gz`, `SHA256.txt` e `LEIA-ME.md`. O pacote contém 403 entradas e cerca de 6,2 MB comprimidos, baseado em ccd6d13 com complementos locais explicitados no manifesto. Verificação por inventário não encontrou bancos, diretório data/.git, KMZ/KML, PDFs ou planilhas. Integridade e sintaxe Python passaram. Nenhum commit/push adicional ou deploy nesta preparação.

A execução do pacote nesta máquina concluiu as três fases com código zero: smoke (dez testes), benchmark e recursos/concorrência. O relatório local marcou passed=true. Isso valida o empacotamento e o executor no Windows; ainda não valida o resultado no Raspberry/Linux. Logs e JSON em `output/rpi-validation/local-run/`. Hash do pacote entregue: f3b05f60c23851514fa99f9000e9acd2349eeaed1c3b3a0519f72de825983a0e.

## RPi: resultados relatados e instancia visual — 30 OUT 2026

O usuário executou o pacote na pasta `~/atlanticador-ensaio-20261030-055638` e trouxe os três JSONs de resultado. Fonte: saídas coladas pelo usuário, não uma coleta remota independente. As fases smoke, benchmark e recursos passaram no aarch64 com Python 3.13.5. Na carga de 4.500 elementos a mediana de aprovação foi de 2.214,632 ms no modo KMZ para 470,679 ms no estruturado. No ensaio de 30 revisões a mediana foi 447,731 ms, pico de memória de 107,35 MB e exportação em 64,51 s; p95 das leituras concorrentes foi 2.169,503 ms. Sem erros; reabertura e idempotência confirmadas. Resumo: [rpi-reported-results.json](integration-structured-v2/rpi-reported-results.json).

Para a conferência visual foi preparado `scripts/run_rpi_preview.py`: aceita somente porta e quantidade de elementos, cria banco/contas/fontes fictícios numa pasta temporária, usa loopback 127.0.0.1 e não inicia sincronização externa. O HTTP sem cookie Secure serve exclusivamente ao acesso local por encaminhamento SSH; isso não modifica o modo HTTPS da aplicação operacional. Nenhuma função de administração de rede é executada.

O iniciador apresenta logins de ensaio e senha aleatória na sessão do usuário, sem gravá-la no código. Um efeito de movimento e degradação de 20% chega ao último check da direção. A instância oferece 100 elementos por fonte inicialmente (pontos/linhas/áreas); `--elements 1500` permite a carga maior depois da conferência de legibilidade. Ctrl+C encerra e remove os dados fictícios. `--duration` encerra automaticamente, usado na validação do iniciador.

Conferência local dirigida em navegador: inicialização, login, segregação, aprovação pela interface, atualização da direção e do Azul sem KMZ e ausência de erros JavaScript passaram; a distribuição das feições foi ajustada após inspeção visual para evitar sobreposição. O primeiro iniciador foi corrigido para usar GDH em -03:00, exigido pela aplicação. As capturas locais ficam em output/integration/preview-direcao.png e preview-azul.png. O encerramento automático foi testado com a instância temporária. Nenhum desses passos confirma ainda a experiência visual no Raspberry.

O arquivo suplementar deve ser copiado para a raiz do pacote já extraído no RPi. Na primeira sessão do RPi: `python3 atlanticador-rpi-lab/run_rpi_preview.py --port 18860`. Em uma segunda janela PowerShell: `ssh -N -o ExitOnForwardFailure=yes -L 18860:127.0.0.1:18860 ksgrande88@100.72.95.20`. Navegador: http://127.0.0.1:18860. A direção pode usar janela normal e o Azul janela privada, para separar cookies de sessão. Não abrir o endereço público para este ensaio: ele continua mostrando a aplicação operacional.

## Incidente observado na entrada Azul — 30 OUT 2026

Durante o ensaio visual no RPi, o usuário relatou card DIREx ao tentar entrar como Azul. A consulta de sessão feita pelo usuário na própria janela retornou login=direcao, party=direx e as três fontes, não uma sessão Azul. A causa exata da presença dessa sessão na janela do usuário não foi diretamente observada. Foi reproduzido localmente o mesmo destino abrindo a entrada Azul com cookie DIREx já existente; janelas privadas do mesmo perfil podem compartilhar a sessão. Não foi reproduzida transformação de uma conta Azul em DIREx.

A conferência anterior do iniciador autenticava pela API e depois abria /mapa, portanto não cobria o fluxo completo do card/formulário. Criado `tests/login-routing-browser-check.mjs` para exercitar os formulários reais. Na versão anterior, Azul/Vermelho isolados chegavam ao mapa e Azul era redirecionado pelo servidor ao tentar /direx; a sessão DIREx existente levava silenciosamente o visitante de /azul para /direx.

Correção local em `frontend/src/login.mjs`: nas entradas específicas /azul e /vermelho, uma sessão de outro partido passa a exibir identificação explícita e requer encerrar essa sessão antes de trocar de conta. O formulário fica desabilitado enquanto há esse conflito; o botão de troca usa o logout e CSRF existentes, sem trocar permissões do usuário. Foi também impedido que a resposta inicial tardia de consulta de sessão substitua uma tentativa de login já iniciada. A entrada geral DIREx conserva seu comportamento.

Seis cenários dirigidos passaram: formulário Azul isolado; recusa do card DIREx à sessão Azul; formulário Vermelho isolado; aviso no card Azul com sessão DIREx; troca explícita para Azul e segregação após trocar; credenciais Vermelho na entrada Azul sem redirecionamento silencioso e sem acesso à base Azul. Registro: [login-routing.json](integration-structured-v2/login-routing.json). Capturas local desktop/móvel do aviso foram inspecionadas. O teste foi ajustado para aguardar o fechamento real do modal antes de preencher campos, em vez de depender do tempo de resposta da inicialização do ingresso.

A correção não foi aplicada à produção nem automaticamente ao RPi; para repetir o ensaio, copiar somente login.mjs para frontend/src/login.mjs do pacote de laboratório já extraído e reabrir /azul. Nenhum reinício ou serviço de rede é necessário. Usar janela normal e privada, ou navegadores separados, para comparar simultaneamente duas identidades; duas janelas privadas do mesmo navegador não constituem dois perfis independentes.

## Ajuste de legibilidade e medição do ensaio visual — 30 OUT 2026

O usuário informou que não conseguiu cronometrar com símbolos pequenos e semelhantes e não encontrou Adicionar efeito na direção. Confirmado no código e em teste dirigido: a criação pertence a adjunto/chefe de célula, enquanto direcao (ch_direx) realiza a aprovação final. As permissões não foram alteradas; a orientação inicial omitia essa distinção.

Revisado somente run_rpi_preview.py: padrão de 16 elementos por fonte (48 totais), fontes separadas espacialmente, um alvo Azul grande/amarelo/rotulado, movimento visível de aproximadamente 15 km e degradação de 20%. --elements 1500 continua disponível para carga, mas o padrão serve à observação visual e não substitui o benchmark de 4.500 elementos.

O Handler específico do laboratório acrescenta ao HTML do mapa um indicador de resposta HTTP e de mudança do estado local após uma aprovação. O indicador espera dois requestAnimationFrame após detectar mudança nas revisões/condições; não equivale a tempo comprovado de apresentação de pixels, não inclui elaboração anterior do pedido e não mede latência ponta a ponta entre dois navegadores. A janela Azul informa o ciclo de consulta de até 15 segundos. O HTML/Handler operacional permanece inalterado.

Teste local dirigido: o chefe vê Adicionar efeito e cria rascunho; a direção não recebe esse botão; aprovação atualiza direção/Azul sem novo KMZ, o indicador exibe uma medição e não há erros JavaScript. Exemplo local observado: resposta 13 ms e atualização de estado em 52 ms (cenário pequeno, Windows; não atribuir esses valores ao RPi). Captura Azul inspecionada: alvo, rótulo e selo 80% claramente destacados. O encerramento temporizado passou. Para instalar o ajuste somente no laboratório do RPi, copiar o iniciador atualizado, interromper apenas o processo Python do ensaio e iniciá-lo de novo; isso recria dados e senha temporários. Nenhum serviço, código operacional, produção ou Cloudflare alterado.

## Migração completa autorizada — 30 OUT 2026

Após o usuário confirmar o ensaio visual rápido e a conclusão do IPv6, foi autorizada a transferência completa para produção. A conversa de rede registra reinicialização bem-sucedida e serviços ativos. Nesta frente foi verificado diretamente o HTTPS público IPv6 com validação TLS normal: HTTP 200. Caddy, Certbot, SSH, Tailscale e firewall permanecem inalterados.

O Card-DIREx remoto era um pequeno redirecionador com três referências ao endereço Cloudflare indisponível. Apenas essas três URLs foram trocadas pelo endereço HTTPS IPv6, no commit 37f684642ffffe371eb4bafdf4a182920cc59937 de ksgrande88/Card-DIREx. A página publicada em https://ksgrande88.github.io/Card-DIREx/ foi conferida: contém o destino IPv6 e não contém trycloudflare.com.

O usuário confirmou a produção limpa no commit ca157d07b76c2a6d27e2dfe22e30ae8915867e19, User=ksgrande88, WorkingDirectory=/home/ksgrande88/atlanticador e ExecStart=/usr/bin/python3 -u /home/ksgrande88/atlanticador/serve.py --secure-cookie.

O utilitário `tools/deploy_structured.py` usa essa configuração confirmada como pré-condição. O plano verifica Git limpo, origem correta, versão anterior, commit alvo fixado em origin/main, processo atual e espaço para backup. Não aceita sobrescrever um drop-in existente. Sem --apply, faz apenas preflight/Git fetch e exibe o plano.

Com --apply:

1. Confere sudo e cria pasta privada em ~/atlanticador-backups.
2. Para somente atlanticador, copia integralmente data para backup consistente e verifica o banco copiado.
3. Avança o checkout por fast-forward para o commit fixado. Mantém contas, dados e cadastro existentes; não fecha situação nem cria/efetiva eventos de teste.
4. Acrescenta um drop-in somente de atlanticador.service para manter a chamada existente com --secure-cookie e adicionar --structured-map. O backend continua em loopback.
5. Inicia a aplicação e confere HTTP local, proteção de APIs, processo com structured-map e HTTPS público com certificado validado. Em falha durante essa ativação, tenta restaurar código, dados anteriores e serviço. Preserva os dados da tentativa em failed-data no backup em vez de excluí-los.
6. Somente se solicitado por --retire-cloudflare e após a conferência direta, desabilita e para atlanticador-tunnel. Nenhum outro serviço é gerenciado. Falha nessa última etapa conserva a aplicação nova já saudável e é relatada separadamente.

Sete testes de simulação passaram: plano sem alteração operacional, implantação e backup, reversão após falha de inicialização preservando a tentativa, recusa de checkout sujo, preservação de override existente, recusa de commit remoto diferente e falha na retirada do túnel sem desfazer dados da aplicação saudável. Esses testes usam Git/systemctl/sudo fictícios e banco descartável; não executam comandos privilegiados reais.

Regressão de fechamento: 133 métodos Python encontrados, 130 aprovados e três opcionais de navegador; dois foram executados depois com sucesso e o terceiro é o roteiro administrativo aprovado na bateria. Além disso, os sete testes novos do utilitário passaram. Os 72 testes JavaScript e os 23 roteiros de navegador passaram, incluindo o login real corrigido e o laboratório visual. Registro: [release-validation.json](integration-structured-v2/release-validation.json). Não foi necessário repetir toda a regressão após adicionar o utilitário independente; seus casos foram dirigidos.

A execução no RPi continua a exigir a sessão do usuário, pois SSH automático por chave não está disponível. Copiar o utilitário para ~/deploy-atlanticador.py (fora do checkout para não sujá-lo) e executar com o hash completo publicado e --apply --retire-cloudflare. O script informa BACKUP_DIRECTORY e grava result.json nessa pasta privada. Esse JSON pode ser compartilhado; o backup completo contém dados privados e não deve ser enviado ao Git ou ao chat.

A reversão automática vale para uma falha detectada na inicialização imediata. Depois de iniciar uso operacional, não restaurar cegamente o banco anterior: preservar os registros posteriores e planejar a compatibilidade/materialização da fila. A implantação e o login real em produção só poderão ser declarados concluídos depois da execução e das conferências no aparelho.

## Implantação concluída no servidor — 30 OUT 2026

O usuário executou o utilitário na sessão SSH e retornou passed=true para bd1fc8dddfb5de8b7a75dc3140d0f80d6bc16cca, structured_map=true, https_direct=true e cloudflare_retired=true. Backup informado: /home/ksgrande88/atlanticador-backups/20261030T104031892814Z. O utilitário só informa a retirada após o comando de desabilitar/parar atlanticador-tunnel, depois da conferência da aplicação pelo HTTPS direto.

Verificação independente após o retorno: raiz HTTPS IPv6 respondeu HTTP 200 com validação TLS normal e Server-Timing da versão integrada; /api/session sem autenticação respondeu 401; o Card-DIREx publicado aponta ao IPv6 e não contém trycloudflare.com. Não foram utilizadas credenciais reais ou executados eventos operacionais nessa conferência.

Registro: [production-deployment.json](integration-structured-v2/production-deployment.json). O código em produção é bd1fc8d; este registro posterior é apenas documentação e não exige nova implantação. Resta a conferência pelo usuário com contas reais, recarregando as páginas, verificando identidade, fontes, mapa e histórico em leitura. Não criar eventos reais apenas para testar. O banco e o backup privados permanecem no Raspberry e não integram o Git.

## Alcance externo: túnel provisório restaurado — 30 OUT 2026

Após a implantação, o usuário informou acesso na própria máquina mas falha em computadores da rede ECEME. O teste curl -6 para Google retornou falha de resolução e a conexão ao IPv6 literal do Raspberry falhou. Esses dados não bastam para distinguir falta de IPv6, filtragem ou problema do resolvedor da ECEME. A conferência anterior desta frente ocorreu na máquina Windows do usuário/ambiente do agente e não comprovava alcance a partir de outras redes. Portanto, a implantação da aplicação está concluída, mas a migração do acesso público para IPv6 exclusivo não foi aceita como universal.

Para recuperar compatibilidade com clientes IPv4, o usuário reabilitou atlanticador-tunnel. O log enviado confirmou active/running, criação de https://suites-cgi-information-volunteer.trycloudflare.com às 10:48:21 UTC e registro da conexão QUIC. Todos os prechecks do túnel passaram. O filtro anterior de journal restringia a busca a cinco minutos; a leitura sem filtro revelou o hostname já emitido.

O endereço novo foi conferido por IPv4 nesta máquina: raiz HTTP 200 e /api/session sem login HTTP 401. As três URLs do redirecionador remoto Card-DIREx foram substituídas do IPv6 literal pelo novo túnel no commit d17475e7cbda7d68a9a3102ed211640d3a304e5b. A publicação GitHub Pages foi conferida e contém o novo destino, sem redirecionamento exclusivo ao IPv6. O usuário deve repetir pela ECEME; esse resultado ainda não foi recebido.

A aplicação em produção permanece bd1fc8d com structured-v2 e os dados existentes; não houve nova implantação, restauração de banco ou modificação de Caddy, firewall, certificados, SSH ou Tailscale. O IPv6 direto continua disponível como caminho adicional. A retirada definitiva do intermediário depende de resolver também o alcance dos participantes sem conectividade IPv6 funcional. O Quick Tunnel é provisório e seu hostname pode mudar quando recriado.
