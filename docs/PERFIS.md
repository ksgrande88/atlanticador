# Cadastro e perfis — 28 OUT 2026

O cadastro de acesso e o cadastro funcional passam a usar o mesmo arquivo privado `data/situation.sqlite3`. A migração é local e explícita; atualizar o código no RPi não transfere o cadastro nem migra automaticamente o banco remoto.

## Campos independentes

- `rank`: posto conforme a origem, sem conceder autoridade. MJ/Maj são equivalentes no cruzamento nominal; CC, CF e CMG são postos distintos. CC = Capitão de Corveta, CF = Capitão de Fragata, CMG = Capitão de Mar e Guerra. A grafia da origem é preservada e os logins existentes não mudam. Para sugestões de novos logins, MJ/Maj usam o prefixo já estabelecido `maj`.
- `party`: azul, vermelho, direx ou tutor. Define o conjunto de dados permitido.
- `role`: adjunto, chefe, comandante ou leitor. Descreve a função geral, independentemente do partido.
- Vínculo: estrutura, seção, cargo original, partido e função daquela designação. Uma pessoa pode ter mais de um vínculo, sem receber automaticamente a soma de suas permissões.
- `function` e `cell`: atribuição efetiva do fluxo oficial DIREx na tabela `roles`. Preservam distinções como Chefe de Célula, SCh DIREx e Ch DIREx. O `role` da DIREx é derivado dessa atribuição, não de um segundo campo editável. SCh é chefe; Ch DIREx é comandante.

Comandantes e chefes dos partidos continuam em consulta no controle oficial desta entrega. Não recebem poderes da DIREx nem um novo fluxo decisório dos partidos por mudança de nomenclatura. Tutores ficam em consulta geral. O histórico mantém os dados da função no momento da decisão, mesmo após mudanças de cadastro.

## Fonte única e compatibilidade

`user_accounts` guarda identidade e hashes das credenciais, além dos vínculos nominais. `roles` guarda a atribuição decisória vigente da DIREx; sua administração continua auditada. Autenticação, autorização das fontes e controle oficial usam esse mesmo banco. O cliente recebe `party` e `role` separados, sem hashes. Uma sessão revalida o perfil a cada solicitação.

Antes de uma migração explícita, o servidor ainda aceita o formato antigo de `accounts.json`, em que `role` significava partido. Depois da marca `profile_meta.migration_complete`, somente o SQLite é usado para autenticação. O JSON antigo permanece como cópia de recuperação e deixa de ser uma fonte ativa. Atualizá-lo por SCP não modifica mais o cadastro migrado.

`function_roles.py` continua como referência de inicialização de instalações antigas. A migração preserva as atribuições já existentes no banco, inclusive decisões anteriores que não estejam explicitadas na nova relação. A lista V5 não promove nem rebaixa essas pessoas silenciosamente. Novos integrantes sem atribuição confirmada não ganham chefia.

## Relação recebida e resultado inicial da migração

ZIP fornecido pelo usuário: 11 PDFs da composição V5, de 14 OUT 2026. Extraídos 250 vínculos nas estruturas e nove de tutoria, formando 257 cadastros após agrupar correspondências de nome, posto equivalente e escola. Duas pessoas constam em duas estruturas; os vínculos e seus cargos são preservados. A escola AFIN ECEMAR é reconhecida como ECEMAR no cruzamento, mantendo o texto original no vínculo.

Distribuição dos cadastros: 88 Azul, 105 Vermelho, 55 DIREx e nove tutores. Na migração inicial, as 56 contas conservaram login, hashes, habilitação e atribuição vigente, e os 201 novos cadastros ficaram desabilitados. O provisionamento posterior está descrito abaixo. A relação não traz CPFs ou credenciais; a liberação depende de provisionamento posterior. Funções “A definir”, “A confirmar” ou sem autoridade explícita ficam pendentes; não são convertidas em chefia por posto ou ordem na tabela. “A designar” não cria pessoa.

Cadastro nominal e documentos operacionais permanecem fora do Git. O JSON privado de ingresso está em `data/roster-v5.json`, com referência aos PDFs. A relação fica consultável pela direção em Editar → Funções e publicação → Cadastro de usuários, com pesquisa e expansão dos vínculos. A consulta não habilita contas nem altera vínculos.

## Migração e recuperação

`python scripts/migrate_profiles.py --data-dir CAMINHO_PRIVADO --roster RELACAO_PRIVADA.json` produz uma conferência sem escrita. Acrescentar `--apply` executa a migração, após backup SQLite consistente e cópia do cadastro JSON em `data/profile-migration-backups/INSTANTE/`. Uma segunda aplicação é recusada para não sobrescrever mudanças posteriores. Não migrar banco que esteja recebendo alterações administrativas concorrentes.

A migração acrescenta as tabelas do cadastro e preserva fechamento, eventos, funções, auditoria, snapshots e fila. Não executar fechamento ou eventos para testar perfis. Backups do banco completo contêm credenciais e devem ficar privados. Restaurar uma cópia antiga do banco também pode reverter eventos posteriores; isso exige avaliar o estado corrente antes de qualquer recuperação.

No RPi, planejar a transferência privada do cadastro e a migração separadamente do Git. Depois da migração, reiniciar somente `atlanticador.service` e realizar novo login; manter o túnel. Esta etapa não foi implantada no RPi nem publicada no GitHub.

## Validação

39 testes Python (incluindo migração, backup, preservação de credenciais, múltiplos vínculos, atualização da sessão e restrição do comandante de partido); 67 testes de lógica JavaScript; nove fluxos do controle oficial em navegador com contas fictícias. A migração real é conferida por contagem e preservação das tabelas operacionais. O desempenho com a lista completa no RPi permanece sem medição.

