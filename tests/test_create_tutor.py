"""Tutor provisioning checks on synthetic account stores only."""
import io,json,sqlite3,sys,tempfile,unittest
from contextlib import closing,redirect_stdout
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from scripts.create_tutor import create
from auth import Auth,password_hash
from situation import Situation,SituationError
class TutorChecks(unittest.TestCase):
 def setUp(self):self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name)
 def tearDown(self):self.temp.cleanup()
 def seed(self):
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db,db:
   db.execute('CREATE TABLE profile_meta(key TEXT PRIMARY KEY,value TEXT)');db.execute("INSERT INTO profile_meta VALUES('migration_complete','fixture')");db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT)');db.execute('CREATE TABLE audit(seq INTEGER PRIMARY KEY,event_id TEXT,body TEXT)');db.execute('INSERT INTO user_accounts VALUES(?,?,?)',('other',json.dumps({'login':'other','name':'Other','party':'azul','password_hash':password_hash('other-password')}),'["preserve"]'))
 def test_sqlite_tutor_login_change_and_readonly_authority(self):
  self.seed();result=create(self.root,apply=True,credentials_dir=self.root);self.assertTrue(result['created']);self.assertEqual(result['user']['party'],'tutor');self.assertEqual(result['user']['role'],'leitor')
  password=next(line.split(': ',1)[1] for line in Path(result['credentials_file']).read_text().splitlines() if line.startswith('Senha temporaria: '));auth=Auth(self.root/'accounts.json');session,status=auth.login('celpeixoto',password,'127.0.0.1');self.assertEqual(status,200);self.assertTrue(session[1]['password_change_required']);new=auth.change_password({'Cookie':'atlanticador_session='+session[0]},'New-tutor-password');self.assertFalse(new[1]['password_change_required'])
  s=Situation(self.root,Path('frontend/assets/status'),auth.accounts)
  with self.assertRaises(SituationError):s.effect_create(new[1]['user'])
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db:self.assertEqual(db.execute("SELECT assignments FROM user_accounts WHERE login='other'").fetchone()[0],'["preserve"]')
 def test_existing_tutor_is_not_reset(self):
  self.seed();first=create(self.root,apply=True,credentials_dir=self.root);before=(self.root/'situation.sqlite3').read_bytes();second=create(self.root,apply=True,credentials_dir=self.root);self.assertFalse(second['created']);self.assertTrue(second['already_exists']);self.assertEqual(before,(self.root/'situation.sqlite3').read_bytes());self.assertEqual(len(list(self.root.glob('credenciais-*.txt'))),1)
 def test_existing_other_party_is_not_overwritten(self):
  self.seed()
  with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db,db:db.execute('INSERT INTO user_accounts VALUES(?,?,?)',('celpeixoto',json.dumps({'login':'celpeixoto','party':'azul'}),'[]'))
  with self.assertRaisesRegex(ValueError,'outro perfil'):create(self.root,apply=True,credentials_dir=self.root)
  self.assertEqual(list(self.root.glob('credenciais-*.txt')),[])
 def test_json_requires_offline_and_keeps_password_out_of_report(self):
  source={'accounts':[{'login':'old','party':'direx','name':'Old','password_hash':password_hash('old-password')}],'metadata':{'preserve':True}};(self.root/'accounts.json').write_text(json.dumps(source))
  with self.assertRaisesRegex(ValueError,'parada'):create(self.root,apply=True,credentials_dir=self.root)
  result=create(self.root,apply=True,credentials_dir=self.root,json_offline=True);updated=json.loads((self.root/'accounts.json').read_text());self.assertEqual(updated['metadata'],source['metadata']);self.assertEqual(updated['accounts'][0],source['accounts'][0]);self.assertNotIn('password_hash',json.dumps(result));self.assertNotIn('Senha temporaria:',json.dumps(result));self.assertTrue(Path(result['backup']).is_file())
if __name__=='__main__':unittest.main(verbosity=2)
