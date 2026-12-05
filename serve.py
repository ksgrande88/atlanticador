"""Authenticated Atlanticador server; Python standard library only."""
from __future__ import annotations
import argparse
import hmac
import gzip
import json
import posixpath
import re
import sqlite3
import threading
from time import perf_counter
from http.cookies import SimpleCookie
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit, parse_qs
from auth import Auth, COOKIE, SESSION_SECONDS
from profiles import party_of, allowed_sources
from profile_store import directory
from situation import Situation, SituationError
from sources import MAX_BYTES, SourceStore, SOURCE_IDS, initialize_source_config
from scenario import create_scenario, page as scenario_page, prepare_directory, scenario_name
from scenario_sources import ScenarioSources
from scenario_users import import_users
from military_initial import MAX_MILITARY_BODY
from geographic_import import MAX_ARCHIVE, shapefile_preview

ROOT = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def handle_one_request(self):
        self.request_started = perf_counter()
        return super().handle_one_request()

    def __init__(self, *args, auth, sources, secure_cookie=False, situation=None, scenario_mode=False, **kwargs):
        self.auth, self.sources, self.secure_cookie = auth, sources, secure_cookie
        self.situation = situation
        self.scenario_mode = scenario_mode
        super().__init__(*args, directory=str(ROOT / 'frontend'), **kwargs)

    def record_page(self,user,kind):
        query=parse_qs(urlsplit(self.path).query)
        try:
            limit=int(query.get('limit',['100'])[0]);offset=int(query.get('offset',['0'])[0])
        except ValueError:raise SituationError('Paginação inválida.')
        if not 1<=limit<=200 or offset<0:raise SituationError('Paginação inválida.')
        method=self.situation.effect_list if kind=='effects' else self.situation.confrontation_list
        rows=method(user,query.get('archived',['0'])[0]=='1',limit=limit+1,offset=offset,
                    status=query.get('status',[None])[0],cell=query.get('cell',[None])[0])
        return self.reply(200,{kind:rows[:limit],'next_offset':offset+limit if len(rows)>limit else None})

    def end_headers(self):
        self.send_header('Server-Timing', 'app;dur=%.3f' % ((perf_counter()-getattr(self,'request_started',perf_counter()))*1000))
        self.send_header('Cache-Control', getattr(self,'resource_cache','no-store, private'))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def log_message(self, fmt, *args):
        # Log only method/path/status: never headers, credentials or URL queries.
        print(f'{self.address_string()} {self.command} {urlsplit(self.path).path} {args[1] if len(args)>1 else ""}', flush=True)

    def send_response(self, code, message=None):
        audit=getattr(self.auth,'audit',None)
        path=posixpath.normpath(unquote(urlsplit(self.path).path))
        resource=None;event=None
        if self.command=='GET' and code==200 and path in ('/mapa','/viewer.html'):
            event,resource='mapa','/mapa'
        elif code==403:
            for prefix in ('/api/control','/api/map','/api/kmz','/api/login','/editor.html','/direx'):
                if path==prefix or path.startswith(prefix+'/') or (prefix=='/api/map' and path.startswith('/api/map-')):
                    event,resource='acesso_negado',prefix;break
        if audit and event:
            session=self.auth.session(self.headers)
            audit.record(event,code,session['user'] if session else None,resource=resource,peer=self.client_address[0])
        return super().send_response(code,message)

    def reply(self, status, payload, headers=None):
        data = json.dumps(payload, ensure_ascii=False).encode()
        map_state = urlsplit(self.path).path == '/api/map-state'
        compressible = urlsplit(self.path).path.startswith(('/api/map-baseline-index/','/api/map-baseline-features/')) or map_state or self.command=='GET' and urlsplit(self.path).path in ('/api/control/effects','/api/control/elements')
        compressed = False
        if compressible and status == 200 and len(data) >= 16384:
            encodings = {}
            for item in self.headers.get('Accept-Encoding', '').split(','):
                name, *parameters = item.strip().lower().split(';')
                quality = 1.0
                for parameter in parameters:
                    key, _, value = parameter.strip().partition('=')
                    if key == 'q':
                        try:quality = float(value)
                        except ValueError:quality = 0.0
                encodings[name] = quality
            if 0 < encodings.get('gzip', encodings.get('*', 0)) <= 1:
                data = gzip.compress(data, compresslevel=1, mtime=0)
                compressed = True
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        if compressible:self.send_header('Vary', 'Accept-Encoding')
        if compressed:self.send_header('Content-Encoding', 'gzip')
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def cookie(self, token, age):
        return f'{COOKIE}={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={age}' + ('; Secure' if self.secure_cookie else '')

    def scenario_home(self):
        data = scenario_page(scenario_name(self.situation), (ROOT / 'frontend/viewer.html').read_text(encoding='utf-8')).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(data)

    def upload_scenario_source(self, source):
        session = self.auth.session(self.headers)
        if not session:
            return self.reply(401, {'error': 'Entre para acessar.'})
        if session.get('password_change_required') or not hmac.compare_digest(
            self.headers.get('X-CSRF-Token', ''), session['csrf']
        ):
            return self.reply(403, {'error': 'Sessão inválida. Atualize a página.'})
        if self.headers.get('Content-Type') != 'application/vnd.google-earth.kmz':
            return self.reply(415, {'error': 'Selecione um arquivo KMZ.'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length <= 0:
                raise ValueError()
        except ValueError:
            return self.reply(400, {'error': 'Arquivo vazio ou inválido.'})
        if length > MAX_BYTES:
            return self.reply(413, {'error': 'O KMZ pode ter até 20 MB.'})
        try:
            with self.situation.transaction(write=False) as db:
                self.sources.require_setup(db, session['user'])
            data = self.rfile.read(length)
            if len(data) != length:
                return self.reply(400, {'error': 'Envio incompleto.'})
            return self.reply(200, self.sources.import_kmz(session['user'], source, data))
        except SituationError as error:
            return self.reply(error.status, {'error': str(error)})

    def preview_shapefile(self):
        session = self.auth.session(self.headers)
        if not session:
            return self.reply(401, {'error': 'Entre para acessar.'})
        if (session.get('password_change_required') or not hmac.compare_digest(
                self.headers.get('X-CSRF-Token', ''), session['csrf'])
                or not self.situation.status(session['user']).get('can_import')):
            return self.reply(403, {'error': 'Importação reservada às funções autorizadas.'})
        if self.headers.get('Content-Type') != 'application/zip':
            return self.reply(415, {'error': 'Envie os componentes do Shapefile em um ZIP.'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length <= 0:
                raise ValueError()
        except ValueError:
            return self.reply(400, {'error': 'Arquivo vazio ou inválido.'})
        if length > MAX_ARCHIVE:
            return self.reply(413, {'error': 'O ZIP pode ter até 24 MB.'})
        data = self.rfile.read(length)
        if len(data) != length:
            return self.reply(400, {'error': 'Envio incompleto.'})
        try:
            kmz, info = shapefile_preview(data)
        except SituationError as error:
            return self.reply(error.status, {'error': str(error)})
        self.send_response(200)
        self.send_header('Content-Type', 'application/vnd.google-earth.kmz')
        self.send_header('Content-Length', str(len(kmz)))
        self.send_header('X-Shapefile-Preview', json.dumps(info, ensure_ascii=True))
        self.end_headers()
        self.wfile.write(kmz)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        self.resource_cache = 'no-store, private'
        path = posixpath.normpath(unquote(urlsplit(self.path).path))
        if self.scenario_mode and path == '/api/scenario/info':
            return self.reply(200,{'application':'Atlanticador','version':'3.0','scenario':True,'legacy_included':False})
        if path in ('/inicio', '/inicio.html'):
            self.path = '/inicio.html'
            return super().do_GET()
        if self.scenario_mode and path in ('/', '/index.html', '/login', '/login.html'):
            return self.scenario_home()
        session = self.auth.session(self.headers)
        if path == '/api/session':
            if not session:return self.reply(401, {'error': 'Entre para acessar.'})
            rights={}
            actor = None
            if self.situation:
                with self.situation.transaction(write=False) as db:
                    actor = self.situation.actor(db, session['user'])
                    rights = self.situation.confrontation_rights(actor)
            payload = {'user': session['user'], 'csrf': session['csrf'],
                       'password_change_required': session.get('password_change_required', False),
                       'confrontation_permissions': rights}
            payload['can_import_users'] = bool(actor and actor['function'] == 'ch_direx')
            if getattr(self,'exploration_only',False):
                payload['exploration_only']=True
                payload['can_import_users']=False
            if actor and actor.get('legacy_experiment'):
                payload['legacy_experiment'] = True
                payload['experiment_expires'] = session['expires']
            if self.scenario_mode:
                payload['scenario_name'] = scenario_name(self.situation)
                payload['can_configure_scenario'] = actor['function'] == 'ch_direx' and not self.situation.closed
                payload['can_import_users'] = actor['function'] == 'ch_direx'
                payload['source_names'] = {key: value for key, value in self.sources.names().items()
                                           if key in allowed_sources(session['user'])}
            if getattr(self,'demo_scenario',False):
                payload['demo_scenario']=True
                payload['can_import_users']=True
            return self.reply(200, payload)
        if session and session.get('password_change_required') and path not in ('/', '/index.html', '/login', '/login.html', '/azul', '/vermelho', '/azul.html', '/vermelho.html', '/tutores', '/tutores.html', '/src/tutor-entry.mjs', '/src/login.mjs', '/src/login.css', '/src/party-entry.mjs', '/src/party-entry.css', '/src/access-card.css') and not path.startswith('/assets/login/'):
            if path.startswith('/api/'):
                return self.reply(403, {'error': 'TROCA DE SENHA OBRIGATÓRIA', 'password_change_required': True})
            self.send_response(303);self.send_header('Location', '/');self.end_headers();return
        if path.startswith('/api/'):
            if not session:
                return self.reply(401, {'error': 'Entre para acessar.'})
            # Parse and authorize the exact same source key used by the handler.
            for prefix in ('/api/kmz/', '/api/map-baseline/', '/api/map-baseline-index/', '/api/map-baseline-features/', '/api/icon-manifest/', '/api/icons/'):
                if path.startswith(prefix):
                    parts = path[len(prefix):].split('/')
                    expected = 2 if prefix == '/api/icons/' else 1
                    if len(parts) != expected or not all(parts) or parts[0] not in SOURCE_IDS:
                        return self.reply(404, {'error': 'Endereço de fonte inválido.'})
                    if parts[0] not in allowed_sources(session['user']):
                        return self.reply(403, {'error': 'Fonte de outro partido não autorizada.'})
            if path.startswith('/api/map-symbol/'):
                try:
                    source,token=self.situation.map_symbol(session['user'],path.rsplit('/',1)[-1])
                    payload=self.sources.icon(source,token)
                    if not payload:return self.reply(502,{'error':'Símbolo indisponível.'})
                    self.send_response(200);self.send_header('Content-Type','image/png');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                    if self.command!='HEAD':self.wfile.write(payload)
                    return
                except SituationError as error:return self.reply(error.status,{'error':str(error)})
            if path == '/api/map-state':
                if not self.situation:return self.reply(503,{'error':'Situação oficial ainda não configurada.'})
                try:return self.reply(200,self.situation.map_state(session['user']))
                except SituationError as error:return self.reply(error.status,{'error':str(error)})
            if path.startswith(('/api/map-baseline-index/','/api/map-baseline-features/')):
                if not self.situation.structured_map:return self.reply(404,{'error':'Transporte estruturado não ativado.'})
                query=parse_qs(urlsplit(self.path).query)
                identities=query.get('ids',[''])[0].split(',') if path.startswith('/api/map-baseline-features/') else None
                try:return self.reply(200,self.situation.baseline_index(path.rsplit('/',1)[-1],identities,query.get('version',[None])[0]))
                except SituationError as error:return self.reply(error.status,{'error':str(error)})
            if path.startswith('/api/map-baseline/'):
                if not self.situation.structured_map:return self.reply(404,{'error':'Transporte estruturado não ativado.'})
                snapshot=self.situation.baseline_snapshot(path.rsplit('/',1)[-1])
                if not snapshot:return self.reply(409,{'error':'Base oficial ainda indisponível.'})
                payload,version=snapshot
                self.send_response(200);self.send_header('Content-Type','application/vnd.google-earth.kmz');self.send_header('ETag','"'+version+'"');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                if self.command!='HEAD':self.wfile.write(payload)
                return
            if path.startswith('/api/control/'):
                if not self.situation:return self.reply(503,{'error':'Controle não configurado.'})
                try:
                    user=session['user']
                    view=parse_qs(urlsplit(self.path).query).get('view_party',[None])[0]
                    if view and (path in ('/api/control/status','/api/control/effects','/api/control/elements') or path.startswith('/api/control/effects/')):
                        with self.situation.transaction(write=False) as db:
                            actor=self.situation.actor(db,user)
                            if actor.get('admin_demo') is not True or view not in ('azul','vermelho'):
                                raise SituationError('Consulta de partido reservada ao administrador.',403)
                        user={**user,'party':view,'role':'chefe','structure':'EM_Cj_'+view,'section':'Teste TO','title':'Ch Seção','_effects_view_party':view}
                    if path=='/api/control/clock':
                        from exercise_clock import read_clock
                        return self.reply(200,read_clock(self.situation,user))
                    if path=='/api/control/status':return self.reply(200,self.situation.status(user))
                    if path=='/api/control/confrontations':return self.record_page(user,'confrontations')
                    if path.startswith('/api/control/confrontations/'):
                        return self.reply(200,self.situation.confrontation_detail(user,path.rsplit('/',1)[-1]))
                    if path=='/api/control/map-exports':return self.reply(200,self.situation.map_exports(user))
                    if path=='/api/control/elements':
                        if self.situation.closed:return self.reply(200,{'elements':self.situation.catalog(user)})
                        rows=[]
                        for key in allowed_sources(user):
                            with self.sources.lock:
                                if self.sources.snapshot(key):rows.extend(self.sources.preview_indexes.get(key,(None,None,[]))[2])
                        return self.reply(200,{'elements':rows})
                    if path=='/api/control/effects':return self.record_page(user,'effects')
                    if path.startswith('/api/control/effects/'):
                        return self.reply(200,self.situation.effect_detail(user,path.rsplit('/',1)[-1]))
                    if path=='/api/control/events':return self.reply(200,{'events':self.situation.events(user,parse_qs(urlsplit(self.path).query).get('element',[None])[0])})
                    if path=='/api/control/access-blocks':
                        with self.situation.transaction(write=False) as db:
                            self.situation.require_final(self.situation.actor(db,user))
                        return self.reply(200,self.auth.blocks.report())
                    if path=='/api/control/profiles':
                        with self.situation.transaction(write=False) as db:
                            self.situation.require_final(self.situation.actor(db,user))
                        return self.reply(200,{'profiles':directory(self.auth.path.with_name('situation.sqlite3'))})
                    if path=='/api/control/roles':return self.reply(200,{'roles':self.situation.roles(user)})
                    if path.startswith('/api/control/publication/'):
                        if party_of(user) not in ('direx','tutor'):return self.reply(403,{'error':'Publicação reservada à DIREx.'})
                        try:identity=int(path.rsplit('/',1)[-1])
                        except ValueError:return self.reply(404,{'error':'Publicação desconhecida.'})
                        with self.situation.transaction(write=False) as db:
                            row=db.execute('SELECT s.data,p.version FROM publications p JOIN snapshots s ON s.version=p.version WHERE p.id=?',(identity,)).fetchone()
                            if not row:return self.reply(404,{'error':'Publicação desconhecida.'})
                            payload=bytes(row['data'])
                        self.send_response(200);self.send_header('Content-Type','application/vnd.google-earth.kmz');self.send_header('Content-Disposition',f'attachment; filename="KMZ-DIREx-publicacao-{identity}.kmz"');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                        if self.command!='HEAD':self.wfile.write(payload)
                        return
                    return self.reply(404,{'error':'Serviço de controle desconhecido.'})
                except SituationError as error:return self.reply(error.status,{'error':str(error),**error.details})
            if path == '/api/sources':
                return self.reply(200, {'sources': [s for s in self.sources.status() if s['id'] in allowed_sources(session['user'])]})
            if path.startswith('/api/icon-manifest/'):
                key = path.rsplit('/',1)[-1]
                if key not in SOURCE_IDS:
                    return self.reply(404, {'error':'Fonte desconhecida.'})
                return self.reply(200, {'icons':[{'key':token,'href':href} for token,href in self.sources.icon_manifest(key).items()]})
            if path.startswith('/api/icons/'):
                parts = path.strip('/').split('/')
                if len(parts) != 4 or parts[2] not in SOURCE_IDS:
                    return self.reply(404, {'error':'Símbolo desconhecido.'})
                data = self.sources.icon(parts[2],parts[3])
                if data is None:
                    return self.reply(404, {'error':'Símbolo não consta do KMZ.'})
                if not data:
                    return self.reply(502, {'error':'Imagem indisponível na fonte.'})
                self.send_response(200)
                self.resource_cache = 'private, max-age=3600'
                self.send_header('Content-Type','image/png')
                self.send_header('Content-Length',str(len(data)))
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(data)
                return
            if path.startswith('/api/kmz/'):
                key = path.rsplit('/', 1)[-1]
                if key not in SOURCE_IDS:
                    return self.reply(404, {'error': 'Fonte desconhecida.'})
                snapshot = self.sources.snapshot(key)
                if not snapshot:
                    return self.reply(503, {'error': 'Aguardando primeira atualização válida.'})
                data, version = snapshot
                etag = '"' + version + '"'
                if self.headers.get('If-None-Match') == etag:
                    self.send_response(304)
                    self.end_headers()
                    return
                self.send_response(200)
                self.send_header('Content-Type', 'application/vnd.google-earth.kmz')
                self.send_header('Content-Length', str(len(data)))
                self.send_header('ETag', etag)
                self.end_headers()
                if self.command != 'HEAD':
                    self.wfile.write(data)
                return
            return self.reply(404, {'error': 'Serviço desconhecido.'})
        scenario_asset = self.scenario_mode and path in ('/vendor/leaflet-rotate/leaflet-rotate.js','/vendor/polygon-clipping/polygon-clipping.js','/vendor/fflate/fflate.js','/src/legacy-entry.mjs','/src/legacy-startup-map.mjs','/vendor/leaflet/leaflet.js', '/vendor/leaflet/leaflet.css', '/src/viewer.css', '/src/effects-panel.css', '/src/confrontations.css', '/src/tutorial.css', '/src/about.css', '/src/scenario-entry.css', '/src/scenario-entry.mjs', '/src/viewer-icons.mjs')
        public = path in ('/', '/index.html', '/login', '/login.html', '/azul', '/vermelho', '/azul.html', '/vermelho.html', '/tutores', '/tutores.html', '/src/tutor-entry.mjs', '/src/login.mjs', '/src/login.css', '/src/party-entry.mjs', '/src/party-entry.css', '/src/access-card.css') or path.startswith('/assets/login/')
        public = public or scenario_asset
        if not public and not session:
            if path.endswith('.html') or path in ('/mapa','/direx','/importar'):
                self.send_response(303)
                self.send_header('Location', '/')
                self.end_headers()
                return
            return self.reply(401, {'error': 'Entre para acessar.'})
        if path in ('/importar','/editor.html'):
            if not self.situation or not self.situation.status(session['user']).get('can_import'):
                return self.reply(403,{'error':'Importação reservada ao admin, Ch e SCh DIREx.'})
            if path == '/importar':
                self.send_response(303);self.send_header('Location','/mapa?importar=1');self.end_headers();return
            path='/editor.html'
        if path in ('/direx','/direx.html'):
            if session['user']['party'] != 'direx':
                self.send_response(303);self.send_header('Location','/mapa');self.end_headers();return
            path='/direx.html'
        if path in ('/login','/azul','/vermelho','/tutores'):
            path += '.html'
        if path == '/mapa':
            path = '/viewer.html'
        if path == '/viewer.html' and (self.scenario_mode or getattr(self,'workspace_identity',None)):
            from html import escape
            shell=(ROOT/'frontend/viewer.html').read_text(encoding='utf-8')
            if self.scenario_mode:
                from scenario import brand
                shell=brand(scenario_name(self.situation),shell)
            if getattr(self,'workspace_identity',None):
                identity=escape(self.workspace_identity,quote=True)
                shell=shell.replace('</head>','<meta name="atlanticador-workspace" content="'+identity+'"></head>')
            data=shell.encode('utf-8')
            self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers()
            if self.command!='HEAD':self.wfile.write(data)
            return
        candidate = (ROOT / 'frontend' / path.lstrip('/')).resolve()
        if not candidate.is_relative_to((ROOT / 'frontend').resolve()) or (candidate.is_dir() and path != '/'):
            return self.reply(404, {'error': 'Arquivo não encontrado.'})
        self.path = path
        return super().do_GET()

    def do_POST(self):
        self.resource_cache = 'no-store, private'
        path = urlsplit(self.path).path
        origin = self.headers.get('Origin', '')
        parsed = urlsplit(origin)
        if not origin or parsed.netloc != self.headers.get('Host') or parsed.scheme not in ('http', 'https'):
            return self.reply(403, {'error': 'Origem não autorizada.'})
        source = re.fullmatch(r'/api/control/scenario/source/(azul|vermelho|direx)', path)
        if self.scenario_mode and source:
            return self.upload_scenario_source(source[1])
        if path == '/api/control/scenario/shapefile/preview':
            return self.preview_shapefile()
        troops = re.fullmatch(r'/api/control/scenario/troops/(azul|vermelho|direx)', path) if self.scenario_mode else None
        if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
            return self.reply(415, {'error': 'Esperado JSON.'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            limit = MAX_MILITARY_BODY if troops else (262144 if path.startswith('/api/control/') else 4096)
            if length < 0 or length > limit:
                raise ValueError()
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError()
        except (ValueError, TypeError):
            return self.reply(400, {'error': 'Requisição inválida.'})
        if path == '/api/scenario/setup' and self.scenario_mode:
            port = self.server.server_port
            if self.server.server_address[0] != '127.0.0.1' or origin not in (
                f'http://127.0.0.1:{port}', f'http://localhost:{port}'
            ):
                return self.reply(403, {'error': 'Configure o cenário no próprio servidor.'})
            try:
                create_scenario(self.situation, data)
            except SituationError as error:
                return self.reply(error.status, {'error': str(error)})
            except sqlite3.Error:
                return self.reply(503, {'error': 'Não foi possível gravar o cenário.'})
            return self.reply(201, {'ok': True})
        if path == '/api/entry/start':
            try: token = self.auth.begin_entry(data.get('party'))
            except ValueError as error: return self.reply(400, {'error': str(error)})
            cookie = f'atlanticador_entry={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=30' + ('; Secure' if self.secure_cookie else '')
            return self.reply(200, {'seconds': 30}, {'Set-Cookie': cookie})
        if path == '/api/entry/identify':
            cookies = SimpleCookie()
            try: cookies.load(self.headers.get('Cookie',''))
            except Exception: return self.reply(400, {'error':'Ingresso inválido.'})
            token=cookies.get('atlanticador_entry')
            if not token:return self.reply(400, {'error':'Reabra as instruções de ingresso.'})
            try:self.auth.identify_entry(token.value,data.get('login',''),data.get('sequence',0))
            except ValueError as error:return self.reply(400,{'error':str(error)})
            return self.reply(200, {'ok':True})
        if path == '/api/login':
            login, password = data.get('username', ''), data.get('password', '')
            if not isinstance(login, str) or not isinstance(password, str) or len(login) > 100 or len(password) > 128:
                return self.reply(400, {'error': 'Credenciais inválidas.'})
            entry = SimpleCookie()
            try: entry.load(self.headers.get('Cookie', ''))
            except Exception: pass
            result, status = self.auth.login(login.strip().lower(), password, self.client_address[0], entry.get('atlanticador_entry').value if entry.get('atlanticador_entry') else None)
            if not result:
                if status == 423:
                    return self.reply(423, {'error':'Conta bloqueada. Solicite liberação à DIREx.', 'account_blocked':True})
                if status == 428:
                    return self.reply(428, {'error': 'O prazo de primeiro ingresso expirou. Reabra as instruções no card do seu partido.', 'entry_expired': True})
                return self.reply(status, {'error': 'Muitas tentativas. Aguarde 15 minutos.' if status == 429 else 'Login ou senha inválidos.'})
            token, session = result
            return self.reply(200, {'user': session['user'], 'csrf': session['csrf'], 'password_change_required': session.get('password_change_required', False)}, {'Set-Cookie': self.cookie(token, SESSION_SECONDS)})
        session = self.auth.session(self.headers)
        if not session:
            return self.reply(401, {'error': 'Entre para acessar.'})
        if not hmac.compare_digest(self.headers.get('X-CSRF-Token', ''), session['csrf']):
            return self.reply(403, {'error': 'Sessão inválida. Atualize a página.'})
        if path == '/api/password/change':
            try: token, changed = self.auth.change_password(self.headers, data.get('password'))
            except ValueError as error: return self.reply(400, {'error': str(error)})
            except (OSError, sqlite3.Error): return self.reply(503, {'error': 'Não foi possível salvar a nova senha. Tente novamente.'})
            return self.reply(200, {'user': changed['user'], 'csrf': changed['csrf'], 'password_change_required': False}, {'Set-Cookie': self.cookie(token, SESSION_SECONDS)})
        if session.get('password_change_required') and path != '/api/logout':
            return self.reply(403, {'error': 'TROCA DE SENHA OBRIGATÓRIA', 'password_change_required': True})
        if troops:
            try:
                return self.reply(200, self.sources.import_troops(session['user'], troops[1], data))
            except SituationError as error:
                return self.reply(error.status, {'error': str(error)})
        if self.scenario_mode and path == '/api/control/scenario/countries':
            try:
                return self.reply(200, {'names': self.sources.set_names(session['user'], data)})
            except SituationError as error:
                return self.reply(error.status, {'error': str(error)})
        if path in ('/api/control/scenario/users/preview', '/api/control/scenario/users/import'):
            try:
                return self.reply(200, import_users(self.situation, session['user'], data.get('csv'),
                                                    apply=path.endswith('/import')))
            except SituationError as error:
                return self.reply(error.status, {'error': str(error), **error.details})
        if path.startswith('/api/control/'):
            if not self.situation:return self.reply(503,{'error':'Controle não configurado.'})
            try:
                user=session['user']
                view=parse_qs(urlsplit(self.path).query).get('view_party',[None])[0]
                if view:
                    if not (path=='/api/control/effects' or re.fullmatch(r'/api/control/effects/[a-f0-9]{32}/(?:revise|decision|edit)',path)):
                        raise SituationError('Perfil de teste limitado às propostas do partido.',403)
                    with self.situation.transaction() as db:
                        actor=self.situation.actor(db,user)
                        if actor.get('admin_demo') is not True or view not in ('azul','vermelho'):
                            raise SituationError('Perfil de teste reservado ao administrador.',403)
                    user={**user,'party':view,'role':'chefe','structure':'EM_Cj_'+view,'section':'Teste TO','title':'Ch Seção','_effects_view_party':view}
                if party_of(user)!='direx' and not (party_of(user) in ('azul','vermelho') and (path=='/api/control/effects' or re.fullmatch(r'/api/control/effects/[a-f0-9]{32}/(?:revise|decision|edit)',path))):return self.reply(403,{'error':'Alterações operacionais reservadas às funções da DIREx.'})
                if path=='/api/control/clock':
                    from exercise_clock import set_clock
                    return self.reply(200,set_clock(self.situation,user,data))
                if path=='/api/control/freeze':
                    with self.sources.lock:
                        if {s['id'] for s in self.sources.status() if s.get('status')=='ok'}!=set(SOURCE_IDS):return self.reply(409,{'error':'Aguarde as três fontes sem erros de sincronização.'})
                        snapshots={key:self.sources.snapshot(key) for key in SOURCE_IDS}
                        if any(value is None for value in snapshots.values()):return self.reply(409,{'error':'Aguarde as três fontes.'})
                        if data.get('expected_versions')!={k:v[1] for k,v in snapshots.items()}:return self.reply(409,{'error':'As fontes mudaram. Confira as versoes antes do fechamento.'})
                        import hashlib
                        result=self.situation.freeze(user,{k:v[0] for k,v in snapshots.items()},{k:hashlib.sha256(v[0]).hexdigest() for k,v in snapshots.items()})
                    return self.reply(200,result)
                if path=='/api/control/access-blocks/release':
                    with self.situation.transaction() as db:
                        self.situation.require_final(self.situation.actor(db,user))
                    login=data.get('login')
                    if not isinstance(login,str) or len(login)>100:return self.reply(400,{'error':'Login inválido.'})
                    try:self.auth.release_account(login,user['login'])
                    except ValueError as error:return self.reply(400,{'error':str(error)})
                    return self.reply(200,{'ok':True})
                if path=='/api/control/map-exports/materialize':return self.reply(200,self.situation.map_exports(user,True))
                if path=='/api/control/triggers':return self.reply(200,{'id':self.situation.add_trigger(user,data.get('name'))})
                if path=='/api/control/roles':return self.reply(200,{'roles':self.situation.roles(user,data)})
                if path=='/api/control/effects':return self.reply(200,self.situation.effect_create(user))
                if path=='/api/control/confrontations':return self.reply(200,self.situation.confrontation_create(user))
                confrontation_parts=path.strip('/').split('/')
                if len(confrontation_parts)==5 and confrontation_parts[:3]==['api','control','confrontations']:
                    method={'revise':self.situation.confrontation_update,'response':self.situation.confrontation_response,'decision':self.situation.confrontation_decide,
                            'clone':self.situation.confrontation_clone,'refresh':self.situation.confrontation_refresh}.get(confrontation_parts[4])
                    if method:return self.reply(200,method(user,confrontation_parts[3],data))
                effect_parts=path.strip('/').split('/')
                if len(effect_parts)==5 and effect_parts[:3]==['api','control','effects']:
                    if effect_parts[4]=='edit':return self.reply(200,self.situation.effect_edit(user,effect_parts[3],data))
                    if effect_parts[4]=='revise':return self.reply(200,self.situation.effect_update(user,effect_parts[3],data))
                    if effect_parts[4]=='decision':
                        if data.get('action')=='enviar' and party_of(user)=='direx' and not self.situation.closed:
                            import hashlib
                            with self.sources.lock:
                                if not self.situation.closed:
                                    snapshots={key:self.sources.snapshot(key) for key in SOURCE_IDS}
                                    if any(value is None for value in snapshots.values()):return self.reply(409,{'error':'Aguarde a leitura dos três KMZ antes do primeiro envio.'})
                                    baseline={key:value[0] for key,value in snapshots.items()}
                                    self.situation.freeze(user,baseline,{key:hashlib.sha256(value).hexdigest() for key,value in baseline.items()},initial_effect={'id':effect_parts[3],'revision':data.get('expected_revision')})
                        return self.reply(200,self.situation.effect_decide(user,effect_parts[3],data))
                if path.startswith('/api/control/events'):return self.reply(410,{'error':'Fluxo antigo substituído. Use o controle de efeitos.'})
                return self.reply(404,{'error':'Serviço de controle desconhecido.'})
            except SituationError as error:return self.reply(error.status,{'error':str(error),**error.details})
            except (ValueError,TypeError,KeyError):return self.reply(400,{'error':'Dados de controle inválidos.'})
        if path == '/api/logout':
            self.auth.logout(self.headers,self.client_address[0])
            return self.reply(200, {'ok': True}, {'Set-Cookie': self.cookie('', 0)})
        return self.reply(404, {'error': 'Serviço desconhecido.'})


def main():
    parser = argparse.ArgumentParser(description='ATLANTICADOR')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8787)
    parser.add_argument('--data-dir', type=Path)
    parser.add_argument('--scenario', action='store_true', help='Instância independente para um exercício')
    parser.add_argument('--distribution', action='store_true', help='Abertura 3.0: exercício novo e experimentos AZUVER isolados')
    parser.add_argument('--explore', action='store_true', help='AZUVER de exploração: acesso direto, sem login ou cadastro, cópia por visitante')
    parser.add_argument('--legacy-dir', type=Path, help='Cópia higienizada do legado; nunca a pasta de dados operacionais')
    parser.add_argument('--legacy-limit', type=int, default=8, help='Máximo de experimentos simultâneos por servidor')
    parser.add_argument('--secure-cookie', action='store_true', help='Ativar quando servido por HTTPS')
    parser.add_argument('--sync-interval', type=int, default=60)
    parser.add_argument('--no-sync', action='store_true', help='Somente usar o cache validado')
    parser.add_argument('--allow-party-preview', action='store_true', help='Teste local: consulta segregada dos partidos antes do fechamento')
    parser.add_argument('--structured-map', action='store_true', help='Laboratório: estado por JSON e KMZ sob demanda')
    args = parser.parse_args()
    if args.explore:args.distribution=True
    if args.legacy_limit<1:parser.error('O limite de experimentos deve ser pelo menos 1.')
    if args.distribution:
        args.scenario = True
    args.data_dir = args.data_dir or ROOT / ('distribution-data/scenario' if args.distribution else 'scenario-data' if args.scenario else 'data')
    if args.structured_map and args.host not in ('127.0.0.1','localhost','::1'):
        parser.error('Transporte estruturado experimental restrito a loopback.')
    if args.allow_party_preview and args.host not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('A prévia de partidos só pode ser servida em loopback.')
    if args.scenario:
        try:
            prepare_directory(args.data_dir)
        except ValueError as error:
            parser.error(str(error))
    else:
        args.data_dir.mkdir(parents=True, exist_ok=True)
        initialize_source_config(args.data_dir, ROOT / 'config/sources.example.json')
    auth_type,situation_type=Auth,Situation
    if args.scenario:
        from scenario_auth import ScenarioAuth,ScenarioSituation
        auth_type,situation_type=ScenarioAuth,ScenarioSituation
    auth = auth_type(args.data_dir / 'accounts.json')
    situation = situation_type(args.data_dir, ROOT / 'frontend/assets/status', auth.accounts, structured_map=args.structured_map)
    if args.scenario and not args.explore and not scenario_name(situation) and (
        args.host not in ('127.0.0.1', 'localhost') or args.secure_cookie
    ):
        parser.error('Crie o cenário no próprio servidor em http://127.0.0.1 antes de habilitar o acesso pela rede.')
    sources = ScenarioSources(situation) if args.scenario else SourceStore(args.data_dir, args.sync_interval)
    auth.party_enabled = lambda: args.allow_party_preview or situation.closed
    sources.official = situation
    if not args.no_sync and not args.scenario:
        sources.start()
    experiments = None
    experiment_directory = None
    handler_type = Handler
    if args.distribution:
        import tempfile
        from distribution import Experiments, handler_class
        seed = args.legacy_dir or ROOT / 'distribution/legacy'
        if not seed.is_dir():
            parser.error('O pacote higienizado do legado não foi encontrado. Prepare-o antes de iniciar a distribuição.')
        experiment_directory = tempfile.TemporaryDirectory(prefix='atlanticador-experiments-')
        try:
            experiments = Experiments(experiment_directory.name, seed, ROOT / 'frontend/assets/status',limit=args.legacy_limit, warm_legacy=args.explore)
        except (ValueError, OSError) as error:
            parser.error(str(error))
        handler_type = handler_class(Handler, experiments,explore_only=args.explore)
    def scheduled_effects():
        while not sources.stop.wait(1):
            try:
                auth.expire_entries()
                situation.effects_due()
                if experiments: experiments.expire()
            except Exception as error: print('Agendamento: não foi possível verificar efeitos ('+type(error).__name__+').',flush=True)
    threading.Thread(target=scheduled_effects,daemon=True).start()
    handler = partial(handler_type, auth=auth, sources=sources, situation=situation,
                      secure_cookie=args.secure_cookie, scenario_mode=args.scenario)
    with ThreadingHTTPServer((args.host, args.port), handler) as server:
        print(f'ATLANTICADOR: http://{args.host}:{args.port}', flush=True)
        print('Login obrigatório. Ctrl+C para encerrar.', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            sources.stop.set()
            if experiments: experiments.close()
            if experiment_directory: experiment_directory.cleanup()


if __name__ == '__main__':
    main()
