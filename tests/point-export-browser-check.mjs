import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const zip=require('../frontend/vendor/fflate/fflate.js'),port=18814;
const point=(name,lon,lat=-23)=>`<Placemark><name>${name}</name><Point><coordinates>${lon},${lat},0</coordinates></Point></Placemark>`;
const area='<Placemark><name>Área de interesse</name><Polygon><outerBoundaryIs><LinearRing><coordinates>-45,-23 -45.01,-23 -45.01,-23.01 -45,-23.01 -45,-23</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>';
const line='<Placemark><name>Linha de manobra</name><LineString><coordinates>-45,-23 -45.01,-23</coordinates></LineString></Placemark>';
const server=startEditorServer(port,directory=>{
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const id of ['azul','vermelho','direx']){
  const inside=id==='direx'?`<Folder><name>Documentação de Exercício</name><Folder><name>0 LIMITES E ÁREAS</name>${area}</Folder></Folder><Folder><name>Pontos de Interesse</name>${point('Local DIREx',-45)}</Folder>`:`<Folder><name>Documentação de Exercício</name>${point('Referência '+id,-45)}</Folder><Folder><name>Mov Man</name>${point('Tropa '+id,id==='azul'?-45:-45.1)}${id==='azul'?point('Ponto fora do enquadramento',-60,-10)+line+area+`<Folder><name>Reservado</name>${point('Evento oculto',-45.05)}</Folder>`:''}</Folder>`;
  const data=zip.zipSync({'doc.kml':zip.strToU8(`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name>${inside}</Document></kml>`)}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',updated_at:'2026-10-28T14:00:00Z'}));
 }
});
let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1440,height:950},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(/https:\/\/.*(?:opentopomap|openstreetmap)\.org\/.*\.png/,r=>r.abort());
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);await page.waitForFunction(()=>window.atlanticador?.getState().nodes.filter(n=>n.branch).length===3);
 await page.selectOption('#basemap','none');await page.evaluate(()=>window.atlanticador.setView([-23,-45],10));await page.waitForTimeout(500);
 await page.getByRole('button',{name:'Expandir Mov Man',exact:true}).first().click();
 await page.locator('#layer-tree .node-name').filter({hasText:/^Reservado$/}).locator('..').locator('input[type=checkbox]').click();
 if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert(await page.locator('#export-dialog').isVisible());assert.match(await page.locator('#export-count').textContent(),/^3 pontos disponíveis/);
 const downloaded=page.waitForEvent('download');await page.locator('#download-points').click();const download=await downloaded;
 assert.match(download.suggestedFilename(),/^atlanticador-pontos-direx-.*\.csv$/);
 let csv=readFileSync(await download.path(),'utf8');assert(csv.startsWith('\uFEFF'));assert.match(csv,/-23,000000;-45,000000;23;"S";500000,00/);
 for(const text of ['Tropa azul','Tropa vermelho','Ponto fora do enquadramento'])assert(csv.includes(text));
 for(const text of ['Evento oculto','Linha de manobra','Área de interesse','Referência azul','Referência vermelho','Local DIREx'])assert(!csv.includes(text));
 assert.equal(csv.split('\r\n').filter(Boolean).length,4);assert(!(await page.locator('#export-dialog').isVisible()));
 console.log('PASS download CSV real: GEO/UTM, aba DIREx e pontos fora do enquadramento; exclui linhas, áreas, camadas ocultas e referências dos partidos');
 await page.evaluate(()=>window.atlanticador.setView([-23,-45],10));await page.waitForTimeout(500);
 if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();await page.locator('#export-viewport').check();assert.match(await page.locator('#export-count').textContent(),/^2 pontos disponíveis/);
 await page.locator('#export-dialog').getByRole('button',{name:'Cancelar',exact:true}).click();
 await page.locator('#rotate-right').click();if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert.match(await page.locator('#export-count').textContent(),/^2 pontos disponíveis/);await page.keyboard.press('Escape');
 console.log('PASS recorte pelo enquadramento respeita a rotação e diálogo pode ser cancelado');
 await page.locator('[data-party=vermelho]').click();if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert.match(await page.locator('#export-count').textContent(),/^1 ponto disponível/);assert.match(await page.locator('#export-count').textContent(),/Vermelho/);await page.keyboard.press('Escape');
 await page.locator('[data-party=direx]').click();await page.locator('#search').fill('Tropa azul');if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert.match(await page.locator('#export-count').textContent(),/^1 ponto disponível/);await page.keyboard.press('Escape');
 await page.locator('#search').fill('não existe');if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert.match(await page.locator('#export-count').textContent(),/^0 pontos disponíveis/);assert(await page.locator('#download-points').isDisabled());await page.keyboard.press('Escape');
 await page.locator('#search').fill('');await page.locator('#feature-opacity').fill('100');await page.locator('#feature-opacity').dispatchEvent('input');if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert(await page.locator('#download-points').isEnabled());await page.keyboard.press('Escape');await page.locator('#feature-opacity-reset').click();
 console.log('PASS exportação respeita a aba e busca, preservando pontos com transparência total de linhas e áreas');
 await page.setViewportSize({width:390,height:844});if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();assert(await page.evaluate(()=>{const r=document.getElementById('export-dialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}));
 await page.screenshot({path:'D:/Dropbox/Adriano/CAEM 25-26/00.AzuVer/.tmp_docs/point-export-mobile.png'});await page.keyboard.press('Escape');
 await page.setViewportSize({width:1440,height:950});if(await page.locator('#image-export-dialog').isHidden())await page.locator('#export-points').click();if(!await page.locator('.export-coordinates-section').evaluate(n=>n.open))await page.locator('.export-coordinates-section summary').click();await page.locator('#export-coordinate-tool').click();await page.screenshot({path:'D:/Dropbox/Adriano/CAEM 25-26/00.AzuVer/.tmp_docs/point-export-desktop.png'});
 assert.deepEqual(errors,[]);console.log('PASS diálogo em desktop e celular sem transbordamento ou erro JavaScript');
}finally{await browser?.close();server.kill();}
