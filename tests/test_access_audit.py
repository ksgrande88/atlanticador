"""Eight directed audit/export checks; combine with two existing access checks."""
import csv,io,json,sqlite3,sys,tempfile,threading,unittest
from contextlib import closing,redirect_stdout
from datetime import datetime,timezone
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request,urlopen
from urllib.error import HTTPError
sys.path[:0]=[str(Path(__file__).resolve().parents[1]),str(Path(__file__).resolve().parent)]
from scripts.run_rpi_preview import prepare
from serve import Handler
from access_audit import AccessAudit,FIELDS
from scripts.export_access_log import database_rows,journal_rows,since_time,write_csv

class AuditChecks(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.root=Path(self.temp.name);self.auth,self.sources,self.s,self.details=prepare(self.root,4)
  class Quiet(Handler):
   def log_message(self,*args):pass
  self.server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,auth=self.auth,sources=self.sources,situation=self.s));self.url='http://127.0.0.1:'+str(self.server.server_port);self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
 def tearDown(self):self.server.shutdown();self.server.server_close();self.thread.join();self.temp.cleanup()
 def request(self,path,body=None,session=None):
  headers={};data=None
  if body is not None:headers.update({'Origin':self.url,'Content-Type':'application/json'});data=json.dumps(body).encode()
  if session:headers.update({'Cookie':'atlanticador_session='+session[0],'X-CSRF-Token':session[1]['csrf']})
  try:r=urlopen(Request(self.url+path,data=data,headers=headers),timeout=10)
  except HTTPError as error:r=error
  with r:return r.status,r.read()
 def events(self):return list(database_rows(self.auth.audit.path,datetime(2000,1,1,tzinfo=timezone.utc)))
 def test_success_map_logout_are_durable_without_credentials(self):
  password=self.details['password'];session,status=self.auth.login('azul',password,'127.0.0.1');self.assertEqual(status,200)
  self.assertEqual(self.request('/mapa',session=session)[0],200);self.assertEqual(self.request('/api/logout',{},session)[0],200)
  rows=self.events();self.assertEqual([r['event'] for r in rows],['login','mapa','logout']);self.assertTrue(all(r['login']=='azul' and r['party']=='azul' for r in rows));self.assertNotIn(password,json.dumps(rows));self.assertNotIn(session[0],json.dumps(rows));self.assertNotIn(session[1]['csrf'],json.dumps(rows))
 def test_failures_and_unknown_input_do_not_persist_password_or_cpf(self):
  self.auth.login('azul','wrong-private-password','127.0.0.1');self.auth.login('00123456789','wrong-private-password','127.0.0.1');rows=self.events();self.assertEqual([r['http_status'] for r in rows],[423,401]);self.assertEqual(rows[0]['login'],'azul');self.assertEqual(rows[1]['login'],'');self.assertNotIn('00123456789',json.dumps(rows));self.assertNotIn('wrong-private-password',json.dumps(rows))
 def test_party_write_matrix_cannot_change_state_or_trigger_snapshot_work(self):
  with self.s.transaction() as db:before={t:db.execute('SELECT count(*) FROM '+t).fetchone()[0] for t in ('effect_records','events','audit','publications','snapshots','map_exports')}
  effect=self.details['effect_id']
  routes=[('/api/control/freeze',{}),('/api/control/roles',{}),('/api/control/triggers',{'name':'blocked'}),('/api/control/effects',{}),('/api/control/effects/'+effect+'/revise',{'expected_revision':0}),('/api/control/effects/'+effect+'/decision',{'expected_revision':0,'action':'aprovar'}),('/api/control/map-exports/materialize',{}),('/api/control/access-blocks/release',{'login':'azul'})]
  for login in ('azul','vermelho'):
   session,status=self.auth.login(login,self.details['password'],'127.0.0.1');self.assertEqual(status,200)
   with patch.object(self.sources,'snapshot',side_effect=AssertionError('Unauthorized snapshot work')):
    for route,body in routes:self.assertEqual(self.request(route,body,session)[0],403,route)
  with self.s.transaction() as db:after={t:db.execute('SELECT count(*) FROM '+t).fetchone()[0] for t in before}
  self.assertEqual(after,before);denials=[r for r in self.events() if r['event']=='acesso_negado'];self.assertEqual(len(denials),16)
 def test_storage_failure_keeps_journal_event_and_existing_login_behavior(self):
  output=io.StringIO()
  with patch.object(self.auth.audit,'connect',side_effect=sqlite3.OperationalError('simulated')),redirect_stdout(output):session,status=self.auth.login('direcao',self.details['password'],'127.0.0.1')
  self.assertEqual(status,200);self.assertIsNotNone(session);self.assertIn('ACCESS_EVENT ',output.getvalue());self.assertIn('STORAGE_UNAVAILABLE',output.getvalue());self.assertNotIn(self.details['password'],output.getvalue())

