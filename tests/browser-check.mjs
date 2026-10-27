import {startEditorServer,loginEditor} from './browser-harness.mjs';
// Optional: npm install --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const server=startEditorServer(18787);
let browser;const errors=[];let checks=0;
function pass(name){checks++;console.log('PASS',name);}
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Servidor não iniciou')),10000);server.stdout.once('data',()=>{clearTimeout(t);resolve()});server.once('error',reject);});
 browser=await chromium.launch({headless:true,...(process.env.ATLANTICADOR_BROWSER_PATH?{executablePath:process.env.ATLANTICADOR_BROWSER_PATH}:{})});
 async function setup(options={}){const context=await browser.newContext(options),p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,r=>r.abort());await loginEditor(p,18787);await p.goto('http://127.0.0.1:18787/editor.html');await p.waitForFunction(()=>!!window.atlanticador);await p.selectOption('#basemap','none');if(await p.locator('#close-layers').isVisible())await p.locator('#close-layers').click();return p;}
 const p=await setup({viewport:{width:1440,height:1000}});
 const state=()=>p.evaluate(()=>window.atlanticador.getState());
 const mapClick=async(x,y,options={})=>{const b=await p.locator('#map').boundingBox();await p.mouse.click(b.x+x,b.y+y,options);};
 const pos=async(coord)=>p.evaluate(c=>window.atlanticador.project(c),coord);
 const hit=async(fid,part,vid)=>p.locator(`#vector-scene [data-fid="${fid}"][data-hit="${part}"]${vid?`[data-vid="${vid}"]`:''}`).last();
 async function drag(from,to){const b=await p.locator('#map').boundingBox();await p.mouse.move(b.x+from.x,b.y+from.y);await p.mouse.down();await p.mouse.move(b.x+to.x,b.y+to.y,{steps:8});await p.mouse.up();}
 await p.locator('#rotate-right').click();assert(Math.abs(await p.evaluate(()=>window.atlanticador.getBearing())-15)<1e-8);assert.equal(await p.evaluate(()=>window.atlanticador.getPitch()),0);await p.waitForFunction(()=>document.getElementById('compass-arrow').style.transform==='rotate(15deg)');pass('giro com vista vertical');
 const count=(await state()).features.length;
 await p.getByRole('button',{name:'Inserir símbolo',exact:true}).click();await p.locator('#symbol-name').fill('Calunga teste');await p.getByRole('button',{name:'Usar símbolo',exact:true}).click();
 await mapClick(650,420);await mapClick(730,370);let s=await state();assert.equal(s.features.length,count+1);let f=s.features.find(f=>f.name==='Calunga teste'),id=f.id,vid=f.vertices[0].id;
 const original=structuredClone(f);assert.notDeepEqual(f.vertices[0].coord,f.badges[vid]);await p.keyboard.press('Escape');pass('inserção de calunga em duas etapas');
 await (await hit(id,'symbol')).click();assert.equal((await p.evaluate(()=>window.atlanticador.getSelection()))[0][1].part,'symbol');
 let at=await pos(f.badges[vid]);await drag(at,{x:at.x+250,y:at.y+100});s=await state();f=s.features.find(f=>f.id===id);assert.deepEqual(f.vertices[0].coord,original.vertices[0].coord);assert.notDeepEqual(f.badges[vid],original.badges[vid]);pass('arrastar desenho preserva posição real');
 at=await pos(f.vertices[0].coord);await mapClick(at.x,at.y);assert.equal((await p.evaluate(()=>window.atlanticador.getSelection()))[0][1].part,'whole');
 const before=structuredClone(f);await drag(at,{x:at.x+30,y:at.y+25});s=await state();f=s.features.find(f=>f.id===id);
 const a=f.vertices[0].coord.map((v,i)=>v-before.vertices[0].coord[i]),b=f.badges[vid].map((v,i)=>v-before.badges[vid][i]);assert(a.every((v,i)=>Math.abs(v-b[i])<1e-9));pass('círculo seleciona e move conjunto');
 const moved=structuredClone(f);await p.keyboard.press('Control+z');assert.deepEqual((await state()).features.find(f=>f.id===id).vertices,before.vertices);await p.keyboard.press('Control+y');assert.deepEqual((await state()).features.find(f=>f.id===id).vertices,moved.vertices);pass('desfazer/refazer movimento');
 const r=await p.locator('#edit-overlay [data-hit=resize]').boundingBox();const oldSize=(await state()).nodes.find(n=>n.id===f.layerId).style.size;
 await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width/2+35,r.y+r.height/2+35,{steps:6});await p.mouse.up();assert.notEqual((await state()).nodes.find(n=>n.id===f.layerId).style.size,oldSize);pass('alça redimensiona símbolo');
 await (await hit(id,'symbol')).click({button:'right'});await p.getByRole('menuitem',{name:'Alterar',exact:true}).click();const beforeProps=await state();
 await p.locator('#property-fields [name=opacity]').fill('0.4');await mapClick(1000,650);assert.equal(await p.locator('#properties').isVisible(),true);assert.deepEqual(await state(),beforeProps);
 await p.locator('#cancel-properties').click();assert.deepEqual(await state(),beforeProps);
 await (await hit(id,'symbol')).click({button:'right'});await p.getByRole('menuitem',{name:'Alterar',exact:true}).click();await p.locator('#property-fields [name=opacity]').fill('0.4');await p.getByRole('button',{name:'Aplicar',exact:true}).click();assert.equal((await state()).nodes.find(n=>n.id===f.layerId).style.opacity,.4);pass('prévia, clique fora, Cancelar e Aplicar');
 await p.getByRole('button',{name:'Inserir linha',exact:true}).click();await mapClick(670,550);await mapClick(800,530);await mapClick(900,580);await p.locator('#finish').click();
 s=await state();let line=s.features.at(-1);assert.equal(s.nodes.find(n=>n.id===line.layerId).type,'line');const lineId=line.id;
 await mapClick(700,620);await mapClick(850,650);await mapClick(850,650,{button:'right'});s=await state();assert.equal(s.features.at(-1).layerId,line.layerId);pass('linhas na mesma camada; botão direito conclui');
 await p.keyboard.press('Escape');await p.keyboard.press('Escape');await (await hit(lineId,'feature')).first().click();
 await p.getByRole('button',{name:'Editar vértices',exact:true}).click();await p.getByRole('button',{name:'Envolvimento vertical',exact:true}).click();
 const endpoint=line.vertices.at(-1).id;await p.locator(`#edit-overlay [data-fid="${lineId}"][data-vid="${endpoint}"]`).click();s=await state();line=s.features.find(f=>f.id===lineId);assert.equal(line.twist.length,3);assert(await p.locator('.vertical-envelopment').count()>0);pass('envolvimento vertical encaixado no fim');
 await p.locator(`#edit-overlay [data-fid="${lineId}"][data-vid="${endpoint}"]`).click();await p.getByRole('menuitem',{name:'Continuar linha',exact:true}).click();await mapClick(1010,650);await p.locator('#finish').click();s=await state();assert.equal(s.features.find(f=>f.id===lineId).vertices.length,line.vertices.length+1);pass('menu de extremidade continua a mesma linha');
 await p.keyboard.press('Escape');await p.getByRole('button',{name:'Inserir área',exact:true}).click();
 await mapClick(650,650);await mapClick(750,650);await mapClick(750,740);await mapClick(650,740);await p.locator('#finish').click();s=await state();const area1=s.features.at(-1);
 await mapClick(750,650);await mapClick(850,650);await mapClick(850,740);await mapClick(750,740);await p.locator('#finish').click();s=await state();const area2=s.features.at(-1);assert.equal(area1.layerId,area2.layerId);
 await p.keyboard.press('Escape');await p.keyboard.press('Escape');await (await hit(area1.id,'feature')).click();await (await hit(area2.id,'feature')).click({modifiers:['Control']});assert.equal((await p.evaluate(()=>window.atlanticador.getSelection())).length,2);
 await (await hit(area1.id,'feature')).click({button:'right'});await p.getByRole('menuitem',{name:'Unir áreas selecionadas',exact:true}).click();s=await state();assert(!s.features.some(f=>f.id===area2.id));pass('seleção múltipla e união de áreas da mesma camada');
 const persisted=JSON.stringify(await state());await p.reload();await p.waitForFunction(()=>!!window.atlanticador);assert.equal(JSON.stringify(await state()),persisted);pass('persistência após recarregar');
 await p.selectOption('#perspective','azul');assert(!(await state()).features.some(f=>f.id===id));await p.selectOption('#perspective','direx');assert((await state()).features.some(f=>f.id===id));pass('rascunhos isolados por perspectiva');
 const sanitized=await p.evaluate(async()=>{const {sanitizeSVG}=await import('./src/assets.mjs');return sanitizeSVG('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><script>alert(1)</script><path d="M0 0L10 10" stroke="black"/><image href="https://example.com/a"/></svg>')});assert(!/script|onload|href/.test(sanitized.data));assert.equal(sanitized.monochrome,true);pass('SVG passivo e cor monocromática');

 // Cover creation gestures and tree operations beyond the main editing path.
 await p.getByRole('button',{name:'Inserir linha',exact:true}).click();
 await drag({x:760,y:400},{x:1060,y:460});await p.locator('#finish').click();s=await state();const freeLine=s.features.at(-1);assert(freeLine.vertices.length>2);pass('desenho livre gera fluxo de vértices');
 await p.keyboard.press('Escape');await p.keyboard.press('Escape');await (await hit(freeLine.id,'feature')).click();await p.getByRole('button',{name:'Editar vértices',exact:true}).click();
 await p.getByRole('button',{name:'+ Vértice',exact:true}).click();let mid=await p.locator('#edit-overlay [data-hit=insert]').first().boundingBox();await p.mouse.click(mid.x+mid.width/2,mid.y+mid.height/2);
 let edited=(await state()).features.find(f=>f.id===freeLine.id);assert.equal(edited.vertices.length,freeLine.vertices.length+1);
 await p.getByRole('button',{name:'− Vértice',exact:true}).click();await p.locator('#edit-overlay [data-hit=vertex]').nth(1).click();edited=(await state()).features.find(f=>f.id===freeLine.id);assert.equal(edited.vertices.length,freeLine.vertices.length);pass('inclusão e exclusão de vértices');
 await p.keyboard.press('Escape');await p.getByRole('button',{name:'Inserir linha',exact:true}).click();await mapClick(900,480);await mapClick(1030,500);await mapClick(1100,480,{clickCount:2});s=await state();const doubleLine=s.features.at(-1);assert.equal(doubleLine.vertices.length,3);pass('duplo clique conclui sem vértice duplicado');
 await p.keyboard.press('Escape');await p.keyboard.press('Escape');await (await hit(doubleLine.id,'feature')).click();await p.keyboard.press('Delete');assert(!(await state()).features.some(f=>f.id===doubleLine.id));await p.keyboard.press('Control+z');assert((await state()).features.some(f=>f.id===doubleLine.id));pass('Delete e desfazer exclusão');
 if(!(await p.locator('#layers-panel').isVisible()))await p.getByRole('button',{name:'Camadas',exact:true}).click();
 const names=(await state()).nodes.filter(n=>n.type!=='group'&&!n.source?.id);assert(names.length>=2);
 await p.locator(`.node-row[data-node-id="${names[0].id}"] .node-name`).click();await p.locator(`.node-row[data-node-id="${names[1].id}"] .node-name`).click({modifiers:['Control']});await p.getByRole('button',{name:'Agrupar',exact:true}).first().click();s=await state();const group=s.nodes.find(n=>n.name==='Novo grupo');assert(group);assert.equal(s.nodes.find(n=>n.id===names[0].id).parent,group.id);assert.equal(s.nodes.find(n=>n.id===names[1].id).parent,group.id);pass('agrupar pela árvore preserva feições');
 await p.locator(`.node-row[data-node-id="${names[0].id}"]`).dragTo(p.locator('#root-drop'));assert.equal((await state()).nodes.find(n=>n.id===names[0].id).parent,'branch-direx');pass('arrasto retira camada do grupo');
 await p.locator('#close-layers').click();
 await p.getByRole('button',{name:'Inserir símbolo',exact:true}).click();
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
 await p.locator('#symbol-file').setInputFiles({name:'ponto.png',mimeType:'image/png',buffer:png});await p.locator('#symbol-name').fill('PNG teste');await p.waitForFunction(()=>document.getElementById('symbol-kind').value==='image');await p.getByRole('button',{name:'Usar símbolo',exact:true}).click();await mapClick(1120,500);await mapClick(1160,550);await p.locator('#finish').click();s=await state();const pf=s.features.at(-1);assert.equal(pf.vertices.length,2);assert.equal(s.nodes.find(n=>n.id===pf.layerId).style.image.type,'png');pass('PNG em multiponto');
 await p.keyboard.press('Escape');await p.getByRole('button',{name:'Seleção',exact:true}).click();await (await hit(pf.id,'feature',pf.vertices[0].id)).click();await p.getByRole('button',{name:'Editar vértices',exact:true}).click();
 const pointHandle=await p.locator(`#edit-overlay [data-hit="vertex"][data-vid="${pf.vertices[0].id}"]`).boundingBox();await p.mouse.click(pointHandle.x+pointHandle.width/2,pointHandle.y+pointHandle.height/2,{button:'right'});await p.getByRole('menuitem',{name:'Excluir vértice/ocorrência',exact:true}).click();assert.equal((await state()).features.find(f=>f.id===pf.id).vertices.length,1);pass('editar ponto individual preserva multiponto');
 await p.keyboard.press('Escape');await p.getByRole('button',{name:'Seleção',exact:true}).click();
 await drag({x:1080,y:460},{x:1210,y:600});assert((await p.evaluate(()=>window.atlanticador.getSelection())).some(([id])=>id===pf.id));pass('retângulo seleciona a feição inteiramente contida');

 const downloadPromise=p.waitForEvent('download');await p.getByRole('button',{name:'Exportar rascunho GeoJSON',exact:true}).click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/rascunho-direx\.geojson$/);pass('exportação GeoJSON do rascunho');
 if(process.env.ATLANTICADOR_SCREENSHOTS)await p.screenshot({path:process.env.ATLANTICADOR_SCREENSHOTS+'/editor-desktop.png'});
 const mobile=await setup({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const box=await mobile.locator('#map').boundingBox();
 const blank=async()=>mobile.evaluate(()=>{const r=document.getElementById('map').getBoundingClientRect();for(let y=250;y<r.height-160;y+=45)for(let x=105;x<r.width-100;x+=35){const e=document.elementFromPoint(r.x+x,r.y+y);if(e?.closest('#map')&&!e.closest('[data-fid]'))return{x,y};}throw Error('Sem ponto vazio visível');});
 // Use touch protocol for a real long press rather than synthesizing a mouse event.
 const cdp=await mobile.context().newCDPSession(mobile);
 async function touchLong(x,y){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+x,y:box.y+y}]});await mobile.waitForTimeout(650);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 const bp=await blank();await touchLong(bp.x,bp.y);assert.equal(await mobile.locator('#context-menu').isVisible(),true);pass('celular: toque prolongado no vazio abre menu');
 await mobile.getByRole('menuitem',{name:'Inserir símbolo',exact:true}).click();await mobile.selectOption('#symbol-kind','circle');await mobile.locator('#symbol-name').fill('Pontos celular');await mobile.getByRole('button',{name:'Usar símbolo',exact:true}).click();
 assert.equal(await mobile.evaluate(()=>window.atlanticador.getTool()),'hand');let ms=await mobile.evaluate(()=>window.atlanticador.getState());const mf=ms.features.find(f=>f.name==='Pontos celular');assert.equal(mf.vertices.length,1);pass('celular: inserção contextual única retorna à ferramenta');
 const mp=await mobile.evaluate(c=>window.atlanticador.project(c),mf.vertices[0].coord);await touchLong(mp.x,mp.y);assert.match(await mobile.locator('#tool-title').innerText(),/múltipla/);const empty=await blank();await mobile.touchscreen.tap(box.x+empty.x,box.y+empty.y);assert.doesNotMatch(await mobile.locator('#tool-title').innerText(),/múltipla/);pass('celular: seleção múltipla por toque prolongado e encerramento');
 await mobile.getByRole('button',{name:'Inserir linha',exact:true}).click();await mobile.touchscreen.tap(box.x+150,box.y+420);await mobile.touchscreen.tap(box.x+260,box.y+470);await mobile.locator('#finish').click();ms=await mobile.evaluate(()=>window.atlanticador.getState());assert.equal(ms.nodes.find(n=>n.id===ms.features.at(-1).layerId).type,'line');pass('celular: desenho por toque e Concluir');
 await mobile.locator('#cancel-draw').click();await mobile.getByRole('button',{name:'Inserir símbolo',exact:true}).click();
 const hostile=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="black"/></svg>');await mobile.locator('#symbol-file').setInputFiles({name:'teste.svg',mimeType:'image/svg+xml',buffer:hostile});await mobile.locator('#symbol-name').fill('SVG celular');await mobile.getByRole('button',{name:'Usar símbolo',exact:true}).click();await mobile.touchscreen.tap(box.x+190,box.y+450);await mobile.touchscreen.tap(box.x+260,box.y+520);
 ms=await mobile.evaluate(()=>window.atlanticador.getState());assert.equal(ms.features.at(-1).vertices.length,2);assert.equal(ms.nodes.find(n=>n.id===ms.features.at(-1).layerId).style.image.monochrome,true);pass('SVG em multiponto compartilha imagem e estilo');
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await mobile.evaluate(()=>window.atlanticador.getPitch()),0);
 if(process.env.ATLANTICADOR_SCREENSHOTS)await mobile.screenshot({path:process.env.ATLANTICADOR_SCREENSHOTS+'/editor-mobile.png'});
 assert.deepEqual(errors,[]);console.log(`${checks} fluxos aprovados; sem erro JavaScript e sem transbordamento horizontal no celular.`);
}finally{if(browser)await browser.close();server.kill();}

