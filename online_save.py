"""Portable, credential-free saves for isolated online sessions only."""
from contextlib import closing
from pathlib import Path
import json
import sqlite3
import tempfile
import zipfile
import zlib

from legacy_export import TABLES, IMAGE_TYPES, quote
from situation import SituationError

FORMAT = 'atlanticador-online-v1'
SAVE_TABLES = TABLES | {'scenario_sources'}
MAX_UPLOAD = 128 * 1024 * 1024
MAX_UNPACKED = 512 * 1024 * 1024
MAX_BROWSER = 24 * 1024 * 1024


def browser_state(value):
    if not isinstance(value, dict) or value.get('version') != 1:
        raise ValueError('Estado do navegador inválido.')
    for key, kind in [('preferences', dict), ('imports', list), ('areas', list), ('cartography', dict)]:
        if not isinstance(value.get(key), kind):
            raise ValueError('Estado do navegador incompleto.')
    cartography = value['cartography']
    if not isinstance(cartography.get('items'), list) or not isinstance(cartography.get('layers'), list):
        raise ValueError('Desenhos inválidos.')
    for entry in value['imports']:
        if not isinstance(entry, dict) or not isinstance(entry.get('nodes'), list) or not isinstance(entry.get('features'), list):
            raise ValueError('Camada importada inválida.')
    # Preference names are suffixes, never arbitrary localStorage keys.
    if any(not isinstance(key, str) or len(key) > 200 for key in value['preferences']):
        raise ValueError('Preferências inválidas.')
    return value


def export_save(item, state, output):
    state = browser_state(state)
    encoded = json.dumps(state, ensure_ascii=False).encode('utf-8')
    if len(encoded) > MAX_BROWSER: raise ValueError('Os desenhos excedem o limite do arquivo salvo.')
    with tempfile.TemporaryDirectory(prefix='atl-save-') as temporary:
        database = Path(temporary) / 'situation.sqlite3'
        # Read one consistent snapshot; never export account, role or lease tables.
        with item['situation'].transaction(write=False) as source, closing(sqlite3.connect(database)) as target:
            names = {row[0] for row in source.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            for table in sorted(names & SAVE_TABLES):
                schema = source.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?", (table,)).fetchone()[0]
                target.execute(schema)
                columns = [row[1] for row in source.execute('PRAGMA table_info(' + quote(table) + ')')]
                fields = ','.join(map(quote, columns))
                target.executemany('INSERT INTO ' + quote(table) + '(' + fields + ') VALUES(' + ','.join('?' for _ in columns) + ')', source.execute('SELECT ' + fields + ' FROM ' + quote(table)))
            target.commit()
        with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=1) as archive:
            archive.writestr('manifest.json', json.dumps({'format': FORMAT, 'demo': bool(item['demo']), 'version': '3.0'}))
            archive.writestr('browser.json', encoded)
            archive.write(database, 'situation.sqlite3')
            icons = item['directory'] / 'icon-cache'
            if icons.is_dir():
                for path in icons.rglob('*'):
                    if path.is_file() and not path.is_symlink() and path.suffix.lower() in IMAGE_TYPES:
                        archive.write(path, path.relative_to(item['directory']).as_posix())
        with zipfile.ZipFile(output) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > MAX_UNPACKED:
                raise ValueError('O cenário excede o limite de 512 MB descompactado.')
        output.seek(0, 2)
        if output.tell() > MAX_UPLOAD:
            raise ValueError('O cenário excede o limite de 128 MB do arquivo salvo.')


