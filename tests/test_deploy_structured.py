"""Deployment dry-run and failure injection with fake service/Git commands only."""
import sys,tempfile,sqlite3,shutil,json,unittest
from pathlib import Path
from contextlib import closing
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from deploy_structured import Deployment,OLD
TARGET='b'*40
class DeployChecks(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.parent=Path(self.temp.name);self.root=self.parent/'atlanticador';self.data=self.root/'data';self.data.mkdir(parents=True)
  with closing(sqlite3.connect(self.data/'situation.sqlite3')) as db,db:db.execute('CREATE TABLE marker(value TEXT)');db.execute("INSERT INTO marker VALUES('original')")
  (self.data/'accounts.json').write_text('synthetic-original');self.dropin=self.parent/'units/90-structured-map.conf';self.head=OLD;self.dirty=False;self.active=True;self.calls=[];self.retired=False;self.fail_tunnel=False
  self.deploy=Deployment(TARGET,self.root,self.dropin,self.fake_command);self.deploy.process_args=lambda pid:['/usr/bin/python3','-u',str(self.root/'serve.py'),'--secure-cookie']+(['--structured-map'] if self.head==TARGET else [])
  self.deploy.health=lambda:None
 def tearDown(self):self.temp.cleanup()
 def fake_command(self,args,cwd=None):
  self.calls.append(tuple(args))
  if args[0]=='git':
   if args[1:]==['status','--porcelain']:return ' M source.py' if self.dirty else ''
   if args[1:]==['rev-parse','HEAD']:return self.head
   if args[1:]==['rev-parse','origin/main']:return TARGET
   if args[1:]==['remote','get-url','origin']:return 'https://github.com/ksgrande88/atlanticador.git'
   if args[1]=='merge':self.head=TARGET
   if args[1]=='reset':self.head=args[-1]
   return ''
  if args[0]=='systemctl':
   if args[1]=='cat':return '[Service]\nUser=ksgrande88\n'
   return f'User=ksgrande88\nWorkingDirectory={self.root}\nMainPID=1\nActiveState=active'
  if args[:2]==['sudo','-v']:return ''
  if args[:2]==['sudo','systemctl']:
   if args[2]=='stop':self.active=False
   if args[2]=='start':self.active=True
   if args[2]=='disable':
    if self.fail_tunnel:raise RuntimeError('simulated tunnel failure')
    self.retired=True
   return ''
  if args[:3]==['sudo','install','-d']:Path(args[-1]).mkdir(parents=True,exist_ok=True);return ''
  if args[:2]==['sudo','install']:shutil.copyfile(args[-2],args[-1]);return ''
  if args[:2]==['sudo','mv']:Path(args[-2]).rename(args[-1]);return ''
  raise AssertionError(args)
 def marker(self,path):
  with closing(sqlite3.connect(path)) as db:return db.execute('SELECT value FROM marker').fetchone()[0]
 def test_plan_has_no_service_or_data_mutation(self):
  plan=self.deploy.preflight();self.assertEqual(plan['from'],OLD);self.assertEqual(self.head,OLD);self.assertFalse(any(c[0]=='sudo' for c in self.calls));self.assertFalse((self.parent/'atlanticador-backups').exists());self.assertEqual(self.marker(self.data/'situation.sqlite3'),'original')
 def test_success_backs_up_data_and_retires_tunnel_after_health(self):
  self.deploy.preflight();result=self.deploy.apply(True);self.assertTrue(result['passed']);self.assertTrue(self.retired);self.assertEqual(self.head,TARGET);self.assertTrue(self.active);self.assertIn('--structured-map',self.dropin.read_text());self.assertEqual(self.marker(self.deploy.backup/'data/situation.sqlite3'),'original')
 def test_failed_startup_restores_code_data_and_service_and_preserves_failed_data(self):
  self.deploy.preflight()
  def failure():
   with closing(sqlite3.connect(self.data/'situation.sqlite3')) as db,db:db.execute("UPDATE marker SET value='after-migration'")
   (self.data/'accounts.json').write_text('synthetic-changed');raise RuntimeError('simulated health failure')
  self.deploy.health=failure
  with self.assertRaisesRegex(RuntimeError,'restored'):self.deploy.apply(True)
  self.assertEqual(self.head,OLD);self.assertTrue(self.active);self.assertFalse(self.retired);self.assertFalse(self.dropin.exists());self.assertEqual(self.marker(self.data/'situation.sqlite3'),'original');self.assertEqual((self.data/'accounts.json').read_text(),'synthetic-original');self.assertEqual(self.marker(self.deploy.backup/'failed-data/situation.sqlite3'),'after-migration')
 def test_dirty_checkout_stops_before_mutation(self):
  self.dirty=True
  with self.assertRaisesRegex(RuntimeError,'local changes'):self.deploy.preflight()
  self.assertFalse(any(c[0]=='sudo' for c in self.calls))
 def test_existing_override_is_preserved(self):
  self.dropin.parent.mkdir();self.dropin.write_text('existing')
  with self.assertRaisesRegex(RuntimeError,'already exists'):self.deploy.preflight()
  self.assertEqual(self.dropin.read_text(),'existing')
 def test_wrong_pinned_release_is_rejected(self):
  self.deploy.target='c'*40
  with self.assertRaisesRegex(RuntimeError,'Remote main differs'):self.deploy.preflight()
  self.assertFalse(any(c[0]=='sudo' for c in self.calls))
 def test_tunnel_failure_keeps_healthy_updated_application(self):
  self.deploy.preflight();self.fail_tunnel=True;result=self.deploy.apply(True);self.assertTrue(result['passed']);self.assertIn('cloudflare_error',result);self.assertEqual(self.head,TARGET);self.assertTrue(self.active);self.assertTrue(self.dropin.exists())
 def configure_update(self):
  base='bd1fc8dddfb5de8b7a75dc3140d0f80d6bc16cca';self.head=base;self.deploy.expected_base=base;self.deploy.preserve_service=True
  self.dropin.parent.mkdir();self.dropin.write_text('existing structured configuration')
  self.deploy.process_args=lambda pid:['/usr/bin/python3','-u',str(self.root/'serve.py'),'--secure-cookie','--structured-map']
  return base
 def test_update_only_preserves_existing_override_and_tunnel(self):
  self.configure_update();self.deploy.preflight();result=self.deploy.apply(False)
  self.assertTrue(result['passed']);self.assertEqual(self.head,TARGET);self.assertEqual(self.dropin.read_text(),'existing structured configuration');self.assertFalse(self.retired);self.assertFalse(any(c[:2]==('sudo','install') for c in self.calls))
 def test_update_only_failure_restores_code_and_keeps_original_override(self):
  base=self.configure_update();self.deploy.preflight();self.deploy.health=lambda:(_ for _ in ()).throw(RuntimeError('failure'))
  with self.assertRaisesRegex(RuntimeError,'restored'):self.deploy.apply(False)
  self.assertEqual(self.head,base);self.assertEqual(self.dropin.read_text(),'existing structured configuration');self.assertTrue(self.active)
 def test_update_only_cannot_retire_tunnel(self):
  self.configure_update();self.deploy.preflight()
  with self.assertRaisesRegex(ValueError,'tunnel'):self.deploy.apply(True)
  self.assertFalse(any(c[0]=='sudo' for c in self.calls))
if __name__=='__main__':unittest.main(verbosity=2)
