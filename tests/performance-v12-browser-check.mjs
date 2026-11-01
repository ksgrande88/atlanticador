import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18864,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[
 {login:'admin',name:'CASTRO',party:'direx',role:'adjunto',admin_demo:true},
 {login:'final',name:'MATOZO',party:'direx',role:'comandante'},
 {login:'chief',name:'ZOROASTRO',party:'direx',role:'chefe'},
 {login:'other',name:'DILSON',party:'direx',role:'chefe'},
 ...[['p','adjunto','Adj E/2','Inteligência'],['pc','chefe','E/2','Inteligência'],['pf','chefe','ChEM','Comando']].map(([login,role,title,section])=>({login,name:login,party:'azul',role,title,section,structure:'FTC_Azul'})),
 {login:'red',name:'red',party:'vermelho',role:'adjunto',title:'Adj E/2',section:'Inteligência',structure:'FTC_Vermelha'},
 {login:'small',name:'small',party:'azul',role:'comandante',title:'Cmt',section:'Comando',structure:'F_Cj_G_Ciber_Azul'}];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(person=>({...person,rank:'Maj',password_hash:hash}))}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const [id,offset] of [['azul',0],['vermelho',.1],['direx',.2]]){
  let kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
 if(id==='direx')kml=kml.replace('</Document>','<Folder><name>Área oculta</name><visibility>0</visibility><Placemark><name>Área oculta</name><Style><PolyStyle><color>aa0000ff</color></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>-44,-23 -42,-23 -42,-21 -44,-21 -44,-23</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Folder></Document>');
 if(id==='vermelho')kml=kml.replace('</Folder>', '<Placemark><name>33 Bda</name><Style><IconStyle><scale>0.4</scale><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>-43.15,-22.02,0</coordinates></Point></Placemark></Folder>');
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
},['--structured-map']);

