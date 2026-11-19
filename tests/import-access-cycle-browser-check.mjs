import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18866,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[
 {login:'admin',name:'CASTRO',party:'direx',role:'adjunto',admin_demo:true},
 {login:'final',name:'MATOZO',party:'direx',role:'comandante'},
 {login:'chief',name:'ZOROASTRO',party:'direx',role:'chefe'},
 {login:'sch',name:'CARNEIRO',party:'direx',role:'comandante'},
 {login:'tutor',name:'TUTOR',party:'tutor',role:'leitor'},
 {login:'other',name:'DILSON',party:'direx',role:'chefe'},
 ...[['p','adjunto','Adj E/2','Inteligência'],['pc','chefe','E/2','Inteligência'],['pf','chefe','ChEM','Comando']].map(([login,role,title,section])=>({login,name:login,party:'azul',role,title,section,structure:'FTC_Azul'})),
 {login:'red',name:'red',party:'vermelho',role:'adjunto',title:'Adj E/2',section:'Inteligência',structure:'FTC_Vermelha'},
 {login:'small',name:'small',party:'azul',role:'comandante',title:'Cmt',section:'Comando',structure:'F_Cj_G_Ciber_Azul'}];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(person=>({...person,rank:'Maj',password_hash:hash}))}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const [id,offset] of [['azul',0],['vermelho',.1],['direx',.2]]){
  let kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
 if(id==='direx')kml=kml.replace('</Document>','<Folder><name>Área oculta</name><visibility>0</visibility><Placemark><name>Área oculta</name><Style><PolyStyle><color>aa0000ff</color></PolyStyle></Style><Polygon><outerBoundaryIs><LinearRing><coordinates>-44,-23 -42,-23 -42,-21 -44,-21 -44,-23</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Folder></Document>');
 if(id==='vermelho')kml=kml.replace('</Folder>', '<Placemark><name>33 Bda</name><Style><IconStyle><scale>0.4</scale><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>-43.15,-22.02,0</coordinates></Point></Placemark></Folder>');
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
},['--structured-map','--allow-party-preview']);

let browser;const errors=[];
try{
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 for(const [login,expected]of [['admin',true],['final',true],['sch',true],['chief',false],['tutor',false],['p',false],['pf',false],['red',false]]){
  const context=await browser.newContext(),page=await context.newPage();await page.route(/^https:\/\//,r=>r.abort());page.on('pageerror',e=>errors.push(e.message));
  assert((await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:login,password}})).ok(),login);
  const status=await(await page.request.get(url+'/api/control/status')).json();assert.equal(status.can_import,expected,login+' '+JSON.stringify(status.actor));const identity=await(await page.request.get(url+'/api/session')).json();assert.equal(identity.can_import_users,login==='final',login);
  for(const route of ['/importar','/editor.html'])for(const method of ['get','head'])assert.equal((await page.request[method](url+route)).status(),expected?200:403,login+' '+route+' '+method);
  if(login==='admin'||login==='chief'){
   await page.goto(url+'/mapa');await page.waitForFunction(()=>performance.getEntriesByName('atlanticador-refresh').length>0);assert.equal(await page.locator('#import-scenario').isEnabled(),expected);
   if(expected){const pageCount=context.pages().length;await page.locator('#import-scenario').click();const imported=page.getByRole('complementary',{name:'Importar',exact:true});await imported.waitFor();await imported.getByRole('heading',{name:'Criar Instituições',exact:true}).waitFor();await imported.getByRole('heading',{name:'Criar cenário',exact:true}).waitFor();await imported.getByRole('heading',{name:'Criar unidades',exact:true}).waitFor();assert.equal(context.pages().length,pageCount);await imported.getByLabel('Arquivo para importar',{exact:true}).setInputFiles({name:'verificacao.kml',mimeType:'application/xml',buffer:Buffer.from('<kml><Document><Placemark><name>Feição de verificação</name><Point><coordinates>-43,-22</coordinates></Point></Placemark></Document></kml>')});const add=imported.getByRole('button',{name:'Adicionar ao mapa',exact:true});await add.waitFor();await add.click();assert(await page.evaluate(()=>window.atlanticador.getState().features.some(f=>f.name==='Feição de verificação')));console.log('PASS admin abre importação atual no mapa e lê KML');
    await page.evaluate(async()=>{const {LayerTree,setLayerVisibility}=await import('/src/layer-tree.mjs');const host=document.createElement('div');host.id='cycle-check';host.style='position:fixed;inset:100px auto auto 450px;z-index:99999;background:white';document.body.append(host);const scene={nodes:[{id:'g',type:'group',name:'Grupo de verificação',parent:null,visible:true},{id:'a',type:'point',name:'A',parent:'g',visible:true},{id:'b',type:'point',name:'B',parent:'g',visible:false}],features:[]};let tree;tree=new LayerTree(host,{scene:()=>scene,selected:()=>new Set(),expanded:new Map(),select:()=>{},visibility:(id,v)=>{setLayerVisibility(scene,id,v);tree.render();}});window.cycleScene=scene;});
    const check=page.getByRole('checkbox',{name:'Exibir Grupo de verificação',exact:true});assert(await check.evaluate(n=>n.indeterminate));await check.click();assert(await page.evaluate(()=>window.cycleScene.nodes.every(n=>!n.visible)));await check.click();assert(await page.evaluate(()=>window.cycleScene.nodes.every(n=>n.visible)));await check.click();assert(await page.evaluate(()=>window.cycleScene.nodes.every(n=>!n.visible)));console.log('PASS ciclo parcial → vazio → marcado → vazio');
   }
  }
  console.log('PASS permissão',login,expected?'permitido':'bloqueado');await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.kill();}
