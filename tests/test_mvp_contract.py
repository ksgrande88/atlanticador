import hashlib,json,tempfile,unittest
from pathlib import Path
import test_effect_workflow as fixture
from situation import Situation,SituationError
from official_kmz import unpack,read_data,K

class MVPContract(unittest.TestCase):
 def setUp(self):self.f=fixture.EffectTests();self.f.setUp()
 def tearDown(self):self.f.tearDown()
 def operation(self,action,source='azul',**values):
  t=self.f.target(source);return {'element_id':t['id'],'expected_revision':t['revision'],'action':action,**values}
 def apply(self,action,source='azul',**values):return self.f.approve(self.f.create(operations=[self.operation(action,source,**values)]))
 def snapshot(self,source):
  with self.f.s.transaction() as db:data=db.execute('SELECT data FROM snapshots WHERE version=(SELECT version FROM current WHERE source=?)',(source,)).fetchone()[0]
  return unpack(data)[2]
 def test_quantitative_recovery_annotation_survives_other_states(self):
  self.apply('degradar',amount=40);self.apply('restaurar',amount=15)
  self.assertEqual((self.f.target()['damage'],self.f.target()['condition']),(25,'recuperado'))
  self.apply('degradar',amount=5);self.assertEqual(self.f.target()['condition'],'recuperado')
  self.apply('neutralizar');self.assertEqual(self.f.target()['condition'],'neutralizado')
  self.apply('recuperar');self.assertEqual((self.f.target()['damage'],self.f.target()['condition']),(30,'neutralizado'));self.assertIn('recuperado',self.f.target()['conditions'])
 def test_destroyed_remains_irreversible_without_forcing_damage_100(self):
  self.apply('degradar',amount=25);self.apply('destruir');self.assertEqual(self.f.target()['damage'],25)
  for action,values in [('restaurar',{'amount':10}),('recuperar',{}),('confirmar',{}),('mover',{'destination':[-44,-22]})]:
   with self.assertRaises(SituationError):self.apply(action,**values)
 def test_successive_quantitative_changes_in_one_effect_are_ordered(self):
  e=self.f.create(operations=[self.operation('degradar',amount=40),self.operation('restaurar',amount=15)])
  self.f.approve(e);self.assertEqual(self.f.target()['damage'],25)
  self.assertEqual(self.f.target()['condition'],'recuperado')
 def test_cfm_only_delivers_confirmed_opponent_and_public_history(self):
  for source,viewer in [('azul','vermelho'),('vermelho','azul')]:
   self.apply('confirmar',source)
   mirror=[n for n in self.snapshot(viewer).iter(K+'Placemark') if read_data(n).get('atl_confirmed_enemy')=='1']
   self.assertEqual(len(mirror),1);data=read_data(mirror[0])
   self.assertEqual(data['atl_enemy_source'],source);self.assertEqual(data['atl_direx_changed'],'1');self.assertIn('Cfm',data['atl_public_history'])
   self.assertNotIn('Arbitragem',mirror[0].findtext(K+'description',''))
   self.assertNotIn('Reserva '+source,[n.findtext(K+'name') for n in self.snapshot(viewer).iter(K+'Placemark')])
 def test_confirmed_movement_keeps_confirmation_and_public_history(self):
  self.apply('confirmar');self.apply('mover',destination=[-44,-22])
  pm=next(n for n in self.snapshot('vermelho').iter(K+'Placemark') if read_data(n).get('atl_confirmed_enemy')=='1')
  self.assertIn('Movimentado',read_data(pm)['atl_public_history']);self.assertEqual(self.f.target()['anchor'],[-44,-22])
 def test_draft_cancel_is_scoped_archived_and_counted(self):
  e=self.f.s.effect_create(self.f.people['adj'])
  with self.assertRaises(SituationError):self.f.decision(e,'cancelar','other')
  result=self.f.decision(e,'cancelar','adj');self.assertTrue(result['archived'])
  self.assertEqual(self.f.s.effect_list(self.f.people['adj']),[])
  self.assertEqual(self.f.s.effect_create(self.f.people['adj'])['name'],'Efeito 2 - Ciber')
 def test_automatic_baseline_requires_valid_owner_and_revision(self):
  with tempfile.TemporaryDirectory() as d:
   s=Situation(d,Path(__file__).resolve().parents[1]/'frontend/assets/status',lambda:self.f.people)
   user=self.f.people['adj'];e=s.effect_create(user)
   e=s.effect_update(user,e['id'],{'expected_revision':0,'description':'Teste','additions':[{'kind':'layer','source':'direx','name':'Teste','coordinates':[]}]})
   snapshots={k:fixture.kmz(k) for k in ('azul','vermelho','direx')};versions={k:hashlib.sha256(v).hexdigest() for k,v in snapshots.items()}
   with self.assertRaises(SituationError):s.freeze(user,snapshots,versions,initial_effect={'id':e['id'],'revision':0})
   self.assertFalse(s.closed)
   s.freeze(user,snapshots,versions,initial_effect={'id':e['id'],'revision':e['revision']})
   result=s.effect_decide(user,e['id'],{'action':'enviar','expected_revision':e['revision']})
   self.assertEqual(result['status'],'em_aprovacao');self.assertEqual(result['approvals'],[])
