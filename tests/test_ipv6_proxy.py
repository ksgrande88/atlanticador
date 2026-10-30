"""Synthetic IPv6 loopback proxy -> IPv4 loopback app integration.

The proxy forwards HTTP only. Public TLS, certificates and routing are out of scope.
"""
import sys,json,threading,socket,http.client,unittest
from pathlib import Path
from functools import partial
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
sys.path[:0]=[str(Path(__file__).resolve().parents[1]),str(Path(__file__).resolve().parent)]
import test_situation as fixtures
from situation import Situation
from serve import Handler
from auth import Auth,password_hash

class ProxyChecks(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.fixture=fixtures.SituationTests();cls.fixture.setUp();f=cls.fixture
  hashed=password_hash('synthetic-proxy-password')
  for person in f.people.values():person.update(password_hash=hashed,enabled=True)
  (f.directory/'accounts.json').write_text(json.dumps({'accounts':list(f.people.values())}),encoding='utf-8')
  cls.auth=Auth(f.directory/'accounts.json');cls.auth.party_enabled=lambda:True
  cls.s=f.s=Situation(f.directory,f.s.assets,cls.auth.accounts,structured_map=True);f.freeze()
  class Sources:
   def status(self):return cls.s.sources_status()
   def snapshot(self,key):return cls.s.snapshot(key)
  class Quiet(Handler):
   def log_message(self,*args):pass
  cls.backend=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,auth=cls.auth,sources=Sources(),situation=cls.s,secure_cookie=True))
  cls.backend_thread=threading.Thread(target=cls.backend.serve_forever,daemon=True);cls.backend_thread.start()
  class Forward(BaseHTTPRequestHandler):
   def log_message(self,*args):pass
   def forward(self):
    connection=http.client.HTTPConnection('127.0.0.1',cls.backend.server_port,timeout=10)
    try:
     body=self.rfile.read(int(self.headers.get('Content-Length','0')))
     connection.request(self.command,self.path,body=body,headers=dict(self.headers));response=connection.getresponse();payload=response.read()
     self.send_response(response.status)
     for key,value in response.getheaders():
      if key.lower() not in ('connection','server','date'):self.send_header(key,value)
     self.end_headers()
     if self.command!='HEAD':self.wfile.write(payload)
    finally:connection.close()
   do_GET=forward;do_POST=forward;do_HEAD=forward
  class IPv6(ThreadingHTTPServer):address_family=socket.AF_INET6
  try:cls.proxy=IPv6(('::1',0),Forward)
  except OSError:
   cls.backend.shutdown();cls.backend.server_close();f.tearDown();raise
  cls.proxy_thread=threading.Thread(target=cls.proxy.serve_forever,daemon=True);cls.proxy_thread.start()
 @classmethod
 def tearDownClass(cls):
  for server in (cls.proxy,cls.backend):server.shutdown();server.server_close()
  cls.fixture.tearDown()
 def request(self,path,host='exercise.invalid',method='GET',data=None,cookie=None,origin=None,csrf=None):
  connection=http.client.HTTPConnection('::1',self.proxy.server_port,timeout=10)
  headers={'Host':host,'Accept-Encoding':'identity'}
  if origin is not None:headers['Origin']=origin
  if cookie:headers['Cookie']=cookie
  if csrf:headers['X-CSRF-Token']=csrf
  if data is not None:headers['Content-Type']='application/json'
  try:
   connection.request(method,path,body=json.dumps(data).encode() if data is not None else None,headers=headers);r=connection.getresponse();return r.status,dict(r.getheaders()),r.read()
  finally:connection.close()
 def login(self,host='exercise.invalid',user='azul'):
  status,headers,body=self.request('/api/login',host,'POST',{'username':user,'password':'synthetic-proxy-password'},origin='https://'+host)
  self.assertEqual(status,200,body);self.assertIn('; Secure',headers['Set-Cookie']);return headers['Set-Cookie'].split(';')[0],json.loads(body)['csrf']
 def test_hostname_login_cookie_and_structured_state_over_ipv6_proxy(self):
  cookie,_=self.login();status,headers,body=self.request('/api/map-state',cookie=cookie);self.assertEqual(status,200);state=json.loads(body);self.assertEqual(state['transport'],'structured-v2');self.assertEqual([s['id'] for s in state['sources']],['azul']);self.assertTrue(headers['Server-Timing'].startswith('app;dur='))
 def test_bracketed_ipv6_host_and_origin(self):
  host='[2001:db8::10]:8443';cookie,_=self.login(host);self.assertEqual(self.request('/api/session',host,cookie=cookie)[0],200)
 def test_lost_host_and_foreign_origin_are_rejected(self):
  for host,origin in [('127.0.0.1:8787','https://exercise.invalid'),('exercise.invalid','https://other.invalid')]:
   self.assertEqual(self.request('/api/login',host,'POST',{'username':'azul','password':'synthetic-proxy-password'},origin=origin)[0],403)
 def test_private_routes_and_enemy_head_stay_protected(self):
  self.assertEqual(self.request('/api/map-state')[0],401);cookie,_=self.login()
  self.assertEqual(self.request('/api/map-baseline/vermelho',method='HEAD',cookie=cookie)[0],403)
  self.assertEqual(self.request('/api/control/map-exports',cookie=cookie)[0],403)
 def test_csrf_and_logout_keep_same_origin_contract(self):
  cookie,csrf=self.login();self.assertEqual(self.request('/api/logout',method='POST',data={},cookie=cookie,origin='https://exercise.invalid',csrf='wrong')[0],403)
  status,headers,_=self.request('/api/logout',method='POST',data={},cookie=cookie,origin='https://exercise.invalid',csrf=csrf);self.assertEqual(status,200);self.assertIn('; Secure',headers['Set-Cookie']);self.assertEqual(self.request('/api/map-state',cookie=cookie)[0],401)
if __name__=='__main__':unittest.main(verbosity=2)