let browser;const errors=[];
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());
 const auth=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'final',password}}),session=await auth.json();
 const sources=(await(await page.request.get(url+'/api/sources')).json()).sources;
 const freeze=await page.request.post(url+'/api/control/freeze',{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:{confirmation:'FECHAR',expected_versions:Object.fromEntries(sources.map(s=>[s.id,s.version]))}});assert(freeze.ok(),await freeze.text());
 let baselineRequests=0;page.on('request',r=>{if(r.url().includes('/api/map-baseline/'))baselineRequests++;});
 await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length>3);
 assert.equal(baselineRequests,3);console.log('PASS cold: three authorized baselines loaded');
 assert(page.workers().some(w=>w.url().endsWith('/src/map-worker.mjs')),'archive inflation ran in Worker');
 const cached=await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs');const user=window.atlanticador.getUser();return Promise.all(user.allowed_sources.map(s=>createMapCache(user).get(s)));});assert(cached.every(x=>x?.hashes));
 baselineRequests=0;await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().features.length>3);assert.equal(baselineRequests,0);console.log('PASS warm: parsed cache opens without downloading KMZ');
 // The node itself must survive movement while dragging, including a rotated map.
 for(const bearing of [0,35]){
  if(bearing){await page.locator('#rotate-right').click();await page.locator('#rotate-right').click();await page.waitForFunction(()=>Math.abs(window.atlanticador.getBearing()-30)<.001);}
  await page.waitForTimeout(250);const box=await page.locator('#map').boundingBox();await page.evaluate(()=>{window.panNode=document.querySelector('#vector-scene [data-fid]');window.panMutations=0;window.panObserver=new MutationObserver(records=>window.panMutations+=records.filter(r=>r.type==='childList').length);window.panObserver.observe(document.querySelector('#vector-scene'),{childList:true});});
  await page.mouse.move(box.x+box.width*.72,box.y+box.height*.75);await page.mouse.down();await page.mouse.move(box.x+box.width*.72+70,box.y+box.height*.75+25,{steps:12});
  const during=await page.evaluate(()=>({same:window.panNode?.isConnected,mutations:window.panMutations,transform:document.querySelector('#vector-scene').style.transform}));assert(during.same);assert.equal(during.mutations,0);assert(during.transform.includes('translate'));await page.mouse.up();await page.waitForFunction(()=>!document.querySelector('#vector-scene').style.transform);await page.evaluate(()=>window.panObserver.disconnect());
 }
 console.log('PASS drag: original SVG retained, reset after movement');
 // A long drag rebases when overscan is exhausted, then clears its transform.
 {const box=await page.locator('#map').boundingBox();await page.evaluate(()=>{window.panMutations=0;window.panObserver.observe(document.querySelector('#vector-scene'),{childList:true});});await page.mouse.move(box.x+box.width*.45,box.y+box.height*.65);await page.mouse.down();await page.mouse.move(box.x+box.width*.45+310,box.y+box.height*.65,{steps:30});await page.mouse.up();await page.waitForFunction(()=>!document.querySelector('#vector-scene').style.transform);assert(await page.evaluate(()=>window.panMutations)>0);await page.evaluate(()=>window.panObserver.disconnect());}console.log('PASS long drag refreshes overscan');

 const scoped=await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs');const user=window.atlanticador.getUser();return createMapCache({...user,login:'other'}).get('azul');});assert.equal(scoped,null);console.log('PASS cache isolated by account');
 // A corrupt local SVG is sanitized on restore; it never executes.
 await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs'),c=createMapCache(window.atlanticador.getUser()),r=await c.get('azul');const n=r.scene.nodes.find(n=>n.style?.image?.type==='svg');n.style.image.data=n.style.image.data.replace('</svg>','<script>window.cacheAttack=1</script></svg>');await c.put('azul',r);});
 await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().features.length>3);assert.equal(await page.evaluate(()=>window.cacheAttack),undefined);assert(!await page.evaluate(()=>window.atlanticador.getState().nodes.some(n=>n.style?.image?.data?.includes('<script'))));console.log('PASS cache assets still sanitized');
 const scopedPermissions=await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs');return createMapCache({...window.atlanticador.getUser(),allowed_sources:['azul']}).get('vermelho');});assert.equal(scopedPermissions,null);
 await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs'),c=createMapCache(window.atlanticador.getUser()),r=await c.get('azul');r.scene.features[0].vertices[0].coord=[999,999];await c.put('azul',r);});baselineRequests=0;await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().features.length>3);assert.equal(baselineRequests,1);console.log('PASS corrupt cache falls back to checked archive');
 const initial=(await(await page.request.get(url+'/api/map-baseline-index/azul')).json());assert(initial.hashes);
 assert.equal((await page.request.get(url+'/api/map-baseline-index/azul?version=stale')).status(),409);
 assert.equal((await page.request.get(url+'/api/map-baseline-features/azul?ids=invalid')).status(),400);
 // Replace one baseline feature while preserving its stable official identity.
 const directory=server.spawnargs[server.spawnargs.indexOf('--data-dir')+1];
 const edited=spawnSync(process.env.ATLANTICADOR_PYTHON||'python',['-c',`import sqlite3,sys\nfrom official_kmz import unpack,pack,K\np=sys.argv[1]+'/situation.sqlite3'\nwith sqlite3.connect(p) as db:\n data=db.execute("SELECT data FROM baselines WHERE source='azul'").fetchone()[0]\n files,name,root=unpack(data)\n pm=next(root.iter(K+'Placemark'));pm.find(K+'name').text='Atualizada pelo teste'\n db.execute("UPDATE baselines SET data=? WHERE source='azul'",(pack(files,name,root),))`,directory],{encoding:'utf8',windowsHide:true});assert.equal(edited.status,0,edited.stderr);
 // Hold the archive: the delta must become visible before its full download finishes.
 await page.route('**/api/map-baseline/azul',async r=>{await new Promise(resolve=>setTimeout(resolve,2000));await r.continue().catch(()=>{});});
 baselineRequests=0;await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().nodes.some(n=>n.name==='Atualizada pelo teste'),{},{timeout:12000});
 const current=await page.evaluate(()=>{const s=window.atlanticador.getState();return s.nodes.filter(n=>n.name==='Atualizada pelo teste').map(n=>n.officialId);});assert.equal(current.length,1);
 assert(!await page.evaluate(()=>window.atlanticador.getState().nodes.some(n=>n.name==='Tropa azul'&&n.officialId===window.atlanticador.getState().nodes.find(n=>n.name==='Atualizada pelo teste')?.officialId)));console.log('PASS base delta replaces original without duplication before archive');
 await page.waitForTimeout(2300);assert.deepEqual(errors,[]);console.log('PASS background archive completes without JS errors');
 const unauth=await browser.newContext();assert.equal((await unauth.request.get(url+'/api/map-baseline-index/azul')).status(),401);await unauth.close();
 const red=await browser.newContext();await red.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'red',password}});assert.equal((await red.request.get(url+'/api/map-baseline-index/azul')).status(),403);assert.equal((await red.request.get(url+'/api/map-baseline-features/direx?ids='+Object.keys(initial.hashes)[0])).status(),403);await red.close();console.log('PASS delta routes reject unauthenticated and opposing party');
 mkdirSync('output/performance-v12',{recursive:true});await page.screenshot({path:'output/performance-v12/final.png'});
 await page.locator('#logout').click();await page.waitForURL(url+'/');await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'final',password}});const cleared=await page.evaluate(async()=>{const {createMapCache}=await import('/src/map-cache.mjs');const user=(await(await fetch('/api/session')).json()).user;return createMapCache(user).get('azul');});assert.equal(cleared,null);console.log('PASS logout clears private cache');
 
}finally{await browser?.close();server.kill();}
