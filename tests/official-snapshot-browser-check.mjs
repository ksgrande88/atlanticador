// Opt-in check against copies of complete official snapshots; never uses the live data directory.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer,loginEditor} from './browser-harness.mjs';
const fixture=process.env.ATLANTICADOR_OFFICIAL_FIXTURE;if(!fixture)throw Error('Informe a pasta de cópias pelo ATLANTICADOR_OFFICIAL_FIXTURE.');
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE),port=18809;
const server=startEditorServer(port,directory=>{const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));for(const id of ['azul','vermelho','direx']){const raw=readFileSync(join(fixture,id+'.json')),meta=JSON.parse(raw);writeFileSync(join(cache,id+'.json'),raw);copyFileSync(join(fixture,id+'.kmz'),join(cache,`${id}-${meta.version}.kmz`));}});
let browser;const errors=[];
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(t);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage({viewport:{width:1440,height:950}});page.on('pageerror',e=>errors.push(e.message));await page.route(/^https:\/\//,r=>r.abort());await page.route('**/api/icons/**',r=>r.abort());await loginEditor(page,port);await page.goto(`http://127.0.0.1:${port}/mapa`);await page.waitForFunction(()=>window.atlanticador?.getState().nodes.filter(n=>n.branch).length===3,{},{timeout:60000});
 const info=await page.evaluate(()=>{const s=window.atlanticador.getState();return {features:s.features.length,official:Object.fromEntries(['azul','vermelho','direx'].map(id=>[id,new Set(s.nodes.filter(n=>n.kmzParty===id&&n.officialId).map(n=>n.officialId)).size])),mirrors:s.nodes.filter(n=>n.name==='Situação Oficial').length,errors:document.getElementById('sync-status').textContent};});
 assert.equal(info.mirrors,0);assert(info.official.azul>400&&info.official.vermelho>500&&info.official.direx>=1480);assert(!info.errors.includes('falha na leitura'));assert.deepEqual(errors,[]);console.log(JSON.stringify(info));
}finally{await browser?.close();server.kill();}
