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
 const bar=page.getByRole('toolbar',{name:'Ferramentas de edição'}),root=page.locator('.cartographic-select-transform'),list=page.locator('#cartographic-sublayers');
 await bar.getByRole('button',{name:'Desenhar',exact:true}).click();await page.getByRole('group',{name:'Desenhar',exact:true}).getByRole('button',{name:'Retângulo',exact:true}).click();await page.mouse.click(950,300);await page.mouse.click(1200,500);await bar.getByRole('button',{name:'Selecionar',exact:true}).click();await root.waitFor();assert.equal(await root.locator('.is-corner').count(),4);
 const coords=()=>page.evaluate(()=>window.atlanticador.getState().features.filter(f=>f.layerId.startsWith('cartography-'))[0].rings[0].map(v=>v.coord));const initial=await coords();
 async function dragHandle(key,dx,dy){const h=await root.locator('[data-handle="'+key+'"]').boundingBox();await page.mouse.move(h.x+h.width/2,h.y+h.height/2);await page.mouse.down();await page.mouse.move(h.x+h.width/2+dx,h.y+h.height/2+dy,{steps:8});await page.mouse.up();await page.waitForTimeout(80);}
 await dragHandle('e',80,0);const stretched=await coords();assert.equal(stretched[0][1],initial[0][1]);assert.ok(Math.abs(stretched[1][0]-stretched[0][0])>Math.abs(initial[1][0]-initial[0][0]));
 await bar.getByRole('button',{name:'Desfazer',exact:true}).click();assert.deepEqual(await coords(),initial);await bar.getByRole('button',{name:'Selecionar',exact:true}).click();await page.mouse.click(1075,300);await root.waitFor();await dragHandle('se',80,65);assert.notDeepEqual(await coords(),initial);
 const bounds=await root.locator('rect').first().boundingBox(),beforeMove=await coords();await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);assert.equal(await page.locator('#map').evaluate(n=>n.style.cursor),'grab');await page.mouse.down();await page.mouse.move(bounds.x+bounds.width/2+35,bounds.y+bounds.height/2+40,{steps:8});await page.mouse.up();assert.notDeepEqual(await coords(),beforeMove);
 // Duplicate at the same position, then cycle through both with Alt.
 await bar.getByRole('button',{name:'Transformar',exact:true}).click();await page.getByRole('group',{name:'Transformar',exact:true}).getByRole('button',{name:'Duplicar',exact:true}).click();const selectedBefore=await list.inputValue();await bar.getByRole('button',{name:'Selecionar',exact:true}).click();const current=await root.locator('rect').first().boundingBox();await page.keyboard.down('Alt');await page.mouse.click(current.x+current.width/2,current.y+current.height/2);await page.keyboard.up('Alt');assert.notEqual(await list.inputValue(),selectedBefore);assert.deepEqual(errors,[]);await page.screenshot({path:'output/selection-transform.png'});console.log('Selecionar: borda, canto, mover, desfazer e Alt sobreposição passaram.');
}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
