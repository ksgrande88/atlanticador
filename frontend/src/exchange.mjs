import {clone,uid,vertex,newLayer,addFeature,toGeoJSON} from './scene.mjs';
import {validateScene,fromGeoJSON,checkCoord} from './workflow.mjs';
import {readSymbol} from './assets.mjs';
import {parseKML,parseKMLAsync} from './kml.mjs';
import {unpackMap} from './map-unpack.mjs';
export {parseKML} from './kml.mjs';
const MAX=20*1024*1024;
export async function checkedScene(input){
 const temp=clone(input),images=[],validated=new Map();
 for(const n of temp.nodes||[])if(n.style?.image){images.push([n.id,n.style.image]);n.style.image=null;}
 const result=validateScene(temp),lookup=new Map(result.nodes.map(n=>[n.id,n]));let processed=0;
 async function asset(a){
  if(!a||typeof a.data!=='string'||a.data.length>3*1024*1024)throw Error('Imagem incorporada inválida.');
  const key=a.type+'|'+a.data;let value=validated.get(key);
  if(!value){let file;
   if(a.type==='svg')file=new File([a.data],'symbol.svg',{type:'image/svg+xml'});
   else if(a.type==='png'&&/^data:image\/png;base64,/.test(a.data)){const binary=atob(a.data.split(',')[1]);file=new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],'symbol.png',{type:'image/png'});}
   else throw Error('Imagem incorporada inválida.');
   value=readSymbol(file);validated.set(key,value);
  }
  const checked=await value;
  if(a.hostile){if(a.hostile.hostile)throw Error('Variante de símbolo inválida.');return {...checked,hostile:await asset(a.hostile)};}
  return checked;
 }
 for(const [id,image] of images){if(processed++%24===0)await new Promise(resolve=>setTimeout(resolve,0));lookup.get(id).style.image=await asset(image);}
 return result;
}
export async function readMapFile(file,{background=false}={}){
 if(file.size>MAX)throw Error('Limite de importação: 20 MB.');let text,warnings=[],resources={},kmlPath='';
 if(/\.kmz$/i.test(file.name)){
  let total=0;const files=(background&&await unpackMap(file))||fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{total+=entry.originalSize;if(total>MAX||entry.originalSize>MAX)throw Error('KMZ descompactado excede 20 MB.');return /\.(kml|png|svg)$/i.test(entry.name);}}),paths=Object.keys(files);const path=paths.find(p=>/(^|\/)doc.kml$/i.test(p))||paths.find(p=>/\.kml$/i.test(p));if(!path)throw Error('KMZ sem KML.');text=fflate.strFromU8(files[path]);resources=files;kmlPath=path;
 }else text=await file.text();
 if(/\.kml$|\.kmz$/i.test(file.name)||text.trim().startsWith('<')){const scene=background?await parseKMLAsync(text,file.name,warnings):parseKML(text,file.name,warnings),iconCache=new Map();for(const n of scene.nodes.filter(n=>n.style?.iconHref)){const href=n.style.iconHref;const path=resolveArchivePath(kmlPath,href);if(path&&resources[path]){try{if(!iconCache.has(path))iconCache.set(path,readSymbol(new File([resources[path]],path,{type:/\.svg$/i.test(path)?'image/svg+xml':'image/png'})));n.style.image=await iconCache.get(path);n.style.symbol='image';}catch{warnings.push('Ícone não compatível: '+href);}}else if(/^data:image\/png;base64,[A-Za-z0-9+/=\s]+$/i.test(href)){try{if(!iconCache.has(href)){const binary=atob(href.split(',')[1]);iconCache.set(href,readSymbol(new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],'embedded.png',{type:'image/png'})));}n.style.image=await iconCache.get(href);n.style.symbol='image';}catch{warnings.push('PNG incorporado inválido.');}}else warnings.push('Ícone externo ou ausente não carregado: '+href.slice(0,180));}const checked=await checkedScene(scene);for(const node of checked.nodes){if(!node.style?.image||!node.style.hostileIconHref)continue;const path=resolveArchivePath(kmlPath,node.style.hostileIconHref);if(path&&resources[path])node.style.image={...node.style.image,hostile:await readSymbol(new File([resources[path]],path,{type:'image/svg+xml'}))};}return {scene:checked,warnings:[...new Set(warnings)]};}
 const json=JSON.parse(text);
 if(json.format==='atlanticador-draft'){if(json.version!==1)throw Error('Versão de rascunho desconhecida.');return {scene:await checkedScene(json.scene),base:await checkedScene(json.base),metadata:{perspective:json.perspective,divine:json.divine,justification:json.justification},warnings:['Rascunho importado como grupo independente; não restaura nem publica a situação original.']};}
 return {scene:await checkedScene(fromGeoJSON(json,file.name)),warnings};
}
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function toKML(scene){
 const kcolor=(c,alpha=1)=>Math.round(alpha*255).toString(16).padStart(2,'0')+(/^#[a-f\d]{6}$/i.test(c)?c.slice(5,7)+c.slice(3,5)+c.slice(1,3):'000000');
 const coords=list=>list.map(v=>v.coord.join(',')+',0').join(' ');
 function tree(parent){return scene.nodes.filter(n=>n.parent===parent).map(n=>n.type==='group'?`<Folder><name>${esc(n.name)}</name>${tree(n.id)}</Folder>`:`<Folder><name>${esc(n.name)}</name>${scene.features.filter(f=>f.layerId===n.id).map(f=>{
 const s=n.style,geo=n.type==='area'?`<Polygon>${f.rings.map((r,i)=>`<${i?'inner':'outer'}BoundaryIs><LinearRing><coordinates>${coords([...r,r[0]])}</coordinates></LinearRing></${i?'inner':'outer'}BoundaryIs>`).join('')}</Polygon>`:n.type==='line'?`<LineString><coordinates>${coords(f.vertices)}</coordinates></LineString>`:`<MultiGeometry>${f.vertices.map(v=>`<Point><coordinates>${v.coord.join(',')},0</coordinates></Point>`).join('')}</MultiGeometry>`;
 return `<Placemark><name>${esc(f.name)}</name><description>${esc(f.description)}</description><Style><LineStyle><color>${kcolor(s.color,s.opacity)}</color><width>${s.width}</width></LineStyle><PolyStyle><color>${kcolor(s.fill,s.fillOpacity)}</color></PolyStyle><IconStyle><color>${kcolor(s.color)}</color></IconStyle></Style>${geo}</Placemark>`;}).join('')}</Folder>`).join('');}
 return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>ATLANTICADOR — Rascunho não publicado</name>${tree(null)}</Document></kml>`;
}
export function downloadFile(data,name,type='application/json'){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function downloadData(scene,format,observer){if(format==='kmz')downloadFile(fflate.zipSync({'doc.kml':fflate.strToU8(toKML(scene))}),`ATLANTICADOR-rascunho-${observer}.kmz`,'application/vnd.google-earth.kmz');else downloadFile(JSON.stringify(toGeoJSON(scene),null,2),`ATLANTICADOR-rascunho-${observer}.geojson`,'application/geo+json');}


export function resolveArchivePath(base,href){if(/^(?:[a-z]+:|\/\/|\/)/i.test(href))return null;let decoded;try{decoded=decodeURIComponent(href);}catch{return null;}const parts=(base.split('/').slice(0,-1).join('/')+'/'+decoded).replace(/^\//,'').split('/'),out=[];for(const p of parts){if(p==='..'){if(!out.length)return null;out.pop();}else if(p&&p!=='.')out.push(p);}return out.join('/');}
