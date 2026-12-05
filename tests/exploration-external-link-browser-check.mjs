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
 const launcher=await pageFor();await launcher.context().addCookies([{name:'atlanticador_environment',value:'legacy.expired-fixture',url}]);for(const path of ['/src/login.css','/src/access-card.css','/assets/login/atlanticador.png','/assets/login/right-2.png'])assert.equal((await launcher.request.get(url+path)).status(),200,path);assert.equal((await launcher.request.get(url+'/api/session')).status(),401);await launcher.route('https://caranguejometro.test/',r=>r.fulfill({contentType:'text/html',body:`<a id="open" target="_blank" href="${url}">Atlanticador</a>`}));await launcher.goto('https://caranguejometro.test/');const opened=launcher.context().waitForEvent('page');await launcher.locator('#open').click();const a=await opened;await a.locator('[data-entry=atlanticador]').waitFor();await a.locator('[data-entry=legacy]').click();await a.waitForURL('**/mapa',{timeout:10000});await a.waitForFunction(()=>window.atlanticador,{},{timeout:10000});assert.equal((await(await a.request.get(url+'/api/session')).json()).exploration_only,true);console.log('PASS abertura por link externo em nova aba.');
}catch(error){console.error(logs.join(''));throw error;}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
