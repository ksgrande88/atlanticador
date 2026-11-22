import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18832,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[['adj','CASTRO','direx'],['chief','ZOROASTRO','direx'],['final','MATOZO','direx'],['sub','CARNEIRO','direx'],['party','AZUL','azul'],['redparty','VERMELHO','vermelho'],['tutor','TUTOR','tutor'],['adj2','CASTRO','direx']];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(([login,name,role])=>({login,name,role,rank:'Maj',admin_demo:login==='adj',password_hash:hash}))}));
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
 async function pageFor(login){const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());const response=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}});assert(response.ok());await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length>=3);await page.selectOption('#basemap','none');return page;}
 async function api(page,path,body){const session=await(await page.request.get(url+'/api/session')).json();const result=body===undefined?await page.request.get(url+'/api/control/'+path):await page.request.post(url+'/api/control/'+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:body});assert(result.ok(),await result.text());return result.json();}
 async function open(page){if(!await page.locator('#effects-panel').isVisible())await page.locator('#edit-situation').click();await page.locator('#effects-panel').waitFor();}
 async function update(page){await page.evaluate(()=>window.atlanticador.refreshSources());}
 async function choose(page,name){await open(page);await update(page);await page.locator('.effect-name').filter({hasText:name}).click();}
 async function newDamage(page,name){await open(page);await page.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();const rename=page.getByRole('textbox',{name:'Nome do novo efeito'});assert.match(await rename.inputValue(),/^Efeito \d+ - Ciber$/);assert.equal(await page.getByText('Nome do efeito',{exact:true}).count(),0);await rename.press('Enter');await page.getByRole('button',{name:'Renomear efeito',exact:true}).click();const editor=page.getByRole('textbox',{name:'Renomear efeito',exact:true});await editor.fill(name);await editor.press('Enter');await page.getByText('Descrição sumária',{exact:true}).locator('..').locator('textarea').fill('Descrição fictícia '+name);await page.locator('.effect-type-options label').filter({hasText:'Degradação'}).locator('input').check();const box=page.locator('[data-effect-tool=damage]');await box.locator('.effect-targets label').filter({hasText:'Tropa azul'}).locator('input').check();await box.getByText('Degradação (p.p.)',{exact:true}).locator('..').locator('input').fill('20');await box.locator('.effect-tool-body').getByRole('button',{name:'OK',exact:true}).click();await page.locator('.effect-change').filter({hasText:'degradar'}).waitFor();}
 const direction=await pageFor('final'),sources=await(await direction.request.get(url+'/api/sources')).json();await api(direction,'freeze',{expected_versions:Object.fromEntries(sources.sources.map(x=>[x.id,x.version]))});
 const page=await pageFor('adj');await newDamage(page,'Demonstração administrativa fictícia');
 await page.getByRole('button',{name:'Mão Divina - Efeito Imediato',exact:true}).click();
 await page.getByText('✓ Mão Divina: efeito imediato aplicado.',{exact:true}).waitFor();await page.locator('.effects-list').getByText('Em vigor',{exact:true}).waitFor();
 const elements=(await api(page,'elements')).elements;assert.equal(elements.find(x=>x.source==='azul').damage,20);
 const summary=(await api(page,'effects')).effects[0],effect=await api(page,'effects/'+summary.id);assert.equal(effect.admin_override,true);assert.equal(effect.approvals.length,1);assert(effect.history.some(h=>h.action==='efetivar_admin_efeito'));
 assert.equal(await page.getByRole('button',{name:'Mão Divina - Efeito Imediato',exact:true}).isDisabled(),true);
 mkdirSync('output/test-admin-demo',{recursive:true});await page.screenshot({path:'output/test-admin-demo/admin-efetivado.png'});assert.deepEqual(errors,[]);pass('admin efetiva o próprio efeito imediatamente; mapa e histórico conferidos');
}finally{await browser?.close();server.kill();}
