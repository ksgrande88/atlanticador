import unittest,json,sqlite3
from contextlib import closing
from copy import deepcopy
import test_effect_workflow as fixture
from auth import Auth,COOKIE,password_hash,verify_password
from scripts.require_direx_passwords import require_change
from scripts.revert_demo_effects import revert
from official_kmz import unpack,K

class FinalPrelaunchChecks(unittest.TestCase):
 setUp=fixture.EffectTests.setUp
 tearDown=fixture.EffectTests.tearDown
 target=fixture.EffectTests.target
 create=fixture.EffectTests.create
 decision=fixture.EffectTests.decision
 approve=fixture.EffectTests.approve
 def named(self,name,operations=None):
  e=self.create(operations=operations)
  return self.s.effect_update(self.people['adj'],e['id'],{'expected_revision':e['revision'],'name':name})
 def test_remaining_capacity_in_official_kmz(self):
  t=self.target();self.approve(self.create(operations=[{'element_id':t['id'],'expected_revision':t['revision'],'action':'degradar','amount':10}]))
  data,_=self.s.snapshot('azul');entries,_,root=unpack(data)
  self.assertTrue(any(n.text=='Capacidade 90%' for n in root.iter(K+'name')))
  self.assertTrue(any(n.text=='official-status/remaining-90.png' for n in root.iter(K+'href')))
  self.assertIn('official-status/remaining-90.png',entries)
 def test_direx_change_required_once_without_party_entry(self):
  hashed=password_hash('senha-atual-123');rows=[{**self.people[k],'password_hash':hashed,'admin_demo':k=='adj'} for k in ('adj','ch','tutor','azul')]
  path=self.root/'accounts.json';path.write_text(json.dumps({'accounts':rows}))
  result=require_change(self.root,True);self.assertEqual(result['accounts'],2)
  auth=Auth(path);auth.party_enabled=lambda:True
  logged,status=auth.login('adj','senha-atual-123','fixture');self.assertEqual(status,200);self.assertTrue(logged[1]['password_change_required'])
  token,session=auth.change_password({'Cookie':COOKIE+'='+logged[0]},'nova-senha-456')
  self.assertFalse(session['password_change_required']);self.assertTrue(auth.accounts()['adj']['admin_demo'])
  content=json.loads(path.read_text())['accounts'];self.assertFalse(next(a for a in content if a['login']=='tutor').get('must_change_password',False));self.assertFalse(next(a for a in content if a['login']=='azul').get('must_change_password',False))
  self.assertTrue(require_change(self.root,True)['already_applied']);self.assertFalse(auth.accounts()['adj']['must_change_password'])
 def test_direx_sqlite_campaign_preserves_hash_and_assignments(self):
  account={**self.people['adj'],'password_hash':password_hash('senha-atual-123'),'admin_demo':True}
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db,db:
   db.execute('CREATE TABLE profile_meta(key TEXT PRIMARY KEY,value TEXT)');db.execute("INSERT INTO profile_meta VALUES('migration_complete','test')");db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT)');db.execute('INSERT INTO user_accounts VALUES(?,?,?)',('adj',json.dumps(account),'["preservar"]'))
  require_change(self.root,True)
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db:
   raw,assignments=db.execute("SELECT body,assignments FROM user_accounts WHERE login='adj'").fetchone();updated=json.loads(raw)
  self.assertTrue(updated['must_change_password']);self.assertEqual(updated['password_hash'],account['password_hash']);self.assertTrue(updated['admin_demo']);self.assertEqual(assignments,'["preservar"]')
 def test_revert_both_demos_restores_position_damage_and_confirmation(self):
  before=deepcopy(self.target());ops=[{'element_id':before['id'],'expected_revision':before['revision'],'action':'mover','destination':[-42.9,-21.9]},{'element_id':before['id'],'expected_revision':before['revision'],'action':'degradar','amount':20}]
  first=self.approve(self.named('Efeito 1 - Mov Man',ops));t=self.target()
  second=self.approve(self.named('Efeito 2 - Coordenação',[{'element_id':t['id'],'expected_revision':t['revision'],'action':'degradar','amount':30},{'element_id':t['id'],'expected_revision':t['revision'],'action':'confirmar'}]))
  result=revert(self.s,['Efeito 2 - Coordenação','Efeito 1 - Mov Man'],True);self.assertTrue(result['applied']);after=self.target()
  for key in ('damage','condition','anchor'):self.assertEqual(after[key],before[key])
  with self.s.transaction() as db:
   full=self.s.current_elements(db)[before['id']];self.assertFalse(full['confirmed']);self.assertFalse(full['direx_changed']);self.assertGreater(full['revision'],2)
   for e in (first,second):self.assertEqual(json.loads(db.execute('SELECT body FROM effect_records WHERE id=?',(e['id'],)).fetchone()[0])['status'],'revertido')
   self.assertGreater(db.execute("SELECT COUNT(*) FROM audit WHERE event_id=?",(first['id'],)).fetchone()[0],0)
  self.assertTrue(revert(self.s,['Efeito 2 - Coordenação','Efeito 1 - Mov Man'],True)['already_reverted'])
 def test_later_real_effect_prevents_destructive_reversal(self):
  self.approve(self.named('Efeito 1 - Mov Man'));self.approve(self.named('Efeito oficial posterior'));before=self.target()
  with self.assertRaises(ValueError):revert(self.s,['Efeito 1 - Mov Man'],True)
  self.assertEqual(self.target(),before)
 def test_preview_or_wrong_name_does_not_modify(self):
  self.approve(self.named('Efeito 1 - Mov Man'));before=self.target();self.assertFalse(revert(self.s,['Efeito 1 - Mov Man'])['applied']);self.assertEqual(self.target(),before)
  with self.assertRaises(ValueError):revert(self.s,['Nome incorreto'],True)
  self.assertEqual(self.target(),before)
if __name__=='__main__':unittest.main(verbosity=2)
