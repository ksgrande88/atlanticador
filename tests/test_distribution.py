from contextlib import closing
import hashlib
import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path

from distribution import Experiments
from legacy_export import Redactor, compress_seed, export_legacy, validate_seed
from situation import Situation, SituationError
from test_situation import kmz

ASSETS = Path(__file__).resolve().parents[1]/'frontend/assets/status'


def seed_fixture(root):
    private = root/'private'; private.mkdir()
    account = {'login':'pessoa-privada','name':'Pessoa Confidencial','party':'direx','role':'comandante',
               'email':'pessoa@example.com','cpf':'12345678901','password_hash':{'digest_hex':'SEGREDO-NAO-DISTRIBUIR'}}
    (private/'accounts.json').write_text(json.dumps({'accounts':[account]}),encoding='utf-8')
    situation = Situation(private,ASSETS,lambda:{account['login']:account})
    with situation.transaction() as db:
        db.execute("UPDATE roles SET function='ch_direx' WHERE login=?",(account['login'],))
        db.execute('CREATE TABLE user_accounts(login TEXT PRIMARY KEY,body TEXT NOT NULL,assignments TEXT NOT NULL)')
        db.execute('INSERT INTO user_accounts VALUES(?,?,?)',(account['login'],json.dumps(account),'[]'))
    maps = {key:kmz(key) for key in ('azul','vermelho','direx')}
    situation.freeze(account,maps,{key:hashlib.sha256(data).hexdigest() for key,data in maps.items()})
    seed = root/'seed'
    export_legacy(private,seed)
    return private,seed


