import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const directory=await mkdtemp(join(tmpdir(),'atlanticador-measure-'));
const url='http://127.0.0.1:18997';
const server=spawn(process.env.ATLANTICADOR_PYTHON||'python',
  ['serve.py','--scenario','--no-sync','--data-dir',directory,'--port','18997'],{windowsHide:true});
const exited=once(server,'exit');
let browser;
try{
  for(let attempt=0;attempt<40;attempt++){
    try{if((await fetch(url,{signal:AbortSignal.timeout(500)})).ok)break;}catch{}
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  const credentials={username:'medicao-teste',password:'Senha-teste-aleatoria-26'};
  const setup=await fetch(url+'/api/scenario/setup',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},
    body:JSON.stringify({name:'Cenário de medição',...credentials})});
  assert.ok(setup.ok,await setup.text());
  browser=await chromium.launch({executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
  const page=await browser.newPage({viewport:{width:1280,height:850}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https:\/\//,route=>route.abort());
  assert.ok((await page.request.post(url+'/api/login',{headers:{Origin:url},data:credentials})).ok());
  await page.goto(url+'/mapa');
  const measure=page.getByRole('button',{name:'Medir',exact:true});
  const bar=page.getByRole('region',{name:'Medição no mapa'});
  const begin=async mode=>{if(await bar.isHidden())await measure.click();await page.getByRole('button',{name:mode,exact:true}).click();await bar.waitFor();};
  const click=(x,y)=>page.mouse.click(x,y);
  await begin('Linha reta');await click(610,350);await click(690,350);
  assert.match(await bar.textContent(),/Distância: [\d.,]+ km/);
  await begin('Caminho');await click(610,350);await click(690,350);await click(690,420);
  assert.match(await bar.textContent(),/Trecho: .+Total: [\d.,]+ km/);
  const total=await bar.locator('p').textContent();
  await bar.getByRole('button',{name:'Desfazer ponto'}).click();
  assert.notEqual(await bar.locator('p').textContent(),total);
  await bar.getByRole('button',{name:'Concluir'}).click();
  await begin('Área retangular');await click(610,350);await click(690,420);
  assert.match(await bar.textContent(),/Área: [\d.,]+ km²/);
  await page.screenshot({path:'output/v26-measure-desktop.png'});
  await begin('Área de polígono');await click(610,350);await click(690,350);await click(650,420);
  await bar.getByRole('button',{name:'Concluir'}).click();
  assert.match(await bar.textContent(),/Área: [\d.,]+ km²/);
  await begin('Raio');await click(650,350);
  const radius=bar.getByRole('spinbutton',{name:'Raio em km'});
  await radius.fill('12');await radius.press('Tab');
  assert.match(await bar.textContent(),/Raio: 12 km/);
  await bar.getByRole('button',{name:'Criar área circular'}).click();
  await page.getByText('Área circular criada em Camadas.').waitFor();
  const circle=()=>window.atlanticador?.getState().features.find(f=>f.name==='Área circular 1'&&f.rings?.[0].length===96);
  await page.waitForFunction(circle);
  await page.reload();
  await page.waitForFunction(circle);
  await page.getByRole('button',{name:'Importar',exact:true}).click();
  const section=page.getByRole('region',{name:'Criar cenário',exact:true});
  const areas=section.getByLabel('Áreas incluídas');
  await areas.selectOption({label:'Área circular 1'});
  await section.getByRole('button',{name:'Editar',exact:true}).click();
  await page.locator('.scenario-vertex-handle').first().waitFor();
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});
  await measure.click();await page.getByRole('button',{name:'Linha reta',exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:'output/v26-measure-mobile.png'});
  assert.deepEqual(errors,[]);
  console.log('PASS cinco medições, círculo editável persistente e menu móvel');
}finally{
  await browser?.close();
  server.kill();
  await exited;
  await rm(directory,{recursive:true,force:true});
}
