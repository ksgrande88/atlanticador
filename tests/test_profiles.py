from contextlib import closing
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from auth import Auth, password_hash
from scripts.migrate_profiles import build_accounts, migrate
from profiles import party_of, public_profile, rank_key
from profile_store import directory


class ProfileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.secret = password_hash('senha-ficticia')

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.old = {'login': 'tcteste', 'name': 'TESTE', 'rank': 'TC', 'role': 'direx', 'password_hash': self.secret}
        (self.root/'accounts.json').write_text(json.dumps({'accounts': [self.old]}), encoding='utf8')
        with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db, db:
            db.execute('CREATE TABLE roles(login TEXT PRIMARY KEY,function TEXT,cell TEXT)')
            db.execute("INSERT INTO roles VALUES('tcteste','ch_direx','coordenação')")
        row = {'name': 'TESTE', 'rank': 'TC', 'party': 'direx', 'role': 'comandante', 'school': 'ECEME', 'structure': 'DIREx', 'section': 'Coordenação', 'title': 'Ch DIREx', 'aqs': 'Inf'}
        self.rows = [row, {**row, 'name': 'NOVO', 'rank': 'MJ', 'party': 'azul', 'role': 'comandante', 'structure': 'EM Cj'}]
        self.roster = self.root/'roster.json'
        self.roster.write_text(json.dumps({'assignments': self.rows}), encoding='utf8')

    def tearDown(self):
        self.temp.cleanup()

    def test_explicit_party_does_not_fall_back_to_role(self):
        self.assertIsNone(party_of({'party': None, 'role': 'direx'}))
        self.assertEqual(public_profile({'party': 'tutor', 'role': 'comandante'})['role'], 'leitor')
        self.assertEqual(rank_key('MJ'), rank_key('Maj'))
        self.assertNotEqual(rank_key('CC'), rank_key('CF'))

    def test_migration_preserves_hashes_backups_and_blocks_new_accounts(self):
        report = migrate(self.root, self.roster, True)
        self.assertEqual(report['people'], 2)
        self.assertTrue((Path(report['backup'])/'situation.sqlite3').exists())
        auth = Auth(self.root/'accounts.json')
        account = auth.accounts()['tcteste']
        self.assertEqual(account['password_hash'], self.secret)
        self.assertEqual((account['party'], account['role']), ('direx', 'comandante'))
        self.assertNotIn('majnovo', auth.accounts())
        people = directory(self.root/'situation.sqlite3')
        self.assertNotIn('password_hash', json.dumps(people))
        self.assertFalse(next(p for p in people if p['login']=='majnovo')['enabled'])
        with self.assertRaises(ValueError): migrate(self.root, self.roster, True)

    def test_sqlite_is_authoritative_and_session_updates_after_role_change(self):
        migrate(self.root, self.roster, True)
        auth = Auth(self.root/'accounts.json')
        (token, _), status = auth.login('tcteste', 'senha-ficticia', 'local')
        self.assertEqual(status, 200)
        (self.root/'accounts.json').write_text('{"accounts":[]}', encoding='utf8')
        with closing(sqlite3.connect(self.root/'situation.sqlite3')) as db, db:
            db.execute("UPDATE roles SET function='leitor' WHERE login='tcteste'")
        session = auth.session({'Cookie': 'atlanticador_session='+token})
        self.assertEqual(session['user']['role'], 'leitor')
        self.assertEqual(session['user']['party'], 'direx')

    def test_multiple_assignments_and_rank_alias_do_not_duplicate_person(self):
        rows = [{**self.rows[1], 'school':'AFIN ECEMAR'}, {**self.rows[1], 'rank':'Maj', 'school':'ECEMAR', 'role':'adjunto', 'structure':'CLTO'}]
        accounts, warnings = build_accounts([], rows, {})
        self.assertEqual(len(accounts), 1)
        self.assertEqual(len(accounts[0]['assignments']), 2)
        self.assertFalse(warnings)

    def test_party_commander_does_not_receive_direx_authority(self):
        from situation import Situation, SituationError
        account = {**self.rows[1], 'login':'azul'}
        situation = Situation(self.root, Path(__file__).resolve().parents[1]/'frontend/assets/status', lambda: {'azul':account})
        status = situation.status(account)
        self.assertEqual(status['actor']['role'], 'comandante')
        self.assertFalse(status['can_direct'])
        self.assertTrue(status['can_propose'])
        self.assertEqual(status['actor']['function'], 'party_final')
        with self.assertRaises(SituationError): situation.roles(account)
