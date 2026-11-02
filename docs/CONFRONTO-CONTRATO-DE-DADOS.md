# Contrato de dados do Confronto

Este contrato descreve o registro e a aplicação de resultados manuais. As fórmulas
dos cinco modelos de apoio estão em CONFRONTO-MODELOS.md. Eles rodam no navegador
(`confrontation-models.mjs`), sem endpoint de simulação e sem carregamento de código
externo. Seus valores só chegam ao servidor como alterações escolhidas e conferidas
pelo operador, pelo contrato de operações já existente. Parâmetros, semente e memória
de cálculo não são persistidos nesta versão.

## Origem dos dados

| Informação | Origem |
|---|---|
| Identidade, partido, nome, posição e revisão | Situação oficial do ATLANTICADOR |
| Escalão, natureza e tipo | Preenchimento e conferência humana; sugestão textual pelo nome |
| Descrição, iniciativa e seleção | Movimento e Manobra |
| Pareceres | Célula responsável ou bypass justificado |
| Degradação, recuperação, estado e destino | Arbitragem humana |
| Autor, horário, revisão e histórico | Servidor autenticado |
| Nome e numeração inicial | Servidor, pelo calendário do exercício |

DAMEPLAN (2025), caderno do Partido Azul, planilha pessoal de estudo e código
CombaTer foram referências do estudo anterior. Não são dependências nem estão
incluídos nesta entrega. O site SML Combate foi outra referência de discussão,
sem vinculação automática. A documentação privada original fica fora do Git.

## Registro

`id` é um identificador imutável. `revision` é um inteiro incrementado a cada
alteração. Toda escrita exige `expected_revision`; divergência retorna HTTP 409.
`game_day`, `number`, `author` e `created_at` são produzidos pelo servidor.

`initiative` aceita vazio durante preparação, `azul` ou `vermelho`; é obrigatório
para revisão e envio. `name` admite até 120 caracteres, `description` até 2.000.
`trigger` identifica um deflagrador já existente.

`units` contém até 100 elementos distintos dos partidos, do tipo ponto:

- `element_id` e `expected_revision`: referência à situação oficial.
- `name`, `source`, `initial_damage`, `anchor`, `conditions`: cópia feita pelo
  servidor, nunca aceita como estado oficial fornecido pelo navegador.
- `echelon`, `nature`, `type`: textos de até 120 caracteres.
- `identity_confirmed` e `position_confirmed`: confirmações explícitas.

`responses` tem as chaves `fogos`, `logistica`, `c2ge`, `protecao`, `moral`.
Cada resposta registra `values` com números finitos para `azul` e `vermelho`,
`note` para compatibilidade com registros anteriores, `bypass`, `reason`,
`confirmed`, `actor` e `at`. Os valores não entram nos perfis fictícios.
O parecer aceita até 4.000 caracteres; a justificativa, até 2.000.

## Alterações manuais

`operations` usa o contrato de Editar Efeito: até 200 operações, sempre
referenciando um elemento selecionado e sua revisão esperada.

| Campo | Validação |
|---|---|
| `action` | Uma ação já suportada por Editar Efeito |
| `amount` | Apenas degradação/recuperação: número finito entre 0,1 e 100,0 p.p., uma casa decimal |
| `destination` | Apenas movimento: `[longitude, latitude]`, WGS84, coordenadas finitas dentro do mapa |

Na entrada, não se aceitam `before`, `result`, autoria, condição oficial ou
campos internos de publicação. A validação e os resultados dessas operações
são produzidos pelos mecanismos existentes do servidor.

## Saídas e rastreabilidade

Consultas retornam o registro, permissões efetivas, histórico e efeitos pendentes
relacionados. Após efetivação, `effect_id` liga o confronto ao efeito único e
`effective_at`/`effective_by` documentam a decisão. Não há campo de previsão de
vitória, recomendação de movimento ou capacidade ofensiva calculada.

## Rotas

- `GET /api/control/confrontations`: lista autorizada; `archived=1` inclui arquivos.
- `POST /api/control/confrontations`: criar.
- `POST /api/control/confrontations/{id}/revise`: salvar preparação/resultados.
- `POST /api/control/confrontations/{id}/response`: responder uma célula.
- `POST /api/control/confrontations/{id}/decision`: conferir, enviar, aprovar,
  devolver, negar, cancelar ou intervir com Mão Divina.

Todas as escritas usam sessão e proteção CSRF existentes. Os partidos e tutores
não têm acesso a esses registros internos. A divulgação dos efeitos aplicados
continua obedecendo à segregação das fontes.

## Garantias de aplicação

A aprovação não deve aceitar situação desatualizada. Nenhuma alteração é aplicada
parcialmente quando a validação de uma tropa falha. Aprovações são nominais e
distintas. Bypass não troca a autoria por uma célula que não respondeu. O
histórico não é apagado por cancelamento, devolução ou anulação.
