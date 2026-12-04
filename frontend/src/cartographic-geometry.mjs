import {textStyle,textFonts} from './cartographic-text.mjs';
import {sanitizeSVG} from './assets.mjs';
import {commandPointStyle} from './command-symbols.mjs';
import {sampledPath,reverseDrawing,smoothingGeometry} from './cartographic-tools.mjs';
// Native geographic editing primitives. No Mapper source is incorporated.
export function validateDrawing(item){
 if(item.style?.textContent!==undefined&&(item.kind!=='point'||typeof item.style.textContent!=='string'||!item.style.textContent.trim()||item.style.textContent.length>1000||!textFonts.includes(item.style.textFont)||!Number.isFinite(item.style.textSize)||item.style.textSize<8||item.style.textSize>120))throw Error('Texto ou fonte inválidos.');
 if(item.style?.textOutline!==undefined&&!['auto','none','light','dark'].includes(item.style.textOutline))throw Error('Contorno de texto inválido.');
 if(item.style?.textBold!==undefined&&typeof item.style.textBold!=='boolean')throw Error('Negrito inválido.');
 if(item.style?.textSpacing!==undefined&&(!Number.isFinite(item.style.textSpacing)||item.style.textSpacing<.8||item.style.textSpacing>3))throw Error('Espaçamento entre linhas inválido.');
 const minimum={point:1,line:2,arrow:2,area:3}[item.kind];
 if(!minimum||!item.name?.trim()||item.name.length>120)throw Error('Informe um nome de até 120 caracteres.');
 if(!Array.isArray(item.coordinates)||item.coordinates.length>2000||item.coordinates.length<minimum||item.coordinates.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>85.051129)||new Set(item.coordinates.map(p=>p.join(','))).size<minimum)throw Error('O desenho precisa de posições distintas dentro dos limites do mapa.');
 if(item.style?.labelPosition){const p=item.style.labelPosition;if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>85.051129)throw Error('Posição da inscrição fora dos limites do mapa.');}
 if(item.coordinates.length+(item.holes||[]).reduce((sum,r)=>sum+r.length,0)>2000)throw Error('A geometria aceita até 2000 posições, incluindo os recortes.');
 if(item.holes?.length){if(item.kind!=='area'||item.holes.length>64)throw Error('Recortes internos inválidos.');for(const ring of item.holes)validateDrawing({...item,kind:'area',coordinates:ring,holes:[]});}
 for(const control of Object.values(item.controls||{}))for(const point of Object.values(control))if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||Math.abs(point[0])>180||Math.abs(point[1])>85.051129)throw Error('Alça da curva inválida.');
 return item;
}
export function nearestSegment(points,point,project=p=>p,closed=false){
 const q=project(point);let best=null;
 for(let i=0;i<points.length-(closed?0:1);i++){
  const a=project(points[i]),b=project(points[(i+1)%points.length]),dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
  const t=d?Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/d)):0;
  const distance=Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dy);
  if(!best||distance<best.distance)best={index:i,t,distance,coord:points[i].map((v,k)=>v+t*(points[(i+1)%points.length][k]-v))};
 }
 return best;
}
export function splitLine(item,at){
 if(item.kind==='area')throw Error('Selecione uma linha para recortar.');
 if(item.style?.smooth)throw Error('Use Suavizar / cantos para voltar aos segmentos antes de recortar.');
 const a=item.coordinates.slice(0,at.index+1),b=item.coordinates.slice(at.index+1),p=[...at.coord];
 if(a.at(-1).some((v,k)=>Math.abs(v-p[k])>1e-10))a.push(p);
 if(b[0].some((v,k)=>Math.abs(v-p[k])>1e-10))b.unshift(p);
 return [a,b].map((coordinates,i)=>validateDrawing({...structuredClone(item),name:item.name+' · '+(i+1),coordinates}));
}
export function joinLines(first,second,project=p=>p){
 if([first,second].some(x=>!['line','arrow'].includes(x.kind))||first.source!==second.source)throw Error('Selecione duas linhas do mesmo partido.');
 const choices=[];for(const reverseA of [false,true])for(const reverseB of [false,true]){const a=reverseA?reverseDrawing(first):structuredClone(first),b=reverseB?reverseDrawing(second):structuredClone(second),p=project(a.coordinates.at(-1)),q=project(b.coordinates[0]);choices.push({a,b,d:Math.hypot(p[0]-q[0],p[1]-q[1])});}
 const {a,b}=choices.sort((x,y)=>x.d-y.d)[0],same=a.coordinates.at(-1).every((v,k)=>Math.abs(v-b.coordinates[0][k])<1e-10),offset=a.coordinates.length-(same?1:0),controls=structuredClone(a.controls||{});
 for(const [key,value]of Object.entries(b.controls||{})){const target=Number(key)+offset;controls[target]=same&&Number(key)===0?{...(controls[target]?.in?{in:controls[target].in}:{}),...(value.out?{out:value.out}:{})}:value;}
 return validateDrawing({...a,coordinates:[...a.coordinates,...b.coordinates.slice(same?1:0)],controls});
}

