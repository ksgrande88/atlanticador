# Log de acessos do ATLANTICADOR

## Permissões dos partidos

Azul e Vermelho podem consultar sua situação autorizada e exportá-la. Não podem criar, revisar, aprovar ou efetivar efeitos, fechar a situação, alterar funções, liberar contas ou materializar a fila privada de controle. Preferências locais do visualizador e troca da própria senha não são alterações da situação oficial.

O servidor já aplicava autoridade por função nos métodos de controle. Esta alteração reforça a barreira na entrada de todas as rotas POST /api/control para quem não pertence à DIREx, antes da preparação de snapshots. A verificação existente por função/célula continua valendo para os membros DIREx. Tutores continuam somente de leitura.

Dez verificações dirigidas em bancos e contas fictícios passaram: matriz de fontes GET/HEAD/condicionais, segregação independente do cargo, persistência de login/mapa/logout, falhas sem credenciais, matriz de 16 recusas de escrita Azul/Vermelho sem mudança de dados ou trabalho de snapshots, fallback do registro para journal, exportação em leitura com filtro/fuso/CSV seguro, separação de HTTP antigo e registro nominal, ausência de histórico inventado e registro imutável sem credenciais.

## O que está disponível agora em produção

A versão bd1fc8d, atualmente em produção, registra requisições HTTP no journal do serviço e bloqueios de contas em acesso privado. O journal antigo não contém login/nome de cada login bem-sucedido. Esses nomes não podem ser reconstruídos por suposição a partir de IP, horário ou ordem das requisições.

O script independente scripts/export_access_log.py já pode exportar o journal atual, sem atualizar ou reiniciar a aplicação. Essa exportação identifica o evento HTTP, horário, resultado e conexão observada, com login/nome/partido vazios quando não foram registrados. Não equivale a uma lista de pessoas que acessaram.

No RPi:

```bash
python3 ~/export_access_log.py --source journal --sudo-journal --since today
```

A opção --sudo-journal eleva somente a leitura do journal; o script e o CSV continuam pertencendo ao usuário. A senha sudo é digitada apenas no terminal e não entra no relatório. O CSV é criado em ~/atlanticador-acessos-DATA.csv com permissões privadas, UTF-8 BOM e separador ponto e vírgula para abrir no Excel. O script informa o caminho e a quantidade de registros. Zero registros significa somente que nada foi encontrado na fonte/período consultados.

Para outro período, usar por exemplo --since 2026-10-01. Datas sem fuso são interpretadas em Brasília (-03:00). Arquivos já existentes não são sobrescritos.

## Registro nominal e ativação

access_audit.py e alterações em auth.py/serve.py registram login conhecido, nome, partido, data/hora UTC, evento, status HTTP, recurso e IP da conexão ao backend em data/access-log.sqlite3. Há triggers que impedem alteração/exclusão por comandos de atualização comuns; isso não constitui proteção contra um administrador que possa trocar o próprio arquivo ou remover o schema.

O registro também é emitido como ACCESS_EVENT no journal. Se o arquivo de auditoria não puder ser escrito, o acesso mantém o comportamento anterior e uma mensagem de indisponibilidade é registrada; o evento nominal permanece no journal. O sistema não registra senhas, CPF, hashes de credenciais, cookies, CSRF, corpo da requisição, query string ou cabeçalhos encaminhados pelo proxy. Identificadores desconhecidos digitados no login não são gravados como identidade, para evitar persistir um CPF/senha colocado no campo errado.

O mapa é registrado na abertura, sem gravar a cada polling de 15 segundos. Logout é o explícito; fechar o navegador e expirar uma sessão não geram horário de saída exato. Login HTTP 200 indica autenticação, enquanto abertura de mapa é evento separado. Não inferir duração de permanência nem apresentação de pixels a partir desses eventos.

Depois da implantação conjunta desses módulos:

```bash
python3 /home/ksgrande88/atlanticador/scripts/export_access_log.py --source database --since today
python3 /home/ksgrande88/atlanticador/scripts/export_access_log.py --source database --since 2026-10-01 --party azul
python3 /home/ksgrande88/atlanticador/scripts/export_access_log.py --source database --login majfulano
```

