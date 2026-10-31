"""One-time DIREx password-change campaign; no password is reset or disclosed."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,json,sqlite3,getpass,os,shutil
from pathlib import Path
from contextlib import closing
from datetime import datetime,timezone
from profile_store import stored_accounts
from profiles import party_of

CAMPAIGN='direx-2026-10-29-final'
ROOT=PROJECT_ROOT

def require_change(directory,apply=False):
    directory=Path(directory);database=directory/'situation.sqlite3';path=directory/'accounts.json'
    migrated=stored_accounts(database)
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');at=datetime.now(timezone.utc).isoformat()
    if migrated is not None:
        with closing(sqlite3.connect(database)) as db:
            if db.execute('SELECT 1 FROM profile_meta WHERE key=?',(CAMPAIGN,)).fetchone():return {'applied':False,'already_applied':True,'accounts':0}
            targets=[(login,json.loads(body)) for login,body in db.execute('SELECT login,body FROM user_accounts') if party_of(json.loads(body))=='direx']
            if not apply:return {'applied':False,'accounts':len(targets)}
            backup=directory/'account-backups';backup.mkdir(mode=0o700,exist_ok=True)
            with closing(sqlite3.connect(backup/f'{stamp}-before-direx-passwords.sqlite3')) as saved:db.backup(saved)
            with db:
                db.execute('BEGIN IMMEDIATE')
                if db.execute('SELECT 1 FROM profile_meta WHERE key=?',(CAMPAIGN,)).fetchone():return {'applied':False,'already_applied':True,'accounts':0}
                # Read fresh bodies inside the transaction to preserve concurrent credential changes.
                targets=[(login,json.loads(body)) for login,body in db.execute('SELECT login,body FROM user_accounts') if party_of(json.loads(body))=='direx']
                for login,account in targets:
                    account['must_change_password']=True
                    db.execute('UPDATE user_accounts SET body=? WHERE login=?',(json.dumps(account,ensure_ascii=False),login))
                db.execute('INSERT INTO profile_meta(key,value) VALUES(?,?)',(CAMPAIGN,at))
                if db.execute("SELECT 1 FROM sqlite_master WHERE name='audit'").fetchone():
                    record={'at':at,'actor':{'login':getpass.getuser(),'name':'Operador do servidor'},'action':'exigir_troca_senha_direx','campaign':CAMPAIGN,'accounts':[login for login,_ in targets]}
                    db.execute('INSERT INTO audit(event_id,body) VALUES(NULL,?)',(json.dumps(record,ensure_ascii=False),))
    else:
        content=json.loads(path.read_text(encoding='utf-8'))
        if CAMPAIGN in content.get('password_change_campaigns',{}):return {'applied':False,'already_applied':True,'accounts':0}
        targets=[a for a in content['accounts'] if party_of(a)=='direx']
        if not apply:return {'applied':False,'accounts':len(targets)}
        backup=directory/'account-backups';backup.mkdir(mode=0o700,exist_ok=True);shutil.copy2(path,backup/f'{stamp}-before-direx-passwords.json')
        for account in targets:account['must_change_password']=True
        content.setdefault('password_change_campaigns',{})[CAMPAIGN]=at
        temp=path.with_suffix('.json.rotation-tmp');temp.write_text(json.dumps(content,ensure_ascii=False,indent=2),encoding='utf-8');os.replace(temp,path)
    return {'applied':True,'accounts':len(targets),'campaign':CAMPAIGN}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--data-dir',type=Path,default=ROOT/'data');parser.add_argument('--apply',action='store_true');args=parser.parse_args()
    try:print(json.dumps(require_change(args.data_dir,args.apply),ensure_ascii=False,indent=2))
    except Exception as error:parser.exit(1,str(error)+'\n')
if __name__=='__main__':main()
