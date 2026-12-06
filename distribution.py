"""One package, a persistent exercise and isolated, expiring AZUVER experiments."""
from contextlib import contextmanager
from contextvars import ContextVar
from http.cookies import SimpleCookie
from pathlib import Path
import json
import secrets
import shutil
import threading
import time

from auth import Auth, SESSION_SECONDS
from situation import Situation, SituationError
from sources import SourceStore

ENV_COOKIE = 'atlanticador_environment'
LEGACY_ACTOR = ContextVar('legacy_actor', default=None)


class ExperimentAuth(Auth):
    def __init__(self, directory, identity, expires):
        super().__init__(directory / 'accounts.json')
        self.account = {'login': 'visitante_' + identity[:16], 'name': 'Visitante',
                        'rank': '', 'party': 'direx', 'role': 'comandante', 'admin_demo': True}
        self.current = {'user': self.public(self.account), 'csrf': secrets.token_urlsafe(32),
                        'expires': expires, 'password_change_required': False}

    def accounts(self):
        return {self.account['login']: self.account} if hasattr(self, 'account') else {}

    def session(self, headers):
        return self.current if self.current['expires'] > time.time() else None


class ExperimentSituation(Situation):
    """Extra powers exist only in the temporary experiment, never in the real exercise."""
    def actor(self, db, user):
        actor = super().actor(db, user)
        acting = LEGACY_ACTOR.get()
        return {**actor, 'function': acting[0] if acting else 'ch_direx',
                'role': 'chefe' if acting else 'comandante',
                'cell': acting[1] if acting else 'Experimento',
                'admin_demo': True, 'can_divine': True, 'legacy_experiment': True}

    @contextmanager
    def author(self, identity=None):
        cell = 'Experimento'
        if identity:
            with self.transaction(write=False) as db:
                row = db.execute('SELECT body FROM effect_records WHERE id=?', (identity,)).fetchone()
                if row: cell = json.loads(row[0]).get('cell') or cell
        token = LEGACY_ACTOR.set(('chefe_celula', cell))
        try: yield
        finally: LEGACY_ACTOR.reset(token)

    def effect_create(self, user):
        with self.author(): return super().effect_create(user)

    def effect_update(self, user, identity, body):
        with self.author(identity): return super().effect_update(user, identity, body)

    def effect_edit(self, user, identity, body):
        with self.author(identity): return super().effect_edit(user, identity, body)

    def effect_decide(self, user, identity, body):
        if body.get('action') == 'aprovar':
            with self.transaction(write=False) as db:
                row = db.execute('SELECT body FROM effect_records WHERE id=?', (identity,)).fetchone()
                effect = json.loads(row[0]) if row else {}
            if not effect.get('proposal'):
                body = {**body, 'action': 'efetivar_admin', 'reason': body.get('reason') or 'Aprovação livre no experimento legado.'}
        if body.get('action') in ('enviar', 'cancelar'):
            with self.author(identity): return super().effect_decide(user, identity, body)
        return super().effect_decide(user, identity, body)

    def proposal_visible(self, actor, effect):
        return True

    def proposal_intake(self, db, actor, effect, body):
        if body.get('action')=='acolher' and effect['status'] in ('rascunho','aprovacao_partido'):
            if body.get('expected_revision')!=effect['revision']:
                raise SituationError('A proposta mudou. Atualize antes de decidir.',409)
            effect=self.effect_validate(db,effect)
            effect['status']='enviada_direx'
        return super().proposal_intake(db,actor,effect,body)

    def confrontation_decide(self, user, identity, body):
        if body.get('action')=='aprovar':
            body={**body,'action':'efetivar_admin','reason':body.get('reason') or 'Aprovação livre no experimento legado.'}
        return super().confrontation_decide(user,identity,body)


