import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require('../frontend/vendor/fflate/fflate.js'),port=18808;
const server=startEditorServer(port,directory=>{
 const cache=join(directory,'kmz-cache');mkdirSync(cache);
 // Intentionally reverse source order: view order must not depend on downloads.
 writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:[{id:'direx',name:'DIREx'},{id:'vermelho',name:'Vermelho'},{id:'azul',name:'Azul'}]}));
 const point=(name,x)=>`<Placemark><name>${name}</name><Point><coordinates>${x},-22,0</coordinates></Point></Placemark>`;
 for(const id of ['direx','vermelho','azul']){
  const isBase=id==='direx',label=isBase?'Base comum':'Referência '+id;
  const area=`<Placemark><name>${isBase?'Território comum':'Território '+id}</name><Style><PolyStyle><color>aa66ccff</color></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>-43.05,-22.05 -42.95,-22.05 -42.95,-21.95 -43.05,-21.95 -43.05,-22.05</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>KMZ ${id}</name><Folder><name>Documentação de Exercício</name>${isBase?'<Folder><name>0 LIMITES E ÁREAS</name>':''}${area}${point(label,-43)}${isBase?'</Folder><Folder><name>Outras referências</name>'+point('Base inativa',-43.01)+'</Folder>':''}</Folder>${isBase?'':`<Folder><name>Mov Man</name>${point('Tropa '+id,id==='azul'?-43.02:-42.98)}</Folder>`}</Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml)}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:isBase?3:3,updated_at:'2026-10-28T12:00:00Z',checked_at:'2026-10-28T12:00:00Z',time_kind:'source'}));
 }
});
let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,route=>route.abort());
 assert.equal((await page.request.get(`http://127.0.0.1:${port}/api/kmz/direx`)).status(),401);
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);await page.waitForFunction(()=>window.atlanticador?.getState().features.length===9);await page.selectOption('#basemap','none');await page.waitForTimeout(350);
 const state=await page.evaluate(()=>window.atlanticador.getState());
 assert.deepEqual(state.nodes.filter(n=>n.branch).map(n=>n.branch),['azul','vermelho','direx']);
 const rootNames=()=>page.locator('#layer-tree > .node-item > .node-row > .node-name').allTextContents();
 assert.deepEqual(await rootNames(),['País Azul','País Vermelho','DIREx']);
 const documentationCount=async()=> (await page.locator('#layer-tree .node-name').allTextContents()).filter(n=>n==='Documentação de Exercício').length;
 assert.equal(await documentationCount(),1);
 const rendered=()=>page.locator('#vector-scene [data-fid][aria-label]').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.getAttribute('aria-label')))]);
 let names=await rendered();assert(names.includes('Base comum'));assert(names.includes('Tropa azul'));assert(names.includes('Tropa vermelho'));assert(!names.includes('Referência azul'));assert(!names.includes('Referência vermelho'));assert(!names.includes('Base inativa'));
 const order=await page.locator('#vector-scene > g[data-layer]').evaluateAll(nodes=>nodes.map(n=>{const scene=window.atlanticador.getState();return scene.nodes.find(layer=>layer.id===n.dataset.layer)?.kmzParty;}));
 assert(order.includes('direx')&&order.includes('azul')&&order.includes('vermelho'));
 assert(order.lastIndexOf('direx')<order.indexOf('azul'));assert(order.lastIndexOf('direx')<order.indexOf('vermelho'));
 assert.match(await page.locator('#sync-status').textContent(),/DIREx: (?:sincronizado|✓)/);console.log('PASS árvore Azul/Vermelho/DIREx fixa, base abaixo dos partidos e documentação única na visão conjunta');
 for(const id of ['azul','vermelho']){
  await page.locator(`[data-party=${id}]`).click();await page.waitForTimeout(120);assert(!(await rendered()).includes('Referência '+id));await page.locator('#layer-tree .node-name').filter({hasText:'Documentação de Exercício'}).locator('..').locator('input[type=checkbox]').click();await page.waitForFunction(id=>!document.querySelector('#vector-scene [aria-label="Base comum"]')&&document.querySelector(`#vector-scene [aria-label="Referência ${id}"]`),id);
  assert.deepEqual(await rootNames(),['País '+(id==='azul'?'Azul':'Vermelho')]);assert.equal(await documentationCount(),1);
  names=await rendered();assert(names.includes('Tropa '+id));assert(names.includes('Referência '+id));assert(!names.includes('Base comum'));
 }
 await page.locator('[data-party=direx]').click();await page.waitForFunction(()=>document.querySelector('#vector-scene [aria-label="Base comum"]'));
 assert.deepEqual((await page.evaluate(()=>window.atlanticador.getState())).features,state.features);console.log('PASS abas próprias mantêm os arquivos completos e alternar a visão não modifica dados/visibilidade');
 // A preference on one party copy must not hide the independent DIREx base.
 await page.locator('[data-party=azul]').click();await page.locator('#layer-tree .node-name').filter({hasText:'Documentação de Exercício'}).locator('..').locator('input[type=checkbox]').click();
 await page.locator('[data-party=direx]').click();await page.waitForTimeout(120);assert((await rendered()).includes('Base comum'));
 await page.locator('[data-party=azul]').click();await page.waitForTimeout(120);assert(!(await rendered()).includes('Referência azul'));console.log('PASS visibilidade salva do partido é independente da base DIREx');
 // Simulate a new source snapshot and force assembly without changing IDs.
 await page.route('**/api/sources',async route=>{const response=await route.fetch(),data=await response.json();data.sources.find(s=>s.id==='azul').version='updated-fixture';await route.fulfill({response,json:data});});
 await page.route('**/api/kmz/azul',async route=>{const response=await route.fetch();await route.fulfill({response,headers:{...response.headers(),etag:'"updated-fixture"'}});});
 await page.evaluate(()=>window.atlanticador.refreshSources());await page.waitForTimeout(150);
 assert(!(await rendered()).includes('Referência azul'));
 const during=await page.evaluate(()=>window.atlanticador.getState());
 assert.equal(during.nodes.find(n=>n.kmzParty==='vermelho'&&n.partyReference&&n.name==='Documentação de Exercício').visible,true);
 await page.unroute('**/api/sources');await page.unroute('**/api/kmz/azul');
 console.log('PASS atualização da fonte preserva as escolhas de visibilidade da sessão');

 await page.locator('[data-party=direx]').click();await page.waitForTimeout(120);
 await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().features.length===9);await page.selectOption('#basemap','none');await page.waitForTimeout(350);
 assert.deepEqual(await rootNames(),['País Azul','País Vermelho','DIREx']);assert.equal(await documentationCount(),1);
 const reopened=await page.evaluate(()=>window.atlanticador.getState());
 for(const id of ['azul','vermelho'])assert.equal(reopened.nodes.find(n=>n.kmzParty===id&&n.partyReference&&n.name==='Documentação de Exercício').visible,false);
 assert(!(await rendered()).includes('Base inativa'));console.log('PASS nova abertura restaura somente Mov Man e limites/áreas');
 if(process.env.ATLANTICADOR_DIREX_PREVIEW)await page.screenshot({path:process.env.ATLANTICADOR_DIREX_PREVIEW});
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(await rootNames(),['País Azul','País Vermelho','DIREx']);console.log('PASS ordem e documentação única persistem após recarregar e em celular');
 assert.deepEqual(errors,[]);console.log('Fonte DIREx validada; sem erro JavaScript.');
}finally{await browser?.close();server.kill();}
