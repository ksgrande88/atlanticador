# Política de testes — ATLANTICADOR

Definida diretamente pelo usuário em **29 OUT 2026**. Esta orientação substitui a prática anterior de repetir a suíte completa durante cada implementação.

## Quando executar

- **Alteração estética:** conferir visualmente o trecho alterado. Não executar suítes automatizadas nem o conjunto de dez por padrão.
- **Implementação funcional simples:** conferir apenas o comportamento modificado; não disparar regressão geral.
- **Implementação funcional complexa, sem pedido de commit:** usar os dez testes principais abaixo, uma vez ao concluir a implementação. Enquanto resolve uma falha, repetir somente o teste necessário. Não executar todos os testes, todos os roteiros de navegador ou sucessivas suítes completas.
- **Pedido de commit:** executar a suíte completa na etapa de fechamento antes de commit/push, seguindo os roteiros aplicáveis do projeto. A convenção do usuário é que “commit” inclui envio ao GitHub; implantação no RPi é separada.

Se a mudança for predominantemente de interface, selecionar a conferência dirigida da tela afetada, sem reabrir todos os roteiros de navegador. Quando for necessário compor dez cenários específicos para aquela implementação, substituir os menos relacionados, em vez de somar várias suítes aos dez. Uma falha concreta pode justificar uma investigação dirigida; isso não autoriza repetir toda a bateria.

## Dez testes principais selecionados

São dez métodos reais existentes, não dez arquivos/suítes que executem dezenas de testes adicionais.

| Nº | Comportamento | Método |
|---:|---|---|
| 1 | Login obrigatório nas rotas privadas | `test_server.ServerTests.test_private_routes_require_session` |
| 2 | Segregação das fontes por partido | `test_party_access.PartyAccessTests.test_full_source_matrix_get_head_and_conditional_requests` |
| 3 | Rascunho restrito à célula e direção | `test_effect_workflow.EffectTests.test_draft_is_shared_only_with_cell_and_direction` |
| 4 | Pessoas distintas e autoridade nas aprovações | `test_effect_workflow.EffectTests.test_substitute_direction_and_no_same_person_twice` |
| 5 | Movimento, degradação e estado aplicados juntos | `test_effect_workflow.EffectTests.test_move_damage_and_state_can_be_combined_atomically` |
| 6 | Degradação e recuperação quantitativa | `test_mvp_contract.MVPContract.test_quantitative_recovery_retains_rcp_until_another_state` |
| 7 | Destruição e restrições posteriores | `test_mvp_contract.MVPContract.test_destroyed_remains_irreversible_without_forcing_damage_100` |
| 8 | Revisão desatualizada impede efeitos parciais | `test_effect_workflow.EffectTests.test_scheduled_stale_multitarget_effect_changes_nothing` |
| 9 | Persistência de adições/camadas nas fontes corretas | `test_effect_workflow.EffectTests.test_additions_and_effect_layers_persist_in_correct_sources` |
| 10 | Atualização falha conserva o último KMZ válido | `test_server.ServerTests.test_failed_kmz_refresh_retains_valid_snapshot` |

Executar a partir do repositório:

```bash
python3 tests/run_smoke.py
```

No Windows, usar o Python configurado no ambiente se `python3` for apenas um alias da Microsoft Store. O executor usa fontes, contas e diretórios de teste dos métodos existentes; não apontar testes à base real.

Para apenas consultar a seleção, sem executar testes:

```bash
python3 tests/run_smoke.py --list
```

O executor carrega somente os métodos indicados e verifica que o total é exatamente dez. Não faz descoberta automática de módulos nem aciona navegador. A seleção foi registrada nesta alteração sem executar os dez testes ou uma suíte completa.
