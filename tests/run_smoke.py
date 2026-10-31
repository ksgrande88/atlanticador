"""Exactly ten principal checks. Full discovery belongs to the commit stage."""
import argparse
import os
from pathlib import Path
import sys
import unittest

CHECKS = (
    ('Login obrigatório nas rotas privadas', 'test_server.ServerTests.test_private_routes_require_session'),
    ('Segregação das fontes Azul/Vermelho/DIREx', 'test_party_access.PartyAccessTests.test_full_source_matrix_get_head_and_conditional_requests'),
    ('Rascunho limitado à célula e direção', 'test_effect_workflow.EffectTests.test_draft_is_shared_only_with_cell_and_direction'),
    ('Aprovação por pessoas distintas e funções competentes', 'test_effect_workflow.EffectTests.test_substitute_direction_and_no_same_person_twice'),
    ('Movimento, degradação e estado aplicados em conjunto', 'test_effect_workflow.EffectTests.test_move_damage_and_state_can_be_combined_atomically'),
    ('Degradação e recuperação quantitativa', 'test_mvp_contract.MVPContract.test_quantitative_recovery_annotation_survives_other_states'),
    ('Destruição e bloqueio de operações posteriores', 'test_mvp_contract.MVPContract.test_destroyed_remains_irreversible_without_forcing_damage_100'),
    ('Conflito de revisão impede aplicação parcial', 'test_effect_workflow.EffectTests.test_scheduled_stale_multitarget_effect_changes_nothing'),
    ('Adições e camadas persistem nas fontes corretas', 'test_effect_workflow.EffectTests.test_additions_and_effect_layers_persist_in_correct_sources'),
    ('Falha na atualização mantém o último KMZ válido', 'test_server.ServerTests.test_failed_kmz_refresh_retains_valid_snapshot'),
)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--list',action='store_true',help='Listar os dez testes sem importar ou executar as suítes')
    args=parser.parse_args()
    if len(CHECKS)!=10:raise RuntimeError('O conjunto principal deve conter exatamente dez testes.')
    if args.list:
        for number,(label,name) in enumerate(CHECKS,1):print(f'{number:02d}. {label}\n    {name}')
        return 0
    root=Path(__file__).resolve().parents[1]
    sys.path.insert(0,str(root));sys.path.insert(0,str(root/'tests'));os.chdir(root)
    suite=unittest.defaultTestLoader.loadTestsFromNames([name for _,name in CHECKS])
    if suite.countTestCases()!=10:raise RuntimeError('A seleção tentou executar uma quantidade diferente de dez testes.')
    return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1

if __name__=='__main__':raise SystemExit(main())
