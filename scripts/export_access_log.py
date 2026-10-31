"""Export private nominal audit, or older non-nominal systemd requests, to CSV.

Read-only source access. Does not import/run the app or change accounts/events.
"""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,csv,json,os,re,sqlite3,subprocess,sys
from contextlib import closing
from datetime import datetime,time,timedelta,timezone
from pathlib import Path
BRASILIA=timezone(timedelta(hours=-3))
COLUMNS=('data_hora_brasilia','data_hora_utc','evento','login','nome','partido','status_http','recurso','ip_conexao_backend','fonte','identificacao')
FIELDS=('event_id','at_utc','event','login','name','party','http_status','resource','ip_backend')

def since_time(value):
    if value=='today':return datetime.combine(datetime.now(BRASILIA).date(),time.min,BRASILIA).astimezone(timezone.utc)
    result=datetime.fromisoformat(value)
    if result.tzinfo is None:result=result.replace(tzinfo=BRASILIA)
    return result.astimezone(timezone.utc)

def safe_cell(value):
    value=''.join(c if c>=' ' and c!='\x7f' else ' ' for c in str(value or ''))
    return "'"+value if value.lstrip().startswith(('=','+','-','@')) else value

def resource(path):
    path=path.split('?',1)[0]
    if path in ('/mapa','/viewer.html'):return '/mapa'
    for prefix in ('/api/login','/api/logout','/api/control','/api/kmz','/editor.html','/direx'):
        if path==prefix or path.startswith(prefix+'/'):return prefix
    if path=='/api/map' or path.startswith('/api/map-'):return '/api/map'
    return None

def database_rows(path,since,login=None,party=None):
    if not path.is_file():raise FileNotFoundError('Audit file does not exist; use --source journal for older anonymous HTTP records')
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.row_factory=sqlite3.Row
        query='SELECT '+','.join(FIELDS)+' FROM access_events WHERE at_utc>=?';parameters=[since.isoformat(timespec='microseconds')]
        for key,value in (('login',login),('party',party)):
            if value:query+=' AND '+key+'=?';parameters.append(value)
        for row in db.execute(query+' ORDER BY at_utc,event_id',parameters):yield {**dict(row),'source':'auditoria_sqlite'}

def journal_rows(lines,since):
    nominal=[];legacy=[];seen=set()
    for line in lines:
        try:item=json.loads(line);message=item.get('MESSAGE','')
        except (ValueError,TypeError):continue
        if not isinstance(message,str):continue
        if message.startswith('ACCESS_EVENT '):
            try:
                raw=json.loads(message[len('ACCESS_EVENT '):]);row={key:raw[key] for key in FIELDS};at=datetime.fromisoformat(row['at_utc']).astimezone(timezone.utc)
                if row['event'] not in ('login','logout','mapa','acesso_negado') or resource(row['resource']) is None:continue
                if at>=since and row['event_id'] not in seen:nominal.append({**row,'source':'auditoria_journal'});seen.add(row['event_id'])
            except (ValueError,KeyError,TypeError):continue
        else:
            match=re.fullmatch(r'(\S+) (GET|HEAD|POST) (\S+) ([1-5]\d\d)',message)
            if not match:continue
            peer,method,path,status=match.groups();route=resource(path)
            if route is None or method=='HEAD':continue
            if route not in ('/api/login','/api/logout','/mapa') and status!='403':continue
            try:at=datetime.fromtimestamp(int(item['__REALTIME_TIMESTAMP'])/1000000,timezone.utc)
            except (KeyError,ValueError,TypeError):continue
            if at<since:continue
            legacy.append({'event_id':'','at_utc':at.isoformat(timespec='microseconds'),'event':'http_sem_identificacao','login':'','name':'','party':'','http_status':int(status),'resource':route,'ip_backend':peer,'source':'journal_http_legado'})
    first=min((r['at_utc'] for r in nominal),default=None)
    # New journal events already describe login/logout/map/denial. Keep anonymous
    # history only before the first nominal audit event, avoiding double counts.
    return sorted(nominal+[r for r in legacy if first is None or r['at_utc']<first],key=lambda r:r['at_utc'])

def write_csv(rows,path):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);count=0;nominal=0
    with os.fdopen(fd,'w',encoding='utf-8-sig',newline='') as output:
        writer=csv.writer(output,delimiter=';');writer.writerow(COLUMNS)
        for row in rows:
            at=datetime.fromisoformat(row['at_utc']).astimezone(timezone.utc)
            values=(at.astimezone(BRASILIA).isoformat(timespec='seconds'),at.isoformat(timespec='seconds'),row['event'],row['login'],row['name'],row['party'],row['http_status'],row['resource'],row['ip_backend'],row['source'],'nominal' if row['login'] else 'sem_identificacao')
            writer.writerow([safe_cell(v) for v in values]);count+=1;nominal+=bool(row['login'])
    return {'arquivo':str(path),'registros':count,'registros_com_login':nominal,'ip':'Conexao observada pelo backend; nao identifica necessariamente o IP do visitante'}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--data-dir',type=Path,default=Path('/home/ksgrande88/atlanticador/data'));parser.add_argument('--source',choices=('auto','database','journal'),default='auto');parser.add_argument('--since',default='today',help='today or ISO date/time; dates without zone use Brasilia');parser.add_argument('--login');parser.add_argument('--party',choices=('azul','vermelho','direx','tutor'));parser.add_argument('--sudo-journal',action='store_true');parser.add_argument('--output',type=Path);parser.add_argument('--view',action='store_true',help='Mostrar acessos no terminal sem criar CSV');args=parser.parse_args()
    start=since_time(args.since);db=args.data_dir/'access-log.sqlite3';source='database' if args.source=='auto' and db.is_file() else 'journal' if args.source=='auto' else args.source
    if source=='database':rows=list(database_rows(db,start,args.login,args.party))
    else:
        command=(['sudo'] if args.sudo_journal else [])+['journalctl','-u','atlanticador','--since',start.strftime('%Y-%m-%d %H:%M:%S UTC'),'--no-pager','-o','json']
        run=subprocess.run(command,text=True,encoding='utf-8',stdout=subprocess.PIPE,check=True)
        rows=[r for r in journal_rows(run.stdout.splitlines(),start) if (not args.login or r['login']==args.login) and (not args.party or r['party']==args.party)]
    if args.view:
        print('DATA/HORA BRASILIA | EVENTO | LOGIN | NOME | PARTIDO | HTTP')
        for row in rows:
            at=datetime.fromisoformat(row['at_utc']).astimezone(BRASILIA).strftime('%d/%m/%Y %H:%M:%S')
            print(' | '.join(safe_cell(v) for v in (at,row['event'],row['login'],row['name'],row['party'],row['http_status'])))
        print(str(len(rows))+' registros; fonte: '+source)
        return 0
    path=(args.output or Path.home()/('atlanticador-acessos-'+datetime.now(BRASILIA).strftime('%Y%m%d-%H%M%S%f')+'.csv')).expanduser().resolve()
    result=write_csv(rows,path);result['fonte']=source;result['desde_utc']=start.isoformat()
    if source=='journal':result['limite']='Registros HTTP antigos nao contem login ou nome. Nao foi inferida identidade. Disponibilidade depende da retencao do journal.'
    print(json.dumps(result,ensure_ascii=False,indent=2));return 0
if __name__=='__main__':
    try:raise SystemExit(main())
    except (OSError,sqlite3.Error,ValueError,subprocess.SubprocessError) as error:print(str(error),file=sys.stderr);raise SystemExit(1)
