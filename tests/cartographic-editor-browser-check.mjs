import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const directory=await mkdtemp(join(tmpdir(),'atl-cartography-')),url='http://127.0.0.1:18996';
const server=spawn(process.env.ATLANTICADOR_PYTHON||'python',['serve.py','--scenario','--no-sync','--data-dir',directory,'--port','18996'],{windowsHide:true});
let browser;const logs=[];server.stderr.on('data',data=>logs.push(data.toString()));
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 const credentials={username:'cartografia-teste',password:'Senha-local-de-teste-27'};
 const setup=await fetch(url+'/api/scenario/setup',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({name:'Cartografia isolada',...credentials})});assert.ok(setup.ok,await setup.text());
 browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message);});await page.route(/^https:\/\//,r=>r.abort());
 assert.ok((await page.request.post(url+'/api/login',{headers:{Origin:url},data:credentials})).ok());await page.goto(url+'/mapa');
 await page.waitForFunction(()=>window.atlanticador);
 assert.deepEqual(await page.locator('.modes>button').allTextContents(),['Importar','Exportar','Editar','Medir','Efeitos','Confronto','Tutorial','Sobre']);
 await page.locator('#edit-cartography').click();const box=page.locator('#cartographic-editor'),list=box.getByRole('listbox',{name:'Desenhos incluídos'});

 function property(name){const locator=page.locator('.cartographic-tool-menu').locator('label').filter({has:page.locator('span').getByText(name,{exact:true})}).locator('input');return {async fill(value){if(await locator.isHidden())await page.getByRole('button',{name:name==='Espessura'?'Espessura':'Cor e espessura',exact:true}).click();await locator.fill(value);},press:key=>locator.press(key)};}
 function action(options){const locator=page.getByRole('button',options);return {async click(){const name=options.name,group=['Linha','Seta','Área','Retângulo','Círculo'].includes(name)?'Desenhar':['Unir linhas','Unir áreas','Subtrair áreas','Intersecção'].includes(name)?'Unir e combinar':['Inverter','Duplicar','Aplicar transformação'].includes(name)?'Transformar':null;if(group&&await locator.isHidden())await page.getByRole('button',{name:group,exact:true}).click();await locator.click();},count:()=>locator.count()};}
 await box.getByLabel('Tracejada',{exact:true}).check();
 await action({name:'Linha',exact:true}).click();
 await page.mouse.click(900,300);await page.mouse.click(1050,350);await page.mouse.click(1150,300);
 assert.ok(await page.locator('.effect-drawing-preview[stroke-dasharray="7 5"]').count());
 await page.mouse.click(1150,300,{button:'right'});
 await page.waitForFunction(()=>window.atlanticador.getState().nodes.some(n=>n.cartographicId));
 assert.equal(await list.locator('option').count(),1);assert.equal(await list.locator('option').first().textContent(),'Linha 1');assert.equal(await action({name:'Aplicar nome',exact:true}).count(),0);assert.equal(await page.locator('.cartographic-vertex').count(),3);
 await property('Cor').fill('#ff0000');await property('Espessura').fill('5');await property('Espessura').press('Tab');
 await page.waitForFunction(()=>document.querySelector('#vector-scene path[data-fid^="cartography-"]')?.getAttribute('stroke')==='#ff0000');
 await page.waitForSelector('.effect-selection-outline');assert.equal(await page.locator('#vector-scene .effect-edit-blink').count(),0);assert.equal(await page.locator('.effect-selection-outline').first().locator('rect').count(),2);assert.equal(await page.locator('.effect-selection-outline').first().locator('rect').last().getAttribute('stroke'),'#000');
 await list.focus();await page.keyboard.press('F2');await box.getByLabel('Nome / identificação',{exact:true}).fill('Linha F2');await page.keyboard.press('Enter');assert.equal(await list.locator('option').first().textContent(),'Linha F2');
 await box.locator('h2').focus();await page.keyboard.press('F2');await box.getByLabel('Nome da box',{exact:true}).fill('Calco de teste');await page.keyboard.press('Enter');assert.equal(await box.locator('h2').textContent(),'Calco de teste');
 const item=await page.evaluate(()=>window.atlanticador.getState().features.find(x=>x.layerId.startsWith('cartography-')));
 const marker=await page.locator('.cartographic-vertex').first().boundingBox();await page.mouse.move(marker.x+5,marker.y+5);await page.mouse.down();await page.mouse.move(marker.x+35,marker.y+25,{steps:5});await page.mouse.up();
 assert.notDeepEqual(await page.evaluate(()=>window.atlanticador.getState().features.find(x=>x.layerId.startsWith('cartography-')).vertices[0].coord),item.vertices[0].coord);
 await action({name:'Duplicar',exact:true}).click();assert.equal(await list.locator('option').count(),2);
 await action({name:'Desfazer',exact:true}).click();assert.equal(await list.locator('option').count(),1);
 await action({name:'Refazer',exact:true}).click();assert.equal(await list.locator('option').count(),2);
 await list.selectOption({index:0});
 await action({name:'Editar geometria',exact:true}).click();
 const before=await page.locator('.cartographic-vertex').count();await page.locator('.cartographic-midpoint').first().hover();await page.locator('.cartographic-midpoint').first().click();await page.waitForFunction(()=>document.querySelector('#map').classList.contains('cartographic-placing-vertex'));await page.mouse.click(1300,550);await page.waitForTimeout(200);assert.equal(await page.locator('.cartographic-vertex').count(),before+1);
 await action({name:'Desfazer',exact:true}).click();
 const path=page.locator('#vector-scene path[data-fid^="cartography-"]').first();
 const at=await path.evaluate(n=>{const p=n.getPointAtLength(n.getTotalLength()*.3).matrixTransform(n.getScreenCTM());return {x:p.x,y:p.y};});
 await page.mouse.click(at.x,at.y,{button:'right'});await page.locator('.cartographic-context').getByRole('menuitem',{name:'Cortar linha aqui'}).click();assert.equal(await list.locator('option').count(),3);
 await action({name:'Desfazer',exact:true}).click();assert.equal(await list.locator('option').count(),2);
 await list.selectOption([{index:0},{index:1}]);await action({name:'Unir linhas',exact:true}).click();assert.equal(await list.locator('option').count(),1);
 await action({name:'Desfazer',exact:true}).click();assert.equal(await list.locator('option').count(),2);
 await list.selectOption({index:0});await action({name:'Suavizar / cantos',exact:true}).click();
 await page.waitForFunction(()=>window.atlanticador.getState().features.some(f=>f.layerId.startsWith('cartography-')&&f.vertices?.length>3));await action({name:'Suavizar / cantos',exact:true}).click();
 const preMove=await page.evaluate(()=>window.atlanticador.getState().features.find(x=>x.layerId.startsWith('cartography-')).vertices[0].coord);
 await action({name:'Mover',exact:true}).click();await page.mouse.move(at.x,at.y);await page.mouse.down();await page.mouse.move(at.x+25,at.y+15,{steps:5});await page.mouse.up();await page.keyboard.press('Escape');
 assert.notDeepEqual(await page.evaluate(()=>window.atlanticador.getState().features.find(x=>x.layerId.startsWith('cartography-')).vertices[0].coord),preMove);
 // Multi-selection must work by physical map clicks, including after vertex editing.
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const routePositions=await page.locator('#vector-scene g[data-layer^="cartography-"] path[data-fid]').evaluateAll(nodes=>{const unique=new Map();for(const n of nodes){if(unique.has(n.dataset.fid))continue;const p=n.getPointAtLength(n.getTotalLength()*.2).matrixTransform(n.getScreenCTM());unique.set(n.dataset.fid,{x:p.x,y:p.y});}return [...unique.values()];});
 await page.mouse.click(routePositions[0].x,routePositions[0].y);await action({name:'Editar geometria',exact:true}).click();
 await page.keyboard.down('Control');await page.mouse.click(routePositions[1].x,routePositions[1].y);await page.keyboard.up('Control');assert.equal(await list.locator('option:checked').count(),2);
 await page.mouse.click(routePositions[1].x,routePositions[1].y,{button:'right'});await page.locator('.cartographic-context').getByRole('menuitem',{name:'Duplicar seleção'}).waitFor();await page.keyboard.press('Escape');
 await property('Cor').fill('#00aa00');assert.ok((await page.evaluate(()=>window.atlanticador.getState().nodes.filter(x=>x.cartographicId).map(x=>x.style.color))).every(x=>x==='#00aa00'));
 await action({name:'Duplicar',exact:true}).click();assert.equal(await list.locator('option').count(),4);await action({name:'Desfazer',exact:true}).click();assert.equal(await list.locator('option').count(),2);
 await list.selectOption([{index:0},{index:1}]);const positionsBeforeBatch=await page.evaluate(()=>window.atlanticador.getState().features.filter(x=>x.layerId.startsWith('cartography-')).map(x=>x.vertices[0].coord));
 await action({name:'Mover',exact:true}).click();await page.mouse.move(routePositions[0].x,routePositions[0].y);await page.mouse.down();await page.mouse.move(routePositions[0].x+15,routePositions[0].y+20,{steps:4});await page.mouse.up();await page.keyboard.press('Escape');
 const positionsAfterBatch=await page.evaluate(()=>window.atlanticador.getState().features.filter(x=>x.layerId.startsWith('cartography-')).map(x=>x.vertices[0].coord));for(let i=0;i<2;i++)assert.notDeepEqual(positionsBeforeBatch[i],positionsAfterBatch[i]);
 await action({name:'Desfazer',exact:true}).click();await list.selectOption([{index:0},{index:1}]);
 await page.keyboard.down('Control');await page.mouse.click(routePositions[0].x,routePositions[0].y);await page.keyboard.up('Control');assert.equal(await list.locator('option:checked').count(),1);
 // Change only the disposable fixture's assignment to exercise the real effect editor.
 const seeded=spawnSync(process.env.ATLANTICADOR_PYTHON||'python',['-c',"import sqlite3,sys; db=sqlite3.connect(sys.argv[1]); db.execute(\"UPDATE roles SET function='adjunto',cell='Cartografia' WHERE login='cartografia-teste'\"); db.commit(); db.close()",join(directory,'situation.sqlite3')],{windowsHide:true});assert.equal(seeded.status,0,seeded.stderr?.toString());
 await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().nodes.filter(x=>x.cartographicId).length===2);
 await page.locator('#edit-situation').click();await page.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();
 await page.locator('#effects-panel [data-command-picker]').waitFor();
 await page.locator('#edit-situation').click();await page.locator('#edit-cartography').click();
 if(await page.locator('#party-tabs').isHidden())await page.locator('#toggle-layers').click();
 const initialGroup=await page.evaluate(()=>window.atlanticador.getState().nodes.find(n=>n.cartographicLayerId).id);
 const initialRow=page.locator('.node-row[data-node-id="'+initialGroup+'"]');await initialRow.click();await initialRow.press('F2');await page.locator('.node-rename').fill('Manobra');await page.locator('.node-rename').press('Enter');assert.equal(await box.getByLabel('Camada',{exact:true}).inputValue(),'Manobra');
 assert.equal(await box.getByLabel('Camada privada ativa',{exact:true}).count(),0);assert.equal(await action({name:'Mover seleção para camada'}).count(),0);
 await box.getByRole('button',{name:'Nova camada',exact:true}).click();await box.getByLabel('Camada',{exact:true}).fill('Engenharia');await action({name:'Criar camada',exact:true}).click();
 const engineeringGroup=await page.evaluate(()=>window.atlanticador.getState().nodes.find(n=>n.cartographicLayerId&&n.name==='Engenharia - Menu Editar').id);assert.ok(engineeringGroup);
 const copyId=await page.evaluate(()=>window.atlanticador.getState().nodes.find(n=>n.cartographicId&&n.name.includes('cópia')).id);
 await page.locator('.node-row[data-node-id="'+copyId+'"]').dragTo(page.locator('.node-row[data-node-id="'+engineeringGroup+'"]'));
 await initialRow.click();assert.equal(await box.getByLabel('Camada',{exact:true}).inputValue(),'Manobra');
 await page.locator('#edit-situation').click();await page.locator('#effects-panel [data-command-picker]').click();
 const norms=page.locator('[data-effect-tool="command"]');
 const included=page.waitForResponse(r=>r.url().endsWith('/revise')&&r.request().postDataJSON()?.additions?.length===1);
 await norms.getByRole('checkbox',{name:'Manobra · 1 feições',exact:true}).check();
 const includedResponse=await included;assert.ok(includedResponse.ok());const proposal=await includedResponse.json();assert.equal(proposal.additions[0].command_layer_name,'Manobra');const originalName=proposal.additions[0].name;
 await page.locator('#edit-situation').click();
 // Editing the private original must not mutate the proposed snapshot.
 if(await list.isHidden()){if(await box.isHidden())await page.locator('#edit-cartography').click();else await box.locator('.dock-icon').click();}await list.selectOption({index:0});await list.focus();await page.keyboard.press('F2');await box.getByLabel('Nome / identificação',{exact:true}).fill('Mudança privada');await page.keyboard.press('Enter');
 const saved=await(await page.request.get(url+'/api/control/effects/'+proposal.id)).json();assert.equal(saved.additions[0].name,originalName);
 const group=await page.evaluate(()=>window.atlanticador.getState().nodes.find(n=>n.cartographicLayerId&&n.name==='Manobra - Menu Editar').id);
 if(await page.locator('#party-tabs').isHidden())await page.locator('#toggle-layers').click();await page.locator('#party-tabs [data-party="vermelho"]').click();
 const exportBox=page.locator('#image-export-dialog');const zip=require('../frontend/vendor/fflate/fflate.js');
 for(const format of ['jpg','png','geotiff','kmz']){
  await page.locator('#export-points').click();await page.locator('#image-export-format').selectOption(format);await page.locator('#image-export-scope').selectOption('layers');await page.locator('#image-export-layers').selectOption(group);
  if(format==='png')await page.screenshot({path:'output/export-layer-picker.png'});
  if(format!=='kmz'){await page.locator('#image-export-base').uncheck();await page.locator('#image-export-decorations').uncheck();await page.locator('#image-export-width').selectOption('2048');}
  const pending=page.waitForEvent('download');await page.locator('#download-image').click();const download=await pending;const bytes=await readFile(await download.path());
  if(format==='jpg')assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff');
  if(format==='png')assert.equal(bytes.subarray(1,4).toString(),'PNG');
  if(format==='geotiff')assert.ok(['49492a00','4d4d002a'].includes(bytes.subarray(0,4).toString('hex')));
  if(format==='kmz'){const files=zip.unzipSync(bytes),kml=zip.strFromU8(files['doc.kml']);assert.equal((kml.match(/<Placemark>/g)||[]).length,1);assert.match(kml,/Mudança privada/);assert.doesNotMatch(kml,/Engenharia/);}
 }
 await page.screenshot({path:'output/cartographic-editor-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'output/cartographic-editor-mobile.png'});
 assert.deepEqual(errors,[]);console.log('Cartographic editor: toolbar, drawing, vertex drag/insertion, undo/redo, permissions guard, context menu and persistence passed.');
}catch(error){const p=browser?.contexts()[0]?.pages()[0];if(p){await p.screenshot({path:'output/cartographic-failure.png'});console.error((await p.locator('body').innerText()).slice(-4500));}console.error(logs.join('').slice(-1500));throw error;}finally{await browser?.close();server.kill();await new Promise(r=>server.once('exit',r));await rm(directory,{recursive:true,force:true});}