O exportador abre SQLite em mode=ro, sem executar inicialização/migração da aplicação. --source auto usa a auditoria SQLite quando existe; caso contrário, tenta o journal. --source journal --sudo-journal permite examinar eventos nominais que tenham ficado apenas no journal por indisponibilidade de armazenamento. Nesse modo há deduplicação por event_id e HTTP legado é mantido somente antes do primeiro evento nominal do período para evitar contagem duplicada.

O IP exportado é ip_conexao_backend. Com Caddy/Cloudflare, frequentemente será 127.0.0.1 ou outro endereço do proxy. Não foi tratado como o IP real do visitante nem foram aceitos automaticamente CF-Connecting-IP ou X-Forwarded-For, que exigiriam configuração de confiança própria.

## Estado desta entrega

Script de exportação, coleta nominal e reforço da barreira operacional implementados e validados. O usuário autorizou a publicação em 30 OUT 2026; a ativação no Raspberry exige atualizar os módulos juntos e reiniciar somente atlanticador. O túnel atual deve permanecer intacto. O exportador independente pode ser copiado para a pasta pessoal e usado imediatamente para os registros HTTP existentes. O histórico nominal começa apenas após a instalação da nova coleta; ele não preenche o passado.


## Fechamento da atualização de 30 OUT 2026

Incluídos também o ajuste do botão encoberto no painel Adição e o utilitário scripts/create_tutor.py solicitado para celpeixoto. O painel agora divide a altura disponível entre calungas e formas sem ultrapassar o rodapé Cancelar/OK; em telas baixas, a prévia deixa de ficar fixa para não bloquear os botões. Conferência visual em 1280x620, 1280x540 e 390x844 confirmou botões de camada/calunga clicáveis e salvamento de camada fictícia.

Validação: suíte Python de fechamento com 148 métodos, 145 aprovados e três opcionais inicialmente desativados; dois opcionais foram executados depois e passaram, e o terceiro chama o roteiro administrativo aprovado na bateria de navegador. Os 72 testes JavaScript passaram. Dos 23 roteiros iniciais de navegador, o de controles falhou ao medir um elemento durante redesenho; após trocar a medição imediata por espera da geometria visível, só esse roteiro foi repetido e seus 16 cenários passaram. O painel recebeu sua conferência visual dirigida adicional. Para os complementos independentes adicionados durante o fechamento, passaram dez testes do atualizador (incluindo três novos casos update-only) e quatro testes de cadastro de tutor, sem repetir toda a suíte.

O atualizador tools/deploy_structured.py aceita --update-only --expected-base HASH para atualizar a aplicação já estruturada, preservando o drop-in, os argumentos e o túnel. Esse modo recusa --retire-cloudflare. Continua realizando backup consistente dos dados, fast-forward para commit fixado, reinício somente de atlanticador e tentativa de reversão imediata em falha. Não usar novamente o comando de migração inicial que retirava o túnel.

## Tutor celpeixoto

Após a atualização, executar no RPi, como ksgrande88 e sem sudo:

```bash
python3 /home/ksgrande88/atlanticador/scripts/create_tutor.py --apply
```

O plano sem --apply não altera nada. O perfil criado é login celpeixoto, nome PEIXOTO, posto Cel, partido tutor, função leitor, habilitado e com troca obrigatória da senha inicial. Entra pela DIREx e mantém apenas leitura. A senha temporária aleatória é guardada em arquivo privado ~/credenciais-celpeixoto-DATA.txt; o resultado JSON informa o caminho, mas não revela a senha ou o hash. Não enviar esse arquivo ao Git ou ao chat.

Se o cadastro estiver migrado ao SQLite, a inserção é transacional e não requer parar o serviço: preserva outras contas e seus vínculos, faz backup e registra a criação na auditoria operacional. Se ainda estiver em JSON, o utilitário exige o serviço parado para não disputar gravações de senha; recusa a alteração com a aplicação ativa. Um login existente nunca é sobrescrito nem tem senha reinicializada; conflito com outro partido é recusado. A criação efetiva em produção depende da execução e do resultado do comando, não dos testes fictícios.

## Comandos curtos de consulta e exportação

Após instalar o complemento de nova base do jogo, consultar acessos de hoje com `python3 ~/atlanticador/manage.py log`. Para gerar CSV privado: `python3 ~/atlanticador/manage.py log --exportar`. Os filtros `--since`, `--login` e `--party` continuam disponíveis. Consulta e exportação não apagam registros. Ver `docs/BASE-DO-JOGO.md` para adoção do mapa atual como base, com histórico de efeitos separado do log nominal.
