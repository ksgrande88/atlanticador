"""Grant/revoke a narrowly scoped demonstration capability on the server's own account store."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse
from contextlib import closing
from datetime import datetime,timezone
import getpass
import json
import os
from pathlib import Path
import shutil
import sqlite3
from profile_store import stored_accounts
from profiles import party_of

ROOT=PROJECT_ROOT

def configure(data,login,enabled):
    data=Path(data);database=data/'situation.sqlite3';accounts=data/'accounts.json'
    timestamp=datetime.now(timezone.utc).isoformat();stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    backup=data/'account-backups';backup.mkdir(mode=0o700,exist_ok=True)
    if stored_accounts(database) is not None:
        with closing(sqlite3.connect(database)) as db:
            with closing(sqlite3.connect(backup/f'{stamp}-before-admin-demo.sqlite3')) as saved:db.backup(saved)
            with db:
                db.execute('BEGIN IMMEDIATE')
                row=db.execute('SELECT body FROM user_accounts WHERE login=?',(login,)).fetchone()
                if not row:raise ValueError('Conta não encontrada.')
                account=json.loads(row[0])
                if party_of(account)!='direx':raise ValueError('A permissão exige uma conta DIREx.')
                account['admin_demo']=enabled
                db.execute('UPDATE user_accounts SET body=? WHERE login=?',(json.dumps(account,ensure_ascii=False),login))
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='audit'").fetchone():
                    record={'at':timestamp,'actor':{'login':getpass.getuser(),'name':'Operador do servidor'},'action':'habilitar_admin_demo' if enabled else 'revogar_admin_demo','target':login,'scope':'efetivar imediatamente somente os próprios efeitos'}
                    db.execute('INSERT INTO audit(event_id,body) VALUES(NULL,?)',(json.dumps(record,ensure_ascii=False),))
    else:
        content=json.loads(accounts.read_text(encoding='utf-8'))
        account=next((a for a in content['accounts'] if a['login']==login),None)
        if not account:raise ValueError('Conta não encontrada.')
        if party_of(account)!='direx':raise ValueError('A permissão exige uma conta DIREx.')
        shutil.copy2(accounts,backup/f'{stamp}-before-admin-demo.json')
        account['admin_demo']=enabled
        temporary=accounts.with_suffix('.json.admin-tmp')
        temporary.write_text(json.dumps(content,ensure_ascii=False,indent=2),encoding='utf-8');os.replace(temporary,accounts)
        with (data/'admin-permissions.jsonl').open('a',encoding='utf-8') as log:
            log.write(json.dumps({'at':timestamp,'operator':getpass.getuser(),'login':login,'admin_demo':enabled},ensure_ascii=False)+'\n')
    return {'login':login,'admin_demo':enabled}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('login');parser.add_argument('--data-dir',type=Path,default=ROOT/'data');mode=parser.add_mutually_exclusive_group(required=True);mode.add_argument('--enable',action='store_true');mode.add_argument('--disable',action='store_true');args=parser.parse_args()
    try:result=configure(args.data_dir,args.login,args.enable)
    except (ValueError,OSError,sqlite3.Error) as error:parser.exit(1,str(error)+'\n')
    print(('Admin de demonstração habilitado: ' if result['admin_demo'] else 'Admin de demonstração revogado: ')+result['login'])
if __name__=='__main__':main()
