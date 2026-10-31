"""Offline isolated RPi validation bundle. No service/network configuration changes."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,hashlib,json,os,platform,shutil,subprocess,sys,tempfile,time
from datetime import datetime,timezone
from pathlib import Path

def verify(root):
    manifest=json.loads((root/'LAB-MANIFEST.json').read_text(encoding='utf-8'))
    for name,digest in manifest['files'].items():
        path=(root/name).resolve()
        if not path.is_relative_to(root) or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise ValueError('Bundle hash mismatch: '+name)
    if (root/'data').exists() or (root/'.git').exists():raise ValueError('Use the isolated bundle, never the working repository or operational directory')
    return manifest

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--check-only',action='store_true');parser.add_argument('--include-proxy',action='store_true',help='Also check synthetic IPv6 loopback forwarding');parser.add_argument('--output',type=Path);args=parser.parse_args()
    root=PROJECT_ROOT;manifest=verify(root)
    for path in root.rglob('*.py'):compile(path.read_text(encoding='utf-8-sig'),str(path),'exec')
    if args.check_only:print(json.dumps({'integrity':True,'python_syntax':True,'files':len(manifest['files']),'base':manifest['base']}));return 0
    target=(args.output or Path.home()/('atlanticador-lab-result-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ'))).resolve();target.mkdir(parents=True,exist_ok=False)
    result={'base':manifest['base'],'time_utc':datetime.now(timezone.utc).isoformat(),'machine':platform.machine(),'platform':platform.platform(),'python':sys.version,'phases':[],'passed':False,'synthetic_only':True}
    try:
        with tempfile.TemporaryDirectory(prefix='atlanticador-rpi-lab-') as temp:
            work=Path(temp)/'app';shutil.copytree(root,work,ignore=shutil.ignore_patterns('output','__pycache__','.git'))
            scratch=Path(temp)/'scratch';scratch.mkdir();env={**os.environ,'TMP':str(scratch),'TEMP':str(scratch),'TMPDIR':str(scratch),'PYTHONUTF8':'1','PYTHONDONTWRITEBYTECODE':'1'}
            phases=[('smoke',['tests/run_smoke.py']),('benchmark',['tests/benchmark_structured.py']),('resources',['tests/structured_resources.py'])]
            if args.include_proxy:phases.append(('ipv6-proxy',['tests/test_ipv6_proxy.py']))
            for name,arguments in phases:
                started=time.monotonic()
                with (target/(name+'.log')).open('w',encoding='utf-8') as log:
                    run=subprocess.run([sys.executable,*arguments],cwd=work,env=env,stdout=log,stderr=subprocess.STDOUT,timeout=600)
                row={'name':name,'exit_code':run.returncode,'seconds':time.monotonic()-started};result['phases'].append(row);print(json.dumps(row),flush=True)
                if run.returncode:raise RuntimeError('Phase failed: '+name)
            for name in ('benchmark.json','resources.json'):
                shutil.copyfile(work/'output/integration'/name,target/name)
            result['passed']=True
    except Exception as error:result['error']=str(error)
    finally:
        (target/'RESULTADO.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(str(target/'RESULTADO.json'),flush=True)
    return 0 if result['passed'] else 1
if __name__=='__main__':raise SystemExit(main())