export function transformDrawing(item,{angle=0,scale=1,offset=[0,0],origin=null}={}){
 if(!Number.isFinite(angle)||!Number.isFinite(scale)||scale<=0||scale>100)throw Error('Confira o ângulo e o tamanho.');
 const points=item.coordinates,center=origin||points.reduce((c,p)=>c.map((v,k)=>v+p[k]/points.length),[0,0]);
 const cosLat=Math.max(.01,Math.cos(center[1]*Math.PI/180)),r=angle*Math.PI/180;
 const convert=p=>{const x=(p[0]-center[0])*cosLat*scale,y=(p[1]-center[1])*scale;return [center[0]+(x*Math.cos(r)-y*Math.sin(r))/cosLat+offset[0],center[1]+x*Math.sin(r)+y*Math.cos(r)+offset[1]];};
 const result={...structuredClone(item),coordinates:points.map(convert)};if(item.holes)result.holes=item.holes.map(r=>r.map(convert));if(item.controls)result.controls=Object.fromEntries(Object.entries(item.controls).map(([key,value])=>[key,Object.fromEntries(Object.entries(value).map(([side,p])=>[side,convert(p)]))]));if(item.style.labelPosition)result.style.labelPosition=convert(item.style.labelPosition);if(item.visual)result.visual=convert(item.visual);if(item.kind==='point'){if(item.style.textContent!==undefined)result.style.textSize=Math.max(8,Math.min(120,item.style.textSize*scale));result.style.normSize=Math.max(8,Math.min(256,(item.style.normSize||36)*scale));result.style.normRotation=(item.style.normRotation||0)-angle;}if(item.circle)result.circle={center:convert(item.circle.center),radius:item.circle.radius*scale};if(item.smoothingOriginal)result.smoothingOriginal=smoothingGeometry(transformDrawing({...item,...item.smoothingOriginal,smoothingOriginal:undefined,style:{...item.style,smooth:item.smoothingOriginal.smooth}},{angle,scale,offset,origin:center}));return validateDrawing(result);
}
export function appendCartographicDrafts(scene,items,layers=[]){
 const groups=new Set();
 for(const layer of layers){const id=layer.sceneNodeId||'cartography-layer-'+layer.id+'-'+layer.source;groups.add(id);scene.nodes.push({id,parent:layer.parent||'branch-'+layer.source,localGroup:!!layer.sceneNodeId,type:'group',name:layer.name+' - Menu Editar',visible:true,kmzParty:layer.source,cartographicLayerId:layer.id});}
 for(const item of items){
  const group=layers.find(x=>x.id===item.layerId)?.sceneNodeId||'cartography-layer-'+(item.layerId||item.source)+'-'+item.source,id='cartography-'+item.id;
  if(!groups.has(group)){groups.add(group);scene.nodes.push({id:group,parent:'branch-'+item.source,type:'group',name:(item.layerName||'Normas de comando')+' - Menu Editar',visible:true,kmzParty:item.source,cartographicLayerId:item.layerId||item.source});}
  let unitStyle=item.style.textContent!==undefined?textStyle(item):{};if(item.calunga&&item.symbol_svg){const image=sanitizeSVG(item.symbol_svg);if(item.hostile_symbol_svg)image.hostile=sanitizeSVG(item.hostile_symbol_svg);unitStyle={symbol:'image',image,calunga:true,sizeMode:'screen',screenSize:64,size:6000,rotation:item.style.normRotation||0};}
  scene.nodes.push({id,parent:group,type:item.kind==='area'?'area':item.kind==='point'?'point':'line',name:item.name,visible:true,cartographicId:item.id,kmzParty:item.source,style:{...item.style,...unitStyle,...(item.norm_symbol?commandPointStyle(item.norm_symbol,item.style.color,item.style.normSize,item.style.normRotation):{}),custom:true,dash:item.style.dash?'7 5':'',arrows:item.kind==='arrow'?'end':'none',opacity:item.style.opacity??1}});
  const vertices=sampledPath(item).map((coord,i)=>({id:id+'-v'+i,coord:[...coord]}));
  scene.features.push({id:id+'-feature',layerId:id,name:item.name,...(item.kind==='area'?{rings:[vertices,...(item.holes||[]).map((ring,r)=>ring.map((coord,i)=>({id:id+'-h'+r+'-'+i,coord:[...coord]})))]}:{vertices}),badges:item.visual&&vertices[0]?{[vertices[0].id]:item.visual}:{},twist:null});
 }
}

export function cartographicLayers(items){
 const layers=new Map();
 for(const item of items){const id=item.layerId||item.source;let layer=layers.get(id);if(!layer){layer={id,name:item.layerName||'Normas de comando',source:item.source,items:[]};layers.set(id,layer);}layer.items.push(structuredClone(item));}
 return [...layers.values()];
}
export function commandLayerSnapshot(layer){
 return layer.items.map(({id,layerId,layerName,controls,...item})=>({...structuredClone(item),coordinates:sampledPath({...item,controls}),style:{...item.style,smooth:controls&&Object.keys(controls).length?false:item.style.smooth},layer:layer.name,command_layer_id:layer.id,command_layer_name:layer.name}));
}

// Geodesic offsets retain the same initial dimensions at different map latitudes.
export function standardAreaCoordinates(center,[front,depth],vertices=64){
 const radius=6371008.8,lat=center[1]*Math.PI/180,lon=center[0]*Math.PI/180;
 return Array.from({length:vertices},(_,i)=>{const a=i*2*Math.PI/vertices,east=front/2*Math.cos(a),north=depth/2*Math.sin(a),distance=Math.hypot(east,north)/radius,bearing=Math.atan2(east,north),targetLat=Math.asin(Math.sin(lat)*Math.cos(distance)+Math.cos(lat)*Math.sin(distance)*Math.cos(bearing)),targetLon=lon+Math.atan2(Math.sin(bearing)*Math.sin(distance)*Math.cos(lat),Math.cos(distance)-Math.sin(lat)*Math.sin(targetLat));return[targetLon*180/Math.PI,targetLat*180/Math.PI];});
}
