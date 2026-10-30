// Ten structured-state checks: disposable database, real approvals and browser rendering.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {randomBytes,pbkdf2Sync,createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,realpathSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const require=createRequire(import.meta.url);
const root=resolve(process.env.ATLANTICADOR_LAB_ROOT||'.');
assert(existsSync(join(root,'serve.py')),'Set ATLANTICADOR_LAB_ROOT to an isolated complete copy with the overlay applied.');
const {chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require(join(root,'frontend/vendor/fflate/fflate.js'));
const python=process.env.ATLANTICADOR_PYTHON||'python';
const mobile=process.env.ATLANTICADOR_MOBILE==='1';
const extraCount=Number(process.env.ATLANTICADOR_EXTRA_FEATURES||0);
assert(Number.isInteger(extraCount)&&extraCount>=0&&extraCount<=5000);
const directory=mkdtempSync(join(tmpdir(),'atlanticador-structured59-'));
const artifacts=resolve(process.env.ATLANTICADOR_TEST_ARTIFACTS||join(root,'output/structured59'));
mkdirSync(artifacts,{recursive:true});
const password=randomBytes(24).toString('hex'),salt=randomBytes(24);
const hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const people=[['adj','Adjunto fictício','adjunto'],['chief','Chefe fictício','chefe_celula'],['final','Direção fictícia','ch_direx'],['party','Partido fictício','leitor'],['red','Partido vermelho fictício','leitor']];
writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(([login,name])=>({login,name,rank:'Teste',party:login==='party'?'azul':login==='red'?'vermelho':'direx',role:'leitor',password_hash:hash}))}));
const cache=join(directory,'kmz-cache');mkdirSync(cache);
writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:'Fonte fictícia '+id}))}));
for(const [index,id] of ['azul','vermelho','direx'].entries()){
 const extras=Array.from({length:extraCount},(_,i)=>`<Placemark><name>Fixture ${i}</name>${i%3===0?'<LineString><coordinates>-43,-22 -43.01,-22.01</coordinates></LineString>':i%3===1?'<Point><coordinates>-43.02,-22.02</coordinates></Point>':'<Polygon><outerBoundaryIs><LinearRing><coordinates>-43,-22 -43.01,-22 -43.01,-22.01 -43,-22</coordinates></LinearRing></outerBoundaryIs></Polygon>'}</Placemark>`).join('');
 const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa fictícia ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-index*.1},-22,0</coordinates></Point></Placemark>${extras}</Folder></Document></kml>`;
 const bytes=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><script>window.__unsafeSymbol=1</script><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/></svg>')}),version=createHash('sha256').update(bytes).digest('hex');
 writeFileSync(join(cache,`${id}-${version}.kmz`),bytes);
 writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:new Date().toISOString(),checked_at:new Date().toISOString()}));
}
const seed=spawnSync(python,['-B','-c',`import json,sys
from pathlib import Path
from situation import Situation
d=Path(sys.argv[1]);people={a['login']:a for a in json.loads((d/'accounts.json').read_text())['accounts']}
s=Situation(d,Path('frontend/assets/status'),lambda:people)
with s.transaction() as db:
 for login,function in [('adj','adjunto'),('chief','chefe_celula'),('final','ch_direx')]:
  db.execute('UPDATE roles SET function=?,cell=? WHERE login=?',(function,'laboratorio' if login!='final' else 'coordenação',login))
`,directory],{cwd:root,encoding:'utf8',windowsHide:true});
assert.equal(seed.status,0,seed.stderr);
// Read an ephemeral loopback port without changing the application server.
const boot=`import sys
from http.server import ThreadingHTTPServer as Base
import serve
from situation import Situation, SituationError
from pathlib import Path
original_publish=Situation._publish
publish_calls=0
def counted_publish(self,*args,**kwargs):
 global publish_calls
 publish_calls+=1
 print('LAB_PUBLISH='+str(publish_calls),flush=True)
 fault=self.directory/'fail-export-once'
 if fault.exists():
  remaining=int(fault.read_text())
  if remaining==1:
   fault.unlink()
   raise SituationError('Falha de geracao simulada',503)
  fault.write_text(str(remaining-1))
 return original_publish(self,*args,**kwargs)
Situation._publish=counted_publish
class Server(Base):
 def __init__(self,*args,**kwargs):
  super().__init__(*args,**kwargs)
  print('LAB_PORT='+str(self.server_address[1]),flush=True)
