import unittest,json,sqlite3,sys,tempfile,subprocess,os
from pathlib import Path
from contextlib import closing
from datetime import datetime,timezone,timedelta
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import test_effect_workflow as fixture
from situation import SituationError
from auth import Auth,password_hash
from scripts.admin_demo import configure

class AdminDemoTests(unittest.TestCase):
 setUp=fixture.EffectTests.setUp
 tearDown=fixture.EffectTests.tearDown
 target=fixture.EffectTests.target
 create=fixture.EffectTests.create
 decision=fixture.EffectTests.decision
 def admin(self):self.people['adj']['admin_demo']=True
 def test_01_no_flag_and_forged_public_user_denied(self):
  e=self.create();spoof={**self.people['adj'],'admin_demo':True}
  with self.assertRaises(SituationError):self.s.effect_decide(spoof,e['id'],{'action':'efetivar_admin','expected_revision':e['revision']})
  self.assertEqual(self.target()['damage'],0)
 def test_02_own_draft_effective_and_exception_audited(self):
  self.admin();e=self.decision(self.create(),'efetivar_admin','adj')
  self.assertEqual(e['status'],'efetivado');self.assertEqual(self.target()['damage'],20);self.assertTrue(e['admin_override']);self.assertEqual(len(e['approvals']),1)
  self.assertTrue(any(x['action']=='efetivar_admin_efeito' and x['actor']['login']=='adj' for x in e['history']))
 def test_03_authorized_admin_can_effect_another_author(self):
  self.admin();e=self.create('adj2');result=self.decision(e,'efetivar_admin','adj')
  self.assertEqual(result['status'],'efetivado');self.assertEqual(result['author']['login'],'adj2')
  self.assertEqual(result['approved_by']['login'],'adj');self.assertEqual(self.target()['damage'],20)
 def test_04_stale_revision_stays_atomic(self):
  self.admin();e=self.create();self.s.effect_update(self.people['adj'],e['id'],{'expected_revision':e['revision'],'name':'Revisado'})
  with self.assertRaises(SituationError):self.decision(e,'efetivar_admin','adj')
  self.assertEqual(self.target()['damage'],0)
 def test_05_revocation_immediate(self):
  self.admin();e=self.create();self.people['adj']['admin_demo']=False
  with self.assertRaises(SituationError):self.decision(e,'efetivar_admin','adj')
 def test_06_pending_conflict_requires_ack_and_reason(self):
  self.admin();other=self.decision(self.create('adj2'),'enviar','adj2');e=self.create()
  with self.assertRaises(SituationError):self.decision(e,'efetivar_admin','adj')
  result=self.decision(e,'efetivar_admin','adj',reason='Efeito relacionado conferido para demonstração',conflict_ack=[{'effect_id':other['id'],'revision':other['revision']}])
  self.assertEqual(result['status'],'efetivado')
 def test_07_immediate_overrides_future_gdh_but_cannot_repeat(self):
  self.admin();e=self.create(scheduled=(datetime.now(timezone(timedelta(hours=-3)))+timedelta(hours=1)).isoformat())
  scheduled=e['effective_from'];e=self.decision(e,'efetivar_admin','adj')
  self.assertEqual(e['divine_previous_schedule'],scheduled);self.assertIsNone(e['effective_from'])
  with self.assertRaises(SituationError):self.decision(e,'efetivar_admin','adj')
 def test_08_cli_json_backup_only_target_and_revoke(self):
  hashed=password_hash('senha-ficticia');rows=[{**self.people['adj'],'password_hash':hashed},{**self.people['azul'],'password_hash':hashed}];path=self.root/'accounts.json';path.write_text(json.dumps({'accounts':rows}))
  configure(self.root,'adj',True);auth=Auth(path);self.assertTrue(auth.accounts()['adj']['admin_demo']);self.assertTrue(list((self.root/'account-backups').glob('*.json')))
  with self.assertRaises(ValueError):configure(self.root,'azul',True)
  configure(self.root,'adj',False);self.assertFalse(auth.accounts()['adj']['admin_demo'])
 def test_09_cli_sqlite_metadata_and_audit(self):
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db,db:
   db.execute('CREATE TABLE profile_meta(key TEXT,value TEXT)');db.execute("INSERT INTO profile_meta VALUES('migration_complete','test')");db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT)');db.execute('INSERT INTO user_accounts VALUES(?,?,?)',('adj',json.dumps(self.people['adj']),'["preservar"]'))
  configure(self.root,'adj',True)
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db:
   row=db.execute("SELECT body,assignments FROM user_accounts WHERE login='adj'").fetchone();self.assertTrue(json.loads(row[0])['admin_demo']);self.assertEqual(row[1],'["preservar"]');self.assertTrue(any(json.loads(x[0]).get('action')=='habilitar_admin_demo' for x in db.execute('SELECT body FROM audit')))
  self.assertTrue(list((self.root/'account-backups').glob('*.sqlite3')))
 @unittest.skipUnless(os.environ.get('ATLANTICADOR_ADMIN_BROWSER'),'Conferência dirigida do navegador')
 def test_10_browser_admin_button_immediate(self):
  subprocess.run([os.environ.get('ATLANTICADOR_NODE','node'),str(Path(__file__).with_name('admin-demo-browser-check.mjs'))],check=True)
if __name__=='__main__':unittest.main(verbosity=2)
