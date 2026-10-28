"""Authentication, authorization and validated-KMZ failure regression checks."""
import io
import hashlib
import base64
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
from sources import SourceStore, validate_kmz, initialize_source_config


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
        cls.direx_source=cls.data/'reference.kmz';cls.direx_source.write_bytes(kmz('Documentação comum'))
        (cls.data/'sources.json').write_text(json.dumps({'sources':[{'id':'azul','name':'Azul','path':str(cls.source)},{'id':'direx','name':'DIREx','path':str(cls.direx_source)}]}))
        cls.auth=Auth(cls.data/'accounts.json');cls.store=SourceStore(cls.data)
        cls.store.update(cls.store.configured()[0]);cls.store.update(cls.store.configured()[1])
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
        for path in ['/api/session','/api/sources','/api/kmz/direx','/api/icon-manifest/direx','/api/icons/direx/test','/api/kmz/azul','/api/icon-manifest/azul','/api/icons/azul/test','/src/viewer.mjs','/assets/login/../../src/viewer.mjs']:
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
            self.assertEqual(self.request('/api/kmz/direx',cookie=cookie)[0],200)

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

    def test_direx_snapshot_version_and_icon_manifest(self):
        cookie,_=self.login()
        code,headers,body=self.request('/api/kmz/direx',cookie=cookie)
        self.assertEqual(code,200);self.assertEqual(validate_kmz(body),1)
        self.assertEqual(self.request('/api/kmz/direx',cookie=cookie,headers={'If-None-Match':headers['ETag']})[0],304)
        code,_,body=self.request('/api/icon-manifest/direx',cookie=cookie)
        self.assertEqual(code,200);self.assertEqual(json.loads(body),{'icons':[]})

    def test_referrer_policy_sends_origin_to_tile_providers(self):
        code,headers,_=self.request('/')
        self.assertEqual(code,200)
        self.assertEqual(headers['Referrer-Policy'],'strict-origin-when-cross-origin')

    def test_external_icon_allowlist_and_cache(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            href='https://drive.google.com/uc?export=view&amp;id=ABCDEFGHIJK123'
            text='<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Style id="s"><IconStyle><Icon><href>'+href+'</href></Icon></IconStyle></Style><Placemark><styleUrl>#s</styleUrl><Point><coordinates>-43,-22,0</coordinates></Point></Placemark></Document></kml>'
            output=io.BytesIO()
            with zipfile.ZipFile(output,'w') as archive:archive.writestr('doc.kml',text)
            path=root/'input.kmz';path.write_bytes(output.getvalue())
            (root/'sources.json').write_text(json.dumps({'sources':[{'id':'azul','name':'Azul','path':str(path)}]}))
            store=SourceStore(root);store.update(store.configured()[0])
            manifest=store.icon_manifest('azul');self.assertEqual(len(manifest),1)
            token=next(iter(manifest))
            self.assertEqual(manifest[token],href.replace('&amp;','&'))
            self.assertIsNone(store.icon('azul','arbitrary-image-id'))
            png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=')
            (store.icon_cache/(token+'.png')).write_bytes(png)
            self.assertEqual(store.icon('azul',token),png)

    def test_external_icon_urls_reject_arbitrary_hosts(self):
        for href in ['http://127.0.0.1/private.png','file:///etc/passwd','https://evil.test/a.png','https://maps.google.com/mapfiles/kml/../private.png','https://user:password@drive.google.com/uc?id=ABCDEFGHIJK123']:
            self.assertIsNone(SourceStore.icon_url(href))

    def test_external_entities_rejected(self):
        output=io.BytesIO()
        with zipfile.ZipFile(output,'w') as archive:archive.writestr('doc.kml','<!DOCTYPE kml [<!ENTITY x SYSTEM "file:///etc/passwd">]><kml/>')
        with self.assertRaises(ValueError):validate_kmz(output.getvalue())

    def test_rate_limit(self):
        auth=Auth(self.data/'accounts.json')
        for _ in range(8):self.assertEqual(auth.login('inexistente','x','test-address')[1],401)
        self.assertEqual(auth.login('inexistente','x','test-address')[1],429)


class SourceConfigTests(unittest.TestCase):
    def test_new_config_has_three_sources(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)
            template=path/'defaults.json'
            stock={'sources':[{'id':'azul','drive_id':'blue-id'},{'id':'vermelho','drive_id':'red-id'},{'id':'direx','drive_id':'reference-id'}]}
            template.write_text(json.dumps(stock))
            self.assertTrue(initialize_source_config(path,template))
            self.assertEqual(json.loads((path/'sources.json').read_text()),stock)

    def test_stock_migration_preserves_settings_and_backup(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory);template=path/'defaults.json'
            stock={'sources':[{'id':'azul','drive_id':'blue-id'},{'id':'vermelho','drive_id':'red-id'},{'id':'direx','drive_id':'reference-id'}]}
            template.write_text(json.dumps(stock))
            old={'custom-setting':7,'sources':[{'id':'azul','name':'Meu Azul','drive_id':'blue-id'},{'id':'vermelho','name':'Meu Vermelho','drive_id':'red-id'}]}
            raw=json.dumps(old);(path/'sources.json').write_text(raw)
            self.assertTrue(initialize_source_config(path,template))
            actual=json.loads((path/'sources.json').read_text())
            self.assertEqual(actual['sources'][:2],old['sources']);self.assertEqual(actual['custom-setting'],7)
            self.assertEqual(actual['sources'][2],stock['sources'][2]);self.assertEqual((path/'sources.before-direx.json').read_text(),raw)
            self.assertFalse(initialize_source_config(path,template));self.assertEqual(len(json.loads((path/'sources.json').read_text())['sources']),3)

    def test_custom_sources_are_not_silently_reconfigured(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory);template=path/'defaults.json'
            template.write_text(json.dumps({'sources':[{'id':'azul','drive_id':'blue-id'},{'id':'vermelho','drive_id':'red-id'},{'id':'direx','drive_id':'reference-id'}]}))
            original=json.dumps({'sources':[{'id':'azul','path':'local-fixture.kmz'}]});(path/'sources.json').write_text(original)
            self.assertFalse(initialize_source_config(path,template));self.assertEqual((path/'sources.json').read_text(),original)


if __name__=='__main__':unittest.main()
