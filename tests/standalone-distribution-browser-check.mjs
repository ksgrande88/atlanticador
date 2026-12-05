import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const directory=await mkdtemp(join(tmpdir(),'atl-standalone-')),url='http://127.0.0.1:19035',cwd=resolve(process.env.ATLANTICADOR_PACKAGE_ROOT||'.');
const server=spawn(process.env.ATLANTICADOR_PYTHON||'python',['serve.py','--scenario','--no-sync','--data-dir',join(directory,'exercise'),'--port','19035'],{cwd,windowsHide:true});
server.stdout.on('data',()=>{});const logs=[];server.stderr.on('data',d=>logs.push(d.toString()));let browser;
try{
 let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(url+'/api/scenario/info');if(r.ok){const info=await r.json();assert.equal(info.legacy_included,false);ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready,logs.join(''));
 browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());
 await page.goto(url);await page.locator('.scenario-entry-dialog[open]').waitFor();assert.equal(await page.locator('[data-entry=legacy]').count(),0);assert.equal((await page.request.get(url+'/api/control/elements')).status(),401);await page.locator('[name=username]').fill('capnovocenario');await page.locator('[name=password]').fill('Senha-ficticia-pacote-30');await page.locator('[name=confirmation]').fill('Senha-ficticia-pacote-30');await page.locator('.scenario-entry-dialog').getByRole('button',{name:'Entrar',exact:true}).click();await page.waitForURL('**/mapa*');await page.waitForFunction(()=>window.atlanticador);
 assert.equal(await page.evaluate(()=>window.atlanticador.getState().features.length),0);assert.equal(await page.evaluate(()=>window.atlanticador.getState().nodes.filter(n=>n.cartographicLayerId).length),0);await page.locator('.import-box #scenario-users-title').waitFor();assert.equal(await page.locator('.identity>img').getAttribute('src'),'/assets/login/atlanticador.png');const identity=await page.locator('.identity').innerText();assert.ok(!identity.includes('AZUVER'));
 const control=await(await page.request.get(url+'/api/control/status')).json();assert.ok(control.actor.can_divine);const clock=await(await page.request.get(url+'/api/control/clock')).json();assert.equal(clock.config.automatic,true);assert.equal(clock.can_control,true);
 await page.reload();await page.waitForFunction(()=>window.atlanticador);assert.equal(await page.locator('.import-box').count(),0);await page.locator('#logout').click();await page.waitForURL(url+'/');await page.locator('.scenario-entry-dialog[open]').waitFor();assert.equal(await page.locator('[name=confirmation]').count(),0);assert.deepEqual(errors,[]);console.log('PASS ZIP somente Atlanticador: cadastro/login direto, cenário vazio, sem camada automática, importação inicial, admin, relógio e persistência.');
}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
