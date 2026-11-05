"""Establish current official geometry/conditions as a new game base, offline."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
from contextlib import closing
from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
import hashlib, json, os, sqlite3, tempfile
from official_kmz import K, unpack, pack, read_data, tag, set_data, apply_states, coordinate_lists
from effect_kmz import addition_pm
from situation import Situation, dump

ROOT = PROJECT_ROOT

def inspect(directory):
    path = Path(directory)/'situation.sqlite3'
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro', uri=True)) as db:
        if not db.execute("SELECT 1 FROM meta WHERE key='closed'").fetchone():
            raise ValueError('A situação deve estar fechada; nenhuma base foi alterada.')
        return {t: db.execute('SELECT count(*) FROM '+t).fetchone()[0]
                for t in ('elements','effect_records','events','audit','map_exports')}

def bake(data, source, effects, states, assets):
    entries, name, root = unpack(data)
    doc = root.find(K+'Document')
    if doc is None: raise ValueError('Fonte sem Document: '+source)
    group = None; layers = {}
    for effect in effects:
        if effect['status'] != 'efetivado': continue
        for item in effect.get('additions', []):
            if item['source'] != source: continue
            if group is None:
                group = tag(doc, 'Folder'); tag(group, 'name', 'Base do jogo'); tag(group, 'visibility', '1')
            layer = item.get('layer') or (item['name'] if item['kind']=='layer' else 'Adições')
            if layer not in layers:
                layers[layer] = tag(group, 'Folder'); tag(layers[layer], 'name', layer)
            if item['kind'] != 'layer':
                if item['id'] not in states: raise ValueError('Adição sem estado oficial.')
                addition_pm(layers[layer], item, entries)
    data = apply_states(pack(entries,name,root), states, assets)
    entries,name,root = unpack(data)
    seen = set()
    def walk(node, path):
        if node.tag in (K+'Document', K+'Folder'): path = path+[node.findtext(K+'name','')]
        for child in list(node):
            meta = read_data(child)
            if meta.get('atl_status_overlay')=='1': node.remove(child); continue
            if child.tag == K+'Placemark' and meta.get('atl_id') in states:
                identity=meta['atl_id']; state=states[identity]
                if identity in seen: raise ValueError('Identidade duplicada na base.')
                seen.add(identity)
                state['geometry']=coordinate_lists(child)
                state['path']=' / '.join(path)
            walk(child,path)
    walk(root,[])
    expected={k for k,v in states.items() if v['source']==source}
    if seen != expected: raise ValueError('A nova base não contém todos os elementos de '+source)
    return pack(entries,name,root)

def establish(directory, assets=ROOT/'frontend/assets/status'):
    """Caller MUST stop every writer, including the application, before calling."""
    directory=Path(directory).resolve(); path=directory/'situation.sqlite3'
    report=inspect(directory)
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup=directory/'situation-backups'/(stamp+'-nova-base')
    backup.mkdir(parents=True,mode=0o700)
    os.chmod(backup,0o700)
    saved=backup/'situation.sqlite3'
    with closing(sqlite3.connect(path.as_uri()+'?mode=ro',uri=True)) as original, closing(sqlite3.connect(saved)) as copy:
        original.backup(copy)
    os.chmod(saved,0o600)
    fd, temp=tempfile.mkstemp(prefix='.new-game-base-',suffix='.sqlite3',dir=directory);os.close(fd)
    temp=Path(temp)
    try:
        with closing(sqlite3.connect(saved)) as original, closing(sqlite3.connect(temp)) as copy: original.backup(copy)
        # Initialize helpers only against the temporary copy, never the live DB.
        work=Situation.__new__(Situation)
        work.assets=Path(assets)
        # Suppress file side effects: all original history remains in saved DB.
        work._backup=lambda *args:None
        with closing(sqlite3.connect(temp)) as db, db:
            db.row_factory=sqlite3.Row
            states=Situation.current_elements(db)
            before={k:deepcopy(v) for k,v in states.items()}
            effects=[json.loads(r[0]) for r in db.execute('SELECT body FROM effect_records')]
            for state in states.values():
                state.update(revision=0,direx_changed=False,public_history=[])
                state.pop('effect_id',None); state.pop('addition',None)
            baselines={r['source']:bake(bytes(r['data']),r['source'],effects,states,assets) for r in db.execute('SELECT * FROM baselines')}
            if set(baselines)!={'azul','vermelho','direx'}:raise ValueError('São necessárias as três fontes oficiais.')
            for k,old in before.items():
                if any(old.get(f)!=states[k].get(f) for f in ('id','source','name','kind','anchor','damage','condition','confirmed')):
                    raise ValueError('A condição ou posição de um elemento mudou.')
            db.execute('DROP TRIGGER audit_no_delete')
            db.execute('DELETE FROM audit WHERE event_id IS NOT NULL')
            db.execute("CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Histórico imutável'); END")
            for table in ('effect_records','events','map_exports','map_export_heads','publications','current','snapshots'):db.execute('DELETE FROM '+table)
            for source,data in baselines.items():db.execute('UPDATE baselines SET data=? WHERE source=?',(data,source))
            for identity,state in states.items():db.execute('UPDATE elements SET body=? WHERE id=?',(dump(state),identity))
            revision=work._map_revision(db)+1
            at=datetime.now(timezone.utc).isoformat()
            for key,value in (('map_revision',str(revision)),('kmz_revision',str(revision)),('game_base',dump({'at':at,'elements':len(states)})),('closed',dump({'at':at,'actor':{'name':'Base do jogo'},'versions':{k:hashlib.sha256(v).hexdigest() for k,v in baselines.items()}}))):
                db.execute('INSERT OR REPLACE INTO meta VALUES(?,?)',(key,value))
            work._publish(db,baselines,states,effects=[])
            Situation.log(db,{'name':'Operador do servidor'},'estabelecer_base_jogo',elements=len(states))
        with closing(sqlite3.connect(temp)) as db:
            # The replacement must be a standalone file, even when its backup
            # inherited WAL mode from the running application.
            db.execute('PRAGMA wal_checkpoint(TRUNCATE)')
            if db.execute('PRAGMA journal_mode=DELETE').fetchone()[0]!='delete':
                raise ValueError('Não foi possível finalizar o journal da nova base.')
            if db.execute('PRAGMA integrity_check').fetchone()[0]!='ok':raise ValueError('Falha de integridade da nova base.')
            db.execute('VACUUM')
        # Read-only connections can leave empty WAL/SHM files after closing.
        # Let SQLite checkpoint/remove them; changing journal mode requires an
        # exclusive lock and fails if the caller has not stopped other users.
        try:
            with closing(sqlite3.connect(path,timeout=1)) as original:
                checkpoint=original.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchone()
                if checkpoint[0] or original.execute('PRAGMA journal_mode=DELETE').fetchone()[0]!='delete':
                    raise ValueError('SQLite em uso; mantenha todos os escritores parados.')
        except sqlite3.OperationalError as error:
            raise ValueError('SQLite em uso; mantenha todos os escritores parados.') from error
        if any(Path(str(path)+suffix).exists() for suffix in ('-wal','-shm','-journal')):
            raise ValueError('SQLite em uso ou journal pendente; mantenha todos os escritores parados.')
        os.chmod(temp,0o600)
        os.replace(temp,path)
        result={'applied':True,'backup':str(backup),'preserved_elements':report['elements'],'removed_effects':report['effect_records'],'removed_events':report['events'],'accounts_and_access_log':'unchanged'}
        (backup/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
        return result
    finally:
        temp.unlink(missing_ok=True)

