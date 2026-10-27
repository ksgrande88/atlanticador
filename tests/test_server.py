"""Authentication, authorization and validated-KMZ failure regression checks."""
import io
import json
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import zipfile
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from auth import Auth, password_hash
from serve import Handler
from sources import SourceStore, validate_kmz


def kmz(name='Teste'):
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w') as archive:
        archive.writestr('doc.kml',f'<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>{name}</name><Point><coordinates>-43,-22,0</coordinates></Point></Placemark></Document></kml>')
    return output.getvalue()


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp=tempfile.TemporaryDirectory()
        cls.data=Path(cls.temp.name)
        cls.hash=password_hash('senha-de-teste')
        accounts=[{'login':'direx','name':'TESTE','rank':'Maj','role':'direx','password_hash':cls.hash},
                  {'login':'tutor','name':'TUTOR','rank':'CF','role':'tutor','password_hash':cls.hash},
                  {'login':'azul','name':'PARTIDO','rank':'Maj','role':'azul','password_hash':cls.hash}]
        (cls.data/'accounts.json').write_text(json.dumps({'accounts':accounts}))
        cls.source=cls.data/'input.kmz';cls.source.write_bytes(kmz())
        (cls.data/'sources.json').write_text(json.dumps({'sources':[{'id':'azul','name':'Azul','path':str(cls.source)}]}))
        cls.auth=Auth(cls.data/'accounts.json');cls.store=SourceStore(cls.data)
        cls.store.update(cls.store.configured()[0])
        class QuietHandler(Handler):
            def log_message(self,*args):
                pass
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,auth=cls.auth,sources=cls.store))
        cls.url='http://127.0.0.1:'+str(cls.server.server_port)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown();cls.server.server_close();cls.temp.cleanup()

    def request(self,path,body=None,cookie=None,origin=True,csrf=None,headers=None):
        head={'Content-Type':'application/json',**(headers or {})}
        if origin:head['Origin']=self.url
        if cookie:head['Cookie']=cookie
        if csrf:head['X-CSRF-Token']=csrf
        req=urllib.request.Request(self.url+path,data=json.dumps(body).encode() if body is not None else None,headers=head)
        try:response=urllib.request.urlopen(req)
        except urllib.error.HTTPError as error:response=error
        with response:return response.status,response.headers,response.read()

    def login(self,login='direx'):
        code,headers,body=self.request('/api/login',{'username':login,'password':'senha-de-teste'})
        self.assertEqual(code,200)
        return headers['Set-Cookie'].split(';')[0],json.loads(body)['csrf']

    def test_private_routes_require_session(self):
        for path in ['/api/session','/api/sources','/api/kmz/azul','/src/viewer.mjs','/assets/login/../../src/viewer.mjs']:
            with self.subTest(path=path):self.assertEqual(self.request(path)[0],401)

    def test_accounts_never_served(self):
        cookie,_=self.login()
        for path in ['/data/accounts.json','/../data/accounts.json','/%2e%2e/data/accounts.json']:
            with self.subTest(path=path):self.assertEqual(self.request(path,cookie=cookie)[0],404)

    def test_wrong_password_and_unknown_login(self):
        for login in ['direx','inexistente']:
            self.assertEqual(self.request('/api/login',{'username':login,'password':'incorreta'})[0],401)

    def test_tutor_and_direx_have_access_without_disclosing_hashes(self):
        for user in ['direx','tutor']:
            cookie,_=self.login(user)
            code,_,body=self.request('/api/session',cookie=cookie)
            self.assertEqual(code,200);self.assertNotIn(b'password_hash',body);self.assertNotIn(b'digest',body)
            self.assertEqual(self.request('/api/kmz/azul',cookie=cookie)[0],200)

    def test_party_credentials_disabled(self):
        self.assertEqual(self.request('/api/login',{'username':'azul','password':'senha-de-teste'})[0],401)

    def test_logout_requires_csrf_and_revokes_session(self):
        cookie,csrf=self.login()
        self.assertEqual(self.request('/api/logout',{},cookie=cookie)[0],403)
        self.assertEqual(self.request('/api/logout',{},cookie=cookie,csrf=csrf)[0],200)
        self.assertEqual(self.request('/api/kmz/azul',cookie=cookie)[0],401)

    def test_cross_origin_login_rejected(self):
        self.assertEqual(self.request('/api/login',{'username':'direx','password':'senha-de-teste'},origin=False)[0],403)

    def test_cookie_attributes_and_cache(self):
        code,headers,_=self.request('/api/login',{'username':'direx','password':'senha-de-teste'})
        self.assertEqual(code,200);self.assertIn('HttpOnly',headers['Set-Cookie']);self.assertIn('SameSite=Strict',headers['Set-Cookie'])
        self.assertIn('no-store',headers['Cache-Control'])

    def test_failed_kmz_refresh_retains_valid_snapshot(self):
        previous=self.store.snapshot('azul')
        self.source.write_text('<html>login</html>')
        self.store.update(self.store.configured()[0])
        self.assertEqual(self.store.snapshot('azul'),previous)
        self.assertEqual(self.store.status()[0]['status'],'error')
        self.source.write_bytes(kmz('Atualizado'));self.store.update(self.store.configured()[0])
        self.assertNotEqual(self.store.snapshot('azul')[1],previous[1]);self.assertEqual(self.store.status()[0]['status'],'ok')

    def test_etag_and_conditional_download(self):
        cookie,_=self.login()
        code,headers,_=self.request('/api/kmz/azul',cookie=cookie)
        self.assertEqual(code,200)
        self.assertEqual(self.request('/api/kmz/azul',cookie=cookie,headers={'If-None-Match':headers['ETag']})[0],304)

    def test_referrer_policy_sends_origin_to_tile_providers(self):
        code,headers,_=self.request('/')
        self.assertEqual(code,200)
        self.assertEqual(headers['Referrer-Policy'],'strict-origin-when-cross-origin')

    def test_external_entities_rejected(self):
        output=io.BytesIO()
        with zipfile.ZipFile(output,'w') as archive:archive.writestr('doc.kml','<!DOCTYPE kml [<!ENTITY x SYSTEM "file:///etc/passwd">]><kml/>')
        with self.assertRaises(ValueError):validate_kmz(output.getvalue())

    def test_rate_limit(self):
        auth=Auth(self.data/'accounts.json')
        for _ in range(8):self.assertEqual(auth.login('inexistente','x','test-address')[1],401)
        self.assertEqual(auth.login('inexistente','x','test-address')[1],429)


if __name__=='__main__':unittest.main()
