import {readCommandStyle} from './command-symbols.mjs';
import {conditionsOf} from './unit-conditions.mjs';
import {uid,vertex,newLayer,addFeature} from './scene.mjs';
import {checkCoord} from './workflow.mjs';
const child=(n,name)=>[...n.children].find(x=>x.localName===name);
const value=(n,name)=>child(n,name)?.textContent.trim()||'';
const metadata=n=>Object.fromEntries([...(child(n,'ExtendedData')?.children||[])].filter(d=>d.localName==='Data').map(d=>[d.getAttribute('name'),value(d,'value')]));
const color=text=>{if(!/^[a-f\d]{8}$/i.test(text))return null;return {hex:'#'+text.slice(6,8)+text.slice(4,6)+text.slice(2,4),alpha:parseInt(text.slice(0,2),16)/255};};
const number=(n,key)=>{const v=value(n,key);return v!==''&&Number.isFinite(Number(v))?Number(v):null;};
function* parseKMLSteps(text,name,warnings=[]){
 if (/<\/?ex:/.test(text) && !/xmlns:ex\s*=/.test(text)) {text=text.replace(/<kml(?=[\s>])/, '<kml xmlns:ex="urn:atlanticador:earth-extension"');warnings.push('Prefixo de metadados ex do Google Earth normalizado na leitura.');}
 const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror')||doc.documentElement.localName!=='kml')throw Error('KML inválido.');
 const all=tag=>[...doc.getElementsByTagNameNS('*',tag)],selectors=new Map(),warn=t=>{if(!warnings.includes(t))warnings.push(t);};
 if(all('NetworkLink').length)warn('Links de rede não são executados. Importe o KMZ de origem.');if(all('GroundOverlay').length)warn('GroundOverlay ainda não é importado.');
 for(const e of [...all('Style'),...all('StyleMap')])if(e.getAttribute('id'))selectors.set('#'+e.getAttribute('id'),e);
 function inline(n){const out={},line=child(n,'LineStyle'),poly=child(n,'PolyStyle'),icon=child(n,'IconStyle'),label=child(n,'LabelStyle');
  for(const [part,prefix] of [[line,'line'],[poly,'poly'],[icon,'icon'],[label,'label']]){if(!part)continue;const c=color(value(part,'color'));if(c){out[prefix+'Color']=c.hex;out[prefix+'Opacity']=c.alpha;}if(value(part,'colorMode')==='random')warn('colorMode=random preserva a cor base; aleatoriedade não reproduzida.');}
  if(line){const w=number(line,'width');if(w!==null)out.width=Math.max(0,Math.min(100,w));}
  if(poly){for(const k of ['fill','outline'])if(child(poly,k))out[k+'Enabled']=value(poly,k)!=='0';}
  if(icon){const scale=number(icon,'scale'),heading=number(icon,'heading');if(scale!==null)out.iconScale=Math.max(0,Math.min(10,scale));if(heading!==null)out.rotation=heading;const href=value(child(icon,'Icon')||icon,'href');if(href)out.iconHref=href;}
  if(label){const scale=number(label,'scale');if(scale!==null)out.labelScale=Math.max(0,Math.min(10,scale));}
  return out;
 }
 function resolve(ref,seen=new Set()){
  if(!ref)return {};if(!ref.startsWith('#')){warn('Referências de estilo em KML externo não são carregadas.');return {};}
  if(seen.has(ref)){warn('Referência circular de estilo ignorada.');return {};}const n=selectors.get(ref);if(!n){warn('Há referências de estilo não encontradas no KML.');return {};}seen=new Set(seen);seen.add(ref);
  if(n.localName==='Style')return inline(n);
  const pairs=[...n.children].filter(e=>e.localName==='Pair'),normal=pairs.find(e=>value(e,'key')==='normal')||pairs.find(e=>value(e,'key')==='highlight');if(!normal)return {};return {...resolve(value(normal,'styleUrl'),seen),...(child(normal,'Style')?inline(child(normal,'Style')):{})};
 }
 function featureStyle(e,type){const base={...resolve(value(e,'styleUrl')),...(child(e,'Style')?inline(child(e,'Style')):{})};
  const point=type==='point';return {custom:true,symbol:'circle',color:(point?base.iconColor:base.lineColor)||'#ffffff',opacity:(point?base.iconOpacity:base.lineOpacity)??1,fill:base.polyColor||'#ffffff',fillOpacity:base.polyOpacity??1,width:Math.max(1,base.width??1),outline:(type!=='area'||base.outlineEnabled!==false)&&base.width!==0,fillEnabled:base.fillEnabled!==false,rotation:base.rotation||0,labelColor:base.labelColor||'#162638',labelScale:base.labelScale??1,labelOpacity:base.labelOpacity??1,...(point?{sizeMode:'screen',screenSize:32*(base.iconScale??1),iconHref:base.iconHref||null}: {})};
 }
 const scene={version:2,nodes:[],features:[]};let featureCount=0;
 function coordinates(g){const c=g.getElementsByTagNameNS('*','coordinates')[0];if(!c)throw Error('Geometria KML sem coordenadas.');const tokens=c.textContent.trim().split(/\s+/);return tokens.map(t=>checkCoord(t.split(',').slice(0,2).map(Number)));}
 function geometries(node){return [...node.children].flatMap(g=>g.localName==='MultiGeometry'?geometries(g):['Point','LineString','Polygon'].includes(g.localName)?[g]:[]);}
 function* walk(node,parent=null){for(const e of node.children){
  if(['Document','Folder'].includes(e.localName)){const data=metadata(e);if(data.atl_mirror==='1')continue;const g={id:uid(),name:value(e,'name')||name,type:'group',parent,visible:value(e,'visibility')!=='0',effectLayer:data.atl_effect_group==='1',...(data.atl_military_batch?{militaryBatch:true}:{})};scene.nodes.push(g);yield* walk(e,g.id);}
  else if(e.localName==='Placemark'){
   yield;const data=metadata(e);if(data.atl_status_overlay==='1')continue;
   const title=value(e,'name')||'Feição',description=value(e,'description'),gs=geometries(e),types=[...new Set(gs.map(g=>g.localName))];
   for(const kind of types){const type=kind==='Point'?'point':kind==='LineString'?'line':'area',layer=newLayer(scene,type,featureStyle(e,type),parent,types.length>1?`${title} · ${type==='point'?'pontos':type==='line'?'linhas':'áreas'}`:title);scene.nodes.splice(scene.nodes.indexOf(layer),1);scene.nodes.push(layer);layer.visible=value(e,'visibility')!=='0';layer.kml=true;if(data.atl_command_style){try{Object.assign(layer.style,readCommandStyle(JSON.parse(data.atl_command_style)));}catch{}}if(['coordination','liaison','decision','control','observation'].includes(data.atl_norm_symbol))Object.assign(layer.style,{normPoint:data.atl_norm_symbol,normAnchor:data.atl_norm_symbol==='control'?'bottom':'center',screenSize:layer.style.normSize||36,rotation:layer.style.normRotation||0,size:6000,sizeMode:'screen'});if(data.atl_calunga==='1')layer.style.calunga=true;if(type==='point'&&(data.atl_ground_frame==='1'||data.atl_normalize_frame==='1'))layer.style.groundFrame=true;if(data.atl_hostile_icon)layer.style.hostileIconHref=data.atl_hostile_icon;layer.effectLayer=!!data.atl_id&&String(parent||'').includes('effect');if(data.atl_arrows)layer.style.arrows=data.atl_arrows;if(data.atl_dash)layer.style.dash='7 5';if(/^[a-f0-9]{32}$/.test(data.atl_id||'')){layer.officialId=data.atl_id;layer.confirmedEnemy=data.atl_confirmed_enemy==='1';try{layer.publicHistory=JSON.parse(data.atl_public_history||'[]');}catch{layer.publicHistory=[];}let conditions=[];try{conditions=JSON.parse(data.atl_conditions||'[]');}catch{}layer.officialState={conditions:conditionsOf({conditions,condition:data.atl_condition,confirmed:data.atl_confirmed==='1'}),confirmed:data.atl_confirmed==='1',direxChanged:data.atl_direx_changed==='1',damage:Number(data.atl_damage)||0,condition:data.atl_condition||'operacional',revision:Number(data.atl_revision)||0};}
    const parts=gs.filter(g=>g.localName===kind);if(type==='point'){const f=addFeature(scene,layer.id,parts.flatMap(coordinates),title);f.description=description;if(data.atl_visual){const point=data.atl_visual.split(',').map(Number);if(point.length===2&&point.every(Number.isFinite))f.badges[f.vertices[0].id]=point;}featureCount++;}
    else for(const g of parts){if(type==='area'){const rings=[...g.getElementsByTagNameNS('*','LinearRing')].map(coordinates).map(r=>r.length>1&&JSON.stringify(r[0])===JSON.stringify(r.at(-1))?r.slice(0,-1):r),f=addFeature(scene,layer.id,rings[0]||[],title);f.rings=rings.map(r=>r.map(vertex));f.description=description;}
     else addFeature(scene,layer.id,coordinates(g),title).description=description;featureCount++;}
   }
  }
 }}yield* walk(doc.documentElement);if(!featureCount)throw Error('Nenhuma geometria compatível no arquivo.');return scene;
}

export function parseKML(text,name,warnings=[]){const steps=parseKMLSteps(text,name,warnings);let result;do{result=steps.next();}while(!result.done);return result.value;}
export async function parseKMLAsync(text,name,warnings=[]){const steps=parseKMLSteps(text,name,warnings);let result,start=performance.now();do{result=steps.next();if(performance.now()-start>12){await new Promise(resolve=>setTimeout(resolve,0));start=performance.now();}}while(!result.done);return result.value;}
