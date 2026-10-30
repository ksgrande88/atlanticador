"""Compare optimized confirmed-state payload with the saved pre-change implementation."""
import sys,json,time,hashlib,tempfile,importlib.util,statistics
from pathlib import Path
sys.path[:0]=['.','tests']
from benchmark_structured import source
import test_effect_workflow as fixtures
from situation import Situation
spec=importlib.util.spec_from_file_location('reference',sys.argv[1]);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
f=fixtures.EffectTests();f.setUp()
try:
 with tempfile.TemporaryDirectory(prefix='atl-confirmed-') as d:
  s=Situation(d,f.s.assets,lambda:f.people,structured_map=True);sources={p:source(1500,p) for p in ('azul','vermelho','direx')};s.freeze(f.people['ch'],sources,{p:hashlib.sha256(v).hexdigest() for p,v in sources.items()})
  with s.transaction() as db:
   rows=s.current_elements(db);targets=[r for r in rows.values() if r['source']=='vermelho'][:1000]
   for r in targets:r['confirmed']=True;db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(r),r['id']))
  timings={}
  for name,method in [('before',module.StructuredMap._map_sources),('after',type(s)._map_sources)]:
   samples=[]
   with s.transaction() as db:method(s,db,['azul'])
   for _ in range(8):
    t=time.perf_counter()
    with s.transaction() as db:payload=method(s,db,['azul'])
    samples.append((time.perf_counter()-t)*1000)
   timings[name]={'median_ms':statistics.median(samples),'samples':len(samples)}
   if name=='before':reference=payload
   else:assert payload==reference
  assert len(payload[0]['confirmed'])==1000 and len(payload)==1
  with s.transaction() as db:
   target=targets[0];target['anchor']=[-43.2,-22.2];target['revision']+=1;db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(target),target['id']))
  current=s.map_state(f.people['azul'])['sources'][0];changed=next(c for c in current['confirmed'] if c['state']['id']==target['id']);assert changed['state']['anchor']==[-43.2,-22.2] and changed['state']['revision']==1
  with s.transaction() as db:
   target['confirmed']=False;db.execute('UPDATE elements SET body=? WHERE id=?',(json.dumps(target),target['id']))
  revoked=s.map_state(f.people['azul'])['sources'][0];assert len(revoked['confirmed'])==999 and target['id'] not in {c['state']['id'] for c in revoked['confirmed']}
  result={'total_elements':4500,'confirmed_enemies':1000,'payload_identical':True,'movement_not_stale':True,'revocation_not_stale':True,'timings':timings};Path('output/integration/confirmed-cache.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
finally:f.tearDown()
