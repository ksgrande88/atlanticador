# Consultas e revisões — 05 NOV 2026

Consultas de estado, catálogo, listas, detalhes e mapa estruturado usam conexões
independentes com `BEGIN` e `query_only`. As escritas continuam atômicas com
`BEGIN IMMEDIATE`; SQLite/WAL serializa os escritores entre threads e processos.
Consultas não adquirem o antigo bloqueio global. A preparação do esquema ativa
WAL; o rollback de implantação deve restaurar código e dados pelo procedimento
de backup existente.

Efeitos e confrontos têm colunas geradas para estado, célula, criação e
arquivamento, com índices para filtros e ordenação estável por data e ID.
As colunas acompanham automaticamente qualquer alteração do JSON, inclusive
comandos administrativos existentes que escrevem diretamente os registros.
O índice `audit(event_id,seq)` atende o histórico de um único item.

`GET /api/control/effects` e `confrontations` retornam até 100 resumos por página.
Aceitam `limit` (1–200), `offset`, `status`, `cell` e `archived=1`.
`next_offset` indica outra página. A interface oferece “Carregar mais”.
O histórico completo fica em `GET /api/control/effects/:id` e
`GET /api/control/confrontations/:id`, com as mesmas regras de acesso.
Os resumos de efeitos conservam as operações/adições usadas pelas prévias do
mapa; não incluem histórico, meios empregados ou consultas de reserva por item.
Os pareceres, simulação e verificação de tropas ficam no detalhe do confronto.
As regras de destinatários e blocos das propostas continuam sendo avaliadas
apenas para propostas candidatas; a lista de efeitos comuns filtra no SQL.

Salvar um confronto consulta somente os IDs envolvidos, inclusive na resposta.
O catálogo da interface só é recarregado quando a revisão do mapa muda.
Na efetivação, a situação e a validação são reutilizadas na mesma transação;
as cópias de trabalho abrangem somente as tropas envolvidas.
Consultas vazias do agendador não abrem transação de escrita.

Novas revisões de exportação guardam diferenças duráveis de estados e efeitos
efetivados, limitadas aos campos necessários à renderização. A primeira revisão
nova é uma base completa; as seguintes referenciam a anterior. Hashes por objeto
identificam mudanças sem manter uma segunda cópia integral da situação.
O materializador reconstrói cada revisão com os dados capturados, sem consultar
a situação vigente. Revisões antigas integrais continuam legíveis; retomada e
publicação única entre processos permanecem protegidas. A limpeza da base do
jogo também elimina os hashes auxiliares.

Validação dirigida, conforme pedido de validações mínimas: testes sintéticos
de concorrência de leitura, migração/idempotência dos índices, paginação,
permissões, histórico sob demanda, seleção de tropas, reutilização da situação,
diferenças/remoções/rollback, compatibilidade das revisões antigas e fidelidade
dos arquivos KMZ; recuperação e publicação entre processos; cenários selecionados
de aprovação, agendamento, propostas e anulação; duas verificações do carregador
de páginas e um roteiro de navegador dedicado. Sem suíte geral e sem testes na
base operacional. O ajuste local do link “APA Interna” no Card acompanha o commit.
