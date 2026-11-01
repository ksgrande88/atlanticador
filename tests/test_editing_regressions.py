import unittest
import test_effect_workflow as fixture
import test_party_proposals as party_fixture
from situation import SituationError


class EditingRegressionTests(unittest.TestCase):
    setUp=party_fixture.ProposalTests.setUp
    tearDown=fixture.EffectTests.tearDown
    target=fixture.EffectTests.target
    decision=fixture.EffectTests.decision
    create=fixture.EffectTests.create
    approve=fixture.EffectTests.approve

    def test_each_party_author_can_cancel_own_draft_with_audit(self):
        for login in ('p','pc','pf','cmd','small'):
            effect=self.s.effect_create(self.people[login])
            result=self.decision(effect,'cancelar',login)
            self.assertTrue(result['archived']);self.assertEqual(result['status'],'negado')
            self.assertNotIn(effect['id'],[x['id'] for x in self.s.effect_list(self.people[login])])
            self.assertTrue(any(x['action']=='cancelar_efeito_autor' for x in result['history']))

    def test_cancel_does_not_grant_other_authors_permission_or_revert_map(self):
        effect=self.s.effect_create(self.people['p'])
        with self.assertRaises(SituationError):self.decision(effect,'cancelar','pc')
        applied=self.approve(self.create())
        with self.assertRaises(SituationError):self.decision(applied,'cancelar','adj')
        self.assertEqual(self.target()['damage'],20)

    def test_author_can_cancel_after_role_change_before_application(self):
        effect=self.create()
        with self.s.transaction() as db:db.execute("UPDATE roles SET function='leitor',cell='' WHERE login='adj'")
        self.assertTrue(self.decision(effect,'cancelar','adj')['archived'])

    def test_fractional_damage_recovery_and_kmz_generation(self):
        target=self.target()
        effect=self.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'degradar','amount':20.5}])
        self.approve(effect);self.assertEqual(self.target()['damage'],20.5)
        target=self.target()
        effect=self.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'restaurar','amount':.1}])
        self.approve(effect);self.assertEqual(self.target()['damage'],20.4)
        self.assertIn('recuperado',self.target()['conditions'])
        with self.s.transaction() as db:
            snapshot=db.execute("SELECT data FROM snapshots WHERE version=(SELECT version FROM current WHERE source='azul')").fetchone()
            self.assertTrue(snapshot and len(snapshot[0])>100)

    def test_more_than_one_decimal_and_nonfinite_amounts_are_rejected(self):
        from copy import deepcopy
        effect=self.create()
        for amount in (20.55,float('nan'),float('inf'),True):
            invalid=deepcopy(effect);invalid['operations'][0]['amount']=amount
            with self.s.transaction() as db:
                with self.assertRaises(SituationError):self.s.effect_validate(db,invalid)
