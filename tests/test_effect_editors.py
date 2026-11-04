"""Minimal isolated checks for exclusive effect editing."""
import unittest,time,threading
from test_effect_workflow import EffectTests
from situation import SituationError

class EffectEditorTests(unittest.TestCase):
    setUp=EffectTests.setUp
    tearDown=EffectTests.tearDown
    create=EffectTests.create
    target=EffectTests.target
    decision=EffectTests.decision
    def edit(self,e,user,action='acquire',token=None):
        return self.s.effect_edit(self.people[user],e['id'],{'action':action,'edit_token':token or user+'-isolated-token-0000'})
    def update(self,e,user,**data):
        return self.s.effect_update(self.people[user],e['id'],{'expected_revision':e['revision'],**data})
    def test_reservation_guards_other_operator_and_tab_without_changing_revision(self):
        e=self.create();first=self.edit(e,'adj');self.assertTrue(first['acquired']);self.assertEqual(first['effect']['revision'],e['revision'])
        self.assertFalse(self.edit(e,'adj2')['acquired']);self.assertFalse(self.edit(e,'adj',token='other-tab-token-0000')['acquired'])
        for body in ({},{'edit_token':'adj2-isolated-token-0000'}):
            with self.assertRaisesRegex(SituationError,'editado por'):self.update(e,'adj2',name='Nao pode',**body)
        changed=self.update(e,'adj',edit_token='adj-isolated-token-0000',name='Edicao exclusiva');self.assertEqual(changed['name'],'Edicao exclusiva')
        self.assertNotIn('token',changed['editing_by']);self.assertEqual(changed['editing_by']['login'],'adj')
    def test_release_and_expiry_allow_takeover_but_never_stale_write(self):
        e=self.create();self.edit(e,'adj');self.edit(e,'adj2','release');self.assertFalse(self.edit(e,'adj2')['acquired'])
        self.edit(e,'adj','release');self.assertTrue(self.edit(e,'adj2')['acquired'])
        with self.s.transaction() as db:db.execute('UPDATE effect_editors SET expires=?',(time.time()-1,))
        with self.assertRaisesRegex(SituationError,'expirou'):self.update(e,'adj2',edit_token='adj2-isolated-token-0000',name='Nao salvo')
        self.assertFalse(self.edit(e,'adj2','renew')['acquired']);self.assertTrue(self.edit(e,'adj')['acquired'])
    def test_reservation_is_atomic_and_different_effect_stays_free(self):
        e=self.create();other=self.create();barrier=threading.Barrier(2);results=[]
        def claim(user):barrier.wait();results.append(self.edit(e,user)['acquired'])
        threads=[threading.Thread(target=claim,args=(user,)) for user in ('adj','adj2')]
        for thread in threads:thread.start()
        for thread in threads:thread.join()
        self.assertCountEqual(results,[True,False]);self.assertTrue(self.edit(other,'chief')['acquired'])
    def test_reservation_respects_permissions_and_submission_releases(self):
        e=self.create()
        for user in ('other','ch','azul'):
            with self.assertRaises(SituationError):self.edit(e,user)
        self.edit(e,'adj')
        with self.assertRaisesRegex(SituationError,'editado por'):self.decision(e,'enviar','adj2')
        result=self.decision(e,'enviar','adj',edit_token='adj-isolated-token-0000');self.assertEqual(result['status'],'em_aprovacao')
        with self.s.transaction() as db:self.assertIsNone(self.s.effect_editor(db,e['id']))
        result=self.decision(result,'aprovar','chief');result=self.decision(result,'aprovar','ch');self.assertEqual(result['status'],'efetivado')

if __name__=='__main__':unittest.main()