## Provisionamento CPF e autorização das camadas

Decisão posterior em 28 OUT: nove tutores habilitados com a credencial específica definida pelo usuário, armazenada somente como hash. Para militares do Exército, usar CPF normalizado em 11 dígitos, inclusive zeros iniciais. O provisionamento compara nome sem acentos/pontuação e posto equivalente, exige correspondência única e CPF com dígitos verificadores válidos. Não inferir identidade por aproximação. Posto divergente fica pendente de confirmação. O usuário confirmou posteriormente TC para VICTOR FILHO, preservando o login `tcvictorfilho`; sua correspondência nominal com o registro de Major na planilha foi autorizada explicitamente e fica registrada no cadastro privado. A confirmação não muda partido, posto ou função.

O comando offline `python scripts/provision_cpf.py --data-dir CAMINHO_PRIVADO --workbook PLANILHA_PRIVADA.xlsx` confere sem alterar. `--apply` faz backup SQLite e aplica hashes individuais às contas confirmadas, habilitando-as sem mudar partido, função, estrutura ou atribuição decisória. A planilha é lida com openpyxl apenas nessa ferramenta administrativa; executar o servidor continua dispensando pacotes Python externos. CPFs não aparecem no relatório e não são enviados ao navegador.

Resultado local desta etapa: 91 contas habilitadas por CPF (44 Azul, 46 Vermelho e uma DIREx), com as 52 credenciais CPF existentes preservadas. Somadas aos nove tutores, são 152 contas habilitadas e 105 ainda bloqueadas. Entre as pendências há 22 integrantes sem correspondência única disponível; os demais bloqueados pertencem às outras escolas sem credencial definida. A relação detalhada fica no relatório privado `data/cpf-provision-report.json`.

| Partido da sessão | Abas e fontes permitidas |
|---|---|
| Azul | Somente Azul. |
| Vermelho | Somente Vermelho. |
| DIREx | Visão conjunta DIREx, Azul e Vermelho. |
| Tutor | Mesmo acesso geral de visualização da DIREx, sem autoridade decisória. |

Posto e função geral não ampliam o conjunto de dados. A autorização é conferida no servidor para o mesmo identificador exato de fonte usado pelo atendimento, inclusive KMZ, manifestos de ícones, imagens, requisições HEAD e downloads condicionais. Caminhos com segmentos extras são recusados, impedindo validar um partido no início do endereço e servir outro no final. O navegador recebe a lista de fontes autorizadas, remove abas proibidas e restringe desenho e exportação à cena autorizada. A configuração das fontes não pode ser alterada por uma aba ou parâmetro enviado pelo cliente.

A troca de partido ou senha revoga a sessão existente. A consulta periódica compara login, partido e identificador de sessão; trocar de usuário em outra aba limpa a cena anterior e recarrega o visualizador. Preferências locais são separadas por login e partido. Dados já vistos por uma conta autorizada não podem ser retirados de sua memória ou de um arquivo já exportado.

## Prévia local autorizada para testes

O usuário autorizou liberar consultas antes do fechamento apenas para teste local, mantendo o RPi sem as novas contas/alterações. Usar `--allow-party-preview` em loopback; o servidor recusa esse parâmetro quando vinculado a endereço externo. Exemplo local: `python serve.py --port 8789 --allow-party-preview --no-sync`. A consulta usa o cache existente e permanece segregada. O modo de prévia não fecha os KMZ, não cria eventos e não dá autoridade de proposta/decisão aos partidos.

Sem esse parâmetro, a exigência anterior de fechamento para login dos partidos continua valendo. A unidade de serviço do RPi não foi alterada. As novas contas dependem de transferência privada e a atualização do código depende de implantação separada; nada foi enviado ao GitHub ou ao Raspberry nesta etapa. A tentativa de inspeção SSH do RPi pelo agente foi recusada por autenticação, portanto o estado remoto não foi confirmado ao vivo.

Validação desta etapa: 45 testes Python; 67 testes de lógica JavaScript; 24 fluxos existentes do visualizador; nove fluxos de situação oficial; seis verificações de isolamento em navegador. A matriz cobre ambos os partidos, DIREx e tutor, acesso direto às fontes, caminhos malformados, exportação CSV e troca de sessão. As verificações de regras usam dados fictícios e não fecham a base real.

## Correção nominal posterior — acesso revogado

O usuário confirmou que `majreis` não integra a DIREx, apesar da classificação no PDF recebido. Seu partido é desconhecido. A conta foi desabilitada, o partido ativo ficou vazio e a atribuição decisória foi mantida somente em leitura, sem célula. O vínculo importado foi marcado como invalidado pelo responsável e não deve ser usado para restabelecer acesso em futuras importações. A correção está registrada no cadastro privado e em `profile_meta.access_overrides`.

Após essa revogação, permanecem 151 contas habilitadas (52 DIREx, nove tutores, 44 Azul e 46 Vermelho) e 106 bloqueadas. A autenticação revalida a habilitação a cada solicitação, portanto sessões antigas desse login deixam de ser aceitas. Nenhuma outra conta foi alterada e o RPi não foi atualizado.

## Atualização do fluxo decisório

O novo fluxo da DIREx está em [EFEITOS-DIREX.md](EFEITOS-DIREX.md). Mantém a separação de partido e função. A proposta enviada por chefe de célula registra sua primeira aprovação; a palavra final pertence a outra pessoa (Ch ou SCh DIREx). O segundo check efetiva automaticamente ou agenda pelo GDH real de Brasília. O mecanismo antigo de efetivação manual deixou de aceitar escritas pela API.
