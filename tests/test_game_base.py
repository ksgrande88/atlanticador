import io,json,sqlite3,sys,tempfile,unittest
from contextlib import closing,redirect_stdout
from copy import deepcopy
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import test_effect_workflow as fixtures
from scripts.game_base import establish,inspect
from official_kmz import unpack,K,read_data,coordinate_lists,anchor
from situation import Situation
from access_audit import AccessAudit
from scripts import export_access_log
import manage

class GameBaseTests(unittest.TestCase):
 def setUp(self):
  self.fixture=fixtures.EffectTests();self.fixture.setUp();self.s=self.fixture.s;self.root=self.fixture.root
 def tearDown(self):self.fixture.tearDown()
 def apply_effect(self,operations=None,additions=None):
  f=self.fixture
  return f.approve(f.create(operations=operations,additions=additions))
 def test_current_positions_conditions_additions_become_baseline(self):
  target=self.fixture.target()
  added={'kind':'point','source':'vermelho','name':'Nova tropa','nature':'Infantaria','echelon':'II','coordinates':[[-42,-21]],'visual':[-42.01,-20.99]}
  self.apply_effect(operations=[{'element_id':target['id'],'expected_revision':0,'action':'mover','destination':[-44,-23]},{'element_id':target['id'],'expected_revision':0,'action':'degradar','amount':20}],additions=[added,{'kind':'layer','source':'azul','name':'Camada vazia','coordinates':[]}])
  AccessAudit(self.root/'access-log.sqlite3').record('login',200,{'login':'teste','name':'TESTE','party':'direx'},'/api/login','127.0.0.1')
  access=(self.root/'access-log.sqlite3').read_bytes()
  with self.s.transaction() as db:
   before=self.s.current_elements(db);roles=[tuple(r) for r in db.execute('SELECT * FROM roles')]
  result=establish(self.root,self.s.assets)
  self.assertTrue(Path(result['backup'],'situation.sqlite3').is_file());self.assertEqual(result['removed_effects'],1)
  self.assertEqual((self.root/'access-log.sqlite3').read_bytes(),access)
  self.s=Situation(self.root,self.s.assets,lambda:self.fixture.people,structured_map=True)
  with self.s.transaction() as db:
   after=self.s.current_elements(db)
   self.assertEqual(roles,[tuple(r) for r in db.execute('SELECT * FROM roles')])
   for t in ('effect_records','events','map_exports'):self.assertEqual(db.execute('SELECT count(*) FROM '+t).fetchone()[0],0)
   self.assertEqual(db.execute('SELECT count(*) FROM audit WHERE event_id IS NOT NULL').fetchone()[0],0)
   with self.assertRaises(sqlite3.IntegrityError):db.execute('DELETE FROM audit')
   for identity,old in before.items():
    state=after[identity]
    for k in ('anchor','damage','condition','confirmed','name','kind'):self.assertEqual(state.get(k),old.get(k))
    self.assertEqual(state['public_history'],[]);self.assertEqual(state['revision'],0);self.assertNotIn('addition',state);self.assertNotIn('effect_id',state)
   for source in ('azul','vermelho','direx'):
    data=db.execute('SELECT data FROM baselines WHERE source=?',(source,)).fetchone()[0]
    _,_,root=unpack(data)
    self.assertFalse(any(read_data(p).get('atl_effect') for p in root.iter()))
    for p in root.iter(K+'Placemark'):
     identity=read_data(p).get('atl_id')
     if identity in after:
      for actual,expected in zip(anchor(coordinate_lists(p)),after[identity]['anchor']):self.assertAlmostEqual(actual,expected)
  payload=self.s.map_state(self.fixture.people['ch'])
  self.assertTrue(all(not s['additions'] for s in payload['sources']))
  self.assertEqual(sum(len(s['states']) for s in payload['sources']),len(before))
  # New effects start normally from revision zero, without returning to old geometry.
  self.fixture.s=self.s
  t=self.fixture.target();self.apply_effect(operations=[{'element_id':t['id'],'expected_revision':0,'action':'mover','destination':[-43.5,-22.5]}])
  with self.s.transaction() as db:self.assertEqual(self.s.current_elements(db)[t['id']]['anchor'],[-43.5,-22.5])
 def test_bake_failure_never_replaces_original(self):
  self.apply_effect();before=self.s.path.read_bytes()
  with patch('scripts.game_base.bake',side_effect=ValueError('falha fictícia')):
   with self.assertRaises(ValueError):establish(self.root,self.s.assets)
  self.assertEqual(self.s.path.read_bytes(),before)
 def test_plan_is_readonly(self):
  self.fixture.create();before=self.s.path.read_bytes()
  self.assertEqual(inspect(self.root)['effect_records'],1)
  self.assertEqual(self.s.path.read_bytes(),before)
 def test_log_view_creates_no_csv_or_database_changes(self):
  audit=AccessAudit(self.root/'access-log.sqlite3');audit.record('login',200,{'login':'teste','name':'TESTE','party':'azul'},'/api/login','127.0.0.1')
  before=audit.path.read_bytes();output=io.StringIO()
  with patch.object(sys,'argv',['scripts/export_access_log.py','--data-dir',str(self.root),'--view']),redirect_stdout(output):self.assertEqual(export_access_log.main(),0)
  self.assertIn('teste | TESTE | azul | 200',output.getvalue());self.assertEqual(audit.path.read_bytes(),before);self.assertFalse(list(self.root.glob('*.csv')))
 def test_short_log_commands_forward_filters_and_export_choice(self):
  with patch('manage.subprocess.call',return_value=0) as call:
   self.assertEqual(manage.main(['log','--since','2026-10-01','--login','teste']),0)
   command=call.call_args.args[0];self.assertIn('--view',command);self.assertIn('teste',command)
   manage.main(['log','--exportar','--party','azul']);self.assertNotIn('--view',call.call_args.args[0]);self.assertNotIn('--exportar',call.call_args.args[0])


 def test_pending_effects_are_discarded_without_changing_map(self):
  self.apply_effect()
  self.fixture.create()
  before=self.s.catalog(self.fixture.people['ch'])
  establish(self.root,self.s.assets)
  after=Situation(self.root,self.s.assets,lambda:self.fixture.people).catalog(self.fixture.people['ch'])
  for records in (before,after):
   for record in records:record.pop('revision')
  self.assertEqual(before,after)
  self.assertEqual(inspect(self.root)['effect_records'],0)

if __name__=='__main__':unittest.main()


