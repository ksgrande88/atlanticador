import json,sqlite3,sys,tempfile,unittest
from contextlib import closing
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.transfer_account import transfer
class TransferTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.path=self.root/'situation.sqlite3'
  self.account={'login':'testuser','name':'FICTICIO','rank':'Maj','party':'azul','role':'leitor','enabled':True,'password_hash':{'private':'hash-ficticio'},'password_kind':'temporary','must_change_password':True,'structure':'Azul'}
  with closing(sqlite3.connect(self.path)) as db, db:
   db.executescript('CREATE TABLE profile_meta(key TEXT PRIMARY KEY,value TEXT); INSERT INTO profile_meta VALUES("migration_complete","yes"); CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT); CREATE TABLE roles(login TEXT PRIMARY KEY,function TEXT,cell TEXT); CREATE TABLE audit(event_id TEXT,body TEXT);')
   for login in ('testuser','other'):
    db.execute('INSERT INTO user_accounts VALUES(?,?,?)',(login,json.dumps({**self.account,'login':login}),'[]'))
 def tearDown(self):self.tmp.cleanup()
 def test_transfer_preserves_credentials_other_users_and_audits(self):
  with closing(sqlite3.connect(self.path)) as db, db:other=db.execute('SELECT * FROM user_accounts WHERE login="other"').fetchone()
  result=transfer(self.root,'testuser','chefe_celula','operações especiais',True)
  self.assertTrue(result['changed']);self.assertTrue(Path(result['backup']).is_file())
  with closing(sqlite3.connect(self.path)) as db, db:
   a=json.loads(db.execute('SELECT body FROM user_accounts WHERE login="testuser"').fetchone()[0]);self.assertEqual(a['party'],'direx');self.assertEqual(a['password_hash'],self.account['password_hash']);self.assertTrue(a['must_change_password'])
   self.assertEqual(db.execute('SELECT function,cell FROM roles WHERE login="testuser"').fetchone(),('chefe_celula','operações especiais'))
   self.assertEqual(db.execute('SELECT * FROM user_accounts WHERE login="other"').fetchone(),other)
   audit=db.execute('SELECT body FROM audit').fetchone()[0];self.assertNotIn('hash-ficticio',audit)
   self.assertEqual(json.loads(db.execute('SELECT assignments FROM user_accounts WHERE login="testuser"').fetchone()[0])[0]['party'],'direx')
  self.assertTrue(transfer(self.root,'testuser','chefe_celula','operações especiais',True)['already_configured'])
 def test_plan_and_missing_user_do_not_write(self):
  before=self.path.read_bytes();self.assertTrue(transfer(self.root,'testuser','chefe_celula','operações especiais')['plan_only'])
  with self.assertRaises(ValueError):transfer(self.root,'missing','chefe_celula','operações especiais',True)
  self.assertEqual(before,self.path.read_bytes())
 def test_missing_cell_is_refused(self):
  with self.assertRaises(ValueError):transfer(self.root,'testuser','chefe_celula','',True)
