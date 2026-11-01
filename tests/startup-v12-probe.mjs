import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18865,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
if(!process.env.REALISTIC_KMZ){console.log('SKIP: informe REALISTIC_KMZ para medir com uma cópia local.');process.exit(0);}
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
 if(id==='vermelho')kml=kml.replace('</Folder>', '<Placemark><name>33 Bda</name><Style><IconStyle><scale>0.4</scale><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>-43.15,-22.02,0</coordinates></Point></Placemark></Folder>');
  const data=['azul','vermelho'].includes(id)?new Uint8Array(readFileSync(process.env.REALISTIC_KMZ)):zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
},['--structured-map']);

let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1440,height:950}});await page.route(/^https:\/\//,r=>r.abort());
 const login=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'final',password}}),session=await login.json(),sources=(await(await page.request.get(url+'/api/sources')).json()).sources;
 const frozen=await page.request.post(url+'/api/control/freeze',{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:{confirmation:'FECHAR',expected_versions:Object.fromEntries(sources.map(s=>[s.id,s.version]))}});assert(frozen.ok());
 const measurements=[];for(const kind of ['cold','warm','warm-again']){const start=Date.now();await page.goto(url+'/mapa');await page.waitForFunction(()=>performance.getEntriesByName('atlanticador-refresh').length>0,{},{timeout:60000});const result=await page.evaluate(()=>({features:window.atlanticador.getState().features.length,refresh:performance.getEntriesByName('atlanticador-refresh')[0].duration,kmz:performance.getEntriesByType('resource').filter(r=>r.name.includes('/api/map-baseline/')).length}));measurements.push({kind,total_ms:Date.now()-start,...result});}
 console.log(JSON.stringify(measurements));
 const box=await page.locator('#map').boundingBox();await page.evaluate(()=>{window.drawChanges=0;window.observer=new MutationObserver(r=>window.drawChanges+=r.length);window.observer.observe(document.querySelector('#vector-scene'),{childList:true});});
 await page.mouse.move(box.x+box.width*.7,box.y+box.height*.7);await page.mouse.down();await page.mouse.move(box.x+box.width*.7+140,box.y+box.height*.7+40,{steps:30});console.log('drag_root_changes',await page.evaluate(()=>window.drawChanges));await page.mouse.up();await page.waitForFunction(()=>!document.querySelector('#vector-scene').style.transform);await page.evaluate(()=>window.observer.disconnect());
}finally{await browser?.close();server.kill();}
