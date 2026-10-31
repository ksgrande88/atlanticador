import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright');
const port=18804,url=`http://127.0.0.1:${port}`;
const server=startEditorServer(port,directory=>{
 const path=join(directory,'accounts.json'),legacy=JSON.parse(readFileSync(path));legacy.accounts[0].name='MATOZO';writeFileSync(path,JSON.stringify(legacy));
 const base={rank:'Maj',school:'ECEME',aqs:'Inf',section:'Coordenação',structure:'DIREx',title:'Ch DIREx',party:'direx',role:'comandante',name:'MATOZO'};
 const newcomer={...base,rank:'MJ',school:'ECEMAR',name:'PESSOA FICTÍCIA',party:'azul',role:'adjunto',structure:'EM Cj Azul',title:'Adj D2'};
 const roster=join(directory,'roster.json');writeFileSync(roster,JSON.stringify({assignments:[base,newcomer,{...newcomer,rank:'Maj',structure:'CLTO Azul',role:'comandante',title:'Cmt'}]}));
 const result=spawnSync(process.env.ATLANTICADOR_PYTHON||'python',['scripts/migrate_profiles.py','--data-dir',directory,'--roster',roster,'--apply'],{encoding:'utf8',windowsHide:true});
 if(result.status!==0)throw Error(result.stderr||result.stdout);
});
let browser;
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(t);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 const page=await browser.newPage({viewport:{width:1366,height:900}});const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.route(/^https:\/\//,r=>r.abort());
 await loginEditor(page,port);await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador);
 const session=await (await page.request.get(url+'/api/session')).json();assert.equal(session.user.party,'direx');assert.equal(session.user.role,'comandante');assert(!JSON.stringify(session).includes('password_hash'));
 await page.locator('#edit-situation').click();await page.getByRole('button',{name:'Funções e publicação',exact:true}).click();
 await page.getByPlaceholder('Buscar nome, partido, estrutura ou função').waitFor();
 const results=page.locator('.situation-profile-results');await page.waitForFunction(()=>document.querySelectorAll('.situation-profile-results details').length===2);
 await page.getByPlaceholder('Buscar nome, partido, estrutura ou função').fill('fictícia');assert.equal(await results.locator('details').count(),1);
 await results.locator('summary').click();assert((await results.innerText()).includes('Conta bloqueada'));assert((await results.innerText()).includes('EM Cj Azul'));assert((await results.innerText()).includes('CLTO Azul'));
 await page.screenshot({path:'../profiles-desktop.png'});
 await page.setViewportSize({width:390,height:844});assert(await page.locator('#situation-dialog').evaluate(e=>e.getBoundingClientRect().right<=innerWidth));await page.screenshot({path:'../profiles-mobile.png'});
 assert.deepEqual(errors,[]);console.log('PASS cadastro SQLite autenticado, partido/função, credenciais privadas, conta bloqueada, busca e múltiplos vínculos em desktop/celular');
}finally{await browser?.close();server.kill();}
