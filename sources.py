"""Poll configured KMZ files, retaining validated, immutable snapshots on failure."""
import hashlib
import io
import json
import os
import re
import threading
import time
import urllib.request
import urllib.parse
import struct
import zipfile
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

SOURCE_IDS = ('azul', 'vermelho', 'direx')


def initialize_source_config(directory, template_path):
    """Create stock config or add DIREx to the previous unmodified stock IDs.

    Preserve source names, other settings and customized source lists; retain a
    private backup before migrating an existing configuration.
    """
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    template_path = Path(template_path)
    if not template_path.exists():
        return False
    config_path = directory / 'sources.json'
    defaults = json.loads(template_path.read_text(encoding='utf-8'))
    if not config_path.exists():
        config_path.write_text(json.dumps(defaults, ensure_ascii=False, indent=2), encoding='utf-8')
        return True
    config = json.loads(config_path.read_text(encoding='utf-8'))
    current = {item['id']: item for item in config['sources']}
    stock = {item['id']: item for item in defaults['sources']}
    if 'direx' in current or 'direx' not in stock:
        return False
    if not all(key in current and current[key].get('drive_id') == stock.get(key, {}).get('drive_id') and current[key].get('drive_id') for key in ('azul', 'vermelho')):
        return False
    backup = directory / 'sources.before-direx.json'
    if not backup.exists():
        backup.write_bytes(config_path.read_bytes())
    config['sources'].append(stock['direx'])
    temporary = directory / 'sources.json.tmp'
    temporary.write_text(json.dumps(config, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(config_path)
    return True


MAX_BYTES = 20 * 1024 * 1024
MAX_UNPACKED = 20 * 1024 * 1024


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def validate_kmz(data):
    if len(data) > MAX_BYTES:
        raise ValueError('KMZ excede 20 MB')
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        if len(entries) > 5000 or sum(e.file_size for e in entries) > MAX_UNPACKED:
            raise ValueError('KMZ descompactado excede os limites')
        names = [e.filename for e in entries if e.filename.lower().endswith('.kml')]
        name = next((n for n in names if n.lower().split('/')[-1] == 'doc.kml'), names[0] if names else None)
        if not name:
            raise ValueError('KMZ sem KML')
        text = archive.read(name)
        if b'<!DOCTYPE' in text.upper() or b'<!ENTITY' in text.upper():
            raise ValueError('Declarações XML externas não são permitidas')
        # Google Earth exports can contain ex:extension without declaring ex.
        # Bind only that known metadata prefix in memory; never modify the source KMZ.
        if re.search(br'</?ex:', text) and not re.search(br'xmlns:ex\s*=', text):
            text = re.sub(br'<kml(?=[\s>])', b'<kml xmlns:ex="urn:atlanticador:earth-extension"', text, count=1)
        doc = ET.fromstring(text)
        if doc.tag.split('}')[-1] != 'kml':
            raise ValueError('KML inválido')
        placemarks = sum(1 for e in doc.iter() if e.tag.split('}')[-1] == 'Placemark')
        if not placemarks or placemarks > 20000:
            raise ValueError('KMZ sem feições ou acima do limite')
        return placemarks


class SourceStore:
    def __init__(self, directory, interval=60):
        self.directory = Path(directory)
        self.cache = self.directory / 'kmz-cache'
        self.cache.mkdir(parents=True, exist_ok=True)
        self.config_path = self.directory / 'sources.json'
        self.interval = max(30, interval)
        self.lock = threading.RLock()
        self.stop = threading.Event()
        self.states = {}
        self.official = None
        self.preview_indexes = {}
        self.worker = None
        self.icon_indexes = {}
        self.icon_locks = {}
        self.icon_failures = {}
        self.icon_download_slots = threading.Semaphore(6)
        self.icon_cache = self.directory / "icon-cache"
        self.icon_cache.mkdir(parents=True, exist_ok=True)

    def configured(self):
        if not self.config_path.exists():
            return []
        return json.loads(self.config_path.read_text(encoding='utf-8'))['sources']

    def status(self):
        if self.official and self.official.closed:
            return self.official.sources_status()
        result = []
        with self.lock:
            for source in self.configured():
                key = source['id']
                state = self.states.get(key)
                if state is None:
                    path = self.cache / f'{key}.json'
                    state = json.loads(path.read_text()) if path.exists() else {'id': key, 'status': 'waiting'}
                    self.states[key] = state
                result.append({**state, 'name': source['name'], 'interval': self.interval})
        return result

    def snapshot(self, key):
        if self.official and self.official.closed:
            return self.official.snapshot(key)
        with self.lock:
            state = next((x for x in self.status() if x['id'] == key), None)
            if not state or not state.get('version'):
                return None
            path = self.cache / f"{key}-{state['version']}.kmz"
            if not path.exists():return None
            if not self.official:return path.read_bytes(),state['version']
            cached=self.preview_indexes.get(key)
            if not cached or cached[0]!=state['version']:
                from official_kmz import index_baseline
                indexed,rows=index_baseline(path.read_bytes(),key)
                fields=('id','source','name','path','kind','anchor','revision','damage','condition')
                cached=(state['version'],indexed,[{k:r[k] for k in fields} for r in rows]);self.preview_indexes[key]=cached
            return cached[1],cached[0]

    def icon_manifest(self, key):
        """Return only supported image references present in this authorized KMZ snapshot."""
        state = next((s for s in self.status() if s['id'] == key), None)
        if not state or not state.get('version'):
            return {}
        version = state.get('baseline_version',state['version'])
        with self.lock:
            cached = self.icon_indexes.get(key)
            if cached and cached[0] == version:
                return cached[1]
        snapshot = self.official.baseline_snapshot(key) if state.get('transport')=='structured-v2' else self.snapshot(key)
        if not snapshot:
            return {}
        with zipfile.ZipFile(io.BytesIO(snapshot[0])) as archive:
            names = [n for n in archive.namelist() if n.lower().endswith('.kml')]
            name = next((n for n in names if n.lower().split('/')[-1] == 'doc.kml'), names[0])
            text = archive.read(name)
        if re.search(br'</?ex:', text) and not re.search(br'xmlns:ex\s*=', text):
            text = re.sub(br'<kml(?=[\s>])', b'<kml xmlns:ex="urn:atlanticador:earth-extension"', text, count=1)
        doc = ET.fromstring(text)
        index = {}
        for node in doc.iter():
            if node.tag.split('}')[-1] != 'Icon':
                continue
            href = next((c.text.strip() for c in node if c.tag.split('}')[-1] == 'href' and c.text), '')
            if self.icon_url(href):
                index[hashlib.sha256(href.encode()).hexdigest()] = href
        with self.lock:
            self.icon_indexes[key] = (snapshot[1], index)
        return index

    @staticmethod
    def icon_url(href):
        """Canonicalize supported Google image sources; reject arbitrary URLs and hosts."""
        try:
            url = urllib.parse.urlsplit(href)
            if url.scheme not in ('http', 'https') or url.username or url.password or url.port not in (None,80,443):
                return None
            if url.hostname == 'drive.google.com':
                file_id = urllib.parse.parse_qs(url.query).get('id', [''])[0]
                match = re.match(r'^/file/d/([A-Za-z0-9_-]+)(?:/|$)', url.path)
                if match:
                    file_id = match[1]
                if re.fullmatch(r'[A-Za-z0-9_-]{10,100}', file_id):
                    return 'https://drive.google.com/uc?export=download&id=' + file_id
            if url.hostname == 'maps.google.com' and re.fullmatch(r'/mapfiles/kml/[A-Za-z0-9_./-]+\.png',url.path) and '..' not in url.path:
                return 'https://maps.google.com' + url.path
        except (ValueError, TypeError):
            pass
        return None

    def icon(self, key, token):
        """Download a source-listed PNG once, retaining a private cache for subsequent views."""
        href = self.icon_manifest(key).get(token)
        if not href:
            return None
        url = self.icon_url(href)
        with self.lock:
            lock = self.icon_locks.setdefault(token, threading.Lock())
        with lock:
            path = self.icon_cache / (token + '.png')
            if path.exists() and time.time() - path.stat().st_mtime < 86400:
                return path.read_bytes()
            if time.time() - self.icon_failures.get(token,0) < 300:
                return path.read_bytes() if path.exists() else b''
            try:
                with self.icon_download_slots:
                    request = urllib.request.Request(url, headers={'User-Agent':'Atlanticador/1.0'})
                    with urllib.request.urlopen(request, timeout=20) as response:
                        host = urllib.parse.urlsplit(response.url).hostname or ''
                        if not (host == 'google.com' or host.endswith('.google.com') or host.endswith('.googleusercontent.com')):
                            raise ValueError('Destino de imagem não autorizado')
                        data = response.read(2 * 1024 * 1024 + 1)
                if len(data) > 2 * 1024 * 1024 or len(data) < 24 or data[:8] != b'\x89PNG\r\n\x1a\n':
                    raise ValueError('PNG inválido')
                width, height = struct.unpack('>II',data[16:24])
                if not width or not height or width*height > 16000000:
                    raise ValueError('Dimensões de PNG inválidas')
                temp = path.with_suffix('.tmp')
                temp.write_bytes(data)
                os.replace(temp,path)
                self.icon_failures.pop(token,None)
                return data
            except Exception:
                self.icon_failures[token] = time.time()
                # A transient download failure does not discard an existing valid symbol.
                return path.read_bytes() if path.exists() else b''


    def update(self, source):
        if self.official and self.official.closed:
            return
        key = source['id']
        try:
            if source.get('path'):
                path = Path(source['path'])
                data = path.read_bytes()
                modified = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat()
            else:
                # IDs are server configuration; no arbitrary URLs arrive from the browser.
                file_id = source['drive_id']
                if not file_id or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in file_id):
                    raise ValueError('ID do Drive inválido')
                req = urllib.request.Request(f'https://drive.google.com/uc?export=download&id={file_id}',
                                             headers={'User-Agent': 'Atlanticador/1.0'})
                with urllib.request.urlopen(req, timeout=25) as response:
                    data = response.read(MAX_BYTES + 1)
                    last_modified = response.headers.get('Last-Modified')
                modified = parsedate_to_datetime(last_modified).isoformat() if last_modified else None
            count = validate_kmz(data)
            version = hashlib.sha256(data).hexdigest()
            with self.lock:
                previous = next((s for s in self.status() if s['id'] == key), {})
                changed = previous.get('version') != version
                if changed:
                    final = self.cache / f'{key}-{version}.kmz'
                    temp = final.with_suffix('.tmp')
                    temp.write_bytes(data)
                    os.replace(temp, final)
                state = {'id': key, 'version': version, 'status': 'ok', 'count': count,
                         'checked_at': now_iso(),
                         'updated_at': (modified or now_iso()) if changed else previous.get('updated_at', now_iso()),
                         'time_kind': 'source' if modified else ('received' if changed else previous.get('time_kind', 'received'))}
                self.states[key] = state
                meta = self.cache / f'{key}.json'
                temp = meta.with_suffix('.tmp')
                temp.write_text(json.dumps(state), encoding='utf-8')
                os.replace(temp, meta)
        except Exception:
            with self.lock:
                previous = next((s for s in self.status() if s['id'] == key), {'id': key})
                self.states[key] = {**previous, 'status': 'error', 'checked_at': now_iso(),
                                    'message': 'Não foi possível atualizar. Última versão válida preservada.'}

    def run(self):
        while not self.stop.is_set():
            for source in self.configured():
                if self.stop.is_set():
                    break
                self.update(source)
            self.stop.wait(self.interval)

    def start(self):
        self.status()
        self.worker = threading.Thread(target=self.run, daemon=True, name='kmz-sync')
        self.worker.start()
