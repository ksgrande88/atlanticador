from contextlib import closing
from functools import partial
from http.server import ThreadingHTTPServer
import io
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import zipfile
from auth import Auth, password_hash
from profiles import allowed_sources
from situation import Situation
from serve import Handler
from scripts.provision_cpf import cpf_digits, plan


class Sources:
    def status(self):
        return [{'id': key, 'name': key} for key in ('azul', 'vermelho', 'direx')]

    def snapshot(self, key):
        return ('DADOS-PRIVADOS-'+key).encode(), 'version-'+key

    def icon_manifest(self, key):
        return {'icone': 'https://maps.google.com/mapfiles/kml/'+key+'.png'}

    def icon(self, key, token):
        return ('ICONE-'+key).encode() if token == 'icone' else None


class PartyAccessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(); cls.root = Path(cls.temp.name)
        hashed = password_hash('senha-ficticia')
        cls.accounts = [{'login': p, 'name': 'MATOZO' if p=='direx' else p, 'rank':'Maj',
                         'party':p, 'role':'comandante', 'password_hash':hashed, 'enabled':True}
                        for p in ('azul','vermelho','direx','tutor')]
        (cls.root/'accounts.json').write_text(json.dumps({'accounts':cls.accounts}),encoding='utf8')
        cls.auth = Auth(cls.root/'accounts.json')
        cls.situation = Situation(cls.root,Path(__file__).resolve().parents[1]/'frontend/assets/status',cls.auth.accounts)
        with closing(sqlite3.connect(cls.root/'situation.sqlite3')) as db, db:
            db.execute('CREATE TABLE profile_meta(key TEXT PRIMARY KEY,value TEXT)')
            db.execute("INSERT INTO profile_meta VALUES('migration_complete','test')")
            db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT,assignments TEXT)')
            for account in cls.accounts:
                db.execute('INSERT INTO user_accounts VALUES(?,?,?)',(account['login'],json.dumps(account),'[]'))
        cls.auth.party_enabled = lambda: True
        class Quiet(Handler):
            def log_message(self,*args): pass
        cls.server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,auth=cls.auth,sources=Sources(),situation=cls.situation))
        cls.url='http://127.0.0.1:'+str(cls.server.server_port)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown();cls.server.server_close();cls.temp.cleanup()

    def request(self,path,login=None,method='GET',extra=None):
        headers=extra or {}
        if login:
            result,status=self.auth.login(login,'senha-ficticia','test-'+login)
            self.assertEqual(status,200)
            headers={**headers,'Cookie':'atlanticador_session='+result[0]}
        request=urllib.request.Request(self.url+path,headers=headers,method=method)
        try: response=urllib.request.urlopen(request)
        except urllib.error.HTTPError as e: response=e
        with response:return response.status,response.read()

    def test_full_source_matrix_get_head_and_conditional_requests(self):
        for party in ('azul','vermelho','direx','tutor'):
            expected=allowed_sources({'party':party})
            for source in ('azul','vermelho','direx'):
                for route in ('/api/kmz/'+source,'/api/icon-manifest/'+source,'/api/icons/'+source+'/icone'):
                    for method in ('GET','HEAD'):
                        with self.subTest(party=party,route=route,method=method):
                            code,body=self.request(route,party,method,{'If-None-Match':'"version-'+source+'"'})
                            self.assertEqual(code,(304 if '/kmz/' in route else 200) if source in expected else 403)
                            if source not in expected:self.assertNotIn(b'DADOS-PRIVADOS',body)

    def test_extra_path_segments_cannot_select_a_different_source(self):
        for party,enemy in (('azul','vermelho'),('vermelho','azul')):
            for prefix in ('/api/kmz/','/api/icon-manifest/'):
                for suffix in (enemy,'direx'):
                    for method in ('GET','HEAD'):
                        self.assertEqual(self.request(prefix+party+'/'+suffix,party,method)[0],404)
            self.assertEqual(self.request('/api/kmz/%76ermelho','azul')[0],403)

    def test_sources_session_and_control_are_scoped_by_party_not_role(self):
        for party in ('azul','vermelho'):
            code,body=self.request('/api/sources?party=direx',party)
            self.assertEqual(code,200);self.assertEqual([s['id'] for s in json.loads(body)['sources']],[party])
            profile=json.loads(self.request('/api/session',party)[1])['user']
            self.assertEqual(profile['allowed_sources'],[party]);self.assertEqual(profile['role'],'comandante')
            for route in ('/api/control/roles','/api/control/profiles','/api/control/publication/1','/editor.html'):
                self.assertEqual(self.request(route,party)[0],403)
            status=json.loads(self.request('/api/control/status',party)[1])
            self.assertFalse(status['can_direct']);self.assertFalse(status['can_propose'])
        self.assertEqual(self.request('/api/control/profiles','tutor')[0],403)

    def test_party_or_password_change_revokes_existing_session(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);account={**self.accounts[0]};file=root/'accounts.json'
            file.write_text(json.dumps({'accounts':[account]}),encoding='utf8');auth=Auth(file);auth.party_enabled=lambda:True
            (token,_),_=auth.login('azul','senha-ficticia','test')
            account['party']='vermelho';file.write_text(json.dumps({'accounts':[account]}),encoding='utf8')
            self.assertIsNone(auth.session({'Cookie':'atlanticador_session='+token}))
            (token,_),_=auth.login('azul','senha-ficticia','test')
            account['password_hash']=password_hash('outra-senha-ficticia');file.write_text(json.dumps({'accounts':[account]}),encoding='utf8')
            self.assertIsNone(auth.session({'Cookie':'atlanticador_session='+token}))

    def test_party_preview_rejects_externally_bound_server(self):
        result = subprocess.run([sys.executable, str(Path(__file__).resolve().parents[1]/'serve.py'),
                                 '--allow-party-preview', '--host', '0.0.0.0'],
                                capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 2)
        self.assertIn('loopback', result.stderr)

    def test_cpf_provisioning_requires_unique_name_valid_cpf_and_matching_rank(self):
        base='012345678'
        for size in (9,10):
            digit=(sum(int(base[i])*(size+1-i) for i in range(size))*10)%11
            base+=str(0 if digit==10 else digit)
        self.assertEqual(cpf_digits(int(base)),base)
        self.assertIsNone(cpf_digits('11111111111'))
        account={'login':'majficticio','name':'FICTICIO','rank':'Maj','school':'ECEME','party':'azul','role':'adjunto','enabled':False}
        record={'name':'FICTICIO','rank':'Maj','cpf':base}
        updates,report=plan([account],[record])
        self.assertEqual(len(updates),1);self.assertTrue(updates[0]['enabled'])
        self.assertEqual((updates[0]['party'],updates[0]['role']),('azul','adjunto'))
        self.assertEqual(plan([account],[record,record])[0],[])
        self.assertEqual(plan([{**account,'rank':'TC'}],[record])[0],[])
        confirmed=plan([{**account,'rank':'TC'}],[record],['majficticio'])[0]
        self.assertEqual(len(confirmed),1);self.assertEqual(confirmed[0]['rank'],'TC')
        self.assertEqual(plan([{**account,'party':'tutor'}],[record])[0],[])
