"""Directed cross-process materialization and interruption recovery."""
import sys,json,subprocess,time,tempfile,unittest
from pathlib import Path
sys.path[:0]=[str(Path(__file__).resolve().parents[1]),str(Path(__file__).resolve().parent)]
import test_effect_workflow as fixtures
from situation import Situation
WORKER='''import sys,json,time
from pathlib import Path
from situation import Situation
import official_kmz
root=Path(sys.argv[1]);name=sys.argv[2]
people=json.loads((root/'people.json').read_text())
s=Situation(root,Path('frontend/assets/status'),lambda:people,structured_map=True)
original=official_kmz.build_snapshots
first=True
def build(*args,**kwargs):
 global first
 if first:
  first=False;(root/(name+'.ready')).touch()
  limit=time.monotonic()+15
  while not (root/'release').exists():
   if time.monotonic()>limit:raise TimeoutError('test barrier')
   time.sleep(.01)
 return original(*args,**kwargs)
official_kmz.build_snapshots=build
s.materialize_exports()
'''
class ProcessChecks(unittest.TestCase):
 def setUp(self):
  self.fixture=fixtures.EffectTests();self.fixture.setUp();self.root=self.fixture.root;self.children=[]
  self.s=self.fixture.s=Situation(self.root,self.fixture.s.assets,lambda:self.fixture.people,structured_map=True)
  for i in range(2):
   target=self.fixture.target();e=self.fixture.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'mover','destination':[-43-i*.1,-22]}]);self.fixture.approve(e)
  (self.root/'people.json').write_text(json.dumps(self.fixture.people))
 def tearDown(self):
  for child in self.children:
   if child.poll() is None:child.kill()
   child.communicate(timeout=10)
  self.fixture.tearDown()
 def start(self,name):
  child=subprocess.Popen([sys.executable,'-c',WORKER,str(self.root),name],stdout=subprocess.PIPE,stderr=subprocess.PIPE);self.children.append(child);return child
 def ready(self,name):
  until=time.monotonic()+10
  while not (self.root/(name+'.ready')).exists():
   if time.monotonic()>until:self.fail('worker did not reach generation barrier')
   time.sleep(.01)
 def counts(self):
  with self.s.transaction() as db:return [db.execute('SELECT count(*) FROM '+table).fetchone()[0] for table in ('snapshots','publications')]
 def test_two_processes_commit_each_revision_once(self):
  a=self.start('a');b=self.start('b');self.ready('a');self.ready('b');(self.root/'release').touch()
  for child in (a,b):
   _,error=child.communicate(timeout=20);self.assertEqual(child.returncode,0,error.decode())
  jobs=self.s.map_exports(self.fixture.people['ch'])['jobs'];self.assertEqual([j['status'] for j in jobs],['done','done']);self.assertEqual(len({j['direx_version'] for j in jobs}),2)
  self.assertEqual(self.counts()[1],3);before=self.counts();self.s.materialize_exports();self.assertEqual(self.counts(),before)
 def test_interrupted_generation_remains_pending_and_resumes(self):
  initial=self.counts();child=self.start('interrupted');self.ready('interrupted');child.kill();child.communicate(timeout=10)
  self.assertEqual(self.counts(),initial);self.assertEqual([j['status'] for j in self.s.map_exports(self.fixture.people['ch'])['jobs']],['pending','pending'])
  reopened=Situation(self.root,self.s.assets,lambda:self.fixture.people,structured_map=True);reopened.materialize_exports();self.assertEqual([j['status'] for j in reopened.map_exports(self.fixture.people['ch'])['jobs']],['done','done']);self.assertEqual(self.counts()[1],3)
if __name__=='__main__':unittest.main(verbosity=2)
