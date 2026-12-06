import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const python=process.env.ATLANTICADOR_PYTHON||'python',directory=await mkdtemp(join(tmpdir(),'atl-distribution-')),url='http://127.0.0.1:19033';
const fixture=spawnSync(python,['-c',"import sys;from pathlib import Path;sys.path.insert(0,'tests');from test_distribution import seed_fixture;seed_fixture(Path(sys.argv[1]))",directory],{encoding:'utf-8',windowsHide:true});assert.equal(fixture.status,0,fixture.stderr);
const server=spawn(python,['serve.py','--explore','--no-sync','--data-dir',join(directory,'new'),'--legacy-dir',join(directory,'seed'),'--port','19033'],{windowsHide:true});
let browser;const logs=[];server.stderr.on('data',d=>logs.push(d.toString()));
try{
 for(let i=0;i<80;i++){try{if((await fetch(url+'/api/distribution/info')).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const errors=[];
 async function pageFor(){const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());return page;}
 async function api(page,path,data){const session=await(await page.request.get(url+'/api/session')).json();const response=data===undefined?await page.request.get(url+'/api/control/'+path):await page.request.post(url+'/api/control/'+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data});assert.ok(response.ok(),await response.text());return response.json();}
 const a=await pageFor();await a.goto(url);await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa');await a.waitForFunction(()=>window.atlanticador);
 assert.equal(await a.locator('input[type=password]').count(),0);const sa=await(await a.request.get(url+'/api/session')).json();assert.ok(sa.legacy_experiment&&sa.exploration_only&&!sa.can_import_users);assert.ok((await api(a,'status')).actor.can_divine);
 const initial=await api(a,'elements'),target=initial.elements.find(e=>e.source==='azul'&&e.kind==='point');assert.ok(target);
 await a.locator('#edit-situation').click();await a.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await a.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');
 await a.locator('.effect-detail textarea:not(:disabled)').first().fill('Experimento A');
 // Flush the form and its edit lease before the controlled API mutation.
 await a.getByRole('button',{name:'Fechar Efeitos',exact:true}).click();await a.locator('#effects-workspace').waitFor({state:'hidden'});
 let effect=(await api(a,'effects')).effects[0];effect=await api(a,`effects/${effect.id}/revise`,{expected_revision:effect.revision,description:'Experimento A',operations:[{element_id:target.id,expected_revision:target.revision,action:'degradar',amount:25}]});
 effect=await api(a,`effects/${effect.id}/decision`,{expected_revision:effect.revision,action:'enviar'});effect=await api(a,`effects/${effect.id}/decision`,{expected_revision:effect.revision,action:'aprovar'});assert.equal(effect.status,'efetivado');
 // A local drawing and an unflushed effect form must both survive Save/Load.
 await a.locator('#edit-cartography').click();
 await a.getByRole('button',{name:'Desenhar',exact:true}).click();await a.getByRole('button',{name:'Linha',exact:true}).click();
 await a.mouse.click(900,300);await a.mouse.click(1050,350);await a.mouse.click(1150,300,{button:'right'});
 await a.waitForFunction(()=>window.atlanticador.getState().nodes.some(n=>n.cartographicId));
 const drawingsBefore=await a.evaluate(()=>window.atlanticador.getState().features.filter(f=>f.layerId.startsWith('cartography-')));
 await a.locator('#edit-situation').click();await a.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await a.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');
 await a.locator('.effect-detail textarea:not(:disabled)').first().fill('Rascunho ainda aberto ao salvar');
 const downloadPromise=a.waitForEvent('download');await a.locator('#save-online').click();const download=await downloadPromise;
 const savedPath=join(directory,'trabalho.atlanticador.zip');await download.saveAs(savedPath);
 const loaded=await pageFor();await loaded.goto(url);await loaded.locator('[data-entry=atlanticador]').click();await loaded.waitForURL('**/online');await loaded.locator('#saved-file').setInputFiles(savedPath);await loaded.waitForURL('**/mapa');await loaded.waitForFunction(()=>window.atlanticador);
 const sl=await(await loaded.request.get(url+'/api/session')).json();assert.notEqual(sl.user.login,sa.user.login);
 assert.equal((await api(loaded,'elements')).elements.find(e=>e.id===target.id).damage,25);
 assert.ok((await api(loaded,'effects')).effects.some(e=>e.description==='Rascunho ainda aberto ao salvar'));
 assert.deepEqual(await loaded.evaluate(()=>window.atlanticador.getState().features.filter(f=>f.layerId.startsWith('cartography-'))),drawingsBefore);
 await loaded.reload();await loaded.waitForFunction(()=>window.atlanticador);
 assert.deepEqual(await loaded.evaluate(()=>window.atlanticador.getState().features.filter(f=>f.layerId.startsWith('cartography-'))),drawingsBefore);
 assert.equal(await loaded.locator('input[type=password]').count(),0);
 const saveBox=await loaded.locator('#save-online').boundingBox(),clockBox=await loaded.locator('.game-clock').boundingBox();assert.ok(Math.abs(saveBox.y-clockBox.y)<35);
 const b=await pageFor();await b.goto(url);await b.locator('[data-entry=legacy]').click();await b.waitForURL('**/mapa');await b.waitForFunction(()=>window.atlanticador);const sb=await(await b.request.get(url+'/api/session')).json();assert.notEqual(sa.user.login,sb.user.login);
 assert.equal((await api(b,'elements')).elements.find(e=>e.id===target.id).damage,0);
 await a.reload();await a.waitForFunction(()=>window.atlanticador);assert.equal((await api(a,'elements')).elements.find(e=>e.id===target.id).damage,25);
 assert.equal(await a.locator('[data-entry=legacy]').count(),0);assert.equal(await a.locator('.viewer-release span').first().innerText(),'Versão 3.0');
 for(const path of ['/api/scenario/setup','/api/control/scenario/users/preview'])assert.equal((await a.request.post(url+path,{headers:{Origin:url,'X-CSRF-Token':sa.csrf},data:{}})).status(),403);
 await Promise.all([a.waitForNavigation({waitUntil:'load'}),a.getByRole('button',{name:'Reiniciar exploração',exact:true}).click()]);await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa');await a.waitForFunction(()=>window.atlanticador);const fresh=await(await a.request.get(url+'/api/session')).json();assert.notEqual(fresh.user.login,sa.user.login);assert.equal((await api(a,'elements')).elements.find(e=>e.id===target.id).damage,0);assert.equal((await api(b,'elements')).elements.find(e=>e.id===target.id).damage,0);assert.deepEqual(errors,[]);console.log('PASS portal de exploração: sem senha, DIREx pleno, salvar/carregar, rascunho aberto, desenhos, sessões isoladas e reinício limpo.');
}catch(error){console.error(logs.join(''));throw error;}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}

