import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const child=spawn(process.env.ATLANTICADOR_PYTHON||'python',['-u','scripts/run_rpi_preview.py','--port','0','--duration','25'],{windowsHide:true});let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);const stopped=new Promise(r=>child.once('exit',r));let browser;
try{
 const ready=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Preview did not start')),12000);const inspect=()=>{const line=output.match(/PREVIEW_READY (.+)/);if(line){clearTimeout(timer);child.stdout.off('data',inspect);resolve(JSON.parse(line[1]));}};child.stdout.on('data',inspect);child.once('error',reject);inspect();});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1280,height:620}});await page.route(/^https:\/\//,r=>r.abort());assert((await page.request.post(ready.url+'/api/login',{headers:{Origin:ready.url},data:{username:'chefe',password:ready.password}})).ok());if(process.env.ADDITION_LAYOUT_EXPECT_BUG==='1')await page.route('**/src/effects-panel.css',async route=>{const response=await route.fetch();const text=(await response.text()).split('/* Keep both addition sections')[0];await route.fulfill({response,body:text});});await page.goto(ready.url+'/mapa');await page.addStyleTag({content:'#preview-timing{display:none!important}'});await page.waitForFunction(()=>window.atlanticador?.getState().features.length>0);await page.selectOption('#basemap','none');await page.locator('#edit-situation').click();await page.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await page.locator('[data-effect-category=addition]').check();const box=page.locator('[data-effect-tool=addition]');assert.equal(await box.getByRole('button',{name:'Geometria',exact:true}).count(),0);
 const report=[];mkdirSync('output/integration',{recursive:true});
 for(const [width,height]of [[1280,620],[1280,540],[390,844]]){
  await page.setViewportSize({width,height});await box.locator('.effect-calunga').evaluate(n=>n.scrollTop=n.scrollHeight);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const result=await box.evaluate(n=>{const button=n.querySelector('.effect-calunga>button:last-child'),r=button.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),footer=n.querySelector('.tool-box-actions').getBoundingClientRect();return {calungaClickable:!!hit&&(hit===button||button.contains(hit)),footerBottom:footer.bottom};});
  report.push({width,height,...result});assert(result.calungaClickable);assert(result.footerBottom<=height);await box.screenshot({path:`output/integration/addition-panel-${width}x${height}.png`});
 }
 writeFileSync(process.env.ADDITION_LAYOUT_EXPECT_BUG==='1'?'output/integration/addition-layout-before.json':'output/integration/addition-layout.json',JSON.stringify({expectedBug:process.env.ADDITION_LAYOUT_EXPECT_BUG==='1',report},null,2));
}finally{await browser?.close();assert.equal(await stopped,0);}
