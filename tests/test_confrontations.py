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
            self.assertTrue(after[e['id']]['confirmed'])
            self.assertEqual(after[e['id']]['anchor'], e['anchor'])
        self.assertEqual(self.target()['damage'], 12.3)
        effect = self.s.effect_list(self.people['ch'])[0]
        self.assertEqual({o['element_id'] for o in effect['operations'] if o['action'] == 'confirmar'}, selected)

    def test_no_duplicate_confirmation_and_nonbrigade_not_added(self):
        r = self.prepared()
        r['units'][0]['echelon'] = 'Rgt'
        brigade = r['units'][1]
        r['operations'].append({'element_id': brigade['element_id'], 'expected_revision': brigade['expected_revision'], 'action': 'confirmar'})
        with self.s.transaction() as db:
            result = self.s.confrontation_effect(db, r, self.s.actor(db, self.people['ch']))
        self.assertEqual([op['element_id'] for op in result['operations'] if op['action'] == 'confirmar'], [brigade['element_id']])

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
        effects = self.s.effect_list(self.people['ch'])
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
        effect = self.s.effect_list(self.people['ch'])[0]
        self.assertTrue(effect['admin_override'])
        self.assertEqual(effect['admin_reason'], 'Teste manual de autoridade')
        self.assertEqual(self.target()['damage'], 12.3)
        r = self.decide(r, 'anular_admin', 'admin', reason='Reversão do teste')
        self.assertEqual(r['status'], 'anulado')
        self.assertEqual(self.target()['damage'], 0)
        self.assertEqual(r['effect_status'], 'anulado')

    def test_admin_accepts_checked_positions_with_cleared_final_review(self):
        r = self.prepared()
        r = self.update(r, operations=deepcopy(r['operations']))
        self.assertTrue(all(u['position_confirmed'] for u in r['units']))
        self.assertFalse(r['reviewed'])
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


if __name__ == '__main__': unittest.main()