serve.ThreadingHTTPServer=Server
serve.main()
`;
const child=spawn(python,['-B','-u','-c',boot,'--port','0','--data-dir',directory,'--no-sync','--structured-map'],{cwd:root,windowsHide:true});
let browser,checks=0,currentCheck=0;
const report=[],pageErrors=[];let serverOutput='';
child.stdout.on('data',b=>{serverOutput+=b;});child.stderr.on('data',b=>{serverOutput+=b;});
const pass=(name,detail={})=>{checks++;report.push({check:currentCheck,name,...detail});writeFileSync(join(artifacts,'progresso-ultima-execucao.json'),JSON.stringify(report,null,2));console.log('PASS',currentCheck,name);};
const selected=process.env.ATLANTICADOR_CHECKS?.split(',').map(Number);
const run=async(number,action)=>{if(!selected||selected.includes(number)){currentCheck=number;await action();}};
try{
 const port=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Servidor não iniciou: '+serverOutput.slice(-1200))),10000);const inspect=()=>{const match=serverOutput.match(/LAB_PORT=(\d+)/);if(match){clearTimeout(timer);child.stdout.off('data',inspect);resolve(Number(match[1]));}};child.stdout.on('data',inspect);child.once('error',reject);inspect();});
 const url=`http://127.0.0.1:${port}`,builds=()=>Number([...serverOutput.matchAll(/LAB_PUBLISH=(\d+)/g)].at(-1)?.[1]||0);
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 async function pageFor(login){const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:950},isMobile:mobile,hasTouch:mobile}),page=await context.newPage();page.on('pageerror',e=>pageErrors.push(e.message));await page.route(/^https:\/\//,route=>route.abort());assert((await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}})).ok());await page.goto(url+'/mapa');await page.waitForFunction(min=>window.atlanticador?.getState().features.length>=min,login==='party'||login==='red'?1:3);await page.selectOption('#basemap','none');return page;}
 async function raw(page,path,body){const session=await(await page.request.get(url+'/api/session')).json();return body===undefined?page.request.get(url+path):page.request.post(url+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:body});}
 async function api(page,path,body){const response=await raw(page,'/api/control/'+path,body);assert(response.ok(),await response.text());return response.json();}
 async function state(page){const response=await raw(page,'/api/map-state');assert(response.ok(),await response.text());return response.json();}
 async function refresh(page){await page.evaluate(()=>window.atlanticador.refreshSources());}
 async function choose(page,name){if(!await page.locator('#effects-panel').isVisible())await page.locator('#edit-situation').click();await refresh(page);await page.locator('.effect-name').filter({hasText:name}).click();}
 async function displayed(page,id,enemy=false){return page.evaluate(({id,enemy})=>{const s=window.atlanticador.getState(),n=s.nodes.find(n=>n.officialId===id&&!!n.confirmedEnemy===enemy);return n?{node:n,features:s.features.filter(f=>f.layerId===n.id)}:null;},{id,enemy});}
 const final=await pageFor('final'),adj=await pageFor('adj'),chief=await pageFor('chief');
 const sources=(await(await final.request.get(url+'/api/sources')).json()).sources;await api(final,'freeze',{expected_versions:Object.fromEntries(sources.map(s=>[s.id,s.version]))});await Promise.all([refresh(final),refresh(adj),refresh(chief)]);assert.equal(builds(),1);
 const party=await pageFor('party'),red=await pageFor('red'),catalog=(await api(adj,'elements')).elements,blue=catalog.find(e=>e.source==='azul'),enemy=catalog.find(e=>e.source==='vermelho');
 async function create(name,operations=[],additions=[]){let e=await api(adj,'effects',{});e=await api(adj,'effects/'+e.id+'/revise',{expected_revision:e.revision,name,description:'SEGREDO_INTERNO_DE_TESTE',public_description:'Resumo público fictício',event_gdh:'2026-10-29T10:00:00-03:00',operations,additions});return api(adj,'effects/'+e.id+'/decision',{action:'enviar',expected_revision:e.revision});}
 async function approve(e,ui=false){e=await api(chief,'effects/'+e.id+'/decision',{action:'aprovar',expected_revision:e.revision});if(ui){await choose(final,e.name);if(mobile)await final.screenshot({path:join(artifacts,'aprovacao-mobile.png')});await final.getByRole('button',{name:'Aprovar',exact:true}).click();await final.waitForFunction(()=>!document.querySelector('#effects-workspace').classList.contains('is-processing-decision'));return (await api(final,'effects')).effects.find(row=>row.id===e.id);}return api(final,'effects/'+e.id+'/decision',{action:'aprovar',expected_revision:e.revision});}
 const requests=[];for(const page of [party,red,final])page.on('request',request=>requests.push(new URL(request.url()).pathname));
 await run(1,async()=>{const anonymous=await browser.newContext();assert.equal((await anonymous.request.get(url+'/api/map-state')).status(),401);assert.equal((await anonymous.request.get(url+'/api/control/map-exports')).status(),401);assert.equal((await raw(party,'/api/control/map-exports')).status(),403);assert.equal((await raw(party,'/api/control/map-exports/materialize',{})).status(),403);for(const path of ['/api/map-baseline/vermelho','/api/kmz/vermelho'])assert.equal((await raw(party,path)).status(),403);assert.equal((await raw(party,'/api/map-symbol/'+enemy.id)).status(),404);const blueView=await state(party);assert.equal(blueView.sources.length,1);assert.equal(blueView.sources[0].confirmed.length,0);assert(!JSON.stringify(blueView).includes(enemy.id));pass('Sessão, segregação e bloqueio de adversário não confirmado e da fila privada');});
 requests.length=0;const moved=await approve(await create('Movimento e degradação base',[{element_id:blue.id,expected_revision:0,action:'mover',destination:[-43.2,-22.1]},{element_id:blue.id,expected_revision:0,action:'degradar',amount:20}]),true);await refresh(party);
 await run(2,async()=>{if(extraCount>=120){const response=await party.request.get(url+'/api/map-state',{headers:{'Accept-Encoding':'gzip'}});assert.equal(response.headers()['content-encoding'],'gzip');assert(response.headers()['server-timing']?.startsWith('app;dur='));assert.equal((await response.json()).schema,2);}const shown=await displayed(party,blue.id);assert.deepEqual(shown.features[0].vertices[0].coord,[-43.2,-22.1]);assert.equal(shown.node.officialState.damage,20);assert.equal(moved.approvals.length,2);assert.equal(builds(),1);assert(!requests.some(p=>p.startsWith('/api/kmz/')||p.startsWith('/api/map-baseline/')));const jobs=(await api(final,'map-exports')).jobs;assert.equal(jobs.length,1);assert.equal(jobs[0].status,'pending');pass('Aprovação real atualiza estado por JSON e grava primeira revisão sem gerar KMZ');});
 const items=[{kind:'point',source:'azul',name:'Calunga azul adicionada',coordinates:[[-43.22,-22.12]],designation:'101',nature:'Infantaria',echelon:'II'}, {kind:'point',source:'vermelho',name:'Calunga vermelha adicionada',coordinates:[[-43.12,-22.02]],designation:'202',nature:'Infantaria',echelon:'II'}, {kind:'line',source:'vermelho',name:'Linha vermelha secreta',coordinates:[[-43.1,-22],[-43.15,-22.05]]}, {kind:'area',source:'azul',name:'Área azul adicionada',coordinates:[[-43.23,-22.13],[-43.25,-22.13],[-43.25,-22.15]],style:{fill:'#2277aa',fillOpacity:.3}}, {kind:'arrow',source:'azul',name:'Seta azul adicionada',coordinates:[[-43.22,-22.12],[-43.27,-22.17]]}, {kind:'layer',source:'azul',name:'Camada vazia adicionada',coordinates:[]}];
 requests.length=0;const addition=await approve(await create('Adições estruturadas',[],items));await Promise.all([refresh(final),refresh(party),refresh(red)]);const ownAdded=addition.additions.find(a=>a.source==='azul'&&a.kind==='point'),enemyAdded=addition.additions.find(a=>a.source==='vermelho'&&a.kind==='point');
 await run(3,async()=>{const own=(await state(party)).sources[0],opposite=(await state(red)).sources[0];assert.equal(own.additions.length,4);assert.equal(opposite.additions.length,2);assert(!JSON.stringify(own).includes('Linha vermelha secreta'));assert(!JSON.stringify(own).includes('SEGREDO_INTERNO_DE_TESTE'));const point=await displayed(party,ownAdded.id);assert.equal(point.node.style.image.type,'svg');assert(point.node.style.image.data.includes('101'));const scene=await party.evaluate(()=>window.atlanticador.getState());assert(scene.nodes.some(n=>n.name==='Camada vazia adicionada'));assert(scene.nodes.some(n=>n.type==='area'&&n.name==='Área azul adicionada'));assert(scene.nodes.some(n=>n.style?.arrows==='end'));assert.equal(builds(),1);assert(!requests.some(p=>p.startsWith('/api/kmz/')||p.startsWith('/api/map-baseline/')));pass('Ponto com calunga, linha, área, seta e camada vazia passam por JSON sem transporte KMZ');});
 requests.length=0;const confirmation=await approve(await create('Confirmar inimigos',[{element_id:enemy.id,expected_revision:0,action:'confirmar'},{element_id:enemyAdded.id,expected_revision:0,action:'confirmar'}]));await Promise.all([refresh(party),refresh(red),refresh(final)]);
 await run(4,async()=>{const data=(await state(party)).sources[0];assert.equal(data.confirmed.length,2);assert(!JSON.stringify(data).includes('Linha vermelha secreta'));assert(!JSON.stringify(data).includes('SEGREDO_INTERNO_DE_TESTE'));assert.equal((await raw(party,'/api/map-baseline/vermelho')).status(),403);const base=await displayed(party,enemy.id,true),newPoint=await displayed(party,enemyAdded.id,true);assert(base&&newPoint);assert(!base.node.style.image.data.includes('<script'));assert(!base.node.style.image.data.includes('__unsafeSymbol'));assert.equal(await party.evaluate(()=>window.__unsafeSymbol),undefined);assert.equal(newPoint.node.style.image.type,'svg');assert.equal(builds(),1);assert(!requests.some(p=>p.startsWith('/api/kmz/')||p.startsWith('/api/map-baseline/')));pass('Espelhos confirmados chegam por JSON com símbolos sanitizados e sem liberar base adversária');});
 requests.length=0;const enemyUpdate=await approve(await create('Atualizar inimigo confirmado',[{element_id:enemy.id,expected_revision:1,action:'mover',destination:[-43.4,-22.25]},{element_id:enemy.id,expected_revision:1,action:'degradar',amount:35}]));await Promise.all([refresh(party),refresh(red)]);
 await run(5,async()=>{assert.equal((await state(party)).sources[0].updated_at,enemyUpdate.effective_at);const shown=await displayed(party,enemy.id,true),own=await displayed(red,enemy.id);assert.deepEqual(shown.features[0].vertices[0].coord,[-43.4,-22.25]);assert.equal(shown.node.officialState.damage,35);assert.deepEqual(shown.node.officialState,own.node.officialState);assert.equal(builds(),1);assert(!requests.some(p=>p.startsWith('/api/kmz/')||p.startsWith('/api/map-baseline/')));await party.evaluate(async()=>{const map=window.atlanticador.setView([-22.12,-43.32],9);map.stop();map.setView([-22.12,-43.32],9,{animate:false});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});const area=addition.additions.find(a=>a.kind==='area');assert(await party.locator(`[data-official-id="${area.id}"][data-fid]`).count()>0);assert(await party.locator(`[data-official-id="${ownAdded.id}"][data-fid]`).count()>0);if(mobile&&await party.locator('#layers-panel.is-open').count())await party.locator('#close-layers').click();await party.screenshot({path:join(artifacts,'adicoes-e-inimigos-confirmados.png')});writeFileSync(join(artifacts,'prova-sem-kmz.json'),JSON.stringify({buildsAfterFourRevisions:builds(),requests,state:await state(party)},null,2));pass('Adversário confirmado acompanha movimento e degradação sem geração ou download KMZ');});
 const dbCheck=script=>{const result=spawnSync(python,['-B','-c',script,directory],{cwd:root,encoding:'utf8',windowsHide:true});assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);};
 await run(6,async()=>{const recovered=dbCheck(`import json,sys
from pathlib import Path
from situation import Situation
d=Path(sys.argv[1]);accounts={a['login']:a for a in json.loads((d/'accounts.json').read_text())['accounts']}
s=Situation(d,Path('frontend/assets/status'),lambda:accounts,structured_map=True)
print(json.dumps(s.map_exports(accounts['final'])))`);assert.equal(recovered.jobs.length,4);assert(recovered.jobs.every(j=>j.status==='pending'));assert.deepEqual(recovered.jobs.map(j=>j.revision),[1,2,3,4]);assert(recovered.jobs.every(j=>!('states' in j)&&!('effects' in j)));assert.equal(builds(),1);pass('Quatro revisões imutáveis e pendentes sobrevivem à reabertura em outro processo');});
 const counts=()=>dbCheck(`import json,sqlite3,sys
from pathlib import Path
with sqlite3.connect(Path(sys.argv[1])/'situation.sqlite3') as d:print(json.dumps([d.execute('SELECT count(*) FROM snapshots').fetchone()[0],d.execute('SELECT count(*) FROM publications').fetchone()[0]]))`);
 const initialCounts=counts();
 await run(7,async()=>{writeFileSync(join(directory,'fail-export-once'),'2');const response=await raw(final,'/api/control/map-exports/materialize',{});assert.equal(response.status(),503);assert.equal(counts()[1],initialCounts[1]+1);assert.deepEqual((await api(final,'map-exports')).jobs.map(j=>j.status),['done','pending','pending','pending']);pass('Falha no segundo KMZ preserva primeira revisão e conserva trabalhos restantes para retomada');});
 await run(8,async()=>{const before=builds(),current=await state(party),result=await api(final,'map-exports/materialize',{});assert(result.jobs.every(j=>j.status==='done'&&j.direx_version));assert.equal(builds()-before,3);const beforeCounts=counts();assert.equal(new Set(result.jobs.map(j=>j.direx_version)).size,4);const exports=dbCheck(`import json,sqlite3,sys,base64
from pathlib import Path
with sqlite3.connect(Path(sys.argv[1])/'situation.sqlite3') as db:
 rows=db.execute('SELECT m.revision,s.data FROM map_exports m JOIN snapshots s ON s.version=m.direx_version ORDER BY m.revision').fetchall()
 print(json.dumps([{'revision':r,'data':base64.b64encode(data).decode()} for r,data in rows]))`);const text=exports.map(e=>{const files=zip.unzipSync(Buffer.from(e.data,'base64'));return zip.strFromU8(files['doc.kml']);});assert(!text[0].includes('Calunga azul adicionada'));assert(text[1].includes('Calunga azul adicionada'));assert(text[2].includes('Posicoes inimigas confirmadas'));assert(text[3].includes('-43.4,-22.25'));await api(final,'map-exports/materialize',{});assert.equal(builds()-before,3);assert.deepEqual(counts(),beforeCounts);assert.deepEqual(await state(party),current);writeFileSync(join(artifacts,'fila-materializada.json'),JSON.stringify(result,null,2));writeFileSync(join(artifacts,'exportacao-revisao-1.kmz'),Buffer.from(exports[0].data,'base64'));writeFileSync(join(artifacts,'exportacao-revisao-4.kmz'),Buffer.from(exports[3].data,'base64'));pass('Materialização preserva as quatro versões históricas, fila DIREx e idempotência');});
 if(selected&&!selected.includes(8))await api(final,'map-exports/materialize',{});
 await run(9,async()=>{const oldCounts=counts();const recovered=dbCheck(`import json,sys
from pathlib import Path
from situation import Situation
d=Path(sys.argv[1]);accounts={a['login']:a for a in json.loads((d/'accounts.json').read_text())['accounts']}
s=Situation(d,Path('frontend/assets/status'),lambda:accounts)
assert not s.structured_map
assert all('transport' not in entry for entry in s.sources_status())
assert s.snapshot('azul')[0]
t=Situation(d,Path('frontend/assets/status'),lambda:accounts,structured_map=True)
print(json.dumps({'jobs':t.map_exports(accounts['final'])['jobs'],'state':t.map_state(accounts['party'])}))`);assert(recovered.jobs.every(j=>j.status==='done'));assert.equal(recovered.state.sources[0].confirmed.length,2);assert.deepEqual(counts(),oldCounts);pass('Banco e histórico reabrem nos modos padrão e estruturado sem perder versões ou duplicar fila');});
 await run(10,async()=>{const original=await party.evaluate(()=>window.atlanticador.getState()),before=builds();await party.route('**/api/map-state',async route=>{const response=await route.fetch(),data=await response.json();data.sources[0].version='invalid';data.sources[0].additions[0].item.coordinates=[[181,0]];await route.fulfill({response,json:data});});await refresh(party);assert.deepEqual(await party.evaluate(()=>window.atlanticador.getState()),original);await party.unroute('**/api/map-state');await refresh(party);assert.deepEqual(await party.evaluate(()=>window.atlanticador.getState()),original);assert.equal(builds(),before);assert.equal((await party.request.head(url+'/api/map-baseline/vermelho',{headers:{'If-None-Match':'*'}})).status(),403);pass('Adição inválida preserva mapa completo; recuperação e HEAD não contornam segregação');});
 assert.deepEqual(pageErrors,[]);if(!selected)assert.equal(checks,10);writeFileSync(join(artifacts,selected?'validacao-dirigida.json':'validacao.json'),JSON.stringify({checks,allPassed:true,mobile,extraFeaturesPerSource:extraCount,report,pageErrors},null,2));console.log(`${checks} verificações de adições, espelhos e fila aprovadas.`);
}catch(error){writeFileSync(join(artifacts,'falha-teste.txt'),String(error.stack));throw error;}
finally{await browser?.close();const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped;const checked=realpathSync(directory),rel=relative(realpathSync(tmpdir()),checked);assert(rel&&!rel.startsWith('..')&&!isAbsolute(rel)&&rel.startsWith('atlanticador-structured59-'));rmSync(checked,{recursive:true,force:true});}
