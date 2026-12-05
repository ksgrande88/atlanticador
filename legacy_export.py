"""Build a clean legacy seed from a consistent, read-only operational snapshot.

Only allowlisted map/history tables and runtime images enter the result. Account,
credential, access and migration files never enter the output directory.
"""
from contextlib import closing
from pathlib import Path
import argparse
import hashlib
import gzip
import lzma
import io
import json
import re
import sqlite3
import tempfile
import zipfile

TABLES = frozenset(('meta', 'elements', 'baselines', 'snapshots', 'current', 'events',
                   'audit', 'publications', 'triggers', 'effect_records', 'confrontations',
                   'map_exports', 'map_export_heads', 'record_indexes'))
PRIVATE_KEYS = frozenset(('password', 'password_hash', 'senha', 'cpf', 'email', 'telefone',
                          'phone', 'credential_tag', 'edit_token', 'token', 'csrf',
                          'ip_backend', 'ip', 'address', 'salt_hex', 'digest_hex'))
IMAGE_TYPES = frozenset(('.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico'))
MAX_DATABASE_BYTES = 2 * 1024 * 1024 * 1024


def quote(name): return '"' + name.replace('"', '""') + '"'


def unpack_database(source, destination):
    total = 0
    opener=lzma.open if Path(source).suffix=='.xz' else gzip.open
    with opener(source,'rb') as compressed, open(destination,'xb') as output:
        while data := compressed.read(1024*1024):
            total += len(data)
            if total > MAX_DATABASE_BYTES: raise ValueError('O banco do legado excede o limite de tamanho.')
            output.write(data)


def compress_seed(directory):
    directory = Path(directory).resolve()
    database = directory/'situation.sqlite3'
    gz=directory/'situation.sqlite3.gz'
    if database.is_file() or gz.is_file():
        source=database.open('rb') if database.is_file() else gzip.open(gz,'rb')
        with source, lzma.open(directory/'situation.sqlite3.xz','wb',preset=7) as target:
            while data := source.read(1024*1024): target.write(data)
        database.unlink(missing_ok=True);gz.unlink(missing_ok=True)
    manifest=json.loads((directory/'legacy-manifest.json').read_text(encoding='utf-8'))
    if database.is_file(): raise ValueError('O banco não foi comprimido.')
    manifest['files']={str(p.relative_to(directory)).replace('\\','/'):hashlib.sha256(p.read_bytes()).hexdigest() for p in directory.rglob('*') if p.is_file() and p.name!='legacy-manifest.json'}
    (directory/'legacy-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    return validate_seed(directory)


class Redactor:
    def __init__(self, accounts):
        self.replacements = {}
        for index, account in enumerate(accounts, 1):
            for key in ('login', 'name', 'nome', 'cpf', 'email', 'phone', 'telefone'):
                value = account.get(key)
                if isinstance(value, str) and len(value.strip()) >= 3:
                    replacement = ('operador' if key == 'login' else 'Operador ') + f'{index:04d}'
                    self.replacements[value.strip().casefold()] = replacement
        # Shared prefixes avoid repeatedly testing hundreds of account aliases per map label.
        trie = {}
        for value in self.replacements:
            branch = trie
            for char in value: branch = branch.setdefault(char,{})
            branch[''] = {}
        def expression(branch):
            choices=[re.escape(char)+expression(child) for char,child in branch.items() if char]
            body=choices[0] if len(choices)==1 else '(?:'+'|'.join(choices)+')' if choices else ''
            return '(?:'+body+')?' if '' in branch and body else body
        self.pattern = re.compile(r'(?<![\w])(?:' + expression(trie) + r')(?![\w])', re.I) if trie else None

    def text(self, value):
        if self.pattern: value = self.pattern.sub(lambda m:self.replacements.get(m[0].casefold(), 'Operador'), value)
        value = re.sub(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}', '[contato removido]', value)
        value = re.sub(r'(?<![\d.])\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)', '[documento removido]', value)
        value = re.sub(r'(?<![\w.])\d{11}(?![\w.])', '[documento removido]', value)
        value = re.sub(r'(?i)(?:[A-Z]:[\\/](?:Users|Dropbox)[^\s<>"\n]*|/home/[^\s<>"\n]*)', '[caminho local removido]', value)
        return value

    def value(self, value):
        if isinstance(value, dict):
            return {self.text(key):self.value(item) for key,item in value.items() if key.casefold() not in PRIVATE_KEYS}
        if isinstance(value, list): return [self.value(item) for item in value]
        if isinstance(value, str):
            if value.lstrip().startswith(('{','[')):
                try: return json.dumps(self.value(json.loads(value)),ensure_ascii=False,separators=(',',':'))
                except ValueError: pass
            return self.text(value)
        return value

    def string(self, value):
        try: return json.dumps(self.value(json.loads(value)), ensure_ascii=False, separators=(',', ':'))
        except (ValueError, TypeError): return self.text(value)

    def blob(self, value):
        data = bytes(value)
        if zipfile.is_zipfile(io.BytesIO(data)):
            output = io.BytesIO()
            with zipfile.ZipFile(io.BytesIO(data)) as source, zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED,compresslevel=1) as target:
                for entry in source.infolist():
                    path = Path(entry.filename)
                    if entry.is_dir(): continue
                    if path.is_absolute() or '..' in path.parts: raise ValueError('Caminho inválido no KMZ.')
                    if path.suffix.lower() not in IMAGE_TYPES | {'.kml', '.json'}: continue
                    payload = source.read(entry)
                    if path.suffix.lower() in ('.kml', '.svg', '.json'):
                        payload = self.string(payload.decode('utf-8')).encode('utf-8')
                    target.writestr(entry.filename, payload)
            return output.getvalue()
        # A runtime image is retained; credentials and arbitrary binary files are never selected.
        return data


