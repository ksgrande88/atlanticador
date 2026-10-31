"""Temporary loopback-only visual preview. Synthetic accounts and sources only."""
from pathlib import Path as _ScriptPath
import sys as _ScriptSys
PROJECT_ROOT = _ScriptPath(__file__).resolve().parent.parent
_ScriptSys.path.insert(0, str(PROJECT_ROOT))
import argparse,json,secrets,sys,tempfile,threading,hashlib,io,zipfile,math
from datetime import datetime,timezone,timedelta
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
ROOT=PROJECT_ROOT
sys.path.insert(0,str(ROOT/'tests'))
from auth import Auth,password_hash
from situation import Situation
from sources import SourceStore
from serve import Handler

MONITOR=r"""<script>
(()=>{
 const box=document.createElement('div');box.id='preview-timing';box.setAttribute('role','status');box.style.cssText='position:fixed;z-index:1800;left:50%;bottom:145px;transform:translateX(-50%);max-width:90vw;padding:10px 14px;border:2px solid #f4d28b;border-radius:10px;background:#182b4cf5;color:#fff;font:14px sans-serif;text-align:center;pointer-events:none';box.textContent=__PREVIEW_INTRO__;document.body.append(box);
 const signature=()=>JSON.stringify((window.atlanticador?.getState().nodes||[]).filter(n=>n.officialId).map(n=>[n.officialId,n.officialState?.revision,n.officialState?.damage]));
 const original=window.fetch.bind(window);let sequence=0;
 window.fetch=async(...args)=>{
  const url=typeof args[0]==='string'?args[0]:args[0]?.url;
  let action;try{action=JSON.parse(args[1]?.body||'{}').action;}catch{}
  if(!url?.includes('/api/control/effects/')||!url.endsWith('/decision')||!['aprovar','efetivar_admin'].includes(action))return original(...args);
  const current=++sequence,started=performance.now(),before=signature();box.textContent='ENSAIO: enviando aprovação…';
  let response;try{response=await original(...args);}catch(error){box.textContent='ENSAIO: falha de conexão.';throw error;}
  const received=performance.now()-started;
  if(!response.ok){box.textContent='ENSAIO: aprovação recusada pelo servidor.';return response;}
  box.textContent=`ENSAIO: resposta em ${received.toFixed(0)} ms; aguardando atualização do estado…`;
  const check=()=>{
   if(current!==sequence)return;
   if(signature()!==before){requestAnimationFrame(()=>requestAnimationFrame(()=>{if(current===sequence)box.textContent=`ENSAIO: resposta ${received.toFixed(0)} ms | estado atualizado em ${(performance.now()-started).toFixed(0)} ms`; }));return;}
   if(performance.now()-started>15000){box.textContent=`ENSAIO: resposta ${received.toFixed(0)} ms; sem mudança de estado (verifique se falta outro check).`;return;}
   requestAnimationFrame(check);
  };requestAnimationFrame(check);return response;
 };
})();
</script>"""

