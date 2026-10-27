import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require('../frontend/vendor/fflate/fflate.js'),port=18793;
const server=startEditorServer(port,directory=>{
 const cache=join(directory,'kmz-cache');mkdirSync(cache);
 writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:[{id:'azul',name:'Azul'},{id:'vermelho',name:'Vermelho'}]}));
 for(const [id,offset] of [['azul',0],['vermelho',.2]]){
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Placemark><name>Ponto ${id}</name><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml)}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);
  writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-27T17:35:00Z',checked_at:'2026-10-27T17:35:00Z',time_kind:'source'}));
 }
});
let browser;const errors=[];let checks=0;
const pass=message=>{checks++;console.log('PASS',message);};
try{
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Servidor não iniciou')),10000);server.stdout.once('data',()=>{clearTimeout(timeout);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,...(process.env.ATLANTICADOR_BROWSER_PATH?{executablePath:process.env.ATLANTICADOR_BROWSER_PATH}:{})});
 const page=await browser.newPage({viewport:{width:1440,height:950}});page.on('pageerror',error=>errors.push(error.message));
 const tileReferers=[];
 await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,async route=>{tileReferers.push((await route.request().allHeaders()).referer);await route.abort();});
 assert.equal((await page.request.get(`http://127.0.0.1:${port}/api/kmz/azul`)).status(),401);pass('KMZ não disponível sem login');
 await page.goto(`http://127.0.0.1:${port}`);assert(await page.locator('#login-form').isVisible());
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);
 await page.waitForFunction(()=>window.atlanticador?.getState().features.length===2);await page.selectOption('#basemap','none');
 assert.equal(await page.locator('.modes button:disabled').count(),4);assert.match(await page.locator('#user-name').textContent(),/TESTE/);pass('sessão real e quatro modos visíveis e inativos');
 assert(tileReferers.length>0);assert(tileReferers.every(value=>value===`http://127.0.0.1:${port}/`));pass('referência válida enviada aos mapas, sem divulgar o caminho da página');
 assert.match(await page.locator('#sync-status').textContent(),/271435OUT2026/);pass('dois KMZ carregados e GDH de Brasília');
 await page.locator('[data-party=azul]').click();assert.equal(await page.locator('#layer-tree > .node-item').count(),1);
 await page.locator('[data-party=vermelho]').click();assert.equal(await page.locator('#layer-tree > .node-item').count(),1);
 await page.locator('[data-party=direx]').click();assert.equal(await page.locator('#layer-tree > .node-item').count(),2);pass('abas DIREx conjunta e partidos individuais');
 const rows=page.locator('#layer-tree .node-row');assert((await rows.first().boundingBox()).height<=22);
 await page.locator('#layer-tree .node-name').filter({hasText:'Ponto azul'}).click();await page.locator('#group').click();
 assert.equal((await page.evaluate(()=>window.atlanticador.getState())).nodes.filter(n=>n.localGroup).length,1);
 await page.locator('#ungroup').click();assert.equal((await page.evaluate(()=>window.atlanticador.getState())).nodes.filter(n=>n.localGroup).length,0);pass('linhas compactas e organização local sem alterar a fonte');
 await page.locator('#grid-toggle').click();assert.equal(await page.evaluate(()=>window.atlanticador.getGrid()),'geographic');
 await page.locator('#rotate-right').click();await page.waitForFunction(()=>Math.round(window.atlanticador.getBearing())===15);await page.locator('#north').click();pass('grade UTM/GEO e rotação');
 await page.mouse.move(900,450);assert.match(await page.locator('#coordinates').textContent(),/GEO .*UTM \d+[NS] \d+E \d+N/);pass('cursor com coordenadas GEO e UTM simultâneas');
 await page.locator('#layer-settings').click();await page.waitForTimeout(250);assert(await page.locator('#context-menu').isVisible());assert(await page.locator('#context-menu').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1));await page.keyboard.press('Escape');pass('engrenagem abre ações sem barras de rolagem');
 await page.locator('#close-layers').click();assert(await page.locator('#layers-panel').evaluate(n=>n.inert));await page.locator('#toggle-layers').click();
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));pass('painéis animados e layout de celular sem transbordamento');
 await page.locator('#logout').click();await page.waitForURL(`http://127.0.0.1:${port}/`);assert.equal((await page.request.get(`http://127.0.0.1:${port}/api/kmz/azul`)).status(),401);pass('logout revoga acesso aos dados');
 assert.deepEqual(errors,[]);console.log(`${checks} fluxos do visualizador aprovados; sem erro JavaScript.`);
}finally{await browser?.close();server.kill();}
