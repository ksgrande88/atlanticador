"""Bounded resource/concurrency experiment on generated fixtures only."""
import sys,time,json,tempfile,hashlib,gzip,threading,ctypes
from pathlib import Path
sys.path[:0]=[str(Path(__file__).resolve().parents[1]),str(Path(__file__).resolve().parent)]
from benchmark_structured import source,summary
from test_effect_workflow import EffectTests
from situation import Situation

def memory():
    if sys.platform!='win32':return None
    from ctypes import wintypes
    class Counters(ctypes.Structure):
        _fields_=[('cb',wintypes.DWORD),('PageFaultCount',wintypes.DWORD)]+[(n,ctypes.c_size_t) for n in ('PeakWorkingSetSize','WorkingSetSize','QuotaPeakPagedPoolUsage','QuotaPagedPoolUsage','QuotaPeakNonPagedPoolUsage','QuotaNonPagedPoolUsage','PagefileUsage','PeakPagefileUsage')]
    c=Counters();c.cb=ctypes.sizeof(c)
    kernel=ctypes.WinDLL('kernel32');kernel.GetCurrentProcess.restype=wintypes.HANDLE
    api=ctypes.WinDLL('psapi').GetProcessMemoryInfo;api.argtypes=[wintypes.HANDLE,ctypes.POINTER(Counters),wintypes.DWORD];api.restype=wintypes.BOOL
    if not api(kernel.GetCurrentProcess(),ctypes.byref(c),c.cb):raise ctypes.WinError()
    return {'rss_bytes':c.WorkingSetSize,'peak_rss_bytes':c.PeakWorkingSetSize}

fixture=EffectTests();fixture.setUp()
try:
 with tempfile.TemporaryDirectory(prefix='atl-resource-') as tmp:
    s=fixture.s=Situation(tmp,fixture.s.assets,lambda:fixture.people,structured_map=True)
    sources={p:source(1500,p) for p in ('azul','vermelho','direx')};s.freeze(fixture.people['ch'],sources,{p:hashlib.sha256(v).hexdigest() for p,v in sources.items()})
    before=memory();samples=[];growth=[]
    for i in range(30):
        target=fixture.target();e=fixture.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'mover','destination':[-44.9+i*.001,-22.9]}]);e=fixture.decision(e,'enviar','adj');e=fixture.decision(e,'aprovar','chief');t=time.perf_counter();fixture.decision(e,'aprovar','ch');samples.append((time.perf_counter()-t)*1000)
        if (i+1)%10==0:growth.append({'revisions':i+1,'database_bytes':s.path.stat().st_size,'memory':memory()})
    payload=json.dumps(s.map_state(fixture.people['azul']),ensure_ascii=False).encode();errors=[];latencies=[];barrier=threading.Barrier(4)
    def reader():
        try:
            barrier.wait(timeout=10)
            for _ in range(20):
                t=time.perf_counter();view=s.map_state(fixture.people['azul']);latencies.append((time.perf_counter()-t)*1000);assert len(view['sources'])==1 and view['sources'][0]['id']=='azul'
        except Exception as e:errors.append(repr(e))
    threads=[threading.Thread(target=reader) for _ in range(3)]
    for t in threads:t.start()
    barrier.wait(timeout=10);started=time.perf_counter();s.materialize_exports();elapsed=time.perf_counter()-started
    for t in threads:t.join(30)
    assert not errors and not any(t.is_alive() for t in threads),errors
    jobs=s.map_exports(fixture.people['ch'])['jobs'];assert len(jobs)==30 and all(j['status']=='done' for j in jobs)
    reopened=Situation(tmp,s.assets,lambda:fixture.people,structured_map=True);assert reopened.map_exports(fixture.people['ch'])['jobs']==jobs
    count=len(list((Path(tmp)/'situation-backups').glob('*.kmz')));reopened.materialize_exports();assert len(list((Path(tmp)/'situation-backups').glob('*.kmz')))==count
    result={'kind':'synthetic-local-bounded-resource-experiment','total_elements':4500,'revisions':30,'before_memory':before,'growth':growth,'approval':summary(samples),'json_bytes':len(payload),'gzip_json_bytes_for_comparison_only':len(gzip.compress(payload,mtime=0)),'concurrent_readers':3,'reads':len(latencies),'read_during_export':summary(latencies),'export_seconds':elapsed,'after_memory':memory(),'database_after_exports_bytes':s.path.stat().st_size,'backup_bytes':sum(p.stat().st_size for p in (Path(tmp)/'situation-backups').glob('*.kmz')),'reopen_and_idempotence':True,'errors':errors}
    output=Path('output/integration');output.mkdir(parents=True,exist_ok=True);(output/'resources.json').write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
finally:fixture.tearDown()
