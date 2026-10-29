"""Ten directed first-entry checks; all credentials and databases are disposable."""
from contextlib import closing
import json, sys, tempfile, threading, unittest, urllib.request, urllib.error, sqlite3, time, os, subprocess
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from auth import Auth,password_hash,verify_password
from serve import Handler
class Sources:
 def status(self):return []
 def snapshot(self,key):return b'fixture',key
class EntryTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.hashed=password_hash('00123456789')
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.path=self.root/'accounts.json'
  self.rows=[{'login':'majteste','name':'TESTE','rank':'Maj','party':'azul','role':'leitor','password_kind':'cpf','password_hash':self.hashed}, {'login':'majvermelho','name':'TESTE','rank':'Maj','party':'vermelho','role':'leitor','password_kind':'cpf','password_hash':self.hashed}, {'login':'direx','name':'TESTE','party':'direx','role':'leitor','password_hash':self.hashed}]
  self.path.write_text(json.dumps({'accounts':self.rows}),encoding='utf8');self.auth=Auth(self.path);self.auth.party_enabled=lambda:True
  class Quiet(Handler):
   def log_message(self,*args):pass
  self.server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,auth=self.auth,sources=Sources()));self.url='http://127.0.0.1:'+str(self.server.server_port);threading.Thread(target=self.server.serve_forever,daemon=True).start()
 def tearDown(self):self.server.shutdown();self.server.server_close();self.tmp.cleanup()
 def req(self,path,body=None,cookie='',csrf=''):
  h={'Origin':self.url,'Content-Type':'application/json','Cookie':cookie,'X-CSRF-Token':csrf}
  try:r=urllib.request.urlopen(urllib.request.Request(self.url+path,data=None if body is None else json.dumps(body).encode(),headers=h))
  except urllib.error.HTTPError as e:r=e
  with r:return r.status,r.headers,r.read()
 def entry(self,party='azul'):
  code,h,b=self.req('/api/entry/start',{'party':party});self.assertEqual(code,200);return h['Set-Cookie'].split(';')[0]
 def login(self):
  code,h,b=self.req('/api/login',{'username':'majteste','password':'00123456789'},self.entry());self.assertEqual(code,200);return h['Set-Cookie'].split(';')[0],json.loads(b)
 def test_01_cards_and_assets_public(self):
  for path in ['/azul','/vermelho','/src/party-entry.mjs','/assets/login/partido-azul.png','/assets/login/partido-vermelho.png']:self.assertEqual(self.req(path)[0],200)
  self.assertEqual(self.req('/api/entry/start',{'party':'direx'})[0],400)
 def test_02_initial_login_requires_entry(self):
  self.assertEqual(self.req('/api/login',{'username':'majteste','password':'00123456789'})[0],428)
 def test_03_expired_and_wrong_party_window(self):
  cookie=self.entry();token=cookie.split('=')[1];self.auth.entries[token]['expires']=time.time()-1
  self.assertEqual(self.req('/api/login',{'username':'majteste','password':'00123456789'},cookie)[0],423)
  self.assertEqual(self.req('/api/login',{'username':'majvermelho','password':'00123456789'},self.entry())[0],428)
 def test_04_pending_session_blocks_data_and_mutations(self):
  cookie,data=self.login();self.assertTrue(data['password_change_required'])
  for path in ['/api/sources','/api/kmz/azul','/api/control/elements','/src/viewer.mjs']:
   code,h,b=self.req(path,cookie=cookie);self.assertIn(code,(403,200));self.assertNotIn(b'fixture',b)
   if path.startswith('/api/'):self.assertEqual(code,403)
  self.assertEqual(self.req('/api/control/effects',{},cookie,data['csrf'])[0],403)
 def test_05_change_json_rotates_session_and_persists(self):
  cookie,data=self.login();code,h,b=self.req('/api/password/change',{'password':'Nova-senha-123'},cookie,data['csrf']);self.assertEqual(code,200);self.assertFalse(json.loads(b)['password_change_required'])
  self.assertEqual(self.req('/api/session',cookie=cookie)[0],401)
  fresh=Auth(self.path);fresh.party_enabled=lambda:True
  self.assertFalse(verify_password('00123456789',fresh.accounts()['majteste']))
  result,status=fresh.login('majteste','Nova-senha-123','test');self.assertEqual(status,200);self.assertFalse(result[1]['password_change_required'])
  raw=self.path.read_text();self.assertNotIn('Nova-senha-123',raw)
 def test_06_change_sqlite_preserves_metadata(self):
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db, db:
   db.execute('CREATE TABLE profile_meta(key TEXT,value TEXT)');db.execute("INSERT INTO profile_meta VALUES('migration_complete','test')");db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT)')
   for row in self.rows:db.execute('INSERT INTO user_accounts VALUES(?,?,?)',(row['login'],json.dumps(row),'["preservar"]'))
  cookie,data=self.login();self.assertEqual(self.req('/api/password/change',{'password':'Nova-senha-DB'},cookie,data['csrf'])[0],200)
  fresh=Auth(self.path);fresh.party_enabled=lambda:True;self.assertEqual(fresh.login('majteste','Nova-senha-DB','test')[1],200)
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db, db:self.assertEqual(db.execute("SELECT assignments FROM user_accounts WHERE login='majteste'").fetchone()[0],'["preservar"]')
 def test_07_weak_same_cpf_and_csrf_rejected(self):
  cookie,data=self.login()
  for password in ['curta','00123456789','a'*129]:self.assertEqual(self.req('/api/password/change',{'password':password},cookie,data['csrf'])[0],400)
  self.assertEqual(self.req('/api/password/change',{'password':'Nova-senha-123'},cookie,'wrong')[0],403)
  self.assertTrue(self.auth.needs_password_change(self.auth.accounts()['majteste']))
 def test_08_two_sessions_only_first_change_wins(self):
  cookie,a=self.login();other,b=self.login()
  self.assertEqual(self.req('/api/password/change',{'password':'Nova-senha-123'},cookie,a['csrf'])[0],200)
  self.assertEqual(self.req('/api/password/change',{'password':'Outra-senha-123'},other,b['csrf'])[0],401)
 def test_09_direx_unaffected_and_source_isolation_after_change(self):
  code,h,b=self.req('/api/login',{'username':'direx','password':'00123456789'});self.assertEqual(code,200);self.assertFalse(json.loads(b)['password_change_required'])
  cookie,data=self.login();code,h,b=self.req('/api/password/change',{'password':'Nova-senha-123'},cookie,data['csrf']);cookie=h['Set-Cookie'].split(';')[0]
  self.assertEqual(self.req('/api/kmz/azul',cookie=cookie)[0],200);self.assertEqual(self.req('/api/kmz/vermelho',cookie=cookie)[0],403)
 @unittest.skipUnless(os.environ.get('ATLANTICADOR_BROWSER_CHECKS'), 'Navegador dirigido: ativar ATLANTICADOR_BROWSER_CHECKS')
 def test_10_browser_first_entry(self):
  subprocess.run([os.environ.get('ATLANTICADOR_NODE','node'),str(Path(__file__).with_name('first-entry-browser-check.cjs')),self.url],check=True)
if __name__=='__main__':unittest.main(verbosity=2)
