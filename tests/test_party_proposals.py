"""Isolated game fixtures: party hierarchy, partial intake and official application."""
import json
import threading
import unittest
import test_effect_workflow as workflow_fixture
from situation import SituationError
from party_proposals import party_assignment, recipient_cells, recipient_group


class ProposalTests(unittest.TestCase):
    tearDown = workflow_fixture.EffectTests.tearDown
    target = workflow_fixture.EffectTests.target
    decision = workflow_fixture.EffectTests.decision

    def setUp(self):
        workflow_fixture.EffectTests.setUp(self)
        with self.s.transaction() as db: db.execute("UPDATE roles SET cell='fogos' WHERE login='other'")
        for login, command, role, title, section, party in [
            ('p', 'FTC_Azul', 'adjunto', 'Adj E/2', 'Inteligência', 'azul'),
            ('pc', 'FTC_Azul', 'chefe', 'E/2', 'Inteligência', 'azul'),
            ('pf', 'FTC_Azul', 'chefe', 'ChEM', 'Comando', 'azul'),
            ('cmd', 'FTC_Azul', 'comandante', 'Cmt', 'Comando', 'azul'),
            ('wrong', 'FTC_Azul', 'chefe', 'E/3', 'Operações', 'azul'),
            ('to', 'EM_Cj_Azul', 'adjunto', 'Adj D2', 'D2', 'azul'),
            ('small', 'F_Cj_G_Ciber_Azul', 'comandante', 'Cmt', 'Comando', 'azul'),
            ('red', 'FTC_Vermelha', 'adjunto', 'Adj E/2', 'Inteligência', 'vermelho'),
        ]:
            self.people[login] = {'login': login, 'name': login, 'rank': 'Maj', 'party': party, 'structure': command, 'role': role, 'title': title, 'section': section}

    def proposal(self, author='p', both=False):
        e = self.s.effect_create(self.people[author]); target = self.target()
        operations = [{'element_id': target['id'], 'expected_revision': target['revision'], 'action': 'degradar', 'amount': 20}]
        if both: operations.append({'element_id': target['id'], 'expected_revision': target['revision'], 'action': 'confirmar'})
        return self.s.effect_update(self.people[author], e['id'], {'expected_revision': e['revision'], 'description': 'Proposta fictícia', 'operations': operations, 'recipients': ['C2/GE/Ciber', 'Fogos']})

    def sent(self, both=False):
        e = self.decision(self.proposal(both=both), 'enviar', 'p')
        e = self.decision(e, 'aprovar', 'pc')
        return self.decision(e, 'aprovar', 'pf')

    def current(self, e):
        with self.s.transaction() as db: return json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (e['id'],)).fetchone()[0])

    def children(self, e):
        return [x for x in self.s.effect_list(self.people['ch']) if x.get('proposal_id') == e['id']]

    def test_admin_party_test_chief_can_create_without_direction_authority(self):
        self.people['adj']['admin_demo'] = True
        proposal = self.proposal()
        view = {**self.people['adj'], 'party': 'azul', 'role': 'leitor', '_effects_view_party': 'azul'}
        status = self.s.status(view)
        self.assertEqual(status['actor']['command'], 'TO')
        self.assertTrue(status['actor']['effects_test'])
        self.assertTrue(status['can_propose']); self.assertFalse(status['can_direct']); self.assertFalse(status['actor']['can_divine'])
        self.assertIn(proposal['id'], [e['id'] for e in self.s.effect_list(view)])
        created=self.s.effect_create(view)
        self.assertEqual(created['origin_command'],'TO'); self.assertEqual(created['author']['function'],'party_chief')
        self.assertEqual(created['author']['login'],'adj')
        with self.assertRaises(SituationError): self.s.effect_update(view, proposal['id'], {'expected_revision': proposal['revision'], 'name': 'Não pode'})
        for user in ('p', 'ch'):
            forged = {**self.people[user], '_effects_view_party': 'vermelho'}
            with self.assertRaises(SituationError): self.s.status(forged)
        red_view = {**view, 'party': 'vermelho', '_effects_view_party': 'vermelho'}
        self.assertNotIn(proposal['id'], [e['id'] for e in self.s.effect_list(red_view)])

    def test_recipient_groups_are_minimal_and_route_all_members(self):
        with self.s.transaction() as db:
            self.assertEqual(recipient_cells(db),['Mov Man','Fogos','Intlg','Op Esp','Targeting','Proteção','C2/GE/Ciber','Com Soc/Op Info/As Civ','Logística'])
        for cell in ('carta situação','célula branca','mensagem','coordenação'):
            self.assertIsNone(recipient_group(cell))
        for cell in ('C2 e GE','ciber'): self.assertEqual(recipient_group(cell),'C2/GE/Ciber')
        for cell in ('informações','inteligência'): self.assertEqual(recipient_group(cell),'Intlg')
        e=self.sent()
        with self.s.transaction() as db: db.execute("UPDATE roles SET cell='C2 e GE' WHERE login='adj2'")
        self.assertIn(e['id'],[x['id'] for x in self.s.effect_list(self.people['adj2'])])
        invalid=self.proposal()
        with self.assertRaises(SituationError): self.s.effect_update(self.people['p'],invalid['id'],{'expected_revision':invalid['revision'],'recipients':['carta situação']})

    def test_large_command_two_checks_and_alternative_superiors(self):
        for superior in ('pf', 'cmd'):
            e = self.decision(self.proposal(), 'enviar', 'p')
            with self.assertRaises(SituationError): self.decision(e, 'aprovar', 'wrong')
            e = self.decision(e, 'aprovar', 'pc')
            self.assertEqual(e['status'], 'aprovacao_partido')
            self.assertEqual(self.decision(e, 'aprovar', superior)['status'], 'enviada_direx')
        self.assertEqual(self.target()['damage'], 0)

    def test_small_command_single_self_approval_and_recipient_changes(self):
        e = self.proposal('small')
        e = self.decision(e, 'enviar', 'small', recipients=['C2/GE/Ciber'])
        self.assertEqual(e['status'], 'enviada_direx'); self.assertEqual(len(e['approvals']), 1)
        e = self.decision(self.proposal(), 'enviar', 'p')
        e = self.decision(e, 'aprovar', 'pc')
        e = self.decision(e, 'aprovar', 'cmd', recipients=['Fogos'])
        self.assertEqual(e['recipients'], ['Fogos'])

    def test_visibility_hierarchy_and_cross_party_mutation(self):
        e = self.proposal()
        for user in ('p', 'pf', 'to'): self.assertIn(e['id'], [x['id'] for x in self.s.effect_list(self.people[user])])
        for user in ('red', 'small', 'adj', 'ch', 'tutor'): self.assertNotIn(e['id'], [x['id'] for x in self.s.effect_list(self.people[user])])
        for user in ('red', 'small', 'to'):
            with self.assertRaises(SituationError): self.s.effect_update(self.people[user], e['id'], {'expected_revision': e['revision'], 'name': 'Ataque'})
        e = self.sent()
        self.assertIn(e['id'], [x['id'] for x in self.s.effect_list(self.people['adj'])])

    def test_immutable_after_submission_and_no_party_divine_or_official_effect(self):
        e = self.decision(self.proposal(), 'enviar', 'p')
        for user in ('p', 'pf'):
            with self.assertRaises(SituationError): self.s.effect_update(self.people[user], e['id'], {'expected_revision': e['revision'], 'description': 'Mudou'})
        for action in ('cancelar', 'devolver', 'efetivar_admin', 'anular_admin', 'acolher'):
            with self.assertRaises(SituationError): self.decision(e, action, 'pf')
        official = workflow_fixture.EffectTests.create(self)
        with self.assertRaises(SituationError): self.decision(official, 'aprovar', 'pf')

    def test_partial_intake_retains_other_cells_and_no_duplicate_block(self):
        e = self.sent(both=True)
        e = self.decision(e, 'acolher', 'adj', blocks=['damage'])
        self.assertEqual(e['status'], 'aprovada_parcial'); self.assertEqual(e['remaining_blocks'], ['condition'])
        self.assertIn(e['id'], [x['id'] for x in self.s.effect_list(self.people['other'])])
        with self.assertRaises(SituationError): self.decision(e, 'acolher', 'other', blocks=['damage'])
        e = self.decision(e, 'acolher', 'other', blocks=['condition'])
        self.assertEqual(e['status'], 'aprovada_total')
        self.assertNotIn(e['id'], [x['id'] for x in self.s.effect_list(self.people['adj'])])
        self.assertEqual(self.target()['damage'], 0)

    def test_partial_then_total_application_rebases_only_sibling_revisions(self):
        e = self.sent(both=True)
        e = self.decision(e, 'acolher', 'chief', blocks=['damage'])
        child = self.children(e)[0]
        self.decision(child, 'aprovar', 'ch')
        self.assertEqual(self.current(e)['status'], 'implementada_parcial')
        e = self.decision(self.current(e), 'acolher', 'other', blocks=['condition'])
        child = next(x for x in self.children(e) if x['status'] == 'em_aprovacao')
        self.decision(child, 'aprovar', 'sch')
        self.assertEqual(self.current(e)['status'], 'implementada_total')
        self.assertTrue(self.current(e)['terminal']); self.assertTrue(self.target()['confirmed'])
        self.assertEqual(self.target()['damage'], 20)

    def test_rejection_needs_all_recipients_and_partial_can_finish(self):
        e = self.sent(both=True)
        e = self.decision(e, 'rejeitar_blocos', 'adj', blocks=['condition'])
        self.assertIn('condition', e['remaining_blocks'])
        e = self.decision(e, 'rejeitar_blocos', 'other', blocks=['condition'])
        self.assertNotIn('condition', e['remaining_blocks'])
        e = self.decision(e, 'acolher', 'chief', blocks=['damage'])
        self.decision(self.children(e)[0], 'aprovar', 'ch')
        self.assertEqual(self.current(e)['status'], 'implementada_parcial'); self.assertTrue(self.current(e)['terminal'])

    def test_child_denial_is_terminal_without_return_to_editing(self):
        e = self.decision(self.sent(), 'acolher', 'adj', blocks=['damage'])
        child = self.children(e)[0]
        with self.assertRaises(SituationError): self.decision(child, 'devolver', 'chief')
        with self.assertRaises(SituationError): self.s.effect_update(self.people['adj'], child['id'], {'expected_revision': child['revision'], 'description': 'Mudou'})
        self.decision(child, 'negar', 'chief')
        self.assertEqual(self.current(e)['status'], 'negado'); self.assertTrue(self.current(e)['terminal'])

    def test_concurrent_cells_only_accept_once(self):
        e = self.sent(); results = []
        def accept(user):
            try: self.decision(e, 'acolher', user, blocks=['damage']); results.append('ok')
            except SituationError: results.append('conflict')
        threads = [threading.Thread(target=accept, args=(user,)) for user in ('adj', 'other')]
        for thread in threads: thread.start()
        for thread in threads: thread.join()
        self.assertCountEqual(results, ['ok', 'conflict']); self.assertEqual(len(self.children(e)), 1)

    def test_enemy_contact_confirmed_and_no_enemy_edits(self):
        from test_calunga import spec, SVG
        e = self.s.effect_create(self.people['p'])
        e = self.s.effect_update(self.people['p'], e['id'], {'expected_revision': 0, 'description': 'Contato', 'recipients': ['C2/GE/Ciber'], 'additions': [{'kind': 'point', 'source': 'vermelho', 'name': 'Contato', 'calunga': spec(), 'symbol_svg': SVG, 'hostile_symbol_svg': SVG, 'coordinates': [[-43, -22]]}]})
        self.assertTrue(e['additions'][0]['confirmed'])
        e = self.decision(e, 'enviar', 'p'); e = self.decision(e, 'aprovar', 'pc'); e = self.decision(e, 'aprovar', 'pf')
        e = self.decision(e, 'acolher', 'chief', blocks=['addition'])
        child = self.decision(self.children(e)[0], 'aprovar', 'ch')
        with self.s.transaction() as db:
            state = self.s.current_elements(db)[child['additions'][0]['id']]
        self.assertTrue(state['confirmed']); self.assertEqual(state['source'], 'vermelho')
        e = self.proposal(); enemy = self.target('vermelho')
        with self.assertRaises(SituationError): self.s.effect_update(self.people['p'], e['id'], {'expected_revision': e['revision'], 'operations': [{'element_id': enemy['id'], 'expected_revision': enemy['revision'], 'action': 'confirmar'}]})


if __name__ == '__main__': unittest.main()
