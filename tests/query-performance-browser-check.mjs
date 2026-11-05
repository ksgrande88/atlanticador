import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18823,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[['adj','CUNHA','direx'],['chief','PATRICK','direx'],['final','MATOZO','direx'],['sub','CARNEIRO','direx'],['party','AZUL','azul'],['tutor','TUTOR','tutor'],['fogos','DILSON','direx'],['chart','GARCIA','direx'],['admin','TESTE','direx']];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(([login,name,role])=>({login,name,role,rank:'Maj',admin_demo:login==='admin',password_hash:hash}))}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const [id,offset] of [['azul',0],['vermelho',.1],['direx',.2]]){
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
});
let browser;const errors=[];
try{
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Servidor não iniciou')),15000);server.stdout.once('data',()=>{clearTimeout(timeout);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 async function pageFor(login){const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());assert((await context.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}})).ok());let release;if(login==='admin'){const gate=new Promise(resolve=>release=resolve);await page.route('**/api/control/status',async r=>{await gate;await r.continue();});}await page.goto(url+'/mapa');if(release){await page.getByRole('button',{name:'Confronto',exact:true}).waitFor();assert(await page.getByRole('button',{name:'Confronto',exact:true}).isEnabled());release();}await page.waitForFunction(()=>window.atlanticador);await page.selectOption('#basemap','none');return page;}
 async function api(page,path,body){return page.evaluate(async({path,body})=>{const session=await(await fetch('/api/session')).json(),r=await fetch('/api/control/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error);return data;},{path,body});}
 async function confrontationDetails(page){const list=await api(page,'confrontations');return {...list,confrontations:await Promise.all(list.confrontations.map(r=>api(page,`confrontations/${r.id}`)))};}

 const final=await pageFor('final'),sources=await(await final.request.get(url+'/api/sources')).json();
 await api(final,'freeze',{expected_versions:Object.fromEntries(sources.sources.map(s=>[s.id,s.version]))});
 const page=await pageFor('admin'),work=page.locator('#confrontation-workspace');
 let record=await api(page,'confrontations',{});
 record=await api(page,`confrontations/${record.id}/revise`,{expected_revision:record.revision,name:'Registro paginado',description:'Detalhe sob demanda'});
 for(let i=0;i<100;i++)await api(page,'confrontations',{});
 const summary=await api(page,'confrontations');
 assert.equal(summary.confrontations.length,100);assert.equal(summary.next_offset,100);
 for(const item of summary.confrontations){assert(!('history'in item));assert(!('units'in item));}
 const tail=await api(page,'confrontations?limit=100&offset=100');assert.equal(tail.confrontations.length,1);assert.equal(tail.next_offset,null);
 assert.equal((await page.request.get(url+'/api/control/confrontations?limit=0')).status(),400);
 assert.equal((await page.request.get(url+'/api/control/confrontations?offset=bad')).status(),400);
 await page.locator('#open-confrontations').click();
 await work.getByRole('button',{name:'Carregar mais confrontos',exact:true}).click();
 await work.getByRole('button',{name:'Registro paginado',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.confrontation-detail textarea')?.value==='Detalhe sob demanda');
 assert((await api(page,`confrontations/${record.id}`)).history.length);
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await work.getByLabel('Descrição sumária').fill('Salvo sem recarregar tropas');
 await work.getByRole('button',{name:'Salvar rascunho',exact:true}).click();
 assert.equal((await api(page,`confrontations/${record.id}`)).description,'Salvo sem recarregar tropas');
 assert(!requests.some(url=>url.endsWith('/api/control/elements')));
 const adj=await pageFor('adj');let effect=await api(adj,'effects',{});
 effect=await api(adj,`effects/${effect.id}/revise`,{expected_revision:effect.revision,name:'Efeito em consulta',description:'Histórico no detalhe'});
 const effects=await api(adj,'effects');assert(!('history'in effects.effects[0]));
 assert((await api(adj,`effects/${effect.id}`)).history.length);
 await adj.locator('#edit-situation').click();await adj.getByRole('button',{name:'Efeito em consulta',exact:true}).click();
 await adj.locator('.effect-detail textarea').first().waitFor();
 assert.equal(await adj.locator('.effect-detail textarea').first().inputValue(),'Histórico no detalhe');
 const party=await pageFor('party');assert.equal((await party.request.get(url+`/api/control/effects/${effect.id}`)).status(),403);
 assert.equal((await party.request.get(url+`/api/control/confrontations/${record.id}`)).status(),403);
 assert.deepEqual(errors,[]);
 console.log('PASS paginação em duas páginas, detalhes e históricos sob demanda, gravação sem catálogo completo e controle de acesso');
}finally{await browser?.close();server.kill();}
