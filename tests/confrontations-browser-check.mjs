import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18812,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[['adj','CUNHA','direx'],['chief','PATRICK','direx'],['final','MATOZO','direx'],['sub','CARNEIRO','direx'],['party','AZUL','azul'],['tutor','TUTOR','tutor'],['fogos','DILSON','direx'],['admin','TESTE','direx']];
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
 async function pageFor(login){const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));assert((await context.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}})).ok());await page.route(/^https:\/\//,r=>r.abort());await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador);await page.selectOption('#basemap','none');return page;}
 async function api(page,path,body){return page.evaluate(async({path,body})=>{const session=await(await fetch('/api/session')).json(),r=await fetch('/api/control/'+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(r.status+': '+data.error);return data;},{path,body});}
 const final=await pageFor('final');const sources=await(await final.request.get(url+'/api/sources')).json();
 await api(final,'freeze',{expected_versions:Object.fromEntries(sources.sources.map(s=>[s.id,s.version]))});
 const adj=await pageFor('adj');await adj.getByRole('button',{name:'Confronto',exact:true}).click();await adj.getByRole('button',{name:'Criar confronto',exact:true}).click();
 const work=adj.locator('#confrontation-workspace');await work.getByLabel('Iniciativa das ações').waitFor();assert.equal(await work.getByLabel('Iniciativa das ações').inputValue(),'');
 await work.getByLabel('Descrição sumária').fill('Conferência manual fictícia');await work.getByLabel('Iniciativa das ações').selectOption('vermelho');
 for(const side of ['azuis','vermelhas']){await work.getByRole('button',{name:'Selecionar tropas '+side,exact:true}).click();const d=adj.locator('.confrontation-dialog');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'OK',exact:true}).click();await d.waitFor({state:'detached'});}
 await work.getByRole('button',{name:'Conferir escalão e natureza'}).click();let d=adj.locator('.confrontation-dialog');assert(await d.getByRole('button',{name:'OK',exact:true}).isDisabled());for(const row of await d.locator('.confrontation-identification').all()){await row.locator('select').nth(0).selectOption('Bda');await row.locator('select').nth(1).selectOption('Outra');await row.getByRole('checkbox').check();}await d.getByRole('button',{name:'OK',exact:true}).click();await d.waitFor({state:'detached'});
 console.log('PASS criação, iniciativa vazia, seleção e conferência obrigatória');
 for(const label of ['Fogos','Logística','C2/GE/Ciber','Proteção','Operações Psicológicas']){await work.getByRole('button',{name:'Bypassar Célula '+label,exact:true}).click();d=adj.locator('.confrontation-dialog');await d.getByLabel('Parecer',{exact:true}).fill('Observação fictícia de '+label);await d.getByLabel('Justificativa obrigatória').fill('Teste de integração sem operadores');await d.getByRole('button',{name:'OK',exact:true}).click();await d.waitFor({state:'detached'});}
 await work.getByLabel('Degradação de Tropa azul',{exact:true}).fill('12.3');await work.getByRole('button',{name:'Salvar rascunho'}).click();await work.getByRole('button',{name:'Reposicionar tropas'}).click();
 for(const name of ['Tropa vermelho','Tropa azul']){await work.locator('.confrontation-positions').getByRole('button',{name,exact:true}).click();if(name==='Tropa azul'){await work.getByRole('button',{name:'Indicar destino no mapa',exact:true}).click();const box=await adj.locator('#map').boundingBox();await adj.mouse.click(box.x+box.width*.88,box.y+box.height*.45);await work.getByText('Destino:',{exact:false}).waitFor();}await work.getByRole('checkbox',{name:'Conferido: posição e alterações de '+name,exact:true}).check();}
 await work.getByRole('button',{name:'Salvar rascunho'}).click();await work.getByRole('button',{name:'Conferir resultados',exact:true}).click();d=adj.locator('.confrontation-dialog');await d.getByRole('button',{name:'Fechar',exact:true}).click();
 const artifact=join(process.cwd(),'output/test-confrontations');mkdirSync(artifact,{recursive:true});await adj.screenshot({path:join(artifact,'desktop.png')});await adj.setViewportSize({width:390,height:844});assert(await work.evaluate(n=>n.getBoundingClientRect().right<=innerWidth));assert(await work.evaluate(n=>n.getBoundingClientRect().bottom<=document.querySelector('.map-footer').getBoundingClientRect().top));await adj.screenshot({path:join(artifact,'mobile.png')});await adj.setViewportSize({width:1440,height:1000});
 await work.getByRole('button',{name:'Enviar para aprovação',exact:true}).click();await work.getByText('Aprovação da célula · revisão',{exact:false}).waitFor();
 console.log('PASS bypass auditável, valores decimais, posições, revisão e envio');
 const fire=await pageFor('fogos');await fire.getByRole('button',{name:'Confronto',exact:true}).click();assert.equal(await fire.getByRole('button',{name:'Criar confronto',exact:true}).isVisible(),false);
 const chief=await pageFor('chief');await chief.getByRole('button',{name:'Confronto',exact:true}).click();await chief.locator('.confrontation-list button').first().click();await chief.getByRole('button',{name:'Aprovar confronto',exact:true}).click();await chief.getByText('Decisão da DIREx · revisão',{exact:false}).waitFor();
 assert.equal((await api(final,'elements')).elements.find(e=>e.source==='azul').damage,0);
 await final.getByRole('button',{name:'Confronto',exact:true}).click();await final.locator('.confrontation-list button').first().click();await final.getByRole('button',{name:'Aprovar confronto',exact:true}).click();await final.getByText('Efetivado · revisão',{exact:false}).waitFor();assert.equal((await api(final,'elements')).elements.find(e=>e.source==='azul').damage,12.3);assert.notDeepEqual((await api(final,'elements')).elements.find(e=>e.source==='azul').anchor,[-43,-22]);
 const effects=(await api(final,'effects')).effects;assert.equal(effects.length,1);assert(effects[0].confrontation_id);
 console.log('PASS pareceristas sem criação, duas aprovações e efeito único aplicado');
 const party=await pageFor('party');assert(await party.getByRole('button',{name:'Confronto',exact:true}).isHidden());assert.equal((await party.request.get(url+'/api/control/confrontations')).status(),403);
 const record=(await api(final,'confrontations')).confrontations[0];const stale=await final.evaluate(async r=>{const s=await(await fetch('/api/session')).json();return(await fetch('/api/control/confrontations/'+r.id+'/decision',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify({expected_revision:r.revision-1,action:'aprovar'})})).status;},record);assert.equal(stale,409);
 assert.deepEqual(errors,[]);console.log('PASS acesso privado, revisão concorrente e ausência de erros JavaScript');
}finally{await browser?.close();server.kill();}
