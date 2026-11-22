import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const port=18835,server=startEditorServer(port);
let browser;
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route(/^https:\/\//,route=>route.abort());
 await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);
 await page.waitForFunction(()=>window.atlanticador);
 const check=async()=>{
  await page.waitForTimeout(100);
  const boxes=await page.locator('.managed-dock').evaluateAll(nodes=>nodes.filter(node=>!node.closest('[hidden]')).map(node=>{
   const r=node.getBoundingClientRect();return {name:node.getAttribute('aria-label'),closed:node.classList.contains('is-collapsed')||node.matches('.layers-panel:not(.is-open)'),x:r.x,y:r.y,w:r.width,h:r.height};
  }));
  assert(boxes.filter(box=>!box.closed).length<=3);
  assert.equal(boxes.find(box=>box.name==='Camadas').x,10);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
   const a=boxes[i],b=boxes[j];assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),`${a.name} sobrepõe ${b.name}`);
  }
  return boxes;
 };
 await page.locator('#export-points').click();await page.locator('#image-export-width').selectOption('2048');
 await page.locator('#measure-map').click();assert.equal((await check()).filter(box=>!box.closed).length,3);
 await page.locator('#edit-situation').click();await check();assert(await page.locator('#layers-panel').evaluate(node=>node.classList.contains('is-collapsed')));
 for(const width of [1280,900,600,375]){await page.setViewportSize({width,height:950});await check();}
 await page.locator('.image-export-panel .dock-icon').click();await check();assert.equal(await page.locator('#image-export-width').inputValue(),'2048');
 await page.locator('#open-tutorial').click();
 for(let i=0;i<3;i++){await page.locator('#tutorial-step').selectOption(String(i));await page.locator('#tutorial-image').evaluate(image=>image.decode());}
 assert.deepEqual(errors,[]);
 console.log('PASS três boxes, recolhimento da mais antiga, Camadas fixa, opções preservadas, telas estreitas e tutorial');
}finally{await browser?.close();server.kill();}
