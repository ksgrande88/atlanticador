"""Transfer an existing SQLite account without changing credentials or other users."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,getpass,json,os,sqlite3
from contextlib import closing
from datetime import datetime,timezone
from pathlib import Path
from profiles import public_profile,FUNCTION_ROLES
ROOT=PROJECT_ROOT

def transfer(directory,login,function,cell,apply=False):
    if function not in FUNCTION_ROLES:raise ValueError('Função desconhecida.')
    if function in ('adjunto','chefe_celula') and not cell.strip():raise ValueError('Informe a célula.')
    database=Path(directory).resolve()/'situation.sqlite3'
    if not database.is_file():raise ValueError('Banco de cadastro não encontrado.')
    with closing(sqlite3.connect(database.as_uri()+'?mode=ro',uri=True)) as db:
        if not db.execute("SELECT 1 FROM profile_meta WHERE key='migration_complete'").fetchone():raise ValueError('Exige cadastro SQLite migrado.')
        row=db.execute('SELECT body,assignments FROM user_accounts WHERE login=?',(login,)).fetchone()
        if not row:raise ValueError('Login não encontrado. Nenhuma conta foi criada.')
        original=tuple(row);account=json.loads(row[0])
        role=db.execute('SELECT function,cell FROM roles WHERE login=?',(login,)).fetchone()
        previous_role=tuple(role) if role else None
    # No inheritance of authority or organisational fields from the old party.
    updated={**account,'party':'direx','role':FUNCTION_ROLES[function],
             'structure':'DIREx','section':cell.strip(),'cell':cell.strip(),
             'title':{'chefe_celula':'Chefe de Célula','adjunto':'Adjunto de Célula'}.get(function,function)}
    assignment={k:updated[k] for k in ('name','rank','party','role','structure','section','title')}
    expected_role=(function,cell.strip())
    if account==updated and previous_role==expected_role and json.loads(original[1])==[assignment]:
        return {'changed':False,'already_configured':True,'user':public_profile(updated),'function':function,'cell':cell.strip()}
    report={'changed':False,'user':public_profile(updated),'function':function,'cell':cell.strip(),'credentials':'preserved'}
    if not apply:return {**report,'plan_only':True}
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup=database.parent/'account-backups';backup.mkdir(mode=0o700,exist_ok=True)
    saved=backup/(stamp+'-before-transfer.sqlite3')
    fd=os.open(saved,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600);os.close(fd)
    with closing(sqlite3.connect(database,timeout=30)) as db:
        with closing(sqlite3.connect(saved)) as snapshot:db.backup(snapshot)
        with db:
            db.execute('BEGIN IMMEDIATE')
            current=db.execute('SELECT body,assignments FROM user_accounts WHERE login=?',(login,)).fetchone()
            role=db.execute('SELECT function,cell FROM roles WHERE login=?',(login,)).fetchone()
            if current is None or tuple(current)!=original or (tuple(role) if role else None)!=previous_role:
                raise ValueError('O cadastro mudou durante a operação; recarregue antes de tentar novamente.')
            if previous_role and previous_role[0] in ('sch_direx','ch_direx') and function not in ('sch_direx','ch_direx'):
                if not db.execute("SELECT 1 FROM roles WHERE login<>? AND function IN ('sch_direx','ch_direx')",(login,)).fetchone():raise ValueError('Mantenha ao menos uma direção configurada.')
            db.execute('UPDATE user_accounts SET body=?,assignments=? WHERE login=?',(json.dumps(updated,ensure_ascii=False),json.dumps([assignment],ensure_ascii=False),login))
            db.execute('INSERT OR REPLACE INTO roles(login,function,cell) VALUES(?,?,?)',(login,function,cell.strip()))
            entry={'at':datetime.now(timezone.utc).isoformat(),'actor':{'login':getpass.getuser(),'name':'Operador do servidor'},'action':'transferir_cadastro',
                   'previous':public_profile(account),'result':public_profile(updated),'function':function,'cell':cell.strip()}
            db.execute('INSERT INTO audit(event_id,body) VALUES(NULL,?)',(json.dumps(entry,ensure_ascii=False),))
    return {**report,'changed':True,'backup':str(saved)}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--data-dir',type=Path,default=ROOT/'data');p.add_argument('--login',required=True)
    p.add_argument('--function',choices=tuple(FUNCTION_ROLES),required=True);p.add_argument('--cell',default='');p.add_argument('--apply',action='store_true')
    a=p.parse_args();print(json.dumps(transfer(a.data_dir,a.login,a.function,a.cell,a.apply),ensure_ascii=False,indent=2))
if __name__=='__main__':
    try:main()
    except (OSError,ValueError,sqlite3.Error) as e:raise SystemExit(str(e))
