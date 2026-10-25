// Portable drafts and local proposals. No operation here publishes data.
import {clone,uid,vertex,styleDefaults,newLayer,addFeature,verticesOf} from './scene.mjs';
export const ROOTS={azul:'País Azul',vermelho:'País Vermelho',direx:'DIREx'};
export function ensureRoots(scene,owner='direx'){
 for(const [branch,name] of Object.entries(ROOTS).reverse())if(!scene.nodes.some(n=>n.branch===branch&&n.parent===null))scene.nodes.unshift({id:'branch-'+branch,name,type:'group',parent:null,visible:true,branch});
 const root=b=>scene.nodes.find(n=>n.branch===b&&n.parent===null).id;
 for(const n of scene.nodes.filter(n=>n.parent===null&&!n.branch)){
  const src=n.source;let branch=src?.kind==='intervention'?'direx':src?.kind==='estimate'?src.author:src?.party;
  if(!branch)branch=/vermelho/i.test(n.name)?'vermelho':/azul/i.test(n.name)?'azul':owner;
  n.parent=root(branch);
 }
 return scene;
}
export function branchOf(scene,id){let n=scene.nodes.find(n=>n.id===id),seen=new Set();while(n){if(seen.has(n.id))throw Error('Árvore circular.');seen.add(n.id);if(n.branch)return n.branch;n=scene.nodes.find(x=>x.id===n.parent);}return null;}
export function validateScene(input){
 if(!input||input.version!==2||!Array.isArray(input.nodes)||!Array.isArray(input.features))throw Error('Rascunho inválido.');
 if(input.nodes.length>5000||input.features.length>20000)throw Error('Arquivo excede 5.000 camadas ou 20.000 feições.');
 const scene=clone(input),ids=new Set(),nodes=new Map();
 for(const n of scene.nodes){if(typeof n.id!=='string'||ids.has(n.id)||!['group','point','line','area'].includes(n.type))throw Error('Identidade ou tipo de camada inválido.');ids.add(n.id);nodes.set(n.id,n);n.name=String(n.name||'Camada').slice(0,120);if(n.style?.image)throw Error('Imagens de rascunhos devem ser revalidadas pelo leitor.');}
 for(const n of scene.nodes){if(n.parent&&nodes.get(n.parent)?.type!=='group')throw Error('Grupo de origem inválido.');branchOf(scene,n.id);if(n.type!=='group'){n.style={...styleDefaults(),...n.style};for(const k of ['size','width','opacity','fillOpacity','rotation']){n.style[k]=Number(n.style[k]);if(!Number.isFinite(n.style[k]))throw Error('Estilo inválido.');}if(n.style.size<=0||n.style.size>1000000||n.style.width<1||n.style.width>100||n.style.opacity<0||n.style.opacity>1||n.style.fillOpacity<0||n.style.fillOpacity>1)throw Error('Estilo fora dos limites.');for(const k of ['color','fill'])if(!/^#[0-9a-f]{6}$/i.test(n.style[k]))throw Error('Cor inválida.');if(!/^[\d., ]{0,80}$/.test(n.style.dash)||!['calunga','circle','image'].includes(n.style.symbol)||!['none','start','end','both'].includes(n.style.arrows))throw Error('Aparência inválida.');}}
 let count=0;
 for(const f of scene.features){if(typeof f.id!=='string'||ids.has(f.id))throw Error('Identidade de feição inválida.');ids.add(f.id);f.name=String(f.name||'Feição').slice(0,120);f.description=String(f.description||'').slice(0,20000);const n=nodes.get(f.layerId);if(!n||n.type==='group')throw Error('Feição sem camada.');const lists=n.type==='area'?f.rings:[f.vertices];if(!Array.isArray(lists)||!lists.length)throw Error('Geometria ausente.');const vids=new Set();for(const list of lists){if(!Array.isArray(list)||list.length<(n.type==='area'?3:n.type==='line'?2:1))throw Error('Geometria incompleta.');for(const v of list){if(!v||typeof v.id!=='string'||vids.has(v.id))throw Error('Vértice inválido.');vids.add(v.id);checkCoord(v.coord);if(++count>200000)throw Error('Excesso de vértices.');}}f.badges=f.badges||{};for(const [id,c] of Object.entries(f.badges)){if(!vids.has(id))throw Error('Calunga sem posição.');checkCoord(c);}if(f.twist&&(!Array.isArray(f.twist)||f.twist.length!==3||!f.twist.every(id=>vids.has(id))))throw Error('Envolvimento inválido.');}
 return scene;
}
export function checkCoord(c){if(!Array.isArray(c)||c.length<2||!c.slice(0,2).every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>85.051129)throw Error('Coordenadas fora do mapa (WGS84).');return c.slice(0,2);}
export function draftFile(scene,base,meta={}){return {format:'atlanticador-draft',version:1,state:'draft',createdAt:new Date().toISOString(),...meta,scene:clone(scene),base:clone(base)};}
export function nodePath(scene,id){const path=[];let n=scene.nodes.find(n=>n.id===id),seen=new Set();while(n){if(seen.has(n.id))throw Error('Árvore circular.');seen.add(n.id);if(!n.branch&&!n.importEnvelope&&!n.importRoot)path.unshift(n.name);n=scene.nodes.find(x=>x.id===n.parent);}return path;}
export function fromGeoJSON(json,name='Importação'){
 if(json.type!=='FeatureCollection'||!Array.isArray(json.features))throw Error('Esperado GeoJSON FeatureCollection em WGS84.');
 if(json.crs&&!/4326|CRS84/i.test(JSON.stringify(json.crs)))throw Error('Reprojete para WGS84 (EPSG:4326) antes de importar.');
 const scene={version:2,nodes:[],features:[]};
 // Our GeoJSON contains lossless scene metadata; geometry-only files use the generic reader.
 if(Array.isArray(json.properties?.layers)){
  scene.nodes=clone(json.properties.layers);
  for(const item of json.features){const p=item.properties||{},g=item.geometry,n=scene.nodes.find(n=>n.id===p.layerId);if(!n)throw Error('Camada ausente no GeoJSON.');const f={id:String(item.id||uid()),layerId:n.id,name:String(p.name||n.name),description:String(p.description||''),badges:clone(p.badges||{}),twist:clone(p.twist||null)};
   if(p.editorVertices){if(n.type==='area')f.rings=clone(p.editorVertices);else f.vertices=clone(p.editorVertices);}
   else{f.badges={};f.twist=null;if(n.type==='area')f.rings=g.coordinates.map(r=>r.slice(0,-1).map(vertex));else f.vertices=(g.type==='Point'?[g.coordinates]:g.coordinates).map(vertex);}
   scene.features.push(f);
  }return scene;
 }
 const group={id:uid(),type:'group',name,parent:null,visible:true};scene.nodes.push(group);
 function add(g,p,index){if(!g)throw Error('Feição sem geometria.');if(g.type==='GeometryCollection'){g.geometries.forEach(x=>add(x,p,index));return;}
  const type=/Point$/.test(g.type)?'point':/LineString$/.test(g.type)?'line':/Polygon$/.test(g.type)?'area':null;if(!type)throw Error('Geometria não suportada: '+g.type);
  const title=String(p.name||p.nome||`Feição ${index+1}`).slice(0,120),n=newLayer(scene,type,{symbol:'circle',custom:true},group.id,title);scene.nodes.splice(scene.nodes.indexOf(n),1);scene.nodes.push(n);
  const parts=g.type==='MultiPolygon'||g.type==='MultiLineString'?g.coordinates:[g.coordinates];
  if(type==='point')addFeature(scene,n.id,(g.type==='Point'?[g.coordinates]:g.coordinates).map(checkCoord),title);
  else for(const part of parts){const f=addFeature(scene,n.id,type==='area'?part[0].slice(0,-1).map(checkCoord):part.map(checkCoord),title);if(type==='area')f.rings=part.map(r=>r.slice(0,-1).map(c=>vertex(checkCoord(c))));f.description=String(p.description||'');}
 }
 json.features.forEach((f,i)=>add(f.geometry,f.properties||{},i));return scene;
}
export function diffScenes(base,current){
 const rows=[],before=new Map(base.features.map(f=>[f.id,f])),after=new Map(current.features.map(f=>[f.id,f]));
 const payload=(s,f)=>({feature:f,layer:s.nodes.find(n=>n.id===f.layerId),path:nodePath(s,f.layerId)});
 for(const [id,f] of after){const old=before.get(id),a=payload(current,f),b=old&&payload(base,old);if(!old||JSON.stringify(a)!==JSON.stringify(b))rows.push({id,type:old?'alteração':'inclusão',name:f.name,before:b||null,after:a});}
 for(const [id,f] of before)if(!after.has(id))rows.push({id,type:'exclusão',name:f.name,before:payload(base,f),after:null});
 return rows;
}
export function freezeProposal(base,current,ids,justification='',divine=false){
 const selected=diffScenes(base,current).filter(r=>ids.includes(r.id));if(!selected.length)throw Error('Selecione alterações para encaminhar.');if(divine&&!justification.trim())throw Error('Informe a justificativa da intervenção.');
 return clone({id:uid(),createdAt:new Date().toISOString(),state:'local-proposal-not-submitted',divine,justification:justification.trim(),base,changes:selected,warning:'Proposta local. Sem encaminhamento, aprovação ou publicação em servidor.'});
}
export function remapInto(target,incoming,branch,name){
 ensureRoots(target);const parent=target.nodes.find(n=>n.branch===branch).id,wrapper={id:uid(),type:'group',name,parent,visible:true,importEnvelope:true};target.nodes.push(wrapper);
 const ids=new Map(incoming.nodes.map(n=>[n.id,uid()]));
 for(const node of incoming.nodes){const n=clone(node);n.id=ids.get(node.id);n.parent=ids.get(node.parent)||wrapper.id;if(n.branch)n.importRoot=true;delete n.branch;target.nodes.push(n);}
 for(const original of incoming.features){const f=clone(original);f.id=uid();f.layerId=ids.get(f.layerId);const vm=new Map(verticesOf(f).map(v=>[v.id,uid()]));for(const v of verticesOf(f))v.id=vm.get(v.id);f.badges=Object.fromEntries(Object.entries(f.badges).map(([id,c])=>[vm.get(id),c]));if(f.twist)f.twist=f.twist.map(id=>vm.get(id));target.features.push(f);}return wrapper.id;
}
export function matchImport(existing,incoming,branch){
 const rows=[];
 for(const f of incoming.features){const path=nodePath(incoming,f.layerId),candidates=existing.features.filter(e=>branchOf(existing,e.layerId)===branch&&e.name===f.name&&JSON.stringify(nodePath(existing,e.layerId))===JSON.stringify(path));rows.push({id:f.id,incoming:f,targetId:candidates.length===1?candidates[0].id:null,ambiguous:candidates.length>1,action:candidates.length?'pending':'accept'});}
 return rows;
}

export function migrateFixtureIds(scene,baseline){
 const map=new Map();for(const n of scene.nodes){const match=n.branch?baseline.nodes.find(b=>b.branch===n.branch):n.source?.id?baseline.nodes.find(b=>b.source?.id===n.source.id):baseline.nodes.find(b=>b.type==='group'&&JSON.stringify(nodePath(baseline,b.id))===JSON.stringify(nodePath(scene,n.id))&&branchOf(baseline,b.id)===branchOf(scene,n.id));if(match)map.set(n.id,match.id);}
 for(const f of scene.features){const mapped=map.get(f.layerId),base=baseline.features.find(b=>b.layerId===mapped);if(base){f.id=base.id;}}
 for(const n of scene.nodes){n.id=map.get(n.id)||n.id;n.parent=map.get(n.parent)||n.parent;}for(const f of scene.features)f.layerId=map.get(f.layerId)||f.layerId;
 return scene;
}
