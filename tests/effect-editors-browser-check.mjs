import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18832,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[['adj','CASTRO','direx'],['chief','ZOROASTRO','direx'],['final','MATOZO','direx'],['sub','CARNEIRO','direx'],['party','AZUL','azul'],['tutor','TUTOR','tutor'],['adj2','CASTRO','direx']];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(([login,name,role])=>({login,name,role,rank:'Maj',password_hash:hash}))}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const [id,offset] of [['azul',0],['vermelho',.1],['direx',.2]]){
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
});
let browser,checks=0;const errors=[];const pass=text=>{checks++;console.log('PASS',text);};
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(timer);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 async function pageFor(login){const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());const response=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}});assert(response.ok());await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length>=3);await page.locator('#edit-situation').click();await page.locator('#effects-panel').waitFor();return page;}
 async function api(page,path,body){const session=await(await page.request.get(url+'/api/session')).json();return body===undefined?page.request.get(url+'/api/control/'+path):page.request.post(url+'/api/control/'+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:body});}
 const a=await pageFor('adj'),b=await pageFor('adj2');
 await a.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await a.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');
 const description=page=>page.getByText('Descrição sumária',{exact:true}).locator('..').locator('textarea');
 await description(a).fill('Trabalho do primeiro operador');
 await a.waitForResponse(r=>r.url().endsWith('/revise')&&r.request().method()==='POST'&&r.ok());
 let record=(await(await api(a,'effects')).json()).effects[0];
 await b.evaluate(()=>window.atlanticador.refreshSources());await b.locator('.effect-name').filter({hasText:record.name}).click();
 await b.getByText(/Em edição por Maj CASTRO/).waitFor();assert(await description(b).isDisabled());assert.equal(await description(b).inputValue(),'Trabalho do primeiro operador');
 const rejected=await api(b,`effects/${record.id}/revise`,{expected_revision:record.revision,name:'Sobrescrita indevida'});assert.equal(rejected.status(),409);pass('segundo operador consulta, campos bloqueados e servidor impede sobrescrita');
 await a.locator('#edit-situation').click();await a.locator('#effects-panel').waitFor({state:'hidden'});
 await b.getByRole('button',{name:'Retomar edição',exact:true}).click();await b.waitForFunction(()=>{const n=document.querySelector('.effect-detail textarea');return n&&!n.disabled;});assert(await description(b).isEnabled());
 await description(b).fill('Continuação autorizada');await b.waitForResponse(r=>r.url().endsWith('/revise')&&r.request().method()==='POST'&&r.ok());
 record=(await(await api(b,'effects')).json()).effects.find(e=>e.id===record.id);assert.equal(record.description,'Continuação autorizada');pass('fechar salva o trabalho e libera a edição para o outro operador');
 await a.locator('#edit-situation').click();await a.getByText(/Em edição por Maj CASTRO/).waitFor();assert(await description(a).isDisabled());
 await a.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await a.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');await a.waitForFunction(()=>{const n=document.querySelector('.effect-detail textarea');return n&&!n.disabled;});assert(await description(a).isEnabled());pass('efeitos diferentes continuam editáveis ao mesmo tempo');
 await b.close();
 await a.locator('.effect-name').filter({hasText:record.name}).click();await description(a).waitFor();
 if(await description(a).isDisabled())await a.getByRole('button',{name:'Retomar edição',exact:true}).click();await a.waitForFunction(()=>{const n=document.querySelector('.effect-detail textarea');return n&&!n.disabled;});assert(await description(a).isEnabled());pass('fechar a aba libera a reserva');
 assert.deepEqual(errors,[]);console.log(`${checks} verificações mínimas de navegador passaram.`);
}finally{await browser?.close();server.kill();}