def validate_seed(directory, *, unpacked_database=None):
    directory = Path(directory).resolve()
    manifest = json.loads((directory / 'legacy-manifest.json').read_text(encoding='utf-8'))
    if manifest.get('format') != 'atlanticador-legacy-v1': raise ValueError('Formato de legado inválido.')
    actual = {str(p.relative_to(directory)).replace('\\','/') for p in directory.rglob('*') if p.is_file() and p.name != 'legacy-manifest.json'}
    if actual != set(manifest['files']): raise ValueError('Há arquivos ausentes ou não autorizados no legado.')
    for name, digest in manifest['files'].items():
        relative=Path(name)
        if name not in ('situation.sqlite3','situation.sqlite3.gz','situation.sqlite3.xz','sources.json') and not (relative.parts[0]=='icon-cache' and relative.suffix.lower() in IMAGE_TYPES):
            raise ValueError('Arquivo não permitido no legado: '+name)
        path = (directory / name).resolve()
        if not path.is_relative_to(directory) or any(p.is_symlink() for p in [directory/name, *(directory/name).parents]): raise ValueError('Caminho inválido no legado.')
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest: raise ValueError('Arquivo de legado alterado: ' + name)
    with tempfile.TemporaryDirectory(prefix='atl-legacy-validation-') as temporary:
        database=directory/'situation.sqlite3'
        if not database.is_file():
            database=unpacked_database or Path(temporary)/'situation.sqlite3'
            compressed=directory/'situation.sqlite3.xz' if (directory/'situation.sqlite3.xz').is_file() else directory/'situation.sqlite3.gz'
            unpack_database(compressed,database)
        with closing(sqlite3.connect(database.as_uri()+'?mode=ro',uri=True)) as db:
            names = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            if not names <= TABLES | {'sqlite_sequence'}: raise ValueError('Tabela privada ou desconhecida no legado.')
            if db.execute('PRAGMA quick_check').fetchone()[0] != 'ok': raise ValueError('Banco do legado inválido.')
            if not db.execute("SELECT 1 FROM meta WHERE key='closed'").fetchone():raise ValueError('O legado precisa ter uma base oficial estabelecida.')
            if {r[0] for r in db.execute('SELECT source FROM baselines')}!={'azul','vermelho','direx'}:raise ValueError('Fontes do legado incompletas.')
            if db.execute('SELECT count(*) FROM current c JOIN snapshots s ON s.version=c.version AND s.source=c.source').fetchone()[0]!=3:raise ValueError('Versões correntes do legado incompletas.')
            for table,column,length in [('elements','id',32),('effect_records','id',32),('confrontations','id',32),('snapshots','version',64)]:
                if table not in names:continue
                if any(not re.fullmatch('[a-f0-9]{'+str(length)+'}',row[0]) for row in db.execute('SELECT '+column+' FROM '+table)):
                    raise ValueError('Identificador técnico inválido no legado: '+table)
    return manifest


