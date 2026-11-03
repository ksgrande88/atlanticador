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
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Style id="symbol"><IconStyle><color>ffcc7744</color><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Placemark><name>Ponto ${id}</name><styleUrl>#symbol</styleUrl><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="1" y="8" width="38" height="24" fill="#80cfff" stroke="#000"/><path d="M1 8L39 32M1 32L39 8" stroke="#000"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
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
 await page.goto(`http://127.0.0.1:${port}/login`);assert(await page.locator('#login-form').isVisible());
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);
 await page.waitForFunction(()=>window.atlanticador?.getState().features.length===2);await page.selectOption('#basemap','none');
 assert.equal(await page.locator('.modes button:disabled').count(),0);assert(await page.locator('#export-points').isEnabled());assert.match(await page.locator('#user-name').textContent(),/TESTE/);pass('sessão real, exportação disponível e modos autorizados e Editar disponível');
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

 // Compare actual frames, including a rotated map without a basemap layer.
 for(const bearing of [0,15]) {
  if(bearing)await page.locator('#rotate-right').click();
  await page.waitForTimeout(120);
  await page.evaluate(()=>{
   const root=document.getElementById('vector-scene');
   window.zoomProbe={frames:[],mutations:0};
   const probe=window.zoomProbe;probe.observer=new MutationObserver(()=>probe.mutations++);probe.observer.observe(root,{childList:true});
   const sample=()=>{const n=root.querySelector('.point-symbol');if(!n)return;const b=n.getBoundingClientRect();probe.frames.push({x:b.x+b.width/2,y:b.y+b.height/2,width:b.width,active:root.classList.contains('is-zoom-animating'),transform:getComputedStyle(root).transform});if(!probe.done)requestAnimationFrame(sample);};requestAnimationFrame(sample);
  });
  const originalZoom=await page.evaluate(()=>window.atlanticador.getZoom());
  await page.locator('#zoom-out').click();await page.waitForTimeout(380);
  const probe=await page.evaluate(()=>{const p=window.zoomProbe;p.done=true;p.observer.disconnect();return {frames:p.frames,mutations:p.mutations};});
  assert.equal(await page.evaluate(()=>window.atlanticador.getZoom()),originalZoom-1);
  const moving=probe.frames.filter(f=>f.active),first=probe.frames[0],last=probe.frames.at(-1);
  assert(moving.length>=3);assert(new Set(moving.map(f=>f.transform)).size>=3);
  assert(Math.abs(first.width-last.width)<.1);assert(probe.mutations<=2);
  const centerDistance=Math.hypot(last.x-first.x,last.y-first.y);
  assert(centerDistance>2);
  assert(moving.some(f=>Math.hypot(f.x-first.x,f.y-first.y)>centerDistance*.1&&Math.hypot(f.x-last.x,f.y-last.y)>centerDistance*.1));
  assert.equal(await page.locator('#vector-scene').evaluate(n=>n.style.transform),'none');
  await page.locator('#zoom-in').click();await page.waitForTimeout(380);
  if(bearing)await page.locator('#north').click();
 }
 pass('zoom animado move as feições em vários quadros, inclusive girado e sem base, restaura tamanho e redesenha só nos limites');
 await page.mouse.move(900,450);assert.match(await page.locator('#coordinates').textContent(),/GEO .*UTM \d+[NS] \d+E \d+N/);pass('cursor com coordenadas GEO e UTM simultâneas');
 const coordinateBox=await page.locator('#coordinates').boundingBox(),reading=await page.locator('#coordinates').textContent();
 await page.locator('#search').hover();assert.equal(await page.locator('#coordinates').textContent(),reading);assert.equal((await page.locator('#coordinates').boundingBox()).width,coordinateBox.width);pass('coordenadas preservadas ao usar menus, sem recolhimento dos campos');
 await page.waitForTimeout(450);
 const header=await page.locator('.masthead').boundingBox(),panel=await page.locator('#layers-panel').boundingBox(),footer=await page.locator('.map-footer').boundingBox();
 assert.equal(header.height,53);assert(Math.abs(footer.y-(panel.y+panel.height)-8)<2);assert.equal(await page.locator('#layers-panel').evaluate(n=>parseFloat(getComputedStyle(n).borderLeftWidth)),4);
 const handle=await page.locator('#layer-resize').boundingBox();await page.mouse.move(handle.x+3,handle.y+30);await page.mouse.down();await page.mouse.move(handle.x+83,handle.y+30);await page.waitForTimeout(20);assert(Math.abs((await page.locator('#layers-panel').boundingBox()).width-panel.width-80)<3);await page.mouse.up();pass('painel até o rodapé e redimensionamento acompanha o ponteiro');
 const controls=await page.locator('.map-controls').boundingBox(),zoom=await page.locator('.zoom-shell').boundingBox();assert(controls.x>1100&&controls.y<header.height+22);assert(zoom.height>zoom.width);assert(await page.locator('.zoom-shell').evaluate(n=>Math.abs(Number(getComputedStyle(n).zoom)-.7)<.001));assert(await page.locator('.navigation-shell').evaluate(n=>Math.abs(Number(getComputedStyle(n).zoom)-.7)<.001));
 const rotation=await page.locator('.navigation-shell').boundingBox();assert(rotation.y>=zoom.y+zoom.height+6);assert(controls.x+controls.width<1440-45);
 const footerItems=await Promise.all(['.footer-options','#coordinates','#sync-status'].map(selector=>page.locator(selector).boundingBox()));assert.equal(footer.height,36);assert(footerItems.every(box=>box.y>=footer.y&&box.y+box.height<=footer.y+footer.height));
 assert(await page.locator('.map-footer #grid-toggle').count());assert(await page.locator('.map-footer #grid-visibility').count());assert.match(await page.locator('.footer-options label').textContent(),/Mapa Base/);assert(footerItems[1].x>=footerItems[0].x+footerItems[0].width);assert(footerItems[2].x>=footerItems[1].x+footerItems[1].width);pass('rodapé em uma linha, controles da grade no rodapé e rotação abaixo do zoom');
 await page.locator('[data-grid-visibility=off]').click();await page.waitForTimeout(100);assert.equal(await page.locator('.map-grid line,.map-grid polyline').count(),0);
 await page.locator('[data-grid-visibility=auto]').click();await page.evaluate(()=>window.atlanticador.setView([-23,-46],4));await page.waitForTimeout(350);assert.equal(await page.locator('.map-grid line,.map-grid polyline').count(),0);
 await page.evaluate(()=>window.atlanticador.setView([-23,-46],5));await page.waitForTimeout(350);assert(await page.locator('.map-grid line').count()>0);
 const labels=await page.locator('.map-grid-labels text').allTextContents();assert(labels.every(value=>/°00′/.test(value)&&Number(value.split('°')[0])%5===0));assert(await page.locator('.map-grid-labels').evaluate(n=>Number(getComputedStyle(n).zIndex)>Number(getComputedStyle(document.getElementById('vector-scene')).zIndex)));
 await page.locator('[data-grid-visibility=on]').click();await page.evaluate(()=>window.atlanticador.setView([-23,-46],4));await page.waitForTimeout(350);assert(await page.locator('.map-grid line').count()>0);pass('grid On/Off/Auto e linhas de 5 graus no zoom 5');
 await page.evaluate(()=>window.atlanticador.setView([-23,-46],8));await page.waitForTimeout(350);
 const axisIntervals=await page.locator('.map-grid-labels text').evaluateAll(nodes=>{
 const labels=nodes.map(n=>n.textContent),angles=axis=>[...new Set(labels.filter(t=>axis.test(t)).map(t=>{const m=t.match(/(\d+)°(\d+)′/);return Number(m[1])*60+Number(m[2]);}))].sort((a,b)=>a-b);
 const longitude=angles(/[WE]$/),latitude=angles(/[NS]$/);return [longitude[1]-longitude[0],latitude[1]-latitude[0]];
 });assert.equal(axisIntervals[0],axisIntervals[1]);assert(axisIntervals[0]>0);assert(await page.locator('.footer-grade-label').textContent()==='Grades');assert(await page.locator('#coordinates').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=10));pass('grade geográfica com o mesmo intervalo nos dois eixos e rodapé identificado com letras maiores');
 const mixed=await page.evaluate(async()=>{
  const {Renderer}=await import('/src/renderer.mjs');
  const root=document.createElementNS('http://www.w3.org/2000/svg','svg'),overlay=root.cloneNode();
  const map={getSize:()=>({x:1000,y:1000}),getZoom:()=>7,getBearing:()=>0,latLngToContainerPoint:([y,x])=>({x:x*10+500,y:y*10+500})};
  const renderer=new Renderer(map,root,overlay),style={custom:true,symbol:'circle',sizeMode:'screen',screenSize:32,size:6000,opacity:1,color:'#123456',fill:'#ffffff',fillOpacity:.5,width:3};
  const scene={nodes:['point','line','area'].map(type=>({id:type,type,parent:null,visible:true,order:0,style:{...style}})),features:['point','line','area'].map(type=>({id:type,layerId:type,name:type,badges:{},vertices:[{id:'a',coord:[0,0]},{id:'b',coord:[1,1]},{id:'c',coord:[0,1]}]}))};
  const draw=(scale,opacity)=>renderer.render(scene,{observer:'direx',selection:new Map(),featureScale:scale,featureOpacity:opacity});
  draw(1,1);const before=root.querySelector('[data-layer=line] path').getAttribute('d');
  draw(3,0);
  return {opacities:['point','line','area'].map(type=>root.querySelector('[data-layer='+type+']').getAttribute('opacity')),radius:Number(root.querySelector('.point-symbol circle').getAttribute('r')),path:root.querySelector('[data-layer=line] path').getAttribute('d')===before,width:root.querySelector('[data-layer=line] path').getAttribute('stroke-width')};
 });assert.deepEqual(mixed,{opacities:['1','0','0'],radius:48,path:true,width:'3'});pass('mixed scene: size changes points only; transparency hides lines and areas only');
 const baselineScene=await page.evaluate(()=>window.atlanticador.getState()),baselineZoom=await page.evaluate(()=>window.atlanticador.getZoom());
 const imageWidth=Number(await page.locator('#vector-scene image').first().getAttribute('width')),labelSize=await page.locator('#vector-scene .scene-label').first().evaluate(n=>parseFloat(n.style.fontSize));
 await page.locator('#feature-size').focus();await page.keyboard.press('End');await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureScale()),3);assert.equal(Number(await page.locator('#vector-scene image').first().getAttribute('width')),imageWidth*3);assert.equal(await page.locator('#vector-scene .scene-label').first().evaluate(n=>parseFloat(n.style.fontSize)),labelSize*3);
 assert.deepEqual(await page.evaluate(()=>window.atlanticador.getState()),baselineScene);assert.equal(await page.evaluate(()=>window.atlanticador.getZoom()),baselineZoom);
 await page.locator('#feature-size-reset').click();await page.waitForTimeout(100);assert.equal(Number(await page.locator('#vector-scene image').first().getAttribute('width')),imageWidth);
 await page.locator('#feature-size-less').click();assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureScale()),.9);await page.locator('#feature-size-more').click();assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureScale()),1);pass('ampliação temporária de símbolos e letras, sem alterar coordenadas, mapa ou KMZ');
 const sizeBox=await page.locator('.layer-appearance-controls .feature-size-shell').first().boundingBox(),opacityBox=await page.locator('.feature-opacity-shell').boundingBox(),panelBox=await page.locator('#layers-panel').boundingBox();
 assert(Math.abs(sizeBox.y-opacityBox.y)<1);assert(opacityBox.x>sizeBox.x);assert(sizeBox.y>panelBox.y+panelBox.height-100);assert(sizeBox.y+sizeBox.height<panelBox.y+panelBox.height);
 await page.locator('#feature-opacity').focus();await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');assert(Math.abs(await page.evaluate(()=>window.atlanticador.getFeatureOpacity())-.05)<.0001);
 for(let i=0;i<9;i++)await page.keyboard.press('ArrowLeft');await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureOpacity()),.5);assert(await page.locator('#vector-scene > g[data-layer]').evaluateAll(nodes=>nodes.every(n=>n.getAttribute('opacity')==='1')));assert.equal(await page.locator('.map-grid').evaluate(n=>getComputedStyle(n).opacity),'1');
 assert.deepEqual(await page.evaluate(()=>window.atlanticador.getState()),baselineScene);await page.locator('#feature-opacity-reset').click();assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureOpacity()),1);pass('tamanho e transparência lado a lado no rodapé de Camadas, sem mudar o KMZ ou o mapa-base');

 await page.locator('#feature-size').focus();await page.keyboard.press('End');await page.reload();await page.waitForFunction(()=>window.atlanticador?.getState().features.length===2);assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureScale()),1);assert.equal(await page.evaluate(()=>window.atlanticador.getFeatureOpacity()),1);await page.selectOption('#basemap','none');pass('recarregar restaura 100% sem gravar a ampliação');
 await page.evaluate(()=>window.atlanticador.setView([-22,-43.1],7));await page.waitForTimeout(400);
 const unmodified=await page.evaluate(()=>window.atlanticador.getState());
 const pointClick=await page.locator('#vector-scene .point-symbol').first().evaluate(node=>{
  const box=node.getBoundingClientRect(),root=document.getElementById('vector-scene'),cover=document.createElementNS('http://www.w3.org/2000/svg','rect');
  cover.setAttribute('x',Number(node.dataset.originX)-30);cover.setAttribute('y',Number(node.dataset.originY)-30);cover.setAttribute('width','60');cover.setAttribute('height','60');cover.setAttribute('fill','#eee');cover.setAttribute('fill-opacity','.01');cover.setAttribute('pointer-events','all');cover.id='test-overlay';root.append(cover);
  return {x:box.x+box.width/2,y:box.y+box.height/2};
 });
 assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y).id,pointClick),'test-overlay');
 await page.mouse.click(pointClick.x,pointClick.y);await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),2);assert.equal(await page.locator('.spider-expanded').count(),2);assert.equal(await page.locator('.spider-leg').count(),2);
 assert(await page.locator('#notice').isVisible());
 const noticeBox=await page.locator('#notice').boundingBox(),feedbackScale=await page.locator('#graphic-scale').boundingBox(),mapBox=await page.locator('#map').boundingBox();
 assert(noticeBox.x+noticeBox.width<feedbackScale.x);assert(Math.abs(noticeBox.y+noticeBox.height-feedbackScale.y-feedbackScale.height)<2);assert(noticeBox.y>mapBox.y+mapBox.height/2);

 assert.deepEqual(await page.evaluate(()=>window.atlanticador.getState()),unmodified);assert.equal(await page.evaluate(()=>window.atlanticador.getZoom()),7);
 await page.locator('.spider-expanded .point-symbol').first().click();assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),2);
 await page.locator('#map').click({position:{x:1000,y:500}});await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),0);assert(await page.locator('#notice').isHidden());assert.deepEqual(await page.evaluate(()=>window.atlanticador.getState()),unmodified);pass('estrela funciona mesmo com outra feição sobre os símbolos, sem alterar coordenadas ou zoom');
 const labelBox=await page.locator('.scene-label[data-point-key]').first().boundingBox();await page.mouse.click(labelBox.x+labelBox.width/2,labelBox.y+labelBox.height/2);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),2);assert(await page.locator('#notice').isVisible());await page.waitForTimeout(3100);assert(await page.locator('#notice').isHidden());assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),2);pass('aviso ao lado da escala some em três segundos sem fechar a estrela');await page.keyboard.press('Escape');await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.atlanticador.getSpiderCount()),0);pass('clicar no nome também abre a estrela e Esc recolhe');
 assert.equal(await page.locator('.scale-checker > span').count(),3);assert(await page.locator('#graphic-scale').evaluate(n=>getComputedStyle(n).backgroundImage.includes('linear-gradient')));assert.equal(await page.locator('label[for=feature-size]').textContent(),'Tamanho');assert.match(await page.locator('#scale-unit').textContent(),/^(km|m)$/);const scaleBar=await page.locator('.scale-checker').boundingBox(),scaleUnit=await page.locator('#scale-unit').boundingBox();assert(scaleUnit.x>scaleBar.x+scaleBar.width+4);assert(!/km|m/.test(await page.locator('#scale-three').textContent()));pass('escala com três segmentos e fundo no tema dos botões');
 await page.locator('#layer-settings').click();await page.waitForTimeout(250);assert(await page.locator('#context-menu').isVisible());assert(await page.locator('#context-menu').evaluate(n=>n.scrollWidth<=n.clientWidth+1&&n.scrollHeight<=n.clientHeight+1));await page.keyboard.press('Escape');pass('engrenagem abre ações sem barras de rolagem');
 await page.locator('#close-layers').click();assert(await page.locator('#layers-panel .panel-body').evaluate(n=>n.inert));await page.locator('#toggle-layers').click();
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));pass('painéis animados e layout de celular sem transbordamento');
 await page.locator('#logout').click();await page.waitForURL(`http://127.0.0.1:${port}/`);assert.equal((await page.request.get(`http://127.0.0.1:${port}/api/kmz/azul`)).status(),401);pass('logout revoga acesso aos dados');
 assert.deepEqual(errors,[]);console.log(`${checks} fluxos do visualizador aprovados; sem erro JavaScript.`);
}finally{await browser?.close();server.kill();}
