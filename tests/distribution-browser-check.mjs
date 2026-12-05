import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const python=process.env.ATLANTICADOR_PYTHON||'python',directory=await mkdtemp(join(tmpdir(),'atl-distribution-')),url='http://127.0.0.1:19033';
const fixture=spawnSync(python,['-c',"import sys;from pathlib import Path;sys.path.insert(0,'tests');from test_distribution import seed_fixture;seed_fixture(Path(sys.argv[1]))",directory],{encoding:'utf-8',windowsHide:true});assert.equal(fixture.status,0,fixture.stderr);
const server=spawn(python,['serve.py','--distribution','--no-sync','--data-dir',join(directory,'new'),'--legacy-dir',join(directory,'seed'),'--port','19033'],{windowsHide:true});
let browser;const logs=[];server.stderr.on('data',d=>logs.push(d.toString()));
try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,200));}
 browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const errors=[];
 async function pageFor(){const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());return page;}
 async function api(page,path,data){const session=await(await page.request.get(url+'/api/session')).json();const response=data===undefined?await page.request.get(url+'/api/control/'+path):await page.request.post(url+'/api/control/'+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data});assert.ok(response.ok(),await response.text());return response.json();}
 const a=await pageFor();await a.goto(url);await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa');await a.waitForFunction(()=>window.atlanticador);
 assert.equal(await a.locator('input[type=password]').count(),0);const sa=await(await a.request.get(url+'/api/session')).json();assert.ok(sa.legacy_experiment&&sa.can_import_users);assert.ok((await api(a,'status')).actor.can_divine);
 const initial=await api(a,'elements'),target=initial.elements.find(e=>e.source==='azul'&&e.kind==='point');assert.ok(target);
 await a.locator('#edit-situation').click();await a.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await a.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');
 await a.locator('.effect-detail textarea:not(:disabled)').first().fill('Experimento A');
 // Flush the form and its edit lease before the controlled API mutation.
 await a.getByRole('button',{name:'Fechar Efeitos',exact:true}).click();await a.locator('#effects-workspace').waitFor({state:'hidden'});
 let effect=(await api(a,'effects')).effects[0];effect=await api(a,`effects/${effect.id}/revise`,{expected_revision:effect.revision,description:'Experimento A',operations:[{element_id:target.id,expected_revision:target.revision,action:'degradar',amount:25}]});
 effect=await api(a,`effects/${effect.id}/decision`,{expected_revision:effect.revision,action:'enviar'});effect=await api(a,`effects/${effect.id}/decision`,{expected_revision:effect.revision,action:'aprovar'});assert.equal(effect.status,'efetivado');
 const b=await pageFor();await b.goto(url);await b.locator('[data-entry=legacy]').click();await b.waitForURL('**/mapa');await b.waitForFunction(()=>window.atlanticador);const sb=await(await b.request.get(url+'/api/session')).json();assert.notEqual(sa.user.login,sb.user.login);
 assert.equal((await api(b,'elements')).elements.find(e=>e.id===target.id).damage,0);
 await a.reload();await a.waitForFunction(()=>window.atlanticador);assert.equal((await api(a,'elements')).elements.find(e=>e.id===target.id).damage,25);
 const forbidden=await a.request.post(url+'/api/logout',{headers:{Origin:'https://invalid.example','X-CSRF-Token':sa.csrf},data:{}});assert.equal(forbidden.status(),403);
 const oldTab=await a.context().newPage();await oldTab.goto(url+'/mapa');await oldTab.waitForFunction(()=>window.atlanticador);await a.goto(url);await a.locator('[data-entry=atlanticador]').click();await a.waitForURL('**/login');assert.equal(await oldTab.evaluate(async()=>{const r=await fetch('/api/control/elements');return r.status;}),401);await oldTab.close();await a.locator('.scenario-entry-dialog[open]').waitFor();assert.equal(await a.locator('[name=confirmation]').count(),1);assert.equal(await a.locator('[data-fid]').count(),0);
 await a.goto(url);await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa');await a.waitForFunction(()=>window.atlanticador);assert.equal((await api(a,'elements')).elements.find(e=>e.id===target.id).damage,25);
 const artifact='output/distribution-check';await mkdir(artifact,{recursive:true});await a.screenshot({path:artifact+'/legacy.png'});
 await a.getByRole('button',{name:'Encerrar experimento',exact:true}).click();await a.waitForURL(url+'/');await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa');await a.waitForFunction(()=>window.atlanticador);assert.equal((await api(a,'elements')).elements.find(e=>e.id===target.id).damage,0);
 assert.equal((await api(b,'elements')).elements.find(e=>e.id===target.id).damage,0);
 await a.goto(url);await a.locator('[data-entry=atlanticador]').click();await a.waitForURL('**/login');await a.locator('[name=username]').fill('sgtciclano');await a.locator('[name=password]').fill('Senha-ficticia-inicial-30');await a.locator('[name=confirmation]').fill('Senha-ficticia-inicial-30');await a.locator('.scenario-entry-dialog').getByRole('button',{name:'Entrar',exact:true}).click();await a.waitForURL('**/mapa*');await a.waitForFunction(()=>window.atlanticador);assert.equal((await api(a,'elements')).elements.length,0);assert.equal((await(await a.request.get(url+'/api/session')).json()).legacy_experiment,undefined);
 assert.deepEqual(errors,[]);console.log('PASS integração: dois ambientes, visitante sem senha, poderes completos, sessões isoladas, F5, troca de ambiente, encerramento e novo cenário vazio.');
}catch(error){console.error(logs.join(''));throw error;}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
