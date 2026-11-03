"""Manual workflow integration on disposable data; no operational sources."""
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import tempfile
import unittest
from pathlib import Path

from confrontations import CELLS, game_day
from situation import Situation, SituationError
from test_situation import kmz


class ConfrontationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.people = {login: {'login': login, 'name': name, 'party': party, 'rank': 'Maj'}
                       for login, name, party in [('adj', 'CUNHA', 'direx'), ('chief', 'PATRICK', 'direx'),
                            ('sch', 'CARNEIRO', 'direx'), ('ch', 'MATOZO', 'direx'),
                            ('fogos', 'DILSON', 'direx'), ('other', 'GARCIA', 'direx'),
                            ('party', 'PARTIDO', 'azul'), ('tutor', 'TUTOR', 'tutor'), ('admin', 'TESTE', 'direx')]}
        self.people['admin']['admin_demo'] = True
        self.s = Situation(self.temp.name, Path(__file__).resolve().parents[1]/'frontend/assets/status', lambda: self.people)
        snapshots = {p: kmz(p) for p in ('azul', 'vermelho', 'direx')}
        self.s.freeze(self.people['ch'], snapshots, {k: hashlib.sha256(v).hexdigest() for k, v in snapshots.items()})

    def tearDown(self):
        self.temp.cleanup()

    def decide(self, r, action, who='adj', **extra):
        return self.s.confrontation_decide(self.people[who], r['id'], {'expected_revision': r['revision'], 'action': action, **extra})

    def update(self, r, **extra):
        return self.s.confrontation_update(self.people['adj'], r['id'], {'expected_revision': r['revision'], **extra})

    def target(self):
        return next(e for e in self.s.catalog(self.people['ch']) if e['source'] == 'azul' and e['name'].startswith('Tropa'))

    def prepared(self, creator='adj'):
        r = self.s.confrontation_create(self.people[creator])
        units = [{'element_id': e['id'], 'expected_revision': e['revision'], 'echelon': 'Bda',
                  'nature': 'Outra', 'type': '', 'identity_confirmed': True, 'position_confirmed': True}
                 for e in self.s.catalog(self.people['ch']) if e['name'].startswith('Tropa') and e['source'] in ('azul', 'vermelho')]
        r = self.update(r, initiative='vermelho', description='Arbitragem fictícia manual', units=units,
                        operations=[{'element_id': units[0]['element_id'], 'expected_revision': units[0]['expected_revision'],
                                     'action': 'degradar', 'amount': 12.3}])
        for key in CELLS:
            r = self.s.confrontation_response(self.people['adj'], r['id'], {'expected_revision': r['revision'],
                  'cell': key, 'note': 'Observação de teste', 'bypass': True, 'reason': 'Ausência no teste'})
        return self.decide(r, 'conferir')

    def linked_effect(self, r):
        import json
        with self.s.transaction() as db:
            return json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (r['effect_id'],)).fetchone()[0])

    def test_shared_forms_preserve_operations_and_cell_ownership(self):
        r = self.prepared()
        operations = deepcopy(r['operations'])
        form = {side: {'fogo': []} for side in ('azul', 'vermelho')}
        args = {'expected_revision': r['revision'], 'cell': 'fogos', 'form': form}
        r = self.s.confrontation_response(self.people['fogos'], r['id'], args)
        saved = self.s.confrontation_list(self.people['adj'])[0]
        self.assertEqual(saved['responses']['fogos']['form'], form)
        self.assertEqual(saved['operations'], operations)
        with self.assertRaises(SituationError):
            self.s.confrontation_response(self.people['adj'], r['id'],
                {**args, 'expected_revision': r['revision']})
        with self.assertRaises(SituationError):
            self.s.confrontation_response(self.people['fogos'], r['id'],
                {**args, 'expected_revision': r['revision'], 'form':
                 {side: {'terreno': 1} for side in ('azul', 'vermelho')}})

    def test_own_cell_form_and_stale_revision(self):
        r = self.prepared('admin')
        args = {'expected_revision': r['revision'], 'cell': 'movman',
                'form': {side: {'fatores': {}} for side in ('azul', 'vermelho')}}
        r = self.s.confrontation_response(self.people['admin'], r['id'], args)
        self.assertFalse(r['responses']['movman']['bypass'])
        with self.assertRaises(SituationError):
            self.s.confrontation_response(self.people['admin'], r['id'], args)
        r = self.update(r, description='Novo contexto')
        self.assertEqual(r['responses'], {})

    def test_invalid_forms_do_not_change_record(self):
        r = self.prepared()
        for form in ({'azul': {}}, {'azul': {'fogo': [{'meio': 'x', 'qtd': float('nan')}]}, 'vermelho': {}},
                     {'azul': {'fatores': {'__proto__': 1}}, 'vermelho': {}}):
            with self.assertRaises(SituationError):
                self.s.confrontation_response(self.people['fogos'], r['id'],
                    {'expected_revision': r['revision'], 'cell': 'fogos', 'form': form})
        self.assertEqual(self.s.confrontation_list(self.people['adj'])[0]['revision'], r['revision'])

    def test_situation_chart_consults_without_any_operational_right(self):
        r = self.prepared()
        rows = self.s.confrontation_list(self.people['other'])
        self.assertEqual(rows[0]['id'], r['id'])
        rights = rows[0]['permissions']
        self.assertTrue(rights['view'])
        for key in ('manage', 'chief', 'final', 'divine'): self.assertFalse(rights[key])
        self.assertEqual(rights['respond'], [])
        with self.assertRaises(SituationError): self.s.confrontation_create(self.people['other'])
        with self.assertRaises(SituationError): self.s.confrontation_update(self.people['other'], r['id'], {'expected_revision':r['revision'], 'description':'Inválido'})
        for action in ('enviar', 'conferir', 'aprovar', 'efetivar_admin', 'anular_admin'):
            with self.assertRaises(SituationError): self.decide(r, action, 'other', reason='Teste')
        with self.assertRaises(SituationError): self.s.confrontation_response(self.people['other'], r['id'], {'expected_revision':r['revision'], 'cell':'fogos', 'note':'Não autorizado'})

    def test_brigades_are_confirmed_only_on_effectiveness(self):
        r = self.prepared()
        before = self.s.catalog(self.people['ch'])
        selected = {u['element_id'] for u in r['units']}
        self.assertTrue(all(not e.get('confirmed') for e in before if e['id'] in selected))
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        self.assertTrue(all(not e.get('confirmed') for e in self.s.catalog(self.people['ch']) if e['id'] in selected))
        r = self.decide(r, 'aprovar', 'sch')
        after = {e['id']: e for e in self.s.catalog(self.people['ch'])}
        for e in before:
            if e['id'] not in selected:
                continue
            self.assertEqual(after[e['id']]['confirmed'], e['id'] == r['units'][0]['element_id'])
            self.assertEqual(after[e['id']]['anchor'], e['anchor'])
        self.assertEqual(self.target()['damage'], 12.3)
        effect = self.linked_effect(r)
        self.assertEqual({o['element_id'] for o in effect['operations'] if o['action'] == 'confirmar'}, {r['units'][0]['element_id']})

    def test_no_duplicate_confirmation_and_nonbrigade_not_added(self):
        r = self.prepared()
        r['units'][0]['echelon'] = 'Rgt'
        brigade = r['units'][1]
        r['operations'].append({'element_id': brigade['element_id'], 'expected_revision': brigade['expected_revision'], 'action': 'confirmar'})
        with self.s.transaction() as db:
            result = self.s.confrontation_effect(db, r, self.s.actor(db, self.people['ch']))
        self.assertEqual({op['element_id'] for op in result['operations'] if op['action'] == 'confirmar'}, {r['units'][0]['element_id'], brigade['element_id']})

    def test_access_numbering_and_no_default_initiative(self):
        for who in ('party', 'tutor'):
            with self.assertRaises(SituationError): self.s.confrontation_list(self.people[who])
        with self.assertRaises(SituationError): self.s.confrontation_create(self.people['fogos'])
        r = self.s.confrontation_create(self.people['adj'])
        self.assertEqual(r['initiative'], '')
        self.decide(r, 'cancelar')
        second = self.s.confrontation_create(self.people['chief'])
        self.assertEqual(second['number'], 2)
        self.assertEqual(len(self.s.confrontation_list(self.people['fogos'])), 1)
        self.assertTrue(self.s.confrontation_create(self.people['admin'])['permissions']['manage'])
        self.assertEqual(game_day(datetime(2026, 11, 3, tzinfo=timezone.utc)), 'X+1')

    def test_cell_ownership_bypass_and_context_invalidation(self):
        r = self.prepared()
        args = {'expected_revision': r['revision'], 'cell': 'logistica', 'note': 'teste'}
        with self.assertRaises(SituationError): self.s.confrontation_response(self.people['fogos'], r['id'], args)
        with self.assertRaises(SituationError): self.s.confrontation_response(self.people['adj'], r['id'], {**args, 'bypass': True})
        r = self.s.confrontation_response(self.people['fogos'], r['id'], {**args, 'cell': 'fogos'})
        self.assertFalse(r['reviewed'])
        self.assertFalse(r['responses']['fogos']['bypass'])
        r = self.update(r, description='Contexto corrigido')
        self.assertEqual(r['responses'], {})

    def test_distinct_approvers_and_linked_atomic_effect(self):
        r = self.prepared()
        before = self.target()['damage']
        r = self.decide(r, 'enviar')
        with self.assertRaises(SituationError): self.decide(r, 'aprovar', 'ch')
        r = self.decide(r, 'aprovar', 'chief')
        self.assertEqual(self.target()['damage'], before)
        with self.assertRaises(SituationError): self.decide(r, 'aprovar', 'chief')
        r = self.decide(r, 'aprovar', 'sch')
        self.assertEqual(r['status'], 'efetivado')
        self.assertEqual(self.target()['damage'], 12.3)
        effects = [self.linked_effect(r)]
        self.assertEqual(self.s.effect_list(self.people['ch']), [])
        self.assertEqual(len(effects), 1)
        self.assertEqual(effects[0]['confrontation_id'], r['id'])
        with self.assertRaises(SituationError): self.decide(r, 'aprovar', 'ch')
        with self.assertRaises(SituationError): self.s.effect_decide(self.people['ch'], r['effect_id'], {'expected_revision': 0, 'action': 'aprovar'})

    def test_numeric_cell_values_are_annotations_and_accept_zero(self):
        r = self.prepared()
        operations = deepcopy(r['operations'])
        body = {'expected_revision': r['revision'], 'cell': 'fogos', 'values': {'azul': 0, 'vermelho': 1.2}}
        for invalid in ({'azul': True, 'vermelho': 1}, {'azul': 1}, {'azul': 1, 'vermelho': float('nan')}):
            with self.assertRaises(SituationError):
                self.s.confrontation_response(self.people['fogos'], r['id'], {**body, 'values': invalid})
        r = self.s.confrontation_response(self.people['fogos'], r['id'], body)
        self.assertEqual(r['responses']['fogos']['values'], {'azul': 0, 'vermelho': 1.2})
        self.assertEqual(r['operations'], operations)
        self.assertEqual(r['history'][-1]['values'], {'azul': 0, 'vermelho': 1.2})

    def test_stale_revision_and_stale_troop_leave_everything_unchanged(self):
        r = self.prepared()
        with self.assertRaises(SituationError): self.update({**r, 'revision': r['revision'] - 1}, name='Concorrente')
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        with self.s.transaction() as db:
            states = self.s.current_elements(db)
            target = states[r['units'][1]['element_id']]
            target['revision'] += 1
            import json
            db.execute('UPDATE elements SET body=? WHERE id=?', (json.dumps(target), target['id']))
        with self.assertRaises(SituationError): self.decide(r, 'aprovar', 'sch')
        self.assertEqual(self.target()['damage'], 0)
        self.assertEqual(self.s.effect_list(self.people['ch']), [])

    def test_direct_admin_effect_and_reversal_reuse_existing_engine(self):
        r = self.prepared()
        units = deepcopy(r['units'])
        for unit in units:
            unit['position_confirmed'] = False
        r = self.update(r, units=units)
        r = self.update(r, operations=[{**r['operations'][0], 'amount': 13}])
        self.assertFalse(r['reviewed'])
        with self.assertRaises(SituationError):
            self.decide(r, 'enviar')
        with self.assertRaises(SituationError):
            self.decide(r, 'efetivar_admin', 'admin')
        with self.assertRaises(SituationError):
            self.decide(r, 'efetivar_admin', 'adj', reason='Sem autoridade')
        self.assertEqual(self.target()['damage'], 0)
        r = self.decide(r, 'efetivar_admin', 'admin', reason='Teste manual de autoridade')
        self.assertEqual(r['status'], 'efetivado')
        self.assertEqual(r['history'][-1]['reason'], 'Teste manual de autoridade')
        effect = self.linked_effect(r)
        self.assertTrue(effect['admin_override'])
        self.assertEqual(effect['admin_reason'], 'Teste manual de autoridade')
        self.assertEqual(self.target()['damage'], 13)
        r = self.decide(r, 'anular_admin', 'admin', reason='Reversão do teste')
        self.assertEqual(r['status'], 'anulado')
        self.assertEqual(self.target()['damage'], 0)
        self.assertEqual(r['effect_status'], 'anulado')

    def test_admin_accepts_checked_positions_with_cleared_final_review(self):
        r = self.prepared()
        r = self.update(r, operations=deepcopy(r['operations']))
        self.assertTrue(all(u['position_confirmed'] for u in r['units']))
        self.assertTrue(r['reviewed'])
        r = self.decide(r, 'efetivar_admin', 'admin', reason='Posições conferidas, revisão geral invalidada')
        self.assertEqual(r['status'], 'efetivado')
        self.assertEqual(self.target()['damage'], 12.3)

    def test_readiness_confirmation_and_return(self):
        r = self.s.confrontation_create(self.people['adj'])
        with self.assertRaises(SituationError): self.decide(r, 'enviar')
        r = self.prepared('chief')
        r = self.decide(r, 'enviar', 'chief')
        self.assertEqual(r['status'], 'aguardando_direx')
        r = self.decide(r, 'devolver', 'sch', reason='Rever registros')
        self.assertFalse(r['reviewed'])
        self.assertEqual(r['approvals'], [])

    def test_manual_move_and_state_bundle_and_invalid_values(self):
        r = self.prepared()
        u = r['units'][0]
        base = {'element_id': u['element_id'], 'expected_revision': u['expected_revision']}
        for amount in (True, float('nan'), 1.23, -1, 101):
            with self.assertRaises(SituationError): self.update(r, operations=[{**base, 'action': 'degradar', 'amount': amount}])
        r = self.update(r, operations=[{**base, 'action': 'mover', 'destination': [-44.5, -22.5]},
                                       {**base, 'action': 'degradar', 'amount': 8.5}, {**base, 'action': 'bloquear'}])
        r = self.decide(r, 'conferir')
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        self.decide(r, 'aprovar', 'ch')
        e = next(e for e in self.s.catalog(self.people['ch']) if e['id'] == u['element_id'])
        self.assertEqual(e['anchor'], [-44.5, -22.5])
        self.assertEqual(e['damage'], 8.5)
        self.assertIn('bloqueado', e['conditions'])

    def test_save_reopen_and_optional_movements(self):
        r = self.prepared()
        simulation = {'seed': {'dice': 42, 'dist': 7}, 'selected': 2, 'params': {'example': 1}}
        r = self.update(r, simulation=simulation, observations='')
        self.assertFalse(r['reviewed'])
        self.assertEqual(self.s.confrontation_list(self.people['adj'])[0]['simulation'], simulation)
        r = self.decide(r, 'aceitar')
        u = r['units'][0]
        r = self.update(r, operations=r['operations'] + [{'element_id': u['element_id'], 'expected_revision': u['expected_revision'],
                        'action': 'mover', 'destination': [-44, -22]}])
        self.assertTrue(r['reviewed'])
        self.assertEqual(len(r['responses']), 6)
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        r = self.decide(r, 'aprovar', 'sch')
        self.assertEqual(r['status'], 'efetivado')

    def test_zero_loss_removes_only_automatic_confirmation(self):
        r = self.prepared()
        self.assertTrue(any(o.get('automatic') for o in r['operations']))
        r = self.update(r, operations=[o for o in r['operations'] if o['action'] != 'degradar'])
        self.assertEqual(r['operations'], [])
        r = self.decide(r, 'aceitar')
        with self.assertRaisesRegex(SituationError, 'não altera a situação'):
            self.decide(r, 'enviar')
        u = r['units'][0]
        r = self.update(r, operations=[{'element_id': u['element_id'], 'expected_revision': u['expected_revision'], 'action': 'confirmar'}])
        self.assertFalse(r['operations'][0].get('automatic', False))

    def test_order_and_existing_block_guard(self):
        for state in ('bloquear', 'destruir'):
            r = self.prepared()
            u = r['units'][0]
            op = {'element_id': u['element_id'], 'expected_revision': u['expected_revision']}
            r = self.update(r, operations=[{**op, 'action': state}, {**op, 'action': 'degradar', 'amount': 9},
                                           {**op, 'action': 'mover', 'destination': [-44, -22]}])
            self.assertEqual(r['operations'][0]['action'], 'mover')
            r = self.decide(r, 'aceitar')
        with self.s.transaction() as db:
            import json
            e = self.s.current_elements(db)[u['element_id']]
            e.update(condition='bloqueado', conditions=['bloqueado'])
            db.execute('UPDATE elements SET body=? WHERE id=?', (json.dumps(e), e['id']))
        with self.assertRaisesRegex(SituationError, 'Tropa:'):
            self.decide(r, 'aceitar')

    def test_noop_is_based_on_actual_result(self):
        r = self.prepared()
        u = r['units'][0]
        op = {'element_id': u['element_id'], 'expected_revision': u['expected_revision']}
        r = self.update(r, operations=[{**op, 'action': 'mover', 'destination': u['anchor']}])
        r = self.decide(r, 'aceitar')
        with self.assertRaisesRegex(SituationError, 'não altera a situação'):
            self.decide(r, 'enviar')
        self.assertEqual(self.s.effect_list(self.people['ch']), [])

    def test_clone_uses_current_base_without_replaying_losses(self):
        r = self.prepared()
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        r = self.decide(r, 'aprovar', 'sch')
        clone = self.s.confrontation_clone(self.people['adj'], r['id'], {'expected_revision': r['revision']})
        self.assertNotEqual(clone['id'], r['id'])
        self.assertEqual(clone['operations'], [])
        self.assertFalse(clone['reviewed'])
        self.assertEqual(clone['approvals'], [])
        self.assertNotIn('effect_id', clone)
        self.assertTrue(clone['base_changes'])
        self.assertEqual(clone['units'][0]['initial_damage'], 12.3)
        self.assertEqual(self.target()['damage'], 12.3)
        self.assertEqual(clone['status'], 'rascunho')
        with self.assertRaises(SituationError):
            self.s.confrontation_clone(self.people['fogos'], r['id'], {'expected_revision': r['revision']})

    def test_refresh_preserves_history_and_invalidates_old_approvals(self):
        r = self.prepared()
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        with self.s.transaction() as db:
            import json
            e = self.s.current_elements(db)[r['units'][0]['element_id']]
            e['revision'] += 1
            e['damage'] = 22
            db.execute('UPDATE elements SET body=? WHERE id=?', (json.dumps(e), e['id']))
        self.assertTrue(self.s.confrontation_list(self.people['adj'])[0]['stale_units'])
        r = self.s.confrontation_refresh(self.people['adj'], r['id'], {'expected_revision': r['revision']})
        self.assertEqual(r['status'], 'devolvido')
        self.assertFalse(r['stale_units'])
        self.assertEqual(r['approvals'], [])
        self.assertEqual(len(r['previous_responses']), 6)
        self.assertEqual(r['units'][0]['initial_damage'], 22)

    def test_pending_effects_do_not_block_confrontations(self):
        import json
        r = self.prepared()
        with self.s.transaction() as db:
            pending = {'id': 'independent', 'revision': 2, 'name': 'Independent', 'status': 'em_aprovacao', 'operations': r['operations']}
            db.execute('INSERT INTO effect_records VALUES(?,?)', (pending['id'], json.dumps(pending)))
            self.assertEqual(self.s.effect_pending(db, {**pending, 'id': 'a', 'confrontation_id': 'c'}), [])
            other = {**pending, 'id': 'internal-confrontation', 'confrontation_id': 'other-confrontation'}
            db.execute('INSERT INTO effect_records VALUES(?,?)', (other['id'], json.dumps(other)))
            self.assertEqual([p['effect_id'] for p in self.s.effect_pending(db, {**pending, 'id': 'normal-effect'})], ['independent'])
        r = self.decide(r, 'enviar')
        r = self.decide(r, 'aprovar', 'chief')
        r = self.decide(r, 'aprovar', 'sch')
        self.assertEqual(r['status'], 'efetivado')

    def test_simulation_rejects_invalid_data_and_clone_keeps_original(self):
        r = self.prepared()
        for value in ([], {'nan': float('nan')}, {'huge': 'x' * 256001}):
            with self.assertRaises(SituationError): self.update(r, simulation=value)
        clone = self.s.confrontation_clone(self.people['adj'], r['id'], {'expected_revision': r['revision']})
        self.assertEqual(len(clone['responses']), 6)
        self.update(clone, description='Only the clone')
        original = next(x for x in self.s.confrontation_list(self.people['adj']) if x['id'] == r['id'])
        self.assertEqual(original['description'], r['description'])

    def test_cancel_open_permission_matrix_and_effective_guard(self):
        for who in ('admin', 'adj', 'chief', 'ch', 'sch'):
            r = self.s.confrontation_create(self.people['adj'])
            self.assertTrue(self.s.confrontation_list(self.people[who])[0]['permissions']['cancel'])
            result = self.decide(r, 'cancelar', who)
            self.assertEqual(result['status'], 'cancelado')
            self.assertTrue(result['archived'])
        for who in ('fogos', 'other', 'party', 'tutor'):
            r = self.s.confrontation_create(self.people['adj'])
            with self.assertRaises(SituationError): self.decide(r, 'cancelar', who)
        for who in ('admin', 'chief', 'ch', 'sch'):
            r = self.decide(self.prepared(), 'enviar')
            self.assertEqual(self.decide(r, 'cancelar', who)['status'], 'cancelado')
            r = self.decide(self.prepared(), 'enviar')
            r = self.decide(r, 'aprovar', 'chief')
            self.assertEqual(self.decide(r, 'cancelar', who)['status'], 'cancelado')
        r = self.decide(self.prepared(), 'enviar')
        with self.assertRaises(SituationError): self.decide(r, 'cancelar', 'adj')
        r = self.decide(r, 'aprovar', 'chief')
        with self.assertRaises(SituationError): self.decide(r, 'cancelar', 'adj')
        r = self.decide(r, 'aprovar', 'sch')
        for who in ('admin', 'adj', 'chief', 'ch', 'sch'):
            with self.assertRaises(SituationError): self.decide(r, 'cancelar', who)


if __name__ == '__main__': unittest.main()
