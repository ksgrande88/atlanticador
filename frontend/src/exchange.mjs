import {clone,uid,vertex,newLayer,addFeature,toGeoJSON} from './scene.mjs';
import {validateScene,fromGeoJSON,checkCoord} from './workflow.mjs';
import {readSymbol} from './assets.mjs';
const MAX=20*1024*1024;
export async function checkedScene(input){
 const temp=clone(input),images=[];
 for(const n of temp.nodes||[]){if(n.style?.image){images.push([n.id,n.style.image]);n.style.image=null;}}
 const result=validateScene(temp);
 for(const [id,a] of images){let file;if(a.type==='svg')file=new File([a.data],'symbol.svg',{type:'image/svg+xml'});else if(a.type==='png'&&/^data:image\/png;base64,/.test(a.data)){const binary=atob(a.data.split(',')[1]);file=new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],'symbol.png',{type:'image/png'});}else throw Error('Imagem incorporada inválida.');result.nodes.find(n=>n.id===id).style.image=await readSymbol(file);}
 return result;
}
export async function readMapFile(file){
 if(file.size>MAX)throw Error('Limite de importação: 20 MB.');let text,warnings=[];
 if(/\.kmz$/i.test(file.name)){
  let total=0;const files=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{total+=entry.originalSize;if(total>MAX||entry.originalSize>MAX)throw Error('KMZ descompactado excede 20 MB.');return /\.kml$/i.test(entry.name);}}),paths=Object.keys(files);const path=paths.find(p=>/(^|\/)doc.kml$/i.test(p))||paths[0];if(!path)throw Error('KMZ sem KML.');text=fflate.strFromU8(files[path]);warnings.push('KMZ: geometrias e estilos básicos. Imagens/ícones incorporados e links externos não são carregados.');
 }else text=await file.text();
 if(/\.kml$|\.kmz$/i.test(file.name)||text.trim().startsWith('<'))return {scene:await checkedScene(parseKML(text,file.name,warnings)),warnings};
 const json=JSON.parse(text);
 if(json.format==='atlanticador-draft'){if(json.version!==1)throw Error('Versão de rascunho desconhecida.');return {scene:await checkedScene(json.scene),base:await checkedScene(json.base),metadata:{perspective:json.perspective,divine:json.divine,justification:json.justification},warnings:['Rascunho importado como grupo independente; não restaura nem publica a situação original.']};}
 return {scene:await checkedScene(fromGeoJSON(json,file.name)),warnings};
}
const xmlText=(node,name)=>Array.from(node.children).find(x=>x.localName===name)?.textContent?.trim()||'';
export function parseKML(text,name,warnings=[]){
 const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw Error('KML inválido.');
 if(doc.getElementsByTagNameNS('*','NetworkLink').length)warnings.push('Links de rede não são executados. Importe o KMZ de origem.');
 if(doc.getElementsByTagNameNS('*','GroundOverlay').length)warnings.push('GroundOverlay não importado nesta versão.');
 const scene={version:2,nodes:[],features:[]},styles=new Map();
 const coord=node=>node.textContent.trim().split(/\s+/).map(v=>checkCoord(v.split(',').slice(0,2).map(Number)));
 function style(n){const out={custom:true,symbol:'circle'};for(const e of n.getElementsByTagNameNS('*','color')){const v=e.textContent.trim();if(!/^[0-9a-f]{8}$/i.test(v))continue;const c='#'+v.slice(6,8)+v.slice(4,6)+v.slice(2,4),poly=e.parentNode.localName==='PolyStyle';out[poly?'fill':'color']=c;out[poly?'fillOpacity':'opacity']=parseInt(v.slice(0,2),16)/255;}const width=n.getElementsByTagNameNS('*','width')[0];if(width)out.width=Math.max(1,Math.min(100,Number(width.textContent)||3));return out;}
 for(const el of doc.getElementsByTagNameNS('*','Style'))if(el.id)styles.set('#'+el.id,style(el));
 function walk(n,parent=null){for(const e of n.children){if(['Document','Folder'].includes(e.localName)){const g={id:uid(),name:xmlText(e,'name')||name,type:'group',parent,visible:true};scene.nodes.push(g);walk(e,g.id);}
 else if(e.localName==='Placemark'){
  const title=xmlText(e,'name')||'Feição',description=xmlText(e,'description'),sty={...(styles.get(xmlText(e,'styleUrl'))||{}),...style(e)};
  const geometries=Array.from(e.getElementsByTagNameNS('*','Point')).concat(Array.from(e.getElementsByTagNameNS('*','LineString')),Array.from(e.getElementsByTagNameNS('*','Polygon')));
  for(const g of geometries){const type=g.localName==='Point'?'point':g.localName==='LineString'?'line':'area',layer=newLayer(scene,type,sty,parent,title);scene.nodes.splice(scene.nodes.indexOf(layer),1);scene.nodes.push(layer);let coords;
   if(type==='area'){const rings=Array.from(g.getElementsByTagNameNS('*','LinearRing')).map(r=>coord(r.getElementsByTagNameNS('*','coordinates')[0])).map(r=>r.length>1&&JSON.stringify(r[0])===JSON.stringify(r.at(-1))?r.slice(0,-1):r);const f=addFeature(scene,layer.id,rings[0]||[],title);f.rings=rings.map(r=>r.map(vertex));f.description=description;}
   else {coords=coord(g.getElementsByTagNameNS('*','coordinates')[0]);addFeature(scene,layer.id,coords,title).description=description;}
  }
 }else if(e.localName==='kml')walk(e,parent);}}
 walk(doc.documentElement.localName==='kml'?doc.documentElement:doc);if(!scene.features.length)throw Error('Nenhuma geometria compatível no arquivo.');return scene;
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
