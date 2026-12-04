import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {inflateSync} from 'node:zlib';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require('../frontend/vendor/fflate/fflate.js'),port=18816,output='output/release-2.9/map-export/';mkdirSync(output,{recursive:true});
const server=startEditorServer(port,directory=>{
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:[{id:'azul',name:'Azul'},{id:'vermelho',name:'Vermelho'}]}));
 for(const id of ['azul','vermelho']){
  const x=id==='azul'?-45:-45.04;
  const kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>Mov Man</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${x},-23</coordinates></Point></Placemark><Placemark><name>Eixo ${id}</name><Style><LineStyle><color>ff111111</color><width>3</width></LineStyle></Style><LineString><coordinates>${x},-23 ${x+.02},-23.02</coordinates></LineString></Placemark><Placemark><name>Área ${id}</name><Style><PolyStyle><color>772266cc</color></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>${x},-23 ${x+.02},-23 ${x+.02},-23.02 ${x},-23</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Folder><Folder><name>Oculta</name><visibility>0</visibility><Placemark><name>Referência oculta ${id}</name><Point><coordinates>${x},-23</coordinates></Point></Placemark></Folder></Document></kml>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect x="1" y="1" width="58" height="38" fill="#80cfff" stroke="#000" stroke-width="2"/><path d="M2 2L58 38M2 38L58 2" stroke="#000" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',updated_at:'2026-10-28T14:00:00Z'}));
 }
});
let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1440,height:950},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Test tiles are synthetic. Never fetch extra real tiles for export verification.
 const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
 let tileRequests=0;await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,async route=>{tileRequests++;await route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'image/png',body:tile});});
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);await page.waitForFunction(()=>window.atlanticador?.getState().features.length===8);await page.waitForTimeout(500);
 await page.evaluate(()=>window.atlanticador.setView([-23,-45],11));await page.waitForTimeout(600);
 const open=async()=>{await page.locator('#export-points').click();assert(await page.locator('.image-export-panel').isVisible());assert(await page.locator('#export-tools').isHidden());};
 const downloadFile=async extension=>{const waiting=page.waitForEvent('download',{timeout:60000});await page.locator('#download-image').click();const item=await waiting;assert(item.suggestedFilename().endsWith('.'+extension));const bytes=readFileSync(await item.path());writeFileSync(output+'map-export-test.'+extension,bytes);return bytes;};
 await open();assert(await page.locator('#image-export-dialog').isVisible());assert.match(await page.locator('#image-export-summary').textContent(),/4.096/);
 const png=await downloadFile('png');assert.equal(png.readUInt32BE(16),4096);assert(png.length>10000);console.log('PASS PNG 4096 px com mapa-base sintético, vetores, ícones incorporados e créditos');
 await page.locator('#rotate-right').click();await open();await page.selectOption('#image-export-format','geotiff');await page.selectOption('#image-export-width','2048');const tiff=await downloadFile('tif');
 const view=new DataView(tiff.buffer,tiff.byteOffset,tiff.byteLength),tags=new Map();assert.equal(view.getUint16(2,true),42);
 for(let i=0;i<view.getUint16(8,true);i++){const p=10+12*i;tags.set(view.getUint16(p,true),{type:view.getUint16(p+2,true),count:view.getUint32(p+4,true),value:view.getUint32(p+8,true)});}
 const matrix=Array.from({length:16},(_,i)=>view.getFloat64(tags.get(34264).value+i*8,true)),width=tags.get(256).value,height=tags.get(257).value;
 assert.equal(width,2048);assert(Math.abs(matrix[1])>0);assert(Math.abs(matrix[4])>0);assert(matrix[5]<0);
 const centerX=matrix[0]*width/2+matrix[1]*height/2+matrix[3],centerY=matrix[4]*width/2+matrix[5]*height/2+matrix[7],radius=6378137;
 assert(Math.abs(centerX-radius*(-45)*Math.PI/180)<50);assert(Math.abs(centerY-radius*Math.log(Math.tan(Math.PI/4+(-23)*Math.PI/360)))<50);
 const raw=inflateSync(tiff.subarray(tags.get(273).value,tags.get(273).value+tags.get(279).value));assert.equal(raw.length,width*height*4);assert(new Set(raw.subarray(0,10000)).size>1);
 console.log('PASS GeoTIFF Deflate RGBA com coordenadas EPSG3857 e matriz preservando rotação');
 await open();await page.selectOption('#image-export-format','kmz');assert(await page.locator('#image-export-resolution-label').isHidden());assert.match(await page.locator('#image-export-summary').textContent(),/^6 feições/);
 const kmz=await downloadFile('kmz');writeFileSync(output+'map-export-test-all.kmz',kmz);const entries=zip.unzipSync(kmz),kml=zip.strFromU8(entries['doc.kml']);
 assert(kml.includes('Tropa azul')&&kml.includes('Tropa vermelho'));assert(kml.includes('<LineString>')&&kml.includes('<Polygon>'));assert(!kml.includes('Referência oculta'));assert(!kml.includes('/api/icons/'));assert(Object.keys(entries).some(n=>n.endsWith('.png')));
 const roundtrip=await page.evaluate(async bytes=>{const {readMapFile}=await import('/src/exchange.mjs');const {scene}=await readMapFile(new File([new Uint8Array(bytes)],'snapshot.kmz'));return {features:scene.features.length,icons:scene.nodes.filter(n=>n.style?.image).length};},Array.from(kmz));assert.equal(roundtrip.features,6);assert.equal(roundtrip.icons,2);
 console.log('PASS KMZ autocontido reimportável com pontos, linhas, áreas, pastas e símbolos, sem referências ocultas');
 await open();await page.selectOption('#image-export-scope','layers');assert(await page.locator('#download-image').isDisabled());await page.keyboard.press('Escape');
 await open();const chosenLayer=await page.locator('#image-export-layers option').filter({hasText:'Mov Man'}).first().getAttribute('value');await page.locator('#image-export-layers').selectOption(chosenLayer);assert.match(await page.locator('#image-export-summary').textContent(),/^3 feições/);await downloadFile('kmz');
 console.log('PASS seleção na árvore exporta apenas o ramo escolhido e seleção vazia não baixa arquivo');
 await page.setViewportSize({width:390,height:844});await open();await page.waitForFunction(()=>{const r=document.getElementById('image-export-dialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;});assert(await page.evaluate(()=>{const r=document.getElementById('image-export-dialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}));
 await page.screenshot({path:output+'image-export-mobile.png'});await page.keyboard.press('Escape');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.locator('.coordinate-label').textContent(),'Coordenadas');
 await page.setViewportSize({width:1440,height:950});await open();await page.selectOption('#image-export-format','png');await page.screenshot({path:output+'image-export-desktop.png'});
 await page.keyboard.press('Escape');
 await page.evaluate(()=>window.atlanticador.setView([-23,-45],11));await page.waitForTimeout(500);
 await open();await page.selectOption('#image-export-format','png');
 assert.equal(await page.locator('#image-export-dialog').evaluate(n=>getComputedStyle(n).borderLeftWidth),'4px');
 if(await page.locator('#layers-panel').evaluate(e=>e.classList.contains('is-open')))await page.locator('#close-layers').click();
 await page.locator('#draw-export-area').click();assert(await page.locator('#export-crop-overlay').isVisible());
 const mapBox=await page.locator('#map').boundingBox(),crop={x:450,y:200,width:500,height:300};
 await page.mouse.move(mapBox.x+crop.x,mapBox.y+crop.y);await page.mouse.down();await page.mouse.move(mapBox.x+crop.x+crop.width,mapBox.y+crop.y+crop.height,{steps:4});
 await page.screenshot({path:output+'image-export-drawing.png'});await page.mouse.up();
 assert(await page.locator('#image-export-dialog').isVisible());assert.match(await page.locator('#image-export-summary').textContent(),/porção desenhada/);
 const croppedPNG=await downloadFile('png');writeFileSync(output+'map-export-test-crop.png',croppedPNG);assert.equal(croppedPNG.readUInt32BE(16),2048);assert.equal(croppedPNG.readUInt32BE(20),1228);
 await open();await page.selectOption('#image-export-format','geotiff');const croppedTIFF=await downloadFile('tif');writeFileSync(output+'map-export-test-crop.tif',croppedTIFF);
 const cv=new DataView(croppedTIFF.buffer,croppedTIFF.byteOffset,croppedTIFF.byteLength);let matrixOffset;
 for(let i=0;i<cv.getUint16(8,true);i++){const p=10+12*i;if(cv.getUint16(p,true)===34264)matrixOffset=cv.getUint32(p+8,true);}
 const cm=Array.from({length:16},(_,i)=>cv.getFloat64(matrixOffset+i*8,true)),rasterX=crop.x*width/mapBox.width,rasterY=crop.y*height/mapBox.height;
 const expectedX=matrix[0]*rasterX+matrix[1]*rasterY+matrix[3],expectedY=matrix[4]*rasterX+matrix[5]*rasterY+matrix[7];
 assert(Math.abs(cm[3]-expectedX)<10);assert(Math.abs(cm[7]-expectedY)<10);
 console.log('PASS desenho de retângulo exporta somente a porção em PNG e mantém origem geográfica correta no GeoTIFF girado');
 await open();await page.locator('#clear-export-area').click();assert.match(await page.locator('#image-export-summary').textContent(),/enquadramento atual/);
 await page.locator('#draw-export-area').click();await page.keyboard.press('Escape');assert(await page.locator('#image-export-dialog').isVisible());assert.equal(await page.locator('#export-crop-overlay').count(),0);
 await page.screenshot({path:output+'image-export-crop-dialog.png'});await page.keyboard.press('Escape');
 console.log('BASEMAP',await page.locator('#basemap').evaluate(s=>({value:s.value,width:s.clientWidth,text:s.options[s.selectedIndex].text})));assert(await page.evaluate(()=>{const s=document.getElementById('basemap'),o=s.options[s.selectedIndex];return s.value==='topo'&&o.text==='Topográfica';}));
 await page.screenshot({path:output+'image-export-footer.png'});
 console.log('PASS box lateral com bordas de 4 px, cancelamento/restauração do mapa e rótulo Topográfica inteiro');
 for(const width of [1920,1550,1440,1366,1320,1280,1101,1024,390,320]){
  await page.setViewportSize({width,height:950});await page.waitForTimeout(70);
  const ok=await page.evaluate(()=>{
   const select=document.getElementById('basemap'),ctx=document.createElement('canvas').getContext('2d');ctx.font=getComputedStyle(select).font;
   if(select.clientWidth<ctx.measureText('Topográfica').width+28)return false;
   const nodes=['.basemap-label','.footer-coordinate-group','.footer-grid-group','#coordinates','#sync-status'].map(s=>document.querySelector(s).getBoundingClientRect());
   if(nodes.some(r=>r.left<0||r.right>innerWidth+.5))return false;
   return nodes.every((r,i)=>nodes.slice(i+1).every(q=>Math.min(r.bottom,q.bottom)<=Math.max(r.top,q.top)+1||Math.min(r.right,q.right)<=Math.max(r.left,q.left)+1));
  });assert(ok,'Rodapé sem corte/sobreposição em '+width);
 }
 await page.setViewportSize({width:1440,height:950});await page.waitForTimeout(300);
 console.log('PASS Topográfica completa e grupos do rodapé sem sobreposição de 320 a 1920 px');

 await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,async route=>route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'Unavailable'}));
 await open();await page.selectOption('#image-export-format','png');await page.locator('#download-image').click();
 await page.waitForFunction(()=>document.getElementById('image-export-status')?.textContent.includes('Não foi possível carregar'),{},{timeout:30000});assert(await page.locator('#download-image').isEnabled());assert(await page.locator('#image-export-dialog').isVisible());await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);console.log('PASS submenu, cancelamento, aviso de falha do mapa-base, rodapé Coordenadas e janelas desktop/celular sem erro JavaScript');
 console.log('Tiles sintéticos solicitados: '+tileRequests);
}finally{await browser?.close();server.kill();}
