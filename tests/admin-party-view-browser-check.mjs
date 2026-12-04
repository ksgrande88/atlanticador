import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {startEditorServer} from './browser-harness.mjs';
const require=createRequire(import.meta.url),{chromium}=require(process.env.ATLANTICADOR_PLAYWRIGHT_MODULE||'playwright'),zip=require('../frontend/vendor/fflate/fflate.js');
const port=18860,url=`http://127.0.0.1:${port}`,password=randomBytes(20).toString('hex'),salt=randomBytes(24),hash={algorithm:'pbkdf2_sha256',iterations:600000,salt_hex:salt.toString('hex'),digest_hex:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex')};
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
let browser;const errors=[];const leaseTokens=new WeakMap();
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Servidor não iniciou')),12000);server.stdout.once('data',()=>{clearTimeout(timer);resolve();});server.once('error',reject);});
 browser=await chromium.launch({headless:true,executablePath:process.env.ATLANTICADOR_BROWSER_PATH});
 async function login(name){const context=await browser.newContext({viewport:{width:1440,height:950}}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/edit')&&r.method()==='POST'){try{const token=r.postDataJSON()?.edit_token;if(token)leaseTokens.set(page,{token,id:new URL(r.url()).pathname.split('/').at(-2)});}catch{}}});await page.route(/^https:\/\//,r=>r.abort());const r=await page.request.post(url+'/api/login',{headers:{Origin:url},data:{username:name,password}});assert(r.ok(),await r.text());return page;}
 async function api(page,path,body){const session=await(await page.request.get(url+'/api/session')).json();const r=body===undefined?await page.request.get(url+'/api/control/'+path):await page.request.post(url+'/api/control/'+path,{headers:{Origin:url,'X-CSRF-Token':session.csrf},data:{...body,...(leaseTokens.get(page)&&path.includes('/'+leaseTokens.get(page).id+'/')?{edit_token:leaseTokens.get(page).token}:{})}});assert(r.ok(),await r.text());return r.json();}
 const final=await login('final');await final.goto(url+'/mapa');await final.waitForFunction(()=>window.atlanticador?.getState().features.length);await final.locator('#edit-situation').click();await final.getByRole('button',{name:'Situação oficial',exact:true}).click();await final.getByPlaceholder('Digite FECHAR').fill('FECHAR');await final.getByRole('button',{name:'Fechar KMZ e iniciar situação oficial'}).click();await final.getByText('Fontes fechadas · situação controlada por efeitos',{exact:true}).waitFor();
 const blue=await login('p'),red=await login('red');const bp=await api(blue,'effects',{}),rp=await api(red,'effects',{});
 const admin=await login('admin');await admin.goto(url+'/mapa');await admin.waitForFunction(()=>window.atlanticador?.getState().features.length);await admin.locator('#edit-situation').click();
 for(const [party,id,other] of [['azul',bp.id,rp.id],['vermelho',rp.id,bp.id]]){
  if(!await admin.locator(`[data-party=${party}]`).isVisible())await admin.locator('#toggle-layers').click();
  await admin.locator(`[data-party=${party}]`).click();await admin.locator('#effects-panel h2').getByText('Efeitos · '+(party==='azul'?'Azul':'Vermelho')+' · Ch Seção TO',{exact:true}).waitFor();
  assert.equal(await admin.getByRole('button',{name:'+ Adicionar efeito',exact:true}).isVisible(),true);
  const effects=(await api(admin,'effects?view_party='+party)).effects;assert(effects.some(e=>e.id===id));assert(!effects.some(e=>e.id===other));
  await admin.getByRole('button',{name:'+ Adicionar efeito',exact:true}).click();await admin.getByRole('textbox',{name:'Nome do novo efeito'}).press('Enter');
  if(party==='azul'){
   let failed=false;await admin.route('**/vendor/calunga/catalog.json',route=>{if(!failed){failed=true;return route.fulfill({status:503,body:'indisponível'});}return route.continue();});
   await admin.locator('.effect-type-options label').filter({hasText:'Adição'}).locator('input').check();const box=admin.locator('[data-effect-tool=addition]');
   await box.getByRole('button',{name:'Tentar carregar novamente'}).click();await box.locator('.calunga-controls').waitFor();assert.equal(await box.getByText('Partido / afiliação',{exact:true}).locator('..').locator('select').inputValue(),'azul');
   await admin.locator('.effect-type-options label').filter({hasText:'Adição'}).locator('input').uncheck();await admin.waitForResponse(r=>r.url().includes('/revise')&&r.request().method()==='POST');console.log('PASS: falha do catálogo é exibida na box, nova tentativa carrega a Adição com partido Azul');
  }
  const created=(await api(admin,'effects?view_party='+party)).effects.find(e=>e.origin_command==='TO');assert(created);assert.equal(created.author.function,'party_chief');
  const target=(await api(admin,'elements?view_party='+party)).elements[0];
  await admin.locator('.effect-type-options label').filter({hasText:'Estado',exact:true}).locator('input').check();const stateBox=admin.locator('[data-effect-tool=condition]');await stateBox.getByRole('button',{name:'Selecionar no mapa',exact:true}).click();
  await admin.locator(`.point-symbol[data-official-id="${target.id}"]`).first().click();await admin.locator('.effect-draw-hint').getByRole('button',{name:'Cfm',exact:true}).click();await admin.locator('.effect-draw-hint').getByRole('button',{name:'Concluir estado',exact:true}).click();await admin.locator('.effect-change').filter({hasText:'confirmar'}).waitFor();
  const selected=(await api(admin,'effects?view_party='+party)).effects.find(e=>e.id===created.id);assert(selected.operations.some(o=>o.element_id===target.id&&o.action==='confirmar'));console.log('PASS: seleção no mapa e estado Cfm pelo perfil de teste '+party);
  await api(admin,`effects/${created.id}/revise?view_party=${party}`,{expected_revision:selected.revision,description:'Teste fictício da chefia',recipients:['C2/GE/Ciber']});
  await admin.evaluate(()=>window.atlanticador.refreshSources());await admin.getByRole('button',{name:'Enviar para aprovação',exact:true}).click();await admin.locator('.effects-list').getByText('TO · Aprovação interna',{exact:true}).waitFor();
  const submitted=(await api(admin,'effects?view_party='+party)).effects.find(e=>e.id===created.id);assert.equal(submitted.approvals.length,1);assert.equal(submitted.author.login,'admin');assert.equal((await api(admin,'elements?view_party='+party)).elements[0].confirmed,false);
  assert.equal(await admin.getByRole('button',{name:'Mão Divina - Efeito Imediato',exact:true}).count(),0);
 }
 console.log('PASS: abas Azul/Vermelho permitem criar e enviar como Ch Seção TO, sem efetivação ou Mão Divina');
 if(!await admin.locator('[data-party=direx]').isVisible())await admin.locator('#toggle-layers').click();
 await admin.locator('[data-party=direx]').click();await admin.locator('#effects-panel h2').getByText('Efeitos',{exact:true}).waitFor();assert(await admin.getByRole('button',{name:'+ Adicionar efeito',exact:true}).isVisible());
 assert.equal((await final.request.get(url+'/api/control/effects?view_party=azul')).status(),403);assert.equal((await blue.request.get(url+'/api/control/effects?view_party=vermelho')).status(),403);
 console.log('PASS: retorno DIREx restaura o perfil; outras contas não podem usar a consulta');
 await admin.waitForFunction(()=>{const images=[...document.querySelectorAll('image[data-affiliation-frame="hostile-ground"]')];return images.length>=2&&Math.abs(Number(images[0].getAttribute('width'))-Number(images[1].getAttribute('width')))<.2;});
 console.log('PASS: duas calungas vermelhas com escalas de origem diferentes têm o mesmo tamanho visual');

 const converted=await admin.evaluate(async()=>{
  const {hostileSymbol,friendlySymbol}=await import('/src/hostile-symbol.mjs'),{displayStyle}=await import('/src/viewer-style.mjs');
  const asset={type:'svg',data:'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="130"><text x="50" y="16" font-size="14">II</text><rect x="20" y="30" width="80" height="52" fill="#add8e6" stroke="#111" stroke-width="3"/><path d="M25 35 95 77M95 35 25 77" stroke="#111" stroke-width="3"/><text x="35" y="112" font-size="14">13 RC</text></svg>'};
  const hostile=await hostileSymbol(asset),friendly=await friendlySymbol(hostile);if(!hostile||!friendly)throw Error('Conversão ausente');
  const ctxFor=async item=>{const img=new Image();img.src=item.data;await img.decode();const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height).data;};
  const pixels=await ctxFor(friendly);let red=0,blue=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]>80&&pixels[i]-pixels[i+1]>35)red++;if(pixels[i+3]>80&&pixels[i+2]-pixels[i]>32)blue++;}
  const style=displayStyle({type:'point',kmzParty:'vermelho',style:{symbol:'image',image:asset}},{party:'direx'});
  const {loadCalunga,generateCalunga}=await import('/src/calunga-generator.mjs'),catalog=await loadCalunga();
  const generated=generateCalunga(catalog,{symbol_set:'10',symbol_code:'12110000',echelon_code:'16',modifier1:'00',modifier2:'00',transversal:'3',designation:'33',subordination:'2',ftpc:'0'});
  const native=await hostileSymbol({type:'svg',data:generated.hostile_symbol_svg}),convertedNative=await hostileSymbol({type:'svg',data:generated.symbol_svg});
  if(!native||!convertedNative)throw Error('Moldura nativa não reconhecida');
  const contact={type:'point',kmzParty:'vermelho',confirmedEnemy:true,officialState:{confirmed:true},style:{symbol:'image',image:asset}};
  const {conditionLabels}=await import('/src/unit-conditions.mjs');
  return {hostile,friendly,native,convertedNative,red,blue,direx:style.symbolAffiliation,contact:displayStyle(contact,{party:'direx'}).symbolAffiliation,redOwn:displayStyle({...contact,confirmedEnemy:false},{party:'vermelho'}).symbolAffiliation,redEnemy:displayStyle(contact,{party:'vermelho'}).symbolAffiliation,confirmed:conditionLabels(contact.officialState)};
 });
 assert.equal(converted.contact,'azul');assert.equal(converted.redOwn,'azul');assert.equal(converted.redEnemy,'vermelho');assert.equal(converted.confirmed,'Cfm');assert.equal(converted.direx,'vermelho');assert.equal(converted.red,0);assert(converted.blue>100);
 mkdirSync('output/admin-party-view',{recursive:true});for(const key of ['hostile','friendly','native','convertedNative'])writeFileSync('output/admin-party-view/'+key+'.png',Buffer.from(converted[key].data.split(',')[1],'base64'));
 console.log('PASS: azul claro vira losango para DIREx e losango vira retângulo azul para o próprio Vermelho');
 await admin.locator('[data-party=vermelho]').click();await admin.locator('#effects-panel h2').getByText('Efeitos · Vermelho · Ch Seção TO',{exact:true}).waitFor();await admin.screenshot({path:'output/admin-party-view/desktop.png'});await admin.setViewportSize({width:390,height:844});await admin.screenshot({path:'output/admin-party-view/mobile.png'});
 assert.deepEqual(errors,[]);console.log('PASS: desktop/mobile sem erros de interface');
}finally{if(browser)await browser.close();server.kill();}
