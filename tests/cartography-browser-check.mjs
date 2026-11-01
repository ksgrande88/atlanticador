import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require('../frontend/vendor/fflate/fflate.js'),port=18805;
const server=startEditorServer(port,directory=>{
 const cache=join(directory,'kmz-cache');mkdirSync(cache);
 writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:[{id:'azul',name:'Azul'},{id:'vermelho',name:'Vermelho'}]}));
 for(const [id,offset] of [['azul',0],['vermelho',.04]]){
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Style id="symbol"><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Folder><name>Mov Man</name><Placemark><name>Eixo (contorno)</name><Style><LineStyle><color>d7ffffff</color><width>10</width></LineStyle></Style><LineString><coordinates>-43.03,-22.02 -42.97,-22.02</coordinates></LineString></Placemark><Placemark><name>Eixo</name><Style><LineStyle><color>ff141414</color><width>3</width></LineStyle></Style><LineString><coordinates>-43.03,-22.02 -42.97,-22.02</coordinates></LineString></Placemark><Placemark><name>Ponto ${id}</name><styleUrl>#symbol</styleUrl><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect x="1" y="1" width="58" height="38" fill="#80cfff" stroke="#000" stroke-width="2"/><path d="M2 2L58 38M2 38L58 2" stroke="#000" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:3,updated_at:'2026-10-28T10:00:00Z',checked_at:'2026-10-28T10:00:00Z'}));
 }
});
let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const tileURLs=[];await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,route=>{tileURLs.push(route.request().url());return route.abort();});
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);await page.waitForFunction(()=>window.atlanticador?.getState().features.length===6);
 assert.equal(await page.locator('#basemap').inputValue(),'topo');assert(tileURLs.length>0);assert(tileURLs.every(u=>u.includes('opentopomap.org')));console.log('PASS OpenTopoMap é a base inicial e nenhum tile de ruas é solicitado');
 await page.selectOption('#basemap','none');await page.waitForSelector('#vector-scene image[data-affiliation-frame=hostile-ground]');const source=await page.evaluate(()=>window.atlanticador.getState());
 const symbols=page.locator('#vector-scene image');assert.equal(await symbols.count(),2);
 const colors=await symbols.evaluateAll(nodes=>nodes.map(n=>({name:n.parentElement.getAttribute('aria-label'),filter:n.getAttribute('filter'),frame:n.dataset.affiliationFrame})));
 assert.equal(colors.find(n=>n.name==='Ponto azul').filter,null);assert.equal(colors.find(n=>n.name==='Ponto vermelho').filter,null);assert.equal(colors.find(n=>n.name==='Ponto vermelho').frame,'hostile-ground');
 const lineOrder=await page.locator('#vector-scene > g[data-layer]').evaluateAll(nodes=>nodes.map(n=>n.querySelector('[aria-label]')?.getAttribute('aria-label')));
 assert(lineOrder.indexOf('Eixo (contorno)')<lineOrder.indexOf('Eixo'));console.log('PASS contorno branco desenhado sob o traço escuro, sem trocar cores');
 const pixels=await page.evaluate(async()=>{
  const {hostileSymbol}=await import('/src/hostile-symbol.mjs');
  const source=document.createElement('canvas');source.width=120;source.height=100;const ctx=source.getContext('2d');
  const colors=['#000000','#ffffff','#777777','#00ff00','#ff8080'];
  colors.forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(i*20,0,10,8);});
  ctx.fillStyle='#80cfff';ctx.fillRect(12,22,76,46);ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.strokeRect(11,21,78,48);
  const converted=await hostileSymbol({type:'png',data:source.toDataURL('image/png'),ratio:1.2});
  const image=new Image();image.src=converted.data;await image.decode();const output=document.createElement('canvas');output.width=image.naturalWidth;output.height=image.naturalHeight;const paint=output.getContext('2d');paint.drawImage(image,0,0);
  return colors.map((_,i)=>[...paint.getImageData(i*20+4,4,1,1).data]);
 });
 assert.deepEqual(pixels,[[0,0,0,255],[255,255,255,255],[119,119,119,255],[0,255,0,255],[255,128,128,255]]);console.log('PASS amplificadores externos em preto, branco, cinza, verde e vermelho preservados');
 await page.locator('[data-party=vermelho]').click();await page.waitForFunction(()=>document.querySelectorAll('#vector-scene image[data-affiliation-frame=hostile-ground]').length===1);assert.equal(await page.locator('#vector-scene image[data-affiliation-frame=hostile-ground]').count(),1);await page.locator('[data-party=direx]').click();await page.waitForFunction(()=>document.querySelectorAll('#vector-scene image[data-affiliation-frame=hostile-ground]').length===1);assert.equal(await page.locator('#vector-scene image[data-affiliation-frame=hostile-ground]').count(),1);assert.deepEqual(await page.evaluate(()=>window.atlanticador.getState()),source);console.log('PASS perspectiva DIREx preservada nas abas e KMZ/estilos originais intactos');
 if(process.env.ATLANTICADOR_CARTOGRAPHY_PREVIEW){await page.locator('#close-layers').click();await page.screenshot({path:process.env.ATLANTICADOR_CARTOGRAPHY_PREVIEW});}

 const shape=await page.evaluate(async()=>{
  const image=document.querySelector('#vector-scene image[data-affiliation-frame]');const img=new Image();img.src=image.getAttribute('href');await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
  return {width:c.width,height:c.height,corner:[...ctx.getImageData(2,2,1,1).data],fill:[...ctx.getImageData(Math.round(c.width*.2),Math.round(c.height*.5),1,1).data],center:[...ctx.getImageData(Math.round(c.width*.5),Math.round(c.height*.5),1,1).data]};
 });
 assert.equal(shape.width,shape.height);assert.equal(shape.corner[3],0);assert(shape.fill[0]>shape.fill[1]+80);assert(shape.center[0]<60&&shape.center[1]<60&&shape.center[2]<60);console.log('PASS imagem com losango vermelho quadrado, cantos vazios e símbolo central preto preservado');
 if(process.env.ATLANTICADOR_HOSTILE_SAMPLES){
  const directory=process.env.ATLANTICADOR_HOSTILE_SAMPLES;
  const samples=readdirSync(join(directory,'originals')).filter(n=>n.endsWith('.png')).map(name=>({name,data:'data:image/png;base64,'+readFileSync(join(directory,'originals',name)).toString('base64')}));
  const audit=await page.evaluate(async samples=>{
   const {hostileSymbol,friendlyFrame}=await import('/src/hostile-symbol.mjs');const result=[];
   for(const sample of samples){const image=new Image();image.src=sample.data;await image.decode();const c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const rgba=ctx.getImageData(0,0,c.width,c.height).data;let blue=0;for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>80&&rgba[i+2]-rgba[i]>=60&&rgba[i+2]>=rgba[i+1]-18&&rgba[i+2]>100)blue++;if(blue<100)continue;const converted=await hostileSymbol({type:'png',data:sample.data,ratio:c.width/c.height});result.push({name:sample.name,converted:converted?.data||null,original:sample.data});}
   return result;
  },samples);
  console.log('AUDIT',JSON.stringify({blue: audit.length,converted:audit.filter(r=>r.converted).length,unrecognized:audit.filter(r=>!r.converted).map(r=>r.name)}));
  const selected=['ANL.png','av_apu.png','CIBER.png','ecx_pc.png','inf_pp.png','inf_sp.png'];const examples=selected.map(name=>audit.find(r=>r.name===name)).filter(r=>r?.converted);
  for(let i=0;i<examples.length;i++)writeFileSync(join(directory,'hostile-'+i+'.png'),Buffer.from(examples[i].converted.split(',')[1],'base64'));
  await page.setViewportSize({width:1100,height:850});
  await page.setContent('<body style="font:14px system-ui;background:#ddd;display:grid;grid-template-columns:repeat(2,1fr);gap:16px;padding:16px">'+examples.map(r=>`<section style="background:white;padding:16px"><p>${r.name}</p><div style="display:flex;align-items:center;justify-content:space-around"><img src="${r.original}" style="max-width:210px;max-height:170px"><b>→</b><img src="${r.converted}" style="max-width:210px;max-height:230px"></div></section>`).join('')+'</body>');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await page.screenshot({path:join(directory,'comparison.png'),fullPage:true});
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.kill();}
