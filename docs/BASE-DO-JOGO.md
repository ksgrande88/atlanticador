# Nova base do jogo e manutenção curta

## RPi5 é a referência operacional

O código circula pelo Git; bancos e cadastros privados não. A situação do computador não deve substituir a situação do RPi. Nenhum comando abaixo envia dados ao Git ou altera contas/log de acessos.

## Consultar log nominal em uma linha

De qualquer pasta do RPi:

```bash
python3 ~/atlanticador/manage.py log
```

Mostra os acessos de hoje no terminal, com horário de Brasília, evento, login, nome, partido e resultado HTTP. Não cria arquivo nem altera a auditoria.

```bash
python3 ~/atlanticador/manage.py log --exportar
python3 ~/atlanticador/manage.py log --since 2026-10-01 --login celpeixoto
python3 ~/atlanticador/manage.py log --exportar --party azul
```

CSV privado é criado na pasta pessoal e seu caminho é informado. O comando aceita os filtros do exportador existente. Se não houver auditoria nominal SQLite, usa journal; registros antigos sem identidade continuam sem nome inferido. Para leitura privilegiada do journal: acrescentar --source journal --sudo-journal. Não há comando de exclusão do log nominal.

## Tornar o mapa atual a base do jogo

Primeiro consultar o plano, sem gravar:

```bash
python3 ~/atlanticador/manage.py base
```

Para aplicar a decisão já autorizada pelo titular:

```bash
python3 ~/atlanticador/manage.py base --apply --service
```

A execução é exclusiva no RPi/Linux, com o serviço atlanticador apontando para este checkout. Solicita sudo no terminal, para e reinicia apenas atlanticador. Preserva túnel e configuração do serviço.

Com o serviço parado, faz backup consistente do banco em data/situation-backups/DATA-nova-base/situation.sqlite3. Constrói e valida a nova base em arquivo temporário antes da substituição atômica do banco. Incorpora símbolos e camadas de adições efetivadas, incluindo camadas vazias; preserva IDs, coordenadas, símbolos, deslocamentos gráficos, dano, condição e confirmação de inimigo. Reposiciona a geometria da base, limpa os vínculos com efeitos e reinicia revisões dos elementos em zero.

Remove efeitos de todos os estados (incluindo rascunhos e agendados), eventos legados, auditoria ligada a efeitos/eventos, histórico público por elemento e filas/snapshots antigos do banco ativo. Gera novos snapshots oficiais e uma nova entrada de publicação DIREx. Mantém a situação fechada, funções, modelos de efeito, contas, permissões e auditoria nominal de acessos. Registra uma entrada administrativa de estabelecimento da nova base, sem o histórico antigo.

O histórico anterior continua exclusivamente nos backups privados, para recuperação. Não há upload automático ao Drive. O comando deve ser usado uma vez para este início de jogo; repeti-lo depois descarta o histórico criado desde então.

## Implantação e espelho

Atualizar primeiro o código pelo fluxo tools/deploy_structured.py --update-only, fixando o commit pretendido e o commit atualmente instalado em --expected-base. Só depois aplicar manage.py base. O atualizador preserva o túnel e faz backup dos dados.

Depois de confirmar a nova base no RPi, copiar os dados privados dele para o computador com o serviço local parado e backup da cópia anterior. Não copiar bancos SQLite ativos por cópia simples; usar backup SQLite consistente ou parar o serviço durante a cópia. A sincronização é RPi → computador. Ela não é automática nesta entrega.

## Validação

Seis testes dirigidos usam somente bases temporárias: preservação de posições/condições/adições e funções; auditoria nominal inalterada; novos efeitos após o estabelecimento; falha sem substituir o original; plano somente leitura; consulta sem CSV; encaminhamento de filtros; descarte de rascunhos sem modificar o mapa. Os dez testes principais do projeto também passaram. A aplicação no RPi exige acesso autenticado e não é comprovada pelos testes fictícios.
