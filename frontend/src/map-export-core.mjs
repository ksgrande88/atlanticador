import {conditionsOf} from './unit-conditions.mjs';
const xml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function normalizeCrop(size,crop=null) {
  if(!crop)return {x:0,y:0,width:size.x,height:size.y};
  if(![crop.x,crop.y,crop.width,crop.height].every(Number.isFinite)||crop.width<=0||crop.height<=0)throw Error('Área de recorte inválida.');
  const x=Math.max(0,Math.min(size.x-1,crop.x)),y=Math.max(0,Math.min(size.y-1,crop.y));
  return {x,y,width:Math.min(size.x-x,crop.width),height:Math.min(size.y-y,crop.height)};
}
export function exportDimensions(width,height,requestedWidth) {
  if(![width,height,requestedWidth].every(n=>Number.isFinite(n)&&n>0))throw Error('Dimensões inválidas.');
  const scale=Math.min(requestedWidth/width,8192/width,8192/height,Math.sqrt(24000000/(width*height)));
  return {width:Math.max(1,Math.floor(width*scale)),height:Math.max(1,Math.floor(height*scale))};
}
export function exportSubset(scene,selection=null) {
  const byId=new Map(scene.nodes.map(n=>[n.id,n])),eligible=new Set(),keep=new Set(),memo=new Map();
  const visible=(n,seen=new Set())=>{
    if(!n||seen.has(n.id))return false;if(memo.has(n.id))return memo.get(n.id);seen.add(n.id);
    const yes=n.visible!==false&&(!n.parent||visible(byId.get(n.parent),seen));memo.set(n.id,yes);return yes;
  };
  for(const n of scene.nodes){
    if(n.type==='group'||!visible(n))continue;
    let match=selection===null,parent=n;const seen=new Set();
    while(parent&&!seen.has(parent.id)){seen.add(parent.id);if(selection?.has(parent.id))match=true;parent=byId.get(parent.parent);}
    if(match)eligible.add(n.id);
  }
  const features=scene.features.filter(f=>eligible.has(f.layerId));
  for(const f of features){let n=byId.get(f.layerId),seen=new Set();while(n&&!seen.has(n.id)){seen.add(n.id);keep.add(n.id);n=byId.get(n.parent);}}
  return {...scene,nodes:scene.nodes.filter(n=>keep.has(n.id)),features};
}
export function snapshotKML(scene,icons=new Map(),{name='ATLANTICADOR — camadas exportadas',featureScale=1,opacity=1,statusIcons=new Map()}={}) {
  const rgba=(color,alpha=1)=>{const hex=/^#[0-9a-f]{6}$/i.test(color)?color:'#162638';return Math.round(Math.max(0,Math.min(1,alpha))*255).toString(16).padStart(2,'0')+hex.slice(5,7)+hex.slice(3,5)+hex.slice(1,3);};
  const coordinates=vertices=>vertices.map(v=>`${v.coord[0]},${v.coord[1]},0`).join(' ');
  const children=new Map(),features=new Map();
  for(const n of scene.nodes){if(!children.has(n.parent))children.set(n.parent,[]);children.get(n.parent).push(n);}
  for(const f of scene.features){if(!features.has(f.layerId))features.set(f.layerId,[]);features.get(f.layerId).push(f);}
  const tree=parent=>(children.get(parent)||[]).map(n=>{
    if(n.type==='group')return `<Folder><name>${xml(n.name)}</name><visibility>1</visibility>${tree(n.id)}</Folder>`;
    const s=n.style||{},icon=icons.get(n.id),point=n.type==='point',alpha=point?1:opacity,magnification=point?featureScale:1,scale=(s.sizeMode==='screen'?(s.screenSize??32)*(s.size??6000)/6000:32)/32*featureScale;
    const style=`<Style><LineStyle><color>${rgba(s.color,(s.opacity??1)*alpha)}</color><width>${s.outline===false?0:s.width??1}</width></LineStyle><PolyStyle><color>${rgba(s.fill,(s.fillOpacity??1)*alpha)}</color><fill>${s.fillEnabled===false?0:1}</fill><outline>${s.outline===false?0:1}</outline></PolyStyle><IconStyle><color>${rgba(icon?'#ffffff':s.color,(s.opacity??1)*alpha)}</color><scale>${scale}</scale><heading>${Number(s.rotation)||0}</heading>${icon?`<Icon><href>${xml(icon)}</href></Icon>`:''}</IconStyle><LabelStyle><color>${rgba(s.labelColor,(s.labelOpacity??1)*alpha)}</color><scale>${(s.labelScale??1)*magnification}</scale></LabelStyle></Style>`;
    return (features.get(n.id)||[]).map(f=>{
      let geometry;
      if(n.type==='point')geometry=`<MultiGeometry>${f.vertices.map(v=>`<Point><coordinates>${coordinates([v])}</coordinates></Point>`).join('')}</MultiGeometry>`;
      else if(n.type==='line')geometry=`<LineString><tessellate>1</tessellate><coordinates>${coordinates(f.vertices)}</coordinates></LineString>`;
      else geometry=`<Polygon><tessellate>1</tessellate>${(f.rings||[f.vertices]).map((ring,i)=>`<${i?'inner':'outer'}BoundaryIs><LinearRing><coordinates>${coordinates([...ring,ring[0]])}</coordinates></LinearRing></${i?'inner':'outer'}BoundaryIs>`).join('')}</Polygon>`;
      const state=n.officialState,key=state?.condition==='destruido'?'destroyed':state?.condition==='neutralizado'?'neutralized':state?.condition==='bloqueado'?'blocked':state?.damage?`remaining-${Math.max(0,100-state.damage)}`:null,statusIcon=statusIcons.get(key);
      const coords=n.type==='point'?f.vertices.map(v=>v.coord):(f.vertices||f.rings?.[0]||[]).length?[(f.vertices||f.rings[0])[Math.floor((f.vertices||f.rings[0]).length/2)].coord]:[];
      const overlays=statusIcon?coords.map(c=>`<Placemark><name></name><ExtendedData><Data name="atl_status_overlay"><value>1</value></Data></ExtendedData><Style><IconStyle><scale>1</scale><Icon><href>${xml(statusIcon)}</href></Icon><hotSpot x="0.5" y="0.5" xunits="fraction" yunits="fraction"/></IconStyle></Style><Point><coordinates>${c[0]},${c[1]},0</coordinates></Point></Placemark>`).join(''):'';
      return overlays+`<Placemark><name>${xml(f.name||n.name)}</name><description>${xml(f.description)}</description><ExtendedData><Data name="fonte"><value>${xml(n.kmzParty||'')}</value></Data><Data name="caminho_original"><value>${xml(n.kmzPath||'')}</value></Data>${n.officialId?`<Data name="atl_id"><value>${xml(n.officialId)}</value></Data><Data name="atl_damage"><value>${n.officialState?.damage||0}</value></Data><Data name="atl_condition"><value>${xml(n.officialState?.condition||'operacional')}</value></Data><Data name="atl_conditions"><value>${xml(JSON.stringify(conditionsOf(n.officialState||{})))}</value></Data><Data name="atl_confirmed"><value>${conditionsOf(n.officialState||{}).includes('confirmado')?1:0}</value></Data><Data name="atl_revision"><value>${n.officialState?.revision||0}</value></Data><Data name="atl_direx_changed"><value>${(n.officialState?.direxChanged??((n.officialState?.revision||0)>0))?1:0}</value></Data>`:''}</ExtendedData>${style}${geometry}</Placemark>`;
    }).join('');
  }).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(name)}</name><description>Cópia das camadas escolhidas no ATLANTICADOR. Posições originais, sem deslocamento da dispersão em estrela. Não altera a fonte.</description>${tree(null)}</Document></kml>`;
}

// Pixel corners in EPSG:3857. Full affine transform retains rotation.
export function geoTransform(topLeft,topRight,bottomLeft,width,height) {
  return [(topRight.x-topLeft.x)/width,(bottomLeft.x-topLeft.x)/height,0,topLeft.x,
    (topRight.y-topLeft.y)/width,(bottomLeft.y-topLeft.y)/height,0,topLeft.y,
    0,0,1,0,0,0,0,1];
}
export function encodeGeoTIFF({width,height,pixels,transform},deflate=null) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>24000000||pixels.length!==width*height*4||transform.length!==16||!transform.every(Number.isFinite))throw Error('Raster inválido para GeoTIFF.');
  const shorts=values=>{const b=new Uint8Array(values.length*2),v=new DataView(b.buffer);values.forEach((n,i)=>v.setUint16(i*2,n,true));return b;};
  const doubles=values=>{const b=new Uint8Array(values.length*8),v=new DataView(b.buffer);values.forEach((n,i)=>v.setFloat64(i*8,n,true));return b;};
  const data=deflate?deflate(pixels):pixels,software=new TextEncoder().encode('ATLANTICADOR\0');
  const tags=[
    [256,4,1,width],[257,4,1,height],[258,3,4,shorts([8,8,8,8])],[259,3,1,deflate?8:1],[262,3,1,2],
    [273,4,1,0],[277,3,1,4],[278,4,1,height],[279,4,1,data.length],[284,3,1,1],[305,2,software.length,software],
    [338,3,1,2],[34264,12,16,doubles(transform)],
    [34735,3,16,shorts([1,1,1,3,1024,0,1,1,1025,0,1,1,3072,0,1,3857])]
  ];
  let offset=8+2+tags.length*12+4;
  for(const t of tags)if(t[3] instanceof Uint8Array){offset=(offset+7)&~7;t[4]=offset;offset+=t[3].length;}
  const rasterOffset=(offset+7)&~7;tags.find(t=>t[0]===273)[3]=rasterOffset;
  const output=new Uint8Array(rasterOffset+data.length),view=new DataView(output.buffer);output.set([73,73]);view.setUint16(2,42,true);view.setUint32(4,8,true);view.setUint16(8,tags.length,true);
  tags.forEach(([id,type,count,value,position],i)=>{const entry=10+i*12;view.setUint16(entry,id,true);view.setUint16(entry+2,type,true);view.setUint32(entry+4,count,true);if(value instanceof Uint8Array){view.setUint32(entry+8,position,true);output.set(value,position);}else if(type===3)view.setUint16(entry+8,value,true);else view.setUint32(entry+8,value,true);});
  output.set(data,rasterOffset);return output;
}
