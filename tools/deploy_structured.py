"""Apply a pinned ATLANTICADOR release with offline data backup and startup rollback.

Run as the application user. Only atlanticador and, when requested, its old
Cloudflare tunnel are managed; network services/configuration are never edited.
"""
import argparse,json,os,re,shutil,sqlite3,subprocess,sys,time,urllib.request,urllib.error
from datetime import datetime,timezone
from contextlib import closing
from pathlib import Path

ROOT=Path('/home/ksgrande88/atlanticador')
DROPIN=Path('/etc/systemd/system/atlanticador.service.d/90-structured-map.conf')
PUBLIC='https://[2804:14d:5c6f:f2cc:54f4:1cf4:6254:665f]'
OLD='ca157d07b76c2a6d27e2dfe22e30ae8915867e19'

def command(args,cwd=None):
    if args==['sudo','-v']:
        subprocess.run(args,cwd=cwd,check=True)
        return ''
    result=subprocess.run(args,cwd=cwd,text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if result.returncode:raise RuntimeError('Command failed: '+repr(args)+'\n'+result.stderr.strip())
    return result.stdout.strip()

def probe(url,expected):
    opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(url,timeout=5) as response:code=response.status
    except urllib.error.HTTPError as error:
        code=error.code;error.close()
    if code!=expected:raise RuntimeError(f'Health {url}: expected {expected}, got {code}')

class Deployment:
    def __init__(self,target,root=ROOT,dropin=DROPIN,run=command,expected_base=OLD,preserve_service=False):
        if not re.fullmatch('[0-9a-f]{40}',target):raise ValueError('Expected a full commit SHA')
        if not re.fullmatch('[0-9a-f]{40}',expected_base):raise ValueError('Expected a full base commit SHA')
        self.expected_base=expected_base;self.preserve_service=preserve_service
        self.target=target;self.root=Path(root).resolve();self.dropin=Path(dropin);self.run=run
        self.data=self.root/'data';self.backup=None;self.started=False;self.data_saved=False;self.dropin_created=False
    def git(self,*args):return self.run(['git',*args],cwd=self.root)
    def service(self,*args):return self.run(['sudo','systemctl',*args])
    def process_args(self,pid):return Path(f'/proc/{pid}/cmdline').read_bytes().rstrip(b'\0').decode().split('\0')
    def preflight(self):
        if not self.root.is_dir() or self.root.name!='atlanticador':raise RuntimeError('Unexpected checkout directory')
        if self.git('status','--porcelain'):raise RuntimeError('Checkout has local changes; nothing changed')
        self.old=self.git('rev-parse','HEAD')
        if self.old!=self.expected_base:raise RuntimeError('Current version differs from the confirmed production base')
        remote=self.git('remote','get-url','origin')
        if remote not in ('https://github.com/ksgrande88/atlanticador.git','git@github.com:ksgrande88/atlanticador.git'):raise RuntimeError('Unexpected Git origin')
        self.git('fetch','origin','main')
        if self.git('rev-parse','origin/main')!=self.target:raise RuntimeError('Remote main differs from pinned release')
        self.git('merge-base','--is-ancestor',self.old,self.target)
        info=self.run(['systemctl','show','atlanticador','--no-pager','-p','User','-p','WorkingDirectory','-p','MainPID','-p','ActiveState'])
        info=dict(line.split('=',1) for line in info.splitlines() if '=' in line)
        expected=['/usr/bin/python3','-u',str(self.root/'serve.py'),'--secure-cookie']+(['--structured-map'] if self.preserve_service else [])
        if info.get('User')!='ksgrande88' or info.get('WorkingDirectory')!=str(self.root) or info.get('ActiveState')!='active':raise RuntimeError('Application service differs from confirmed configuration')
        if self.process_args(int(info['MainPID']))!=expected:raise RuntimeError('Running arguments differ from confirmed configuration')
        if not self.preserve_service and (self.dropin.exists() or self.dropin.is_symlink()):raise RuntimeError('Deployment drop-in already exists; refusing to overwrite it')
        if self.data.is_symlink() or not self.data.is_dir() or (self.data/'situation.sqlite3').is_symlink() or not (self.data/'situation.sqlite3').is_file():raise RuntimeError('Expected local operational data directory/database not found')
        needed=sum(p.stat().st_size for p in self.data.rglob('*') if p.is_file() and not p.is_symlink())
        if shutil.disk_usage(self.root.parent).free<needed*2+100*1024*1024:raise RuntimeError('Not enough free space for backup and recovery')
        return {'root':str(self.root),'from':self.old,'to':self.target,'data':str(self.data),'public_url':PUBLIC,'restart_only':'atlanticador.service','preserve_service_configuration':self.preserve_service}
    def save_backup(self):
        stamp=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        parent=self.root.parent/'atlanticador-backups';parent.mkdir(mode=0o700,exist_ok=True)
        self.backup=parent/stamp;self.backup.mkdir(mode=0o700)
        (self.backup/'unit-before.txt').write_text(self.run(['systemctl','cat','atlanticador','--no-pager']),encoding='utf-8')
        (self.backup/'deployment.json').write_text(json.dumps({'root':str(self.root),'old':self.old,'target':self.target,'dropin':str(self.dropin),'public':PUBLIC},indent=2),encoding='utf-8')
    def write_dropin(self):
        if self.preserve_service:return
        source=self.backup/'90-structured-map.conf'
        source.write_text('[Service]\nExecStart=\nExecStart=/usr/bin/python3 -u "'+str(self.root/'serve.py')+'" --secure-cookie --structured-map\n',encoding='utf-8')
        self.run(['sudo','install','-d','-m','755',str(self.dropin.parent)])
        # Mark ownership first so an interrupted install also triggers recovery.
        self.dropin_created=True
        self.run(['sudo','install','-m','644',str(source),str(self.dropin)])
    def health(self):
        deadline=time.monotonic()+45;error=None
        while time.monotonic()<deadline:
            try:
                probe('http://127.0.0.1:8787/',200)
                probe('http://127.0.0.1:8787/api/session',401)
                probe('http://127.0.0.1:8787/api/map-state',401)
                probe(PUBLIC+'/',200);probe(PUBLIC+'/api/session',401)
                pid=int(self.run(['systemctl','show','atlanticador','-p','MainPID','--value']))
                if '--structured-map' not in self.process_args(pid):raise RuntimeError('New process is not in structured mode')
                return
            except Exception as exc:error=exc;time.sleep(1)
        raise RuntimeError('Startup/public HTTPS verification failed: '+str(error))
    def rollback(self):
        self.service('stop','atlanticador')
        if self.git('status','--porcelain'):raise RuntimeError('Concurrent checkout edits found; manual recovery required at '+str(self.backup))
        if self.git('rev-parse','HEAD') not in (self.old,self.target):raise RuntimeError('Checkout version changed; manual recovery required')
        self.git('reset','--hard',self.old)
        if self.dropin_created and (self.dropin.exists() or self.dropin.is_symlink()):
            self.run(['sudo','mv','--',str(self.dropin),str(self.backup/'failed-structured-map.conf')])
        if self.data_saved:
            if self.data.is_symlink():raise RuntimeError('Data path changed; manual recovery required')
            if self.data.exists():self.data.rename(self.backup/'failed-data')
            shutil.copytree(self.backup/'data',self.data,symlinks=True)
        self.service('daemon-reload');self.service('start','atlanticador')
    def apply(self,retire_cloudflare=False):
        if self.preserve_service and retire_cloudflare:raise ValueError('update-only does not change the tunnel')
        self.run(['sudo','-v']);self.save_backup()
        print('BACKUP_DIRECTORY '+str(self.backup),flush=True)
        try:
            # Recheck immediately before stopping the application.
            if self.git('status','--porcelain') or self.git('rev-parse','HEAD')!=self.old:raise RuntimeError('Checkout changed during preflight')
            print('1/5 Parando somente ATLANTICADOR para backup consistente.',flush=True)
            self.started=True;self.service('stop','atlanticador')
            print('2/5 Copiando dados privados para o backup local.',flush=True)
            shutil.copytree(self.data,self.backup/'data',symlinks=True);self.data_saved=True
            with closing(sqlite3.connect((self.backup/'data/situation.sqlite3').as_uri()+'?mode=ro',uri=True)) as db:
                if db.execute('PRAGMA quick_check').fetchone()[0]!='ok':raise RuntimeError('Backup database failed integrity check')
            print('3/5 Atualizando o codigo e preservando o modo estruturado.' if self.preserve_service else '3/5 Atualizando a versao e ativando structured-v2.',flush=True)
            self.git('merge','--ff-only',self.target)
            self.write_dropin();self.service('daemon-reload');self.service('start','atlanticador')
            print('4/5 Conferindo inicializacao e HTTPS direto.',flush=True)
            self.health()
        except BaseException as error:
            recovery=None
            if self.started:
                try:self.rollback();recovery='previous code, data and application service restored'
                except BaseException as rollback_error:recovery='MANUAL RECOVERY REQUIRED: '+str(rollback_error)
            (self.backup/'result.json').write_text(json.dumps({'passed':False,'error':str(error),'recovery':recovery},indent=2),encoding='utf-8')
            raise RuntimeError(str(error)+'; '+str(recovery)) from error
        result={'passed':True,'commit':self.target,'backup':str(self.backup),'structured_map':True,'https_direct':True,'cloudflare_retired':False}
        if retire_cloudflare:
            # Application is already healthy. Tunnel failure must not roll back live data.
            try:
                print('5/5 Retirando o tunel Cloudflare apos confirmar HTTPS direto.',flush=True)
                self.service('disable','--now','atlanticador-tunnel')
                result['cloudflare_retired']=True
            except Exception as error:result['cloudflare_error']=str(error)
        (self.backup/'result.json').write_text(json.dumps(result,indent=2),encoding='utf-8');return result

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--target',required=True);parser.add_argument('--apply',action='store_true');parser.add_argument('--retire-cloudflare',action='store_true');parser.add_argument('--update-only',action='store_true',help='Update code/data with the existing structured service configuration');parser.add_argument('--expected-base',help='Required full current commit SHA for update-only');args=parser.parse_args()
    if sys.platform!='linux':parser.error('Run only on the Raspberry/Linux, as ksgrande88')
    if os.getuid()==0:parser.error('Run as ksgrande88; privileged actions use sudo separately')
    if args.update_only and not args.expected_base:parser.error('--update-only requires --expected-base')
    if args.update_only and args.retire_cloudflare:parser.error('--update-only does not change the tunnel')
    os.umask(0o077)
    deployment=Deployment(args.target,expected_base=args.expected_base or OLD,preserve_service=args.update_only);print(json.dumps(deployment.preflight(),indent=2),flush=True)
    if not args.apply:print('PLAN ONLY: no application/configuration/data changes.');return 0
    result=deployment.apply(args.retire_cloudflare);print(json.dumps(result,indent=2),flush=True)
    return 0 if result['passed'] and (not args.retire_cloudflare or result['cloudflare_retired']) else 2
if __name__=='__main__':raise SystemExit(main())
