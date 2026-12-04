import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18805,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=['azul','vermelho','direx','tutor'].map(party=>({login:party,name:party==='direx'?'MATOZO':party,rank:'Maj',party,role:'comandante',enabled:true,password_hash:hash}));
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const id of ['azul','vermelho','direx']){
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Folder><name>Mov Man</name><Placemark><name>EXCLUSIVO ${id}</name><Point><coordinates>-43,-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml)}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
},['--allow-party-preview']);
let browser,checks=0;const errors=[];const pass=text=>{checks++;console.log('PASS',text);};
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(t);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 async function login(context,party){const response=await context.request.post(url+'/api/login',{headers:{Origin:url},data:{username:party,password}});assert(response.ok(),await response.text());}
 async function open(context,party){await login(context,party);const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length>0);return page;}
 for(const party of ['azul','vermelho','direx','tutor']){
  const context=await browser.newContext(),page=await open(context,party),restricted=['azul','vermelho'].includes(party),expected=restricted?[party]:['direx','azul','vermelho'];
  assert.deepEqual(await page.locator('[data-party]').evaluateAll(tabs=>tabs.map(t=>t.dataset.party)),expected);
  assert.equal((await page.evaluate(()=>window.atlanticador.getState().features)).length,restricted?1:3);
  assert.deepEqual((await page.evaluate(()=>window.atlanticador.getSources())).map(s=>s.id).sort(),(restricted?[party]:['azul','direx','vermelho']).sort());
  if(restricted){
   for(const foreign of ['azul','vermelho','direx'].filter(p=>p!==party)){
    assert.equal((await page.request.get(url+'/api/kmz/'+foreign)).status(),403);
    assert.equal((await page.request.get(url+'/api/kmz/'+party+'/'+foreign)).status(),404);
   }
   if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();
   const download=page.waitForEvent('download');await page.locator('#download-points').click();
   const result=await download,stream=await result.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);const csv=Buffer.concat(chunks).toString('utf8');
   assert(csv.includes('EXCLUSIVO '+party));for(const foreign of ['azul','vermelho','direx'].filter(p=>p!==party))assert(!csv.includes('EXCLUSIVO '+foreign));
  }
  pass(`${party}: abas e fontes corretas, sem receber outra situação${restricted?', inclusive exportação CSV':''}`);
  await context.close();
 }
 const context=await browser.newContext(),page=await open(context,'direx');
 assert.equal((await page.evaluate(()=>window.atlanticador.getState().features)).length,3);
 await login(context,'azul');await page.evaluate(()=>window.atlanticador.refreshSources());
 await page.waitForURL(url+'/');await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getUser().party==='azul'&&window.atlanticador.getState().features.length===1);
 assert.deepEqual(await page.locator('[data-party]').evaluateAll(tabs=>tabs.map(t=>t.dataset.party)),['azul']);
 pass('troca de sessão no mesmo navegador limpa a visão anterior e recarrega só o partido autorizado');
 const status=await (await page.request.get(url+'/api/control/status')).json();assert.equal(status.closed,false);assert.equal(status.can_propose,false);assert.equal(status.can_direct,false);
 pass('prévia local anterior ao fechamento não libera propostas ou poderes da DIREx');
 assert.deepEqual(errors,[]);console.log(`${checks} verificações de isolamento em navegador passaram.`);
}finally{await browser?.close();server.kill();}
