"""Full self-contained browser regression; no operational server or accounts."""
import os,subprocess,sys,json
from pathlib import Path
os.environ.setdefault('PYTHONUTF8','1')
os.environ.setdefault('PYTHONIOENCODING','utf-8')
root=Path(__file__).resolve().parents[1]
files=sorted((root/'tests').glob('*browser-check.mjs'))
# Explicit snapshot test requires private input; never infer or download that input.
files=[p for p in files if p.name!='official-snapshot-browser-check.mjs']
results=[]
for p in files:
 try:
  r=subprocess.run(['node',str(p)],cwd=root,env=os.environ,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',errors='replace',timeout=120)
  status='PASS' if r.returncode==0 else 'FAIL';output=r.stdout
 except subprocess.TimeoutExpired as e:status='TIMEOUT';output=str(e)
 results.append({'script':p.name,'status':status,'output':output});print(status,p.name,flush=True)
 (root/'output'/'v12-browser-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
print('TOTAL',len(results),'PASS',sum(r['status']=='PASS' for r in results),'FAIL',sum(r['status']!='PASS' for r in results))
sys.exit(any(r['status']!='PASS' for r in results))
