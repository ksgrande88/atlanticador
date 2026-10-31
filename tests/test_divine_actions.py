"""Five directed cases for exceptional decisions, using only isolated fixtures."""
from copy import deepcopy
import json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT),str(ROOT/'tests')]
import test_effect_workflow as fixtures
from situation import SituationError
from official_kmz import unpack,K

class DivineActions(unittest.TestCase):
 def setUp(self):
  self.f=fixtures.EffectTests();self.f.setUp();self.s=self.f.s
  for login,name,function,admin in [('majcasagrande','CASAGRANDE','adjunto',True),('majcarneiro','CARNEIRO','sch_direx',False),('tcmatozo','MATOZO','ch_direx',False),('otherdirection','FICTICIO','ch_direx',False)]:
   self.f.people[login]={'login':login,'name':name,'rank':'TESTE','party':'direx','role':'leitor','admin_demo':admin}
   with self.s.transaction() as db:db.execute('INSERT OR REPLACE INTO roles VALUES(?,?,?)',(login,function,'coordenação'))
 def tearDown(self):self.f.tearDown()
 def decide(self,e,action,login='majcasagrande',**extra):return self.s.effect_decide(self.f.people[login],e['id'],{'expected_revision':e['revision'],'action':action,**extra})
 def state(self):
  with self.s.transaction() as db:return deepcopy(self.s.current_elements(db))
 def test_2_capability_and_server_permission_matrix(self):
  for login in ('majcasagrande','majcarneiro','tcmatozo'):
   self.assertTrue(self.s.status(self.f.people[login])['actor']['can_divine'])
  for login in ('adj','chief','ch','sch','azul','tutor','otherdirection'):
   self.assertFalse(self.s.status(self.f.people[login])['actor']['can_divine'])
   for action in ('efetivar_admin','anular_admin'):
    e=self.f.create();before=self.state()
    with self.assertRaises(SituationError) as caught:self.decide(e,action,login)
    self.assertEqual(caught.exception.status,403);self.assertEqual(self.state(),before)
 def test_3_immediate_other_author_future_conflicts_and_normal_approvals(self):
  for login in ('majcasagrande','majcarneiro','tcmatozo'):
   e=self.f.create(author='other',scheduled='2099-10-31T10:00:00-03:00')
   e=self.decide(e,'efetivar_admin',login)
   self.assertEqual(e['status'],'efetivado');self.assertIsNone(e['effective_from']);self.assertTrue(e['admin_override']);self.assertEqual(e['approved_by']['login'],login)
  pending=self.f.decision(self.f.create(),'enviar','adj');e=self.f.create()
  before=self.state()
  with self.assertRaises(SituationError):self.decide(e,'efetivar_admin')
  self.assertEqual(self.state(),before)
  e=self.decide(e,'efetivar_admin',reason='Conflito conferido',conflict_ack=[{'effect_id':pending['id'],'revision':pending['revision']}])
  self.assertEqual(e['status'],'efetivado')
  # The ordinary path still needs a second distinct approval.
  pending=self.decide(pending,'anular_admin')
  e=self.f.create();before=self.state();e=self.f.decision(e,'enviar','adj');e=self.f.decision(e,'aprovar','chief');self.assertEqual(self.state(),before)
  e=self.f.decision(e,'aprovar','ch');self.assertEqual(e['status'],'efetivado')
 def test_4_annul_unapplied_or_scheduled_preserves_map_and_audit(self):
  before=self.state();e=self.f.create(scheduled='2099-10-31T10:00:00-03:00')
  e=self.f.approve(e);self.assertEqual(e['status'],'agendado')
  e=self.decide(e,'anular_admin','majcarneiro');self.assertEqual(e['status'],'anulado');self.assertEqual(self.state(),before)
  with self.assertRaises(SituationError):self.decide(e,'anular_admin','majcarneiro')
  self.assertTrue(any(h['action']=='anular_admin_efeito' for h in e['history']))
 def test_5_annul_applied_restores_fields_and_removes_only_its_additions(self):
  target=self.f.target();before=self.state()
  e=self.f.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'mover','destination':[-43,-22]},{'element_id':target['id'],'expected_revision':target['revision'],'action':'degradar','amount':20},{'element_id':target['id'],'expected_revision':target['revision'],'action':'confirmar'}],additions=[{'kind':'point','source':'azul','name':'Tropa fictícia','coordinates':[[-42,-21]]},{'kind':'layer','source':'azul','name':'Camada fictícia','coordinates':[]}])
  e=self.decide(e,'efetivar_admin','tcmatozo');self.assertGreater(len(self.state()),len(before))
  e=self.decide(e,'anular_admin','tcmatozo');after=self.state();self.assertEqual(set(before),set(after))
  for identity,old in before.items():
   for key in ('anchor','damage','condition','confirmed','conditions'):
    self.assertEqual(after[identity].get(key,[] if key=='conditions' else False if key=='confirmed' else None),old.get(key,[] if key=='conditions' else False if key=='confirmed' else None))
  self.assertEqual(e['status'],'anulado');self.assertTrue(Path(e['annul_backup']).is_file())
  raw,_=self.s.snapshot('azul');self.assertNotIn('Tropa fictícia',[n.findtext(K+'name','') for n in unpack(raw)[2].iter(K+'Placemark')])
 def test_6_later_changes_and_addition_dependencies_refuse_atomic_reversal(self):
  e=self.decide(self.f.create(),'efetivar_admin');later=self.decide(self.f.create(),'efetivar_admin');before=self.state()
  with self.assertRaises(SituationError) as caught:self.decide(e,'anular_admin')
  self.assertEqual(caught.exception.status,409);self.assertEqual(self.state(),before)
  self.decide(later,'anular_admin');self.decide(e,'anular_admin')
  self.assertEqual(self.f.target()['damage'],0)
  addition=self.decide(self.f.create(operations=[],additions=[{'kind':'point','source':'azul','name':'Adição dependente','coordinates':[[-42,-21]]}]),'efetivar_admin')
  new=next(v for v in self.state().values() if v.get('effect_id')==addition['id'])
  dependency=self.f.create(operations=[{'element_id':new['id'],'expected_revision':new['revision'],'action':'degradar','amount':5}])
  before=self.state()
  with self.assertRaises(SituationError):self.decide(addition,'anular_admin')
  self.assertEqual(self.state(),before)

if __name__=='__main__':unittest.main(verbosity=2)
