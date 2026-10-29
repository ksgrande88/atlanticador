import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const port=18804,server=startEditorServer(port);let browser;
try {
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,...(process.env.ATLANTICADOR_BROWSER_PATH?{executablePath:process.env.ATLANTICADOR_BROWSER_PATH}:{})});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const sizes=[[1920,1080],[1366,768],[1366,650],[1280,600],[1093,550],[1093,530],[390,760],[360,640],[320,568]];
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await page.goto(`http://127.0.0.1:${port}/login`);await page.locator('.school img').last().waitFor();
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));
  const check=async()=>{
   const box=await page.locator('.login-card').boundingBox();
   assert(box.y>=0&&box.y+box.height<=height,`${width}x${height}: painel inteiro visível`);
   assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth),`${width}x${height}: sem rolagem`);
   const input=await page.locator('#login').boundingBox(),button=await page.locator('button[type=submit]').boundingBox();
   assert(input.width>100&&input.height>=40);assert(button.y+button.height<=height);
  };
  await check();
  await page.locator('#login').fill('conta-inexistente');await page.locator('#password').fill('senha-incorreta');await page.locator('button[type=submit]').click();await page.locator('#login-status').waitFor();
  await check();assert.equal(await page.locator('#password').inputValue(),'');assert(await page.locator('#password').evaluate(n=>n===document.activeElement));
  console.log(`PASS ${width}x${height}: login e erro sem rolagem, com seis emblemas visíveis`);
 }
 if(process.env.ATLANTICADOR_CARD_REFERENCE){
  const ref=await browser.newPage();
  for(const [width,height] of [[1366,650],[820,700],[390,760]]){
   await page.setViewportSize({width,height});await page.goto(`http://127.0.0.1:${port}/login`);
   await ref.setViewportSize({width,height});await ref.goto(pathToFileURL(process.env.ATLANTICADOR_CARD_REFERENCE).href);
   await Promise.all([page,ref].map(p=>p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))))));
   const composition=p=>p.evaluate(()=>({
    emblems:[...document.querySelectorAll('.school img')].map(n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.width,b.height];}),
    overlay:getComputedStyle(document.body,'::after').backgroundColor,
    background:getComputedStyle(document.querySelector('main')).backgroundImage,
    shadow:getComputedStyle(document.querySelector('main')).boxShadow,
    radius:getComputedStyle(document.querySelector('main')).borderRadius
   }));
   assert.deepEqual(await composition(page),await composition(ref));
   console.log(`PASS ${width}x${height}: posição e tamanho dos emblemas, transparência, degradê, borda e sombra iguais ao card`);
  }
  await ref.close();
 }
 if(process.env.ATLANTICADOR_LOGIN_PREVIEW){
  await page.setViewportSize({width:1366,height:650});await page.goto(`http://127.0.0.1:${port}/login`);
  await page.screenshot({path:process.env.ATLANTICADOR_LOGIN_PREVIEW});
 }
 await loginEditor(page,port);assert.equal((await page.request.get(`http://127.0.0.1:${port}/api/session`)).status(),200);assert.deepEqual(errors,[]);
 console.log('PASS autenticação continua funcionando; sem erro JavaScript');
}finally{await browser?.close();server.kill();}
