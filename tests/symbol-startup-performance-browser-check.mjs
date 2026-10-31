import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18861,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
const server=startEditorServer(port,directory=>{
 const people=[
 {login:'admin',name:'CASTRO',party:'direx',role:'adjunto',admin_demo:true},
 {login:'final',name:'MATOZO',party:'direx',role:'comandante'},
 {login:'chief',name:'ZOROASTRO',party:'direx',role:'chefe'},
 {login:'other',name:'DILSON',party:'direx',role:'chefe'},
 ...[['p','adjunto','Adj E/2','Inteligência'],['pc','chefe','E/2','Inteligência'],['pf','chefe','ChEM','Comando']].map(([login,role,title,section])=>({login,name:login,party:'azul',role,title,section,structure:'FTC_Azul'})),
 {login:'red',name:'red',party:'vermelho',role:'adjunto',title:'Adj E/2',section:'Inteligência',structure:'FTC_Vermelha'},
 {login:'small',name:'small',party:'azul',role:'comandante',title:'Cmt',section:'Comando',structure:'F_Cj_G_Ciber_Azul'}];
 writeFileSync(join(directory,'accounts.json'),JSON.stringify({accounts:people.map(person=>({...person,rank:'Maj',password_hash:hash}))}));
 const cache=join(directory,'kmz-cache');mkdirSync(cache);writeFileSync(join(directory,'sources.json'),JSON.stringify({sources:['azul','vermelho','direx'].map(id=>({id,name:id}))}));
 for(const [id,offset] of [['azul',0],['vermelho',.1],['direx',.2]]){
  let kml=`<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${id}</name><Folder><name>${id==='direx'?'0 LIMITES E ÁREAS':'Mov Man'}</name><Placemark><name>Tropa ${id}</name><Style><IconStyle><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>${-43-offset},-22,0</coordinates></Point></Placemark></Folder></Document></kml>`;
 if(id==='vermelho')kml=kml.replace('</Folder>', '<Placemark><name>33 Bda</name><Style><IconStyle><scale>0.4</scale><Icon><href>symbol.svg</href></Icon></IconStyle></Style><Point><coordinates>-43.15,-22.02,0</coordinates></Point></Placemark></Folder>');
  const data=zip.zipSync({'doc.kml':zip.strToU8(kml),'symbol.svg':zip.strToU8('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 70"><rect x="5" y="10" width="62" height="42" fill="#8bd9f0" stroke="#111" stroke-width="3"/><path d="M5 10 67 52M5 52 67 10" stroke="#111" stroke-width="2"/></svg>')}),version=createHash('sha256').update(data).digest('hex');
  writeFileSync(join(cache,`${id}-${version}.kmz`),data);writeFileSync(join(cache,id+'.json'),JSON.stringify({id,version,status:'ok',count:1,updated_at:'2026-10-28T16:00:00Z',checked_at:'2026-10-28T16:00:00Z'}));
 }
},['--structured-map']);
let browser;
try{
 await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(t);resolve();});});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});const page=await browser.newPage();await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:'admin',password}});await page.goto(url+'/mapa');await page.waitForFunction(()=>window.atlanticador?.getState().features.length);
 if(process.env.PERF_BASELINE)await page.route('**/src/renderer.mjs?benchmark',route=>route.fulfill({contentType:'text/javascript',body:readFileSync('output/admin-party-view/baseline-renderer.mjs','utf8')}));
 const result=await page.evaluate(async baseline=>{const {Renderer}=await import('/src/renderer.mjs'+(baseline?'?benchmark':''));const Native=window.Image;let images=0;window.Image=class extends Native{constructor(...args){super(...args);images++;}};const ns='http://www.w3.org/2000/svg',root=document.createElementNS(ns,'svg'),overlay=document.createElementNS(ns,'svg');const data='<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect x="5" y="20" width="70" height="40" fill="#add8e6"/></svg>',nodes=[],features=[];for(let i=0;i<400;i++)nodes.push({id:'blue'+i,kmzParty:'azul',type:'point',parent:null,visible:false,style:{symbol:'image',image:{type:'svg',data,ratio:1},size:6000,screenSize:32,sizeMode:'screen'}});for(let i=0;i<400;i++){nodes.push({id:'red'+i,kmzParty:'vermelho',type:'point',parent:null,visible:true,style:{symbol:'image',symbolAffiliation:'vermelho',image:{type:'svg',data,ratio:1},size:6000,screenSize:32,sizeMode:'screen',opacity:1}});features.push({id:'f'+i,layerId:'red'+i,vertices:[{id:'v'+i,coord:[10000,10000]}],badges:{}});}const map={getSize:()=>({x:1280,y:720}),latLngToContainerPoint:p=>({x:p[1],y:p[0]}),getBearing:()=>0};const renderer=new Renderer(map,root,overlay);const start=performance.now();renderer.render({nodes,features},{observer:'direx',selection:new Map(),cullOffscreen:true});const renderMs=performance.now()-start;await new Promise(r=>setTimeout(r,250));window.Image=Native;return {images,renderMs,rendered:root.querySelectorAll('.point-symbol').length};},!!process.env.PERF_BASELINE);
 console.log(JSON.stringify(result));if(!process.env.PERF_BASELINE){assert(result.images<=24,JSON.stringify(result));assert.equal(result.rendered,0);}
}finally{if(browser)await browser.close();server.kill();}