def export_legacy(source, destination):
    source, destination = Path(source).resolve(), Path(destination).resolve()
    if source == destination or destination.is_relative_to(source): raise ValueError('Use um destino separado dos dados originais.')
    if destination.exists(): raise ValueError('O destino já existe; escolha uma nova pasta.')
    destination.mkdir(parents=True, mode=0o700)
    with tempfile.TemporaryDirectory(prefix='atl-legacy-private-') as temporary:
        snapshot = Path(temporary)/'snapshot.sqlite3'
        with closing(sqlite3.connect((source/'situation.sqlite3').as_uri()+'?mode=ro',uri=True)) as original, closing(sqlite3.connect(snapshot)) as copy:
            original.backup(copy)
        with closing(sqlite3.connect(snapshot)) as original, closing(sqlite3.connect(destination/'situation.sqlite3')) as output:
            names = {row[0] for row in original.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            accounts = []
            if 'user_accounts' in names:
                accounts.extend(json.loads(row[0]) for row in original.execute('SELECT body FROM user_accounts'))
            if (source/'accounts.json').is_file(): accounts.extend(json.loads((source/'accounts.json').read_text(encoding='utf-8')).get('accounts',[]))
            redactor = Redactor(accounts)
            counts = {}
            for table in sorted(names & TABLES):
                sql = original.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?",(table,)).fetchone()[0]
                output.execute(sql)
                columns = [row[1] for row in original.execute('PRAGMA table_xinfo('+quote(table)+')') if row[6]==0]
                select = ','.join(map(quote, columns))
                count = 0
                for row in original.execute('SELECT '+select+' FROM '+quote(table)):
                    values = []
                    for value in row:
                        values.append(redactor.blob(value) if isinstance(value, bytes) else redactor.string(value) if isinstance(value,str) else value)
                    output.execute('INSERT INTO '+quote(table)+'('+select+') VALUES('+','.join('?' for _ in columns)+')',values)
                    count += 1
                counts[table] = count
            # No pending external publication queue, credentials, sessions or named roles.
            if 'publications' in names:
                output.execute('DELETE FROM publications');counts['publications']=0
            output.commit(); output.execute('VACUUM')
            if output.execute('PRAGMA quick_check').fetchone()[0] != 'ok': raise ValueError('Falha na conferência do legado.')
        (destination/'sources.json').write_text(json.dumps({'sources':[{'id':key,'name':name} for key,name in [('azul','País Azul'),('vermelho','País Vermelho'),('direx','DIREx')]]},ensure_ascii=False),encoding='utf-8')
        for category in ('icon-cache',):
            for path in (source/category).rglob('*'):
                if not path.is_file() or path.is_symlink() or path.suffix.lower() not in IMAGE_TYPES: continue
                relative = path.relative_to(source)
                target = destination/relative; target.parent.mkdir(parents=True,exist_ok=True)
                data = path.read_bytes()
                if path.suffix.lower()=='.svg': data = redactor.text(data.decode('utf-8')).encode('utf-8')
                target.write_bytes(data)
        files={str(path.relative_to(destination)).replace('\\','/'):hashlib.sha256(path.read_bytes()).hexdigest() for path in destination.rglob('*') if path.is_file()}
        manifest={'format':'atlanticador-legacy-v1','accounts':0,'files':files,'tables':counts}
        (destination/'legacy-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    validate_seed(destination)
    return {'passed':True,'directory':str(destination),'files':len(files),'tables':counts,'accounts':0}


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,required=True);parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args();print(json.dumps(export_legacy(args.source,args.output),indent=2))