class Experiments:
    def __init__(self, directory, seed, assets, *, lifetime=SESSION_SECONDS, limit=8, warm_legacy=False):
        self.directory = Path(directory).resolve()
        self.directory.mkdir(parents=True, exist_ok=True)
        self.seed = Path(seed).resolve() if seed else None
        self.assets = assets
        self.lifetime, self.limit = lifetime, limit
        self.lock = threading.RLock()
        self.items = {}
        self.pending = set()
        self.closing = False
        self.condition = threading.Condition(self.lock)
        self.prepared_database = None
        self.warm_legacy = warm_legacy and bool(self.seed)
        self.spare = self.directory / 'legacy-spare'
        self.refill = None
        if self.seed:
            from legacy_export import validate_seed
            if not (self.seed / 'situation.sqlite3').is_file():
                self.prepared_database = self.directory / 'legacy-template.sqlite3'
            validate_seed(self.seed, unpacked_database=self.prepared_database)
        if self.warm_legacy:
            self._prepare_spare()

    def _copy_legacy(self, folder):
        # Bundled icons are already validated. Their copies stay fresh for the session.
        shutil.copytree(self.seed, folder, copy_function=shutil.copy,
                        ignore=shutil.ignore_patterns('situation.sqlite3.xz',
                                                      'situation.sqlite3.gz'))
        if self.prepared_database is not None:
            shutil.copyfile(self.prepared_database, folder / 'situation.sqlite3')

    def _prepare_spare(self):
        staging = self.directory / 'legacy-spare-staging'
        try:
            self._copy_legacy(staging)
            with self.lock:
                if not self.closing:
                    staging.rename(self.spare)
        except OSError:
            # A session can still try the normal copy if prewarming fails.
            pass
        finally:
            if staging.is_dir():
                shutil.rmtree(staging, ignore_errors=True)
            with self.lock:
                self.refill = None

    def _take_spare(self, folder):
        if not self.warm_legacy:
            return False
        with self.lock:
            if not self.spare.is_dir():
                return False
            self.spare.rename(folder)
            # Replenish after the browser's initial downloads to avoid competing for disk.
            self.refill = threading.Timer(30, self._prepare_spare)
            self.refill.daemon = True
            self.refill.start()
            return True

    def start(self, previous=None, *, empty=False):
        self.expire()
        with self.lock:
            if self.closing: raise SituationError('O servidor está encerrando.',503)
            if previous in self.items and bool(self.items[previous].get('demo'))==empty: return previous
            if not self.seed and not empty: raise SituationError('O pacote do legado ainda não foi preparado.',503)
            if len(self.items)+len(self.pending)>=self.limit: raise SituationError('Todos os espaços de experimentação estão ocupados. Tente novamente mais tarde.',503)
            identity=secrets.token_urlsafe(32)
            self.pending.add(identity)
        folder=self.directory/identity
        try:
            if empty:
                folder.mkdir(mode=0o700)
            elif not self._take_spare(folder):
                self._copy_legacy(folder)
            expires=time.time()+self.lifetime
            auth=ExperimentAuth(folder,identity,expires)
            situation=ExperimentSituation(folder,self.assets,auth.accounts,structured_map=True)
            with situation.transaction() as db:
                db.execute('CREATE TABLE IF NOT EXISTS profile_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
                db.execute('CREATE TABLE IF NOT EXISTS user_accounts(login TEXT PRIMARY KEY,body TEXT NOT NULL,assignments TEXT NOT NULL)')
                db.execute("UPDATE roles SET function='ch_direx',cell='Experimento' WHERE login=?",(auth.account['login'],))
            if empty:
                from scenario_sources import ScenarioSources
                with situation.transaction() as db:
                    db.execute('INSERT INTO meta(key,value) VALUES(?,?)',('scenario_name','Novo exercício'))
                    db.execute('INSERT INTO meta(key,value) VALUES(?,?)',('scenario_owner',auth.account['login']))
                sources=ScenarioSources(situation)
            else:sources=SourceStore(folder)
            sources.official=situation
            with self.lock:
                if self.closing: raise SituationError('O servidor está encerrando.',503)
                self.items[identity]={'directory':folder,'expires':expires,'auth':auth,'situation':situation,'sources':sources,'lock':threading.RLock(),'demo':empty,'onboarded':False}
            return identity
        except BaseException:
            if folder.exists():shutil.rmtree(folder)
            raise
        finally:
            with self.condition:
                self.pending.discard(identity);self.condition.notify_all()

    def discard(self, identity):
        with self.lock:
            item = self.items.pop(identity, None)
        if not item: return
        with item['lock']:
            item['closed'] = True
            item['sources'].stop.set()
            shutil.rmtree(item['directory'])

    def expire(self):
        with self.lock:
            expired = [identity for identity,item in self.items.items() if item['expires'] <= time.time()]
        for identity in expired: self.discard(identity)

    def close(self):
        with self.condition:
            self.closing=True
            while self.pending:self.condition.wait()
            identities=list(self.items)
            refill = self.refill
            if refill is not None:
                refill.cancel()
        if refill is not None:
            refill.join()
        for identity in identities:self.discard(identity)


def handler_class(base, experiments, *, explore_only=False):
    class DistributionHandler(base):
        exploration_only=explore_only
        def environment_cookie(self, value, age=SESSION_SECONDS):
            return f'{ENV_COOKIE}={value}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}' + ('; Secure' if self.secure_cookie else '')

        def environment(self):
            cookies = SimpleCookie()
            try:
                cookies.load(self.headers.get('Cookie', ''))
                return cookies[ENV_COOKIE].value if ENV_COOKIE in cookies else 'scenario'
            except Exception: return 'scenario'

        def dispatch(self, post=False):
            from urllib.parse import urlsplit
            path = urlsplit(self.path).path
            env = self.environment()
            if not post and explore_only and path=='/explorar':
                import re
                shell=(Path(__file__).resolve().parent/'frontend/viewer.html').read_text(encoding='utf-8')
                shell=re.sub(r'<script\b[^>]*type="module"[^>]*>.*?</script>','',shell,flags=re.S)
                shell=shell.replace('href="./','href="/').replace('src="./','src="/')
                shell=shell.replace('</body>','<script type="module" src="/src/legacy-entry.mjs"></script></body>')
                payload=shell.encode('utf-8')
                self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(payload)));self.end_headers();self.wfile.write(payload);return
            if not post and explore_only and path in ('/vendor/leaflet-rotate/leaflet-rotate.js','/vendor/polygon-clipping/polygon-clipping.js','/vendor/fflate/fflate.js','/src/legacy-entry.mjs','/src/legacy-startup-map.mjs','/src/viewer.css','/src/effects-panel.css','/src/confrontations.css','/src/tutorial.css','/src/about.css','/src/viewer-icons.mjs','/vendor/leaflet/leaflet.js','/vendor/leaflet/leaflet.css'):
                self.scenario_mode=True
                return super().do_GET()
            public_asset=path in ('/src/login.css','/src/access-card.css') or path.startswith('/assets/login/')
            if not post and public_asset:return super().do_GET()
            if not post and path=='/api/distribution/info':
                return self.reply(200,{'application':'Atlanticador','version':'3.0','distribution':True,'exploration_only':explore_only})
            if explore_only:
                if not post and path in ('/online','/demo/login','/login','/login.html'):
                    payload=(Path(__file__).resolve().parent/'frontend/online.html').read_bytes()
                    self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                    if self.command!='HEAD':self.wfile.write(payload)
                    return
                if post and (path=='/api/scenario/setup' or path.startswith('/api/control/scenario/users/') and not env.startswith('demo.')):
                    return self.reply(403,{'error':'Cadastro desativado no modo de exploração.'})
                if not post and (path in ('/','/index.html','/inicio','/inicio.html','/login','/login.html') or path=='/mapa' and not env.startswith(('legacy.','demo.'))):
                    if path=='/mapa':
                        self.send_response(303);self.send_header('Location','/');self.end_headers();return
                    # Establish a first-party document before setting the Strict
                    # cookie. A redirect chain from an external link can omit it.
                    payload=(Path(__file__).resolve().parent/'frontend/inicio.html').read_bytes()
                    self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                    if self.command!='HEAD':self.wfile.write(payload)
                    return
            if not post and path in ('/', '/index.html', '/inicio', '/inicio.html'):
                self.path = '/inicio.html'
                return super().do_GET()
            if post and explore_only and path == '/api/online/load':
                import tempfile
                from online_save import MAX_UPLOAD, load_save
                scheme = 'https' if self.secure_cookie else 'http'
                if self.headers.get('Origin') != scheme + '://' + self.headers.get('Host', ''):
                    return self.reply(403, {'error': 'Origem inválida.'})
                try:
                    length = int(self.headers.get('Content-Length', '0'))
                    if not 0 < length <= MAX_UPLOAD:
                        return self.reply(413, {'error': 'Use um arquivo salvo de até 128 MB.'})
                    with tempfile.TemporaryFile() as uploaded:
                        remaining = length
                        while remaining:
                            chunk = self.rfile.read(min(1024 * 1024, remaining))
                            if not chunk: raise ValueError('Upload incompleto.')
                            uploaded.write(chunk); remaining -= len(chunk)
                        uploaded.seek(0)
                        identity = load_save(experiments, uploaded)
                    item = experiments.items[identity]
                    prefix = 'demo.' if item['demo'] else 'legacy.'
                    if env.startswith(('legacy.', 'demo.')):
                        experiments.discard(env.partition('.')[2])
                    return self.reply(200, {'url': '/mapa'}, {'Set-Cookie': self.environment_cookie(prefix + identity)})
                except SituationError as error: return self.reply(error.status, {'error': str(error)})
                except (ValueError, OSError): return self.reply(400, {'error': 'Não foi possível receber o arquivo salvo.'})
            if post and path in ('/api/distribution/new', '/api/distribution/legacy'):
                scheme = 'https' if self.secure_cookie else 'http'
                if self.headers.get('Origin') != scheme + '://' + self.headers.get('Host', ''):
                    return self.reply(403, {'error': 'Origem inválida.'})
                try: length=int(self.headers.get('Content-Length','0'))
                except ValueError: return self.reply(400,{'error':'Requisição inválida.'})
                if not 0<=length<=1024:
                    return self.reply(413, {'error': 'Requisição grande demais.'})
                self.rfile.read(length)
                if path.endswith('/new'):
                    if explore_only:
                        try:identity=experiments.start(empty=True)
                        except SituationError as error:return self.reply(error.status,{'error':str(error)})
                        item=experiments.items[identity]
                        item['onboarded']=True
                        if env.startswith(('legacy.','demo.')):experiments.discard(env.partition('.')[2])
                        return self.reply(200,{'url':'/mapa'},{'Set-Cookie':self.environment_cookie('demo.'+identity)})
                    previous = env.partition('.')[2] if env.startswith(('legacy.', 'scenario.')) else ''
                    return self.reply(200, {'url': '/login'}, {'Set-Cookie': self.environment_cookie('scenario.'+previous if previous else 'scenario')})
                previous = env.partition('.')[2] if env.startswith(('legacy.', 'scenario.')) else None
                try: identity = experiments.start(previous)
                except SituationError as error: return self.reply(error.status, {'error': str(error)})
                except OSError: return self.reply(503,{'error':'Não foi possível preparar o experimento neste servidor.'})
                return self.reply(200, {'url': '/mapa', 'workspace': 'visitante_' + identity[:16]}, {'Set-Cookie': self.environment_cookie('legacy.' + identity)})
            if env.startswith('legacy.') or explore_only and env.startswith('demo.'):
                identity = env.partition('.')[2]
                with experiments.lock:
                    item = experiments.items.get(identity)
                if item: item['lock'].acquire()
                if not item or item.get('closed') or item['expires'] <= time.time():
                    if item: item['lock'].release()
                    if not post and path in ('/mapa', '/login', '/viewer.html','/demo/login'):
                        self.send_response(303); self.send_header('Location', '/' if explore_only else '/inicio'); self.end_headers(); return
                    return self.reply(401, {'error': 'Experimento encerrado. Abra o legado novamente.', 'experiment_expired': True})
                try:
                    self.auth, self.situation, self.sources = item['auth'], item['situation'], item['sources']
                    self.demo_scenario=bool(item.get('demo'))
                    self.scenario_mode = self.demo_scenario
                    self.workspace_identity=self.auth.current['user']['login']
                    if self.demo_scenario:
                        if not post and path=='/demo/login':
                            from scenario import page
                            shell=(Path(__file__).resolve().parent/'frontend/viewer.html').read_text(encoding='utf-8')
                            payload=page(None,shell,demo=True).encode('utf-8')
                            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                            if self.command!='HEAD':self.wfile.write(payload)
                            return
                        if post and path=='/api/demo/setup':
                            scheme='https' if self.secure_cookie else 'http'
                            if self.headers.get('Origin')!=scheme+'://'+self.headers.get('Host',''):return self.reply(403,{'error':'Origem inválida.'})
                            try:
                                length=int(self.headers.get('Content-Length','0'))
                                if not 0<length<=2048:raise ValueError()
                                body=json.loads(self.rfile.read(length))
                                import re
                                login=body.get('username','');name=body.get('name','Novo exercício');password=body.get('password','')
                                if not isinstance(login,str) or not re.fullmatch(r'[a-z0-9][a-z0-9_.-]{2,39}',login.lower()) or not isinstance(name,str) or not 1<=len(name.strip())<=100 or not isinstance(password,str) or not 12<=len(password)<=128:raise ValueError()
                            except (ValueError,TypeError,AttributeError):return self.reply(400,{'error':'Confira nome, login e senha de pelo menos 12 caracteres.'})
                            # Mock onboarding only: never store or authenticate this password.
                            self.auth.account['name']='Administrador mestre · '+login
                            self.auth.current['user']=self.auth.public(self.auth.account)
                            with self.situation.transaction() as db:db.execute("UPDATE meta SET value=? WHERE key='scenario_name'",(name.strip(),))
                            item['onboarded']=True
                            return self.reply(200,{'ok':True})
                        if not item['onboarded'] and path.startswith('/api/') and path!='/api/logout':return self.reply(401,{'error':'Conclua o cadastro simulado.'})
                    binding=self.headers.get('X-Atlanticador-Workspace')
                    if binding and binding!=self.workspace_identity:
                        return self.reply(401,{'error':'O ambiente desta aba mudou. Volte à abertura para continuar.','workspace_changed':True})
                    if not post and path in ('/login','/login.html','/azul','/azul.html','/vermelho','/vermelho.html','/tutores','/tutores.html'):
                        self.send_response(303);self.send_header('Location','/mapa');self.end_headers();return
                    if post and path in ('/api/login', '/api/password/change', '/api/scenario/setup'):
                        return self.reply(403, {'error': 'O experimento legado não usa login nem senha.'})
                    if post and path == '/api/logout':
                        session = self.auth.session(self.headers)
                        if not session: return self.reply(401,{'error':'Experimento expirado.'})
                        scheme = 'https' if self.secure_cookie else 'http'
                        import hmac
                        if self.headers.get('Origin') != scheme + '://' + self.headers.get('Host', '') or not hmac.compare_digest(self.headers.get('X-CSRF-Token',''), session['csrf']):
                            return self.reply(403, {'error': 'Sessão inválida.'})
                        # RLock permits removing this context while its last request is active.
                        experiments.discard(identity)
                        return self.reply(200, {'ok': True}, {'Set-Cookie': self.environment_cookie('scenario')})
                    if post or (path.startswith('/api/') and not path.startswith('/api/icons/')):
                        self.situation.effects_due()
                    if explore_only and path == '/api/online/browser' and not post:
                        return self.reply(200, item.get('browser'))
                    if explore_only and path == '/api/online/save' and post:
                        import hmac
                        import tempfile
                        from online_save import MAX_BROWSER, export_save
                        scheme = 'https' if self.secure_cookie else 'http'
                        if self.headers.get('Origin') != scheme + '://' + self.headers.get('Host', '') or not hmac.compare_digest(self.headers.get('X-CSRF-Token', ''), self.auth.current['csrf']):
                            return self.reply(403, {'error': 'Sessão inválida. Atualize a página.'})
                        try:
                            length = int(self.headers.get('Content-Length', '0'))
                            if not 0 < length <= MAX_BROWSER: return self.reply(413, {'error': 'Os desenhos excedem o limite do arquivo salvo.'})
                            state = json.loads(self.rfile.read(length))
                            with tempfile.TemporaryFile() as output:
                                export_save(item, state, output)
                                size = output.tell(); output.seek(0)
                                self.send_response(200)
                                self.send_header('Content-Type', 'application/zip')
                                self.send_header('Content-Length', str(size))
                                self.send_header('Content-Disposition', 'attachment; filename="Atlanticador-' + time.strftime('%Y%m%d-%H%M%S', time.gmtime()) + '.atlanticador.zip"')
                                self.send_header('Cache-Control', 'no-store')
                                self.end_headers()
                                shutil.copyfileobj(output, self.wfile, 1024 * 1024)
                            return
                        except (ValueError, TypeError): return self.reply(400, {'error': 'Não foi possível salvar o cenário. Confira o estado dos desenhos.'})
                    return super().do_POST() if post else super().do_GET()
                finally: item['lock'].release()
            session=self.auth.session(self.headers)
            if session:self.workspace_identity=session['user']['login']
            binding=self.headers.get('X-Atlanticador-Workspace')
            if binding and (not session or binding!=session['user']['login']):
                return self.reply(401,{'error':'O ambiente desta aba mudou. Volte à abertura para continuar.','workspace_changed':True})
            return super().do_POST() if post else super().do_GET()

        def do_GET(self): return self.dispatch()
        def do_POST(self): return self.dispatch(True)
    return DistributionHandler
