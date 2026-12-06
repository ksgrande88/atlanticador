"""Synthetic online sessions: persistence, isolation and the HTTP entry flow."""
from contextlib import closing
from functools import partial
from http.server import ThreadingHTTPServer
import io
import json
import sqlite3
import threading
import unittest
import urllib.error
import urllib.request
import zipfile

from test_distribution import DistributionTests
from distribution import handler_class
from online_save import export_save, load_save
from serve import Handler
from situation import SituationError
from exercise_clock import set_clock, read_clock

STATE = {'version': 1, 'preferences': {'grid-mode': 'utm'}, 'imports': [],
         'areas': [['direx', {'area': {'name': 'Área teste'}, 'style': {'color': '#123456'}}]],
         'cartography': {'items': [], 'layers': []}, 'cartographyTitle': 'Minha carta'}


class OnlineSaveTests(unittest.TestCase):
    setUp = DistributionTests.setUp
    tearDown = DistributionTests.tearDown
    def saved(self, item, state=STATE):
        output = io.BytesIO(); export_save(item, state, output); output.seek(0); return output

    def test_roundtrip_preserves_effect_clock_drawings_and_isolates_visitors(self):
        first = self.manager.start(); item = self.manager.items[first]
        user = item['auth'].current['user']
        effect = item['situation'].effect_create(user)
        item['situation'].effect_update(user, effect['id'], {'expected_revision': 0, 'description': 'Rascunho salvo', 'operations': []})
        confrontation = item['situation'].confrontation_create(user)
        clock = set_clock(item['situation'], user, dict(revision=0, day=3, date='2026-12-06', reference='2026-12-06', speed=3, mode='continuous', start=480, end=960, weekdays=[0, 1, 2, 3, 4]))
        icons = item['directory'] / 'icon-cache'; icons.mkdir(exist_ok=True)
        (icons / 'sample.png').write_bytes(b'fixture-image')
        original = item['situation'].status(user)
        data = self.saved(item)
        with zipfile.ZipFile(data) as archive:
            with closing(sqlite3.connect(':memory:')) as db:
                db.deserialize(archive.read('situation.sqlite3'))
                tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
                self.assertFalse(tables & {'roles', 'user_accounts', 'effect_editors'})
            self.assertEqual(json.loads(archive.read('browser.json')), STATE)
        data.seek(0); restored = self.manager.items[load_save(self.manager, data)]
        other = self.manager.items[self.manager.start()]
        self.assertNotEqual(user['login'], restored['auth'].current['user']['login'])
        self.assertTrue(restored['situation'].status(restored['auth'].current['user'])['actor']['can_divine'])
        with restored['situation'].transaction(write=False) as db:
            self.assertIsNotNone(db.execute('SELECT id FROM confrontations WHERE id=?', (confrontation['id'],)).fetchone())
            body = json.loads(db.execute('SELECT body FROM effect_records WHERE id=?', (effect['id'],)).fetchone()[0])
            self.assertEqual(body['description'], 'Rascunho salvo')
        with other['situation'].transaction(write=False) as db:
            self.assertIsNone(db.execute('SELECT body FROM effect_records WHERE id=?', (effect['id'],)).fetchone())
        self.assertEqual(read_clock(restored['situation'], restored['auth'].current['user'])['config'], clock['config'])
        self.assertEqual(restored['browser'], STATE)
        self.assertEqual((restored['directory'] / 'icon-cache/sample.png').read_bytes(), b'fixture-image')
        self.assertEqual(item['situation'].status(user), original)

    def test_empty_scenario_is_restored_without_mock_login(self):
        item = self.manager.items[self.manager.start(empty=True)]
        with item['situation'].transaction() as db:
            db.execute("UPDATE meta SET value='Meu exercício' WHERE key='scenario_name'")
        restored = self.manager.items[load_save(self.manager, self.saved(item))]
        self.assertTrue(restored['onboarded']); self.assertTrue(restored['demo'])
        with restored['situation'].transaction(write=False) as db:
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='scenario_name'").fetchone()[0], 'Meu exercício')
            self.assertEqual(db.execute("SELECT value FROM meta WHERE key='scenario_owner'").fetchone()[0], restored['auth'].account['login'])

    def test_invalid_archives_do_not_replace_active_work(self):
        first = self.manager.start(); item = self.manager.items[first]
        good = self.saved(item).getvalue()
        variants = [io.BytesIO(b'not a zip')]
        for filename, content in [('../escape.png', b'bad'), ('accounts.json', b'{}')]:
            changed = io.BytesIO(good)
            with zipfile.ZipFile(changed, 'a') as archive: archive.writestr(filename, content)
            changed.seek(0); variants.append(changed)
        bad_schema = io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(good)) as source, zipfile.ZipFile(bad_schema, 'w') as output:
            for name in source.namelist():
                data = source.read(name)
                if name == 'situation.sqlite3':
                    with closing(sqlite3.connect(':memory:')) as db:
                        db.deserialize(data); db.execute('ALTER TABLE elements ADD COLUMN bad TEXT'); db.commit(); data = db.serialize()
                output.writestr(name, data)
        bad_schema.seek(0); variants.append(bad_schema)
        for value in variants:
            with self.subTest(value=value), self.assertRaises(SituationError): load_save(self.manager, value)
            self.assertEqual(set(self.manager.items), {first})
        self.assertTrue(item['directory'].is_dir())

    def test_http_portal_save_load_and_guarded_routes(self):
        item = self.manager.items[self.manager.start()]
        class Quiet(Handler):
            def log_message(self, *args): pass
        handler = handler_class(Quiet, self.manager, explore_only=True)
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(handler, auth=item['auth'], sources=item['sources'], situation=item['situation']))
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        url = 'http://127.0.0.1:' + str(server.server_port)
        def request(path, data=None, cookie=None, csrf=None, origin=True, workspace=None):
            headers = {'Content-Type': 'application/json'}
            if origin: headers['Origin'] = url
            if cookie: headers['Cookie'] = cookie
            if csrf: headers['X-CSRF-Token'] = csrf
            if workspace: headers['X-Atlanticador-Workspace'] = workspace
            req = urllib.request.Request(url + path, data=data, headers=headers)
            try: response = urllib.request.urlopen(req)
            except urllib.error.HTTPError as error: response = error
            with response: return response.status, response.headers, response.read()
        try:
            code, _, body = request('/')
            self.assertEqual(code, 200); self.assertIn(b'AZUVER 2026', body); self.assertIn(b'data-entry="atlanticador"', body)
            self.assertNotIn(b'Carregar arquivo salvo', body)
            for path in ('/online', '/demo/login'):
                code, _, body = request(path)
                self.assertEqual(code, 200); self.assertIn('Começar do zero'.encode(), body); self.assertIn(b'Carregar arquivo salvo', body)
                self.assertNotIn(b'type="password"', body)
            code, fresh_headers, body = request('/api/distribution/new', b'{}')
            self.assertEqual(code, 200); self.assertEqual(json.loads(body)['url'], '/mapa')
            fresh_cookie = fresh_headers['Set-Cookie'].split(';')[0]
            code, _, body = request('/api/session', cookie=fresh_cookie)
            self.assertEqual(code, 200); self.assertTrue(json.loads(body)['demo_scenario'])
            self.assertEqual(json.loads(request('/api/control/elements', cookie=fresh_cookie)[2])['elements'], [])
            code, again_headers, _ = request('/api/distribution/new', b'{}', cookie=fresh_cookie)
            self.assertEqual(code, 200); self.assertNotEqual(again_headers['Set-Cookie'].split(';')[0], fresh_cookie)
            code, headers, _ = request('/api/distribution/legacy', b'{}')
            self.assertEqual(code, 200); cookie = headers['Set-Cookie'].split(';')[0]
            code, _, body = request('/api/session', cookie=cookie)
            self.assertEqual(code, 200); session = json.loads(body)
            self.assertTrue(session['exploration_only']); self.assertTrue(session['legacy_experiment'])
            self.assertEqual(request('/api/online/save', json.dumps(STATE).encode(), cookie=cookie)[0], 403)
            self.assertEqual(request('/api/online/load', b'invalid', origin=False)[0], 403)
            self.assertEqual(request('/api/online/save', json.dumps(STATE).encode(), cookie=cookie, csrf=session['csrf'], workspace='wrong')[0], 401)
            code, headers, data = request('/api/online/save', json.dumps(STATE).encode(), cookie=cookie, csrf=session['csrf'])
            self.assertEqual(code, 200); self.assertIn('attachment', headers['Content-Disposition'])
            code, headers, _ = request('/api/online/load', data, cookie=cookie)
            self.assertEqual(code, 200); restored_cookie = headers['Set-Cookie'].split(';')[0]
            self.assertNotEqual(restored_cookie, cookie)
            code, _, body = request('/api/online/browser', cookie=restored_cookie)
            self.assertEqual(code, 200); self.assertEqual(json.loads(body), STATE)
            self.assertEqual(request('/api/online/browser', cookie=cookie)[0], 401)
        finally:
            server.shutdown(); server.server_close(); thread.join()
