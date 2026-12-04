import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const directory=await mkdtemp(join(tmpdir(),'atl-text-')),url='http://127.0.0.1:18996',server=spawn(process.env.ATLANTICADOR_PYTHON||'python',['serve.py','--scenario','--no-sync','--data-dir',directory,'--port','18996'],{windowsHide:true});let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 const credentials={username:'texto',password:'Laboratorio-texto-28'};assert.ok((await fetch(url+'/api/scenario/setup',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({name:'Texto isolado',...credentials})})).ok);
 browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());await page.request.post(url+'/api/login',{headers:{Origin:url},data:credentials});await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador);await page.locator('#edit-cartography').click();
 const bar=page.getByRole('toolbar',{name:'Ferramentas de edição'}),box=page.locator('#cartographic-editor');
 await bar.getByRole('button',{name:'Desenhar',exact:true}).click();await page.getByRole('group',{name:'Desenhar',exact:true}).getByRole('button',{name:'Linha',exact:true}).click();await page.mouse.click(950,350);await page.mouse.click(1200,450);await page.mouse.click(1200,450,{button:'right'});
 for(const curved of [false,true]){
  await box.getByRole('listbox',{name:'Desenhos incluídos'}).selectOption({index:0});if(curved)await bar.getByRole('button',{name:'Suavizar / cantos',exact:true}).click();
  await bar.getByRole('button',{name:'Cortar',exact:true}).click();const at=await page.locator('#vector-scene path[data-fid]').first().evaluate(n=>{const p=n.getPointAtLength(n.getTotalLength()*.4).matrixTransform(n.getScreenCTM());return{x:p.x,y:p.y};});await page.mouse.move(at.x,at.y);await page.locator('.cartographic-cut-aim').waitFor();const aim=await page.locator('.cartographic-cut-aim').boundingBox();assert.ok(Math.abs(aim.x+aim.width/2-at.x)<2&&Math.abs(aim.y+aim.height/2-at.y)<2);
  await page.mouse.move(1300,650);assert.equal(await page.locator('.cartographic-cut-aim').count(),0);await page.mouse.move(at.x,at.y);await page.mouse.click(at.x,at.y);
  assert.equal(await box.locator('#cartographic-sublayers option:checked').count(),2);assert.equal(await page.locator('.cartographic-cut-aim').count(),0);assert.equal(await page.locator('.leaflet-marker-icon.cartographic-vertex').count(),4);const points=await page.evaluate(()=>window.atlanticador.getState().features.filter(f=>f.layerId.startsWith('cartography-')).map(f=>f.vertices.map(v=>v.coord)));assert.equal(points.length,2);assert.deepEqual(points[0].at(-1),points[1][0]);
  const endpoints=await page.locator('.leaflet-marker-icon.cartographic-vertex').evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2};}));assert.ok(Math.hypot(endpoints[1].x-endpoints[2].x,endpoints[1].y-endpoints[2].y)<1);
  await page.screenshot({path:'output/cut-feedback.png'});await bar.getByRole('button',{name:'Desfazer',exact:true}).click();assert.equal(await box.getByRole('listbox',{name:'Desenhos incluídos'}).locator('option').count(),1);
 }
 assert.deepEqual(errors,[]);console.log('Recorte: mira na linha e curva, duas feições selecionadas, quatro vértices incluindo pontas sobrepostas, desfazer passaram.');
}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