def source(count,party):
    columns=math.ceil(math.sqrt(count));parts=[]
    for i in range(count):
        offset={'azul':0,'vermelho':.3,'direx':-.3}[party]
        x,y=-45+offset+(i%columns)*.05,-23+(i//columns)*.05
        if i%5==0:geometry=f'<LineString><coordinates>{x},{y} {x+.015},{y+.01}</coordinates></LineString>'
        elif i%5==4:geometry=f'<Polygon><outerBoundaryIs><LinearRing><coordinates>{x},{y} {x+.015},{y} {x+.015},{y+.015} {x},{y}</coordinates></LinearRing></outerBoundaryIs></Polygon>'
        else:geometry=f'<Point><coordinates>{x},{y}</coordinates></Point>'
        name='ALVO AZUL - OBSERVAR AQUI' if party=='azul' and i==1 else f'E{i+1:04d}'
        style='target' if party=='azul' and i==1 else 's'
        parts.append(f'<Placemark><name>{name}</name><styleUrl>#{style}</styleUrl>{geometry}</Placemark>')
    folder='0 LIMITES E ÁREAS' if party=='direx' else 'Mov Man'
    kml='<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Style id="s"><IconStyle><scale>0.6</scale><Icon><href>symbol.svg</href></Icon></IconStyle><LineStyle><color>ff885522</color><width>2</width></LineStyle><PolyStyle><color>44885522</color></PolyStyle></Style><Style id="target"><IconStyle><scale>2.8</scale><Icon><href>target.svg</href></Icon></IconStyle><LabelStyle><scale>1.4</scale></LabelStyle></Style><Folder><name>'+folder+'</name>'+''.join(parts)+'</Folder></Document></kml>'
    buffer=io.BytesIO()
    with zipfile.ZipFile(buffer,'w',zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('doc.kml',kml);archive.writestr('symbol.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 26"><rect x="2" y="2" width="32" height="22" fill="#8bd9f0" stroke="#152638" stroke-width="2"/></svg>')
        archive.writestr('target.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48"><rect x="3" y="3" width="58" height="42" fill="#f4d28b" stroke="#111111" stroke-width="4"/><path d="M3 3L61 45M61 3L3 45" stroke="#111111" stroke-width="3"/></svg>')
    return buffer.getvalue()

def prepare(directory,count):
    password=secrets.token_urlsafe(12);hashed=password_hash(password)
    definitions=[('adjunto','Adjunto ficticio','direx','adjunto'),('chefe','Chefe ficticio','direx','chefe_celula'),('direcao','Direcao ficticia','direx','ch_direx'),('azul','Consulta Azul','azul','leitor'),('vermelho','Consulta Vermelho','vermelho','leitor')]
    people={login:{'login':login,'name':'ENSAIO - '+name,'rank':'TESTE','party':party,'role':'leitor','enabled':True,'password_hash':hashed} for login,name,party,_ in definitions}
    (directory/'accounts.json').write_text(json.dumps({'accounts':list(people.values())}),encoding='utf-8')
    (directory/'sources.json').write_text(json.dumps({'sources':[{'id':p,'name':'ENSAIO '+p} for p in ('azul','vermelho','direx')]}),encoding='utf-8')
    auth=Auth(directory/'accounts.json');situation=Situation(directory,ROOT/'frontend/assets/status',auth.accounts,structured_map=True)
    with situation.transaction() as db:
        for login,_,_,function in definitions:
            db.execute('UPDATE roles SET function=?,cell=? WHERE login=?',(function,'ensaio' if function in ('adjunto','chefe_celula') else 'coordenacao',login))
    snapshots={p:source(count,p) for p in ('azul','vermelho','direx')}
    situation.freeze(people['direcao'],snapshots,{p:hashlib.sha256(raw).hexdigest() for p,raw in snapshots.items()})
    target=next(r for r in situation.catalog(people['direcao']) if r['source']=='azul' and r['name']=='ALVO AZUL - OBSERVAR AQUI')
    effect=situation.effect_create(people['adjunto']);effect=situation.effect_update(people['adjunto'],effect['id'],{'expected_revision':effect['revision'],'name':'ENSAIO 1 - mover e degradar Azul','description':'Apenas dados ficticios. Aprovar para verificar atualizacao JSON.','public_description':'Movimento e degradacao ficticios de 20%.','event_gdh':datetime.now(timezone(timedelta(hours=-3))).isoformat(timespec='minutes'),'operations':[{'element_id':target['id'],'expected_revision':0,'action':'mover','destination':[-44.88,-22.88]},{'element_id':target['id'],'expected_revision':0,'action':'degradar','amount':20}],'additions':[]})
    for login,action in [('adjunto','enviar'),('chefe','aprovar')]:effect=situation.effect_decide(people[login],effect['id'],{'expected_revision':effect['revision'],'action':action})
    sources=SourceStore(directory);sources.official=situation;auth.party_enabled=lambda:situation.closed
    return auth,sources,situation,{'password':password,'target_id':target['id'],'effect_id':effect['id'],'target_name':target['name']}

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--port',type=int,default=18860);parser.add_argument('--elements',type=int,default=16);parser.add_argument('--duration',type=int,default=0,help='Optional automatic stop in seconds');args=parser.parse_args()
    if not 0<=args.port<=65535 or not 2<=args.elements<=1500 or not 0<=args.duration<=3600:parser.error('Invalid port or element count')
    with tempfile.TemporaryDirectory(prefix='atlanticador-visual-') as temp:
        auth,sources,situation,details=prepare(Path(temp),args.elements)
        class PreviewHandler(Handler):
            def send_head(self):
                if self.path=='/viewer.html':
                    html=(ROOT/'frontend/viewer.html').read_text(encoding='utf-8')
                    user=self.auth.session(self.headers)['user']
                    intro='ENSAIO: observe o alvo amarelo. Azul atualiza automaticamente em ate 15 segundos.' if user['party']=='azul' else 'ENSAIO: observe o ALVO AZUL grande. O tempo aparecera apos Aprovar.'
                    monitor=MONITOR.replace('__PREVIEW_INTRO__',json.dumps(intro))
                    payload=html.replace('</body>',monitor+'</body>').encode('utf-8')
                    self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(payload)));self.end_headers()
                    return io.BytesIO(payload)
                return super().send_head()
        handler=partial(PreviewHandler,auth=auth,sources=sources,situation=situation,secure_cookie=False)
        with ThreadingHTTPServer(('127.0.0.1',args.port),handler) as server:
            stopped=threading.Event()
            def due():
                while not stopped.wait(1):
                    auth.expire_entries();situation.effects_due()
            worker=threading.Thread(target=due,daemon=True);worker.start()
            print('ENSAIO TEMPORARIO - nao e a aplicacao operacional.',flush=True)
            print('Logins: direcao, azul, vermelho, adjunto, chefe. Senha temporaria: '+details['password'],flush=True)
            print('PREVIEW_READY '+json.dumps({**details,'url':'http://127.0.0.1:'+str(server.server_port),'elements_per_source':args.elements}),flush=True)
            print('Ctrl+C encerra e remove somente os dados ficticios desta sessao.',flush=True)
            timer=threading.Timer(args.duration,server.shutdown) if args.duration else None
            if timer:timer.start()
            try:server.serve_forever()
            except KeyboardInterrupt:pass
            finally:
                if timer:timer.cancel()
                stopped.set();worker.join(timeout=5);sources.stop.set()
    return 0
if __name__=='__main__':raise SystemExit(main())
