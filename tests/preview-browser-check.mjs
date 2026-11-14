import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const child=spawn(process.env.ATLANTICADOR_PYTHON||'python',['-u','scripts/run_rpi_preview.py','--port','0','--duration','30'],{windowsHide:true});
const stopped=new Promise(r=>child.on('exit',code=>r(code)));let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
let browser;
try{
 const ready=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Preview did not start')),15000);const inspect=()=>{const line=output.match(/PREVIEW_READY (.+)/);if(line){clearTimeout(timeout);child.stdout.off('data',inspect);resolve(JSON.parse(line[1]));}};child.stdout.on('data',inspect);child.once('error',reject);inspect();});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const errors=[],requests=[];
 async function pageFor(user){const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());assert((await page.request.post(ready.url+'/api/login',{headers:{Origin:ready.url},data:{username:user,password:ready.password}})).ok());await page.goto(ready.url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length>0);await page.selectOption('#basemap','none');return page;}
 const direction=await pageFor('direcao'),blue=await pageFor('azul'),chief=await pageFor('chefe');
 await chief.locator('#edit-situation').click();assert(await chief.getByRole('button',{name:'+ Adicionar efeito',exact:true}).isVisible());await chief.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await chief.waitForFunction(async()=>{const response=await fetch('/api/control/effects');return response.ok&&(await response.json()).effects.some(e=>e.status==='rascunho');});console.log('PASS chefe sees Add effect and creates a real draft');assert.equal((await blue.request.get(ready.url+'/api/map-baseline/vermelho')).status(),403);
 for(const p of [direction,blue])p.on('request',r=>requests.push(new URL(r.url()).pathname));
 await direction.locator('#edit-situation').click();assert(!await direction.getByRole('button',{name:'+ Adicionar efeito',exact:true}).isVisible());await direction.locator('.effect-name').filter({hasText:'ENSAIO 1 - mover e degradar Azul'}).click();await direction.getByRole('button',{name:'Aprovar',exact:true}).click();await direction.waitForFunction(id=>window.atlanticador.getState().nodes.some(n=>n.officialId===id&&n.officialState?.damage===20),ready.target_id);
 await direction.waitForFunction(()=>/estado atualizado em [0-9]+ ms/.test(document.querySelector('#preview-timing').textContent));
 await blue.evaluate(()=>window.atlanticador.refreshSources());await blue.waitForFunction(id=>window.atlanticador.getState().nodes.some(n=>n.officialId===id&&n.officialState?.damage===20),ready.target_id);
 assert(!requests.some(p=>p.startsWith('/api/kmz/')||p.startsWith('/api/map-baseline/')));assert.deepEqual(errors,[]);mkdirSync('output/integration',{recursive:true});await direction.screenshot({path:'output/integration/preview-direcao.png'});await blue.screenshot({path:'output/integration/preview-azul.png'});console.log('TIMING',await direction.locator('#preview-timing').innerText());console.log('PASS preview starts; synthetic accounts; party segregation; approval updates both scenes without KMZ; no browser errors');
}finally{await browser?.close();const code=await stopped;mkdirSync('output/integration',{recursive:true});writeFileSync('output/integration/preview-server.log',output);assert.equal(code,0,'Preview exit failed; inspect output/integration/preview-server.log');}
writeFileSync('output/integration/preview-validation.json',JSON.stringify({passed:true,synthetic_only:true,automatic_shutdown:true},null,2));
