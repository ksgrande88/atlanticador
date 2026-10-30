"""Controlled synthetic comparison; never reads operational data."""
import sys,json,time,statistics,tempfile,hashlib,io,zipfile,threading
from pathlib import Path
from unittest.mock import patch
sys.path[:0]=[str(Path(__file__).resolve().parents[1]),str(Path(__file__).resolve().parent)]
from situation import Situation
from test_effect_workflow import EffectTests
import official_kmz

def source(count,party):
    items=[]
    for i in range(count):
        x,y=-45+(i%50)*.01,-23+(i//50)*.01
        geometry=(f'<LineString><coordinates>{x},{y},0 {x+.005},{y+.005},0</coordinates></LineString>' if i%5==0 else f'<Point><coordinates>{x},{y},0</coordinates></Point>')
        items.append(f'<Placemark><name>Tropa {party} {i}</name><styleUrl>#s</styleUrl>{geometry}</Placemark>')
    raw='<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Style id="s"><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Folder><name>Mov Man</name>'+''.join(items)+'</Folder></Document></kml>'
    out=io.BytesIO()
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('doc.kml',raw);z.writestr('symbol.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="blue"/></svg>')
    return out.getvalue()

def summary(v):
    a=sorted(v);return {'median_ms':round(statistics.median(a),3),'p95_ms':round(a[min(len(a)-1,int(len(a)*.95))],3),'samples':len(a)}

def run(count,structured):
    fixture=EffectTests();fixture.setUp()
    try:
        with tempfile.TemporaryDirectory(prefix='atl-bench-') as tmp:
            s=fixture.s=Situation(tmp,fixture.s.assets,lambda:fixture.people,structured_map=structured)
            sources={p:source(count,p) for p in ('azul','vermelho','direx')}
            s.freeze(fixture.people['ch'],sources,{p:hashlib.sha256(v).hexdigest() for p,v in sources.items()})
            decisions=[];refresh=[];cpu=[];sizes=[]
            for i in range(8):
                target=fixture.target();e=fixture.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'mover','destination':[-44.9+i*.001,-22.9]}])
                e=fixture.decision(e,'enviar','adj');e=fixture.decision(e,'aprovar','chief')
                t=time.perf_counter();c=time.process_time();fixture.decision(e,'aprovar','ch');decisions.append((time.perf_counter()-t)*1000);cpu.append((time.process_time()-c)*1000)
                t=time.perf_counter()
                if structured:
                    payload=json.dumps(s.map_state(fixture.people['azul']),ensure_ascii=False).encode()
                else:payload=s.snapshot('azul')[0]
                refresh.append((time.perf_counter()-t)*1000);sizes.append(len(payload))
            result={'elements_per_source':count,'total_elements':count*3,'mode':'structured-v2' if structured else 'kmz','approval':summary(decisions),'approval_cpu':summary(cpu),'read_and_encode':summary(refresh),'payload_bytes':sizes[-1],'database_bytes':s.path.stat().st_size,'baseline_kmz_bytes':sum(map(len,sources.values()))}
            if structured:
                started=threading.Event();release=threading.Event();original=official_kmz.build_snapshots;errors=[]
                def slow(*a,**kw):
                    started.set()
                    if not release.wait(15):raise TimeoutError('benchmark release')
                    return original(*a,**kw)
                def worker():
                    try:s.materialize_exports()
                    except Exception as e:errors.append(str(e))
                with patch.object(official_kmz,'build_snapshots',slow):
                    thread=threading.Thread(target=worker);thread.start();assert started.wait(5)
                    try:
                        t=time.perf_counter();s.map_state(fixture.people['azul']);result['read_during_export_ms']=(time.perf_counter()-t)*1000
                        target=fixture.target();e=fixture.create(operations=[{'element_id':target['id'],'expected_revision':target['revision'],'action':'degradar','amount':1}]);fixture.approve(e)
                        result['approval_during_export']=True
                    finally:release.set();thread.join(60)
                assert not thread.is_alive() and not errors,errors
                jobs=s.map_exports(fixture.people['ch'])['jobs'];assert [j['status'] for j in jobs]==['done']*8+['pending']
                t=time.perf_counter();s.materialize_exports();result['last_export_ms']=(time.perf_counter()-t)*1000
                assert all(j['status']=='done' for j in s.map_exports(fixture.people['ch'])['jobs'])
                before=len(s.map_exports(fixture.people['ch'])['jobs']);s.materialize_exports();assert len(s.map_exports(fixture.people['ch'])['jobs'])==before
                result['bounded_batch_and_idempotence']=True
            return result
    finally:fixture.tearDown()

if __name__=='__main__':
    results=[]
    for n in (100,1500):
        for mode in (False,True):
            row=run(n,mode);results.append(row);print(json.dumps(row),flush=True)
    output=Path('output/integration');output.mkdir(parents=True,exist_ok=True)
    (output/'benchmark.json').write_text(json.dumps({'kind':'synthetic-local-python-api-no-network-or-pixels','results':results},indent=2),encoding='utf-8')
