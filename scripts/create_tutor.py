"""Create a read-only tutor with a private temporary password and first-login change.

Never overwrites an existing login. SQLite directory updates are transactional;
legacy JSON updates require the application to be stopped.
"""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,getpass,json,os,re,secrets,shutil,sqlite3,subprocess
from contextlib import closing
from datetime import datetime,timezone
from pathlib import Path
from auth import password_hash
from profile_store import stored_accounts
from profiles import public_profile
ROOT=PROJECT_ROOT

def private_text(path,text):
    fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,'w',encoding='utf-8') as output:output.write(text)

def create(directory,login='celpeixoto',name='PEIXOTO',rank='Cel',apply=False,credentials_dir=None,json_offline=False,initial_password=None):
    if not re.fullmatch('[a-z][a-z0-9]{2,49}',login):raise ValueError('Login invalido')
    if initial_password is not None and not initial_password:raise ValueError('Senha inicial vazia')
    directory=Path(directory);database=directory/'situation.sqlite3';path=directory/'accounts.json';migrated=stored_accounts(database)
    content=None
    if migrated is not None:accounts=migrated
    else:content=json.loads(path.read_text(encoding='utf-8'));accounts=content['accounts']
    existing=next((a for a in accounts if a['login']==login),None)
    if existing:
        if existing.get('party')!='tutor':raise ValueError('O login ja existe em outro perfil. Nenhuma conta foi alterada.')
        return {'created':False,'already_exists':True,'user':public_profile(existing),'enabled':existing.get('enabled',True),'password_changed':False}
    profile={'login':login,'name':name.strip(),'rank':rank,'party':'tutor','role':'leitor','enabled':True,'password_kind':'temporary','must_change_password':True}
    if not profile['name']:raise ValueError('Informe o nome')
    if not apply:return {'created':False,'plan':True,'store':'sqlite' if migrated is not None else 'json','user':public_profile(profile),'must_change_password':True}
    if migrated is None and not json_offline:raise ValueError('Cadastro JSON exige aplicacao parada para preservar alteracoes concorrentes. Nenhuma conta foi alterada.')
    stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ');backup=directory/'account-backups';backup.mkdir(mode=0o700,exist_ok=True)
    password=initial_password if initial_password is not None else secrets.token_urlsafe(18);account={**profile,'password_hash':password_hash(password)}
    credential=(Path(credentials_dir) if credentials_dir else Path.home())/f'credenciais-{login}-{stamp}.txt'
    private_text(credential,f'Login: {login}\nSenha temporaria: {password}\nPerfil: Tutor - somente leitura\nEntrada: DIREx\nTroca obrigatoria no primeiro login.\n')
    try:
        if migrated is not None:
            with closing(sqlite3.connect(database,timeout=30)) as db:
                saved=backup/f'{stamp}-before-tutor.sqlite3'
                with closing(sqlite3.connect(saved)) as snapshot:db.backup(snapshot)
                os.chmod(saved,0o600)
                with db:
                    db.execute('BEGIN IMMEDIATE')
                    if db.execute('SELECT 1 FROM user_accounts WHERE login=?',(login,)).fetchone():raise ValueError('O login foi criado por outra operacao. Nenhuma conta existente foi alterada.')
                    db.execute('INSERT INTO user_accounts(login,body,assignments) VALUES(?,?,?)',(login,json.dumps(account,ensure_ascii=False),'[]'))
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name='audit'").fetchone():
                        entry={'at':datetime.now(timezone.utc).isoformat(),'actor':{'login':getpass.getuser(),'name':'Operador do servidor'},'action':'criar_tutor','account':public_profile(account),'must_change_password':True}
                        db.execute('INSERT INTO audit(event_id,body) VALUES(NULL,?)',(json.dumps(entry,ensure_ascii=False),))
        else:
            saved=backup/f'{stamp}-before-tutor.json';shutil.copy2(path,saved);os.chmod(saved,0o600)
            # Re-read only in the stopped-service mode; preserve metadata and all other users.
            content=json.loads(path.read_text(encoding='utf-8'))
            if any(a['login']==login for a in content['accounts']):raise ValueError('O login ja existe; nenhuma conta existente foi alterada.')
            content['accounts'].append(account);temporary=directory/f'.accounts-tutor-{secrets.token_hex(8)}.tmp'
            try:private_text(temporary,json.dumps(content,ensure_ascii=False,indent=2));os.replace(temporary,path)
            finally:temporary.unlink(missing_ok=True)
    except BaseException:
        credential.unlink(missing_ok=True);raise
    return {'created':True,'user':public_profile(account),'must_change_password':True,'credentials_file':str(credential),'backup':str(saved),'store':'sqlite' if migrated is not None else 'json'}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--data-dir',type=Path,default=ROOT/'data');parser.add_argument('--login',default='celpeixoto');parser.add_argument('--name',default='PEIXOTO');parser.add_argument('--rank',default='Cel');parser.add_argument('--apply',action='store_true');parser.add_argument('--ask-password',action='store_true',help='Digitar senha inicial sem exibi-la no terminal');args=parser.parse_args()
    if hasattr(os,'getuid') and os.getuid()==0:parser.error('Execute como ksgrande88, sem sudo, para manter as credenciais privadas no usuario correto')
    os.umask(0o077);offline=False
    if args.apply and stored_accounts(args.data_dir/'situation.sqlite3') is None:
        state=subprocess.run(['systemctl','is-active','--quiet','atlanticador'])
        if state.returncode not in (3,4):parser.error('Pare somente atlanticador antes de alterar cadastro JSON; ou use o cadastro SQLite existente.')
        offline=True
    initial_password=getpass.getpass('Senha inicial: ') if args.apply and args.ask_password else None
    try:result=create(args.data_dir,args.login,args.name,args.rank,args.apply,json_offline=offline,initial_password=initial_password);print(json.dumps(result,ensure_ascii=False,indent=2))
    except (OSError,sqlite3.Error,ValueError) as error:parser.exit(1,str(error)+'\n')
if __name__=='__main__':main()
