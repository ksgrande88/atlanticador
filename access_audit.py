"""Private append-only access events. No credentials, cookies or request payloads."""
from contextlib import closing
from datetime import datetime,timezone
from pathlib import Path
import ipaddress,json,os,sqlite3,uuid

FIELDS=('event_id','at_utc','event','login','name','party','http_status','resource','ip_backend')
EVENTS={'login','logout','mapa','acesso_negado'}
RESOURCES={'/api/login','/api/logout','/mapa','/api/control','/api/map','/api/kmz','/editor.html','/direx'}

def clean(value,limit=200):return ''.join(c if c>=' ' and c!='\x7f' else ' ' for c in str(value or ''))[:limit]

class AccessAudit:
    def __init__(self,path):self.path=Path(path)
    def connect(self):
        try:
            fd=os.open(self.path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);os.close(fd)
        except FileExistsError:pass
        db=sqlite3.connect(self.path,timeout=5);db.row_factory=sqlite3.Row
        db.execute('CREATE TABLE IF NOT EXISTS access_events(event_id TEXT PRIMARY KEY,at_utc TEXT NOT NULL,event TEXT NOT NULL,login TEXT,name TEXT,party TEXT,http_status INTEGER,resource TEXT,ip_backend TEXT)')
        db.execute('CREATE INDEX IF NOT EXISTS access_events_time ON access_events(at_utc)')
        db.execute("CREATE TRIGGER IF NOT EXISTS access_no_update BEFORE UPDATE ON access_events BEGIN SELECT RAISE(ABORT,'Append-only access log'); END")
        db.execute("CREATE TRIGGER IF NOT EXISTS access_no_delete BEFORE DELETE ON access_events BEGIN SELECT RAISE(ABORT,'Append-only access log'); END")
        return db
    def record(self,event,status,user=None,resource='',peer=''):
        if event not in EVENTS or resource not in RESOURCES:raise ValueError('Unsupported audit event/resource')
        identity=user or {};login=clean(identity.get('login'),100)
        # Never persist a CPF accidentally entered in the username field.
        if len(''.join(c for c in login if c.isdigit()))==11 and not any(c.isalpha() for c in login):identity={};login=''
        try:ip=str(ipaddress.ip_address(peer))
        except ValueError:ip=''
        row={'event_id':uuid.uuid4().hex,'at_utc':datetime.now(timezone.utc).isoformat(timespec='microseconds'),'event':event,'login':login,'name':clean(identity.get('name')),'party':identity.get('party') if identity.get('party') in ('azul','vermelho','direx','tutor') else '', 'http_status':int(status),'resource':resource,'ip_backend':ip}
        # Journal provides a fallback if the private SQLite file cannot be written.
        print('ACCESS_EVENT '+json.dumps(row,ensure_ascii=False,separators=(',',':')),flush=True)
        try:
            with closing(self.connect()) as db,db:db.execute('INSERT INTO access_events VALUES(?,?,?,?,?,?,?,?,?)',tuple(row[k] for k in FIELDS))
            return True
        except (OSError,sqlite3.Error):
            print('ACCESS_AUDIT_STORAGE_UNAVAILABLE: event retained in application journal',flush=True)
            return False