class ExportChecks(unittest.TestCase):
 def test_readonly_filter_brasilia_and_excel_safe_csv(self):
  with tempfile.TemporaryDirectory() as directory:
   root=Path(directory);audit=AccessAudit(root/'audit.sqlite3');audit.record('login',200,{'login':'majteste','name':'=WEBSERVICE("x")','party':'azul'},'/api/login','127.0.0.1');before=audit.path.read_bytes();rows=list(database_rows(audit.path,since_time('2000-01-01'),login='majteste',party='azul'));result=write_csv(rows,root/'report.csv');self.assertEqual(result['registros'],1);self.assertEqual(audit.path.read_bytes(),before);raw=(root/'report.csv').read_bytes();self.assertTrue(raw.startswith(b'\xef\xbb\xbf'));data=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig')),delimiter=';'));self.assertTrue(data[0]['nome'].startswith("'="));self.assertTrue(data[0]['data_hora_brasilia'].endswith('-03:00'));self.assertEqual(list(database_rows(audit.path,since_time('2099-01-01'))),[])
   with self.assertRaises(FileExistsError):write_csv(rows,root/'report.csv')
 def test_journal_preserves_anonymous_history_and_avoids_new_duplicates(self):
  at='2026-10-30T10:01:00.000000+00:00';event=dict(zip(FIELDS,('a'*32,at,'login','azul','Ficticio','azul',200,'/api/login','127.0.0.1')))
  lines=[json.dumps({'MESSAGE':'127.0.0.1 POST /api/login 200','__REALTIME_TIMESTAMP':'1793354400000000'}),json.dumps({'MESSAGE':'ACCESS_EVENT '+json.dumps(event)}),json.dumps({'MESSAGE':'127.0.0.1 POST /api/login 200','__REALTIME_TIMESTAMP':'1793354460000000'}),json.dumps({'MESSAGE':'Traceback with irrelevant payload'})]
  rows=journal_rows(lines,since_time('2026-10-30'));self.assertEqual(len(rows),2);self.assertEqual(rows[0]['login'],'');self.assertEqual(rows[1]['login'],'azul');self.assertNotIn('Traceback',json.dumps(rows))
 def test_missing_database_is_not_created_and_legacy_identity_is_not_inferred(self):
  with tempfile.TemporaryDirectory() as directory:
   db=Path(directory)/'missing.sqlite3'
   with self.assertRaises(FileNotFoundError):list(database_rows(db,since_time('2000-01-01')))
   self.assertFalse(db.exists())
  rows=journal_rows([json.dumps({'MESSAGE':'127.0.0.1 GET /viewer.html 200','__REALTIME_TIMESTAMP':'1793354400000000'})],since_time('2026-10-30'));self.assertEqual(len(rows),1);self.assertEqual((rows[0]['login'],rows[0]['party']),('',''))
 def test_append_only_and_header_fields_are_not_recorded(self):
  with tempfile.TemporaryDirectory() as directory:
   audit=AccessAudit(Path(directory)/'audit.sqlite3');audit.record('login',200,{'login':'azul','name':'Ficticio','party':'azul','password_hash':'SECRET','cpf':'00123456789','csrf':'TOKEN'},'/api/login','127.0.0.1')
   with closing(audit.connect()) as db:
    with self.assertRaises(sqlite3.IntegrityError):db.execute("UPDATE access_events SET name='changed'")
    with self.assertRaises(sqlite3.IntegrityError):db.execute('DELETE FROM access_events')
   rows=list(database_rows(audit.path,since_time('2000-01-01')));self.assertNotIn('SECRET',json.dumps(rows));self.assertNotIn('TOKEN',json.dumps(rows));self.assertNotIn('00123456789',json.dumps(rows))
if __name__=='__main__':unittest.main(verbosity=2)