class DistributionTests(unittest.TestCase):
    def setUp(self):
        self.temporary=tempfile.TemporaryDirectory();self.root=Path(self.temporary.name)
        self.private,self.seed=seed_fixture(self.root)
        self.manager=Experiments(self.root/'sessions',self.seed,ASSETS,lifetime=60)

    def tearDown(self):
        self.manager.close();self.temporary.cleanup()

    def test_export_excludes_accounts_credentials_and_private_text(self):
        redactor=Redactor([])
        technical='ab12345678901cd0123456789abcdef012'
        self.assertEqual(redactor.text('<value>'+technical+'</value>'),'<value>'+technical+'</value>')
        self.assertEqual(redactor.text('documento: 12345678901'), 'documento: [documento removido]')
        self.assertEqual(validate_seed(self.seed)['accounts'],0)
        data=(self.seed/'situation.sqlite3').read_bytes()
        for text in (b'Pessoa Confidencial',b'pessoa-privada',b'SEGREDO-NAO-DISTRIBUIR',b'12345678901',b'pessoa@example.com'):
            self.assertNotIn(text,data)
        with closing(sqlite3.connect(self.seed/'situation.sqlite3')) as db:
            self.assertFalse(db.execute("SELECT 1 FROM sqlite_master WHERE name='user_accounts'").fetchone())
        self.assertFalse((self.seed/'accounts.json').exists())
        self.assertTrue((self.private/'accounts.json').exists())

    def test_mutations_are_private_reload_survives_and_restart_is_clean(self):
        digest=hashlib.sha256((self.seed/'situation.sqlite3').read_bytes()).hexdigest()
        first,second=self.manager.start(),self.manager.start()
        a,b=self.manager.items[first],self.manager.items[second]
        user=a['auth'].current['user'];situation=a['situation']
        self.assertTrue(situation.status(user)['actor']['can_divine'])
        target=next(e for e in situation.catalog(user) if e['source']=='azul' and e['kind']=='point')
        effect=situation.effect_create(user)
        lease=situation.effect_edit(user,effect['id'],{'action':'acquire','edit_token':'fixture-edit-token-123456'})
        self.assertTrue(lease['acquired'])
        effect=situation.effect_update(user,effect['id'],{'expected_revision':0,'edit_token':'fixture-edit-token-123456',
            'description':'Experimento privado','operations':[{'element_id':target['id'],'expected_revision':target['revision'],'action':'degradar','amount':25}]})
        effect=situation.effect_decide(user,effect['id'],{'expected_revision':effect['revision'],'action':'enviar','edit_token':'fixture-edit-token-123456'})
        effect=situation.effect_decide(user,effect['id'],{'expected_revision':effect['revision'],'action':'aprovar','edit_token':'fixture-edit-token-123456'})
        self.assertEqual(effect['status'],'efetivado')
        self.assertEqual(next(e for e in situation.catalog(user) if e['id']==target['id'])['damage'],25)
        self.assertEqual(self.manager.start(first),first)
        self.assertNotEqual(user['login'],b['auth'].current['user']['login'])
        self.assertEqual(next(e for e in b['situation'].catalog(b['auth'].current['user']) if e['id']==target['id'])['damage'],0)
        self.manager.discard(first);self.assertFalse(a['directory'].exists())
        third=self.manager.start();c=self.manager.items[third]
        self.assertEqual(next(e for e in c['situation'].catalog(c['auth'].current['user']) if e['id']==target['id'])['damage'],0)
        self.assertEqual(hashlib.sha256((self.seed/'situation.sqlite3').read_bytes()).hexdigest(),digest)

    def test_expiration_discards_only_expired_context_and_tampering_fails(self):
        first,second=self.manager.start(),self.manager.start();folder=self.manager.items[first]['directory']
        self.manager.items[first]['expires']=time.time()-1;self.manager.expire()
        self.assertNotIn(first,self.manager.items);self.assertIn(second,self.manager.items);self.assertFalse(folder.exists())
        (self.seed/'accounts.json').write_text('{}')
        with self.assertRaises(ValueError):validate_seed(self.seed)

    def test_compressed_seed_confrontation_and_no_permission_changes_in_real_situation(self):
        from confrontations import CELLS
        compress_seed(self.seed)
        self.manager.close()
        self.manager = Experiments(self.root / 'compressed-sessions', self.seed, ASSETS)
        self.assertFalse((self.seed/'situation.sqlite3').exists())
        identity=self.manager.start();context=self.manager.items[identity]
        situation=context['situation'];user=context['auth'].current['user']
        record=situation.confrontation_create(user)
        units=[{'element_id':e['id'],'expected_revision':e['revision'],'echelon':'Bda','nature':'Outra','type':'','identity_confirmed':True,'position_confirmed':True}
               for e in situation.catalog(user) if e['source'] in ('azul','vermelho') and e['name'].startswith('Tropa')]
        record=situation.confrontation_update(user,record['id'],{'expected_revision':record['revision'],'description':'Confronto fictício','initiative':'vermelho','units':units,
            'operations':[{'element_id':units[0]['element_id'],'expected_revision':units[0]['expected_revision'],'action':'degradar','amount':12.3}]})
        for key in CELLS:
            record=situation.confrontation_response(user,record['id'],{'expected_revision':record['revision'],'cell':key,'note':'Teste','bypass':True,'reason':'Experimento'})
        record=situation.confrontation_decide(user,record['id'],{'expected_revision':record['revision'],'action':'conferir'})
        record=situation.confrontation_decide(user,record['id'],{'expected_revision':record['revision'],'action':'enviar'})
        record=situation.confrontation_decide(user,record['id'],{'expected_revision':record['revision'],'action':'aprovar'})
        self.assertEqual(record['status'],'efetivado')
        account=json.loads((self.private/'accounts.json').read_text())['accounts'][0]
        original=Situation(self.private,ASSETS,lambda:{account['login']:account})
        with self.assertRaises(SituationError):original.effect_create(account)

    def test_new_exercise_owner_has_explicit_authority_without_historical_logins(self):
        from scenario import create_scenario
        from scenario_auth import ScenarioAuth,ScenarioSituation
        folder=self.root/'new';folder.mkdir()
        auth=ScenarioAuth(folder/'accounts.json')
        situation=ScenarioSituation(folder,ASSETS,auth.accounts)
        create_scenario(situation,{'name':'Exercício fictício','username':'admin-novo','password':'Senha-ficticia-inicial-30'})
        self.assertTrue(situation.status(auth.accounts()['admin-novo'])['actor']['can_divine'])
        for login,function in [('majcarneiro','sch_direx'),('tcmatozo','ch_direx')]:
            self.assertFalse(situation.divine_authorized({'login':login,'party':'direx','function':function}))
        with situation.transaction(write=False) as db:
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='scenario_owner'").fetchone()[0],'admin-novo')


if __name__=='__main__':unittest.main()
