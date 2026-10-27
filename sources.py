"""Poll configured KMZ files, retaining validated, immutable snapshots on failure."""
import hashlib
import io
import json
import os
import re
import threading
import time
import urllib.request
import zipfile
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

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
        self.worker = None

    def configured(self):
        if not self.config_path.exists():
            return []
        return json.loads(self.config_path.read_text(encoding='utf-8'))['sources']

    def status(self):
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
        with self.lock:
            state = next((x for x in self.status() if x['id'] == key), None)
            if not state or not state.get('version'):
                return None
            path = self.cache / f"{key}-{state['version']}.kmz"
            return (path.read_bytes(), state['version']) if path.exists() else None

    def update(self, source):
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