def load_save(experiments, uploaded):
    """Validate first, restore data into a fresh trusted schema, then expose session."""
    identity = None
    try:
        with tempfile.TemporaryDirectory(prefix='atl-load-') as temporary, zipfile.ZipFile(uploaded) as archive:
            entries = archive.infolist()
            names = [entry.filename for entry in entries]
            if len(entries) > 10000 or len(set(names)) != len(names) or sum(e.file_size for e in entries) > MAX_UNPACKED:
                raise ValueError('Arquivo salvo acima do limite ou com entradas repetidas.')
            required = {'manifest.json', 'browser.json', 'situation.sqlite3'}
            if not required <= set(names): raise ValueError('Escolha um arquivo criado pelo botão Salvar do Atlanticador online.')
            for entry in entries:
                path = Path(entry.filename)
                if path.is_absolute() or '..' in path.parts or '\\' in entry.filename or entry.is_dir():
                    raise ValueError('Caminho inválido no arquivo salvo.')
                if entry.filename not in required and not (path.parts[0] == 'icon-cache' and path.suffix.lower() in IMAGE_TYPES):
                    raise ValueError('Conteúdo não permitido no arquivo salvo.')
            if archive.getinfo('manifest.json').file_size > 1024 or archive.getinfo('browser.json').file_size > MAX_BROWSER:
                raise ValueError('Metadados acima do limite.')
            manifest = json.loads(archive.read('manifest.json'))
            if manifest.get('format') != FORMAT or not isinstance(manifest.get('demo'), bool):
                raise ValueError('Formato de arquivo salvo incompatível.')
            state = browser_state(json.loads(archive.read('browser.json')))
            database = Path(temporary) / 'situation.sqlite3'
            with archive.open('situation.sqlite3') as source, database.open('wb') as target:
                import shutil
                shutil.copyfileobj(source, target, 1024 * 1024)
            with closing(sqlite3.connect(database.as_uri() + '?mode=ro&immutable=1', uri=True)) as source:
                source.execute('PRAGMA trusted_schema=OFF')
                schema = list(source.execute("SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"))
                if any(kind != 'table' or name not in SAVE_TABLES or not sql.lstrip().upper().startswith('CREATE TABLE') for kind, name, sql in schema):
                    raise ValueError('Estrutura não permitida no arquivo salvo.')
                names = {name for _, name, _ in schema}
                if not {'meta', 'elements', 'baselines', 'snapshots', 'current'} <= names or source.execute('PRAGMA quick_check').fetchone()[0] != 'ok':
                    raise ValueError('Cenário salvo inválido.')
                identity = experiments.start(empty=True)
                item = experiments.items[identity]
                with item['lock'], item['situation'].transaction() as target:
                    for table in sorted(names):
                        columns = list(target.execute('PRAGMA table_info(' + quote(table) + ')'))
                        incoming = list(source.execute('PRAGMA table_info(' + quote(table) + ')'))
                        if [tuple(row[1:]) for row in columns] != [tuple(row[1:]) for row in incoming]:
                            raise ValueError('Esta versão do cenário não é compatível com o servidor.')
                        # Fresh session has no audit rows. Immutable-history triggers stay active.
                        if table != 'audit': target.execute('DELETE FROM ' + quote(table))
                        fields = ','.join(quote(row[1]) for row in columns)
                        target.executemany('INSERT INTO ' + quote(table) + '(' + fields + ') VALUES(' + ','.join('?' for _ in columns) + ')', source.execute('SELECT ' + fields + ' FROM ' + quote(table)))
                    target.execute("INSERT OR REPLACE INTO meta VALUES('scenario_owner',?)", (item['auth'].account['login'],))
                for entry in entries:
                    if entry.filename.startswith('icon-cache/'):
                        path = item['directory'] / entry.filename
                        path.parent.mkdir(parents=True, exist_ok=True)
                        with archive.open(entry) as source, path.open('wb') as target:
                            shutil.copyfileobj(source, target, 1024 * 1024)
                if not manifest['demo']:
                    from sources import SourceStore
                    item['sources'].stop.set()
                    item['sources'] = SourceStore(item['directory'])
                    item['sources'].official = item['situation']
                item.update(demo=manifest['demo'], onboarded=True, browser=state)
                return identity
    except (ValueError, TypeError, KeyError, AttributeError, OSError, sqlite3.Error, zipfile.BadZipFile, zlib.error, EOFError, RuntimeError, NotImplementedError) as error:
        if identity: experiments.discard(identity)
        raise SituationError('Não foi possível carregar: ' + str(error), 400) from error
