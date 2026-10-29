import sys, time, json, sqlite3, unittest, subprocess, os
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import test_first_entry as entry_fixture
from auth import Auth
from situation import Situation
class BlocksTests(unittest.TestCase):
 setUpClass=entry_fixture.EntryTests.__dict__['setUpClass']
 setUp=entry_fixture.EntryTests.setUp
 tearDown=entry_fixture.EntryTests.tearDown
 req=entry_fixture.EntryTests.req
 entry=entry_fixture.EntryTests.entry
 login=entry_fixture.EntryTests.login
 def expire(self,token):
  with closing(self.auth.blocks.connect()) as db,db:db.execute('UPDATE entry_windows SET expires=? WHERE token=?',(time.time()-1,self.auth.blocks.token_tag(token)))
  self.auth.expire_entries()
 def test_01_valid_login_wrong_password_blocks(self):
  code,_,_=self.req('/api/login',{'username':'majteste','password':'errada'},self.entry());self.assertEqual(code,423);self.assertTrue(self.auth.blocks.blocked('majteste'))
  self.assertEqual(self.req('/api/login',{'username':'majteste','password':'00123456789'},self.entry())[0],423)
 def test_02_unknown_login_never_creates_block(self):
  self.req('/api/login',{'username':'inexistente','password':'errada'},self.entry());self.assertEqual(self.auth.blocks.report()['blocked'],[])
 def test_03_expiry_with_valid_field_blocks(self):
  token=self.entry().split('=')[1];self.auth.identify_entry(token,'majteste',1);self.expire(token);self.assertTrue(self.auth.blocks.blocked('majteste'))
 def test_04_blank_unknown_or_wrong_party_do_not_block(self):
  for name in ('','inexistente','majvermelho'):
   token=self.entry().split('=')[1];self.auth.identify_entry(token,name,1);self.expire(token)
  self.assertEqual(self.auth.blocks.report()['blocked'],[])
 def test_05_field_clear_and_out_of_order_requests(self):
  token=self.entry().split('=')[1];self.auth.identify_entry(token,'majteste',1);self.auth.identify_entry(token,'',3);self.auth.identify_entry(token,'majteste',2);self.expire(token);self.assertFalse(self.auth.blocks.blocked('majteste'))
 def test_06_success_stops_expiry_and_pending_session_revoked_on_block(self):
  cookie,data=self.login();self.auth.expire_entries();self.assertFalse(self.auth.blocks.blocked('majteste'))
  self.auth.blocks.block(self.auth.accounts()['majteste'],'teste');self.assertEqual(self.req('/api/session',cookie=cookie)[0],401)
 def test_07_report_persists_and_release_preserves_history(self):
  self.auth.blocks.block(self.auth.accounts()['majteste'],'teste');fresh=Auth(self.path);fresh.party_enabled=lambda:True;self.assertTrue(fresh.blocks.blocked('majteste'))
  fresh.release_account('majteste','direx');report=fresh.blocks.report();self.assertFalse(report['blocked']);self.assertEqual([e['action'] for e in report['history']],['liberação','bloqueio']);self.assertEqual(report['history'][0]['actor'],'direx')
  self.assertNotIn('password',json.dumps(report));self.assertNotIn('00123456789',json.dumps(report))
 def test_08_direction_authorization_and_csrf(self):
  situation=Situation(self.root,Path(__file__).resolve().parents[1]/'frontend/assets/status',self.auth.accounts)
  with situation.transaction() as db:db.execute("UPDATE roles SET function='ch_direx' WHERE login='direx'")
  self.server.RequestHandlerClass.keywords['situation']=situation
  self.auth.blocks.block(self.auth.accounts()['majteste'],'teste')
  code,h,b=self.req('/api/login',{'username':'direx','password':'00123456789'});cookie=h['Set-Cookie'].split(';')[0];csrf=json.loads(b)['csrf']
  self.assertEqual(self.req('/api/control/access-blocks',cookie=cookie)[0],200)
  self.assertEqual(self.req('/api/control/access-blocks/release',{'login':'majteste'},cookie,'wrong')[0],403)
  self.assertEqual(self.req('/api/control/access-blocks/release',{'login':'majteste'},cookie,csrf)[0],200)
  party,session=self.login();self.assertEqual(self.req('/api/control/access-blocks',cookie=party)[0],403)
 def test_09_expired_valid_password_and_direx_wrong_password(self):
  cookie=self.entry();token=cookie.split('=')[1];self.auth.entries[token]['expires']=time.time()-1
  self.assertEqual(self.req('/api/login',{'username':'majteste','password':'00123456789'},cookie)[0],423)
  self.assertEqual(self.req('/api/login',{'username':'direx','password':'errada'})[0],401);self.assertFalse(self.auth.blocks.blocked('direx'))
 @unittest.skipUnless(os.environ.get('ATLANTICADOR_BROWSER_CHECKS'), 'Navegador dirigido: ativar ATLANTICADOR_BROWSER_CHECKS')
 def test_10_browser_card_and_admin_report(self):
  situation=Situation(self.root,Path(__file__).resolve().parents[1]/'frontend/assets/status',self.auth.accounts)
  with situation.transaction() as db:db.execute("UPDATE roles SET function='ch_direx' WHERE login='direx'")
  self.server.RequestHandlerClass.keywords['situation']=situation
  subprocess.run([os.environ.get('ATLANTICADOR_NODE','node'),str(Path(__file__).with_name('access-blocks-browser-check.cjs')),self.url],check=True)
if __name__=='__main__':unittest.main(defaultTest='BlocksTests',verbosity=2)
