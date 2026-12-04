import {bakeCommandScene} from './command-export.mjs';
import {normalizeCrop,exportDimensions,exportSubset,snapshotKML,geoTransform,encodeGeoTIFF} from './map-export-core.mjs';
import {hostileSymbol,friendlySymbol} from './hostile-symbol.mjs';
import {svgURL} from './assets.mjs';
import {symbolSVG} from './symbols.mjs';

const check=signal=>signal?.throwIfAborted();
const blobData=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
async function resource(href,signal) {
  check(signal);const timerController=new AbortController(),abort=()=>timerController.abort(),timeout=setTimeout(abort,20000);
  signal?.addEventListener('abort',abort,{once:true});
  try{
    const response=await fetch(href,{signal:timerController.signal,cache:'force-cache',referrerPolicy:'strict-origin-when-cross-origin'});
    if(!response.ok)throw Error('Imagem indisponível');
    return await response.blob();
  }catch(error){check(signal);throw Error('Não foi possível carregar uma imagem do mapa. Aguarde o carregamento ou use “Sem base”.');}
  finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
async function image(href,signal) {
  check(signal);const result=new Image();result.src=href;
  await result.decode();check(signal);return result;
}
async function renderSVG(svg,context,width,height,signal) {
  const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));
  try{const img=await image(url,signal);context.drawImage(img,0,0,width,height);}finally{URL.revokeObjectURL(url);}
}
function freezeSVG(source) {
  const clone=source.cloneNode(true),before=source.querySelectorAll('text'),after=clone.querySelectorAll('text');
  before.forEach((node,i)=>{const css=getComputedStyle(node);for(const prop of ['font-family','font-size','font-weight','fill','stroke','stroke-width','paint-order','stroke-linejoin'])after[i].style.setProperty(prop,css.getPropertyValue(prop));});
  if(source.classList.contains('map-grid')){const original=source.querySelectorAll('line,polyline'),copy=clone.querySelectorAll('line,polyline');original.forEach((node,i)=>{const css=getComputedStyle(node);copy[i].style.strokeWidth=css.strokeWidth;copy[i].style.opacity=css.opacity;});}
  clone.style.transform='none';clone.classList.remove('is-zoom-animating');
  return clone;
}
export function captureMap({map,baseLayer,root,grid,gridLabels,decorations,scaleValues,attribution,crop=null,layerIds=null,transparent=false}) {
  const region=normalizeCrop(map.getSize(),crop),size={x:region.width,y:region.height},crs=map.options.crs;
  const projectPixel=(x,y)=>crs.project(map.containerPointToLatLng([x,y]));
  const corners=[projectPixel(region.x,region.y),projectPixel(region.x+size.x,region.y),projectPixel(region.x,region.y+size.y)];
  const layers=decorations?[freezeSVG(grid),freezeSVG(root),freezeSVG(gridLabels)]:[freezeSVG(root)];
  if(layerIds)for(const svg of layers)for(const node of svg.querySelectorAll('[data-layer]'))if(!layerIds.has(node.dataset.layer))node.remove();
  const tiles=[];
  if(baseLayer&&map.hasLayer(baseLayer)){
    const ts=baseLayer.getTileSize();
    for(const tile of Object.values(baseLayer._tiles||{})){
      if(!tile.current)continue;
      const {x,y,z}=tile.coords,positions=[[x*ts.x,y*ts.y],[(x+1)*ts.x,y*ts.y],[x*ts.x,(y+1)*ts.y]].map(p=>map.latLngToContainerPoint(map.unproject(p,z))).map(p=>({x:p.x-region.x,y:p.y-region.y}));
      const p3={x:positions[1].x+positions[2].x-positions[0].x,y:positions[1].y+positions[2].y-positions[0].y};
      const points=[...positions,p3];if(points.every(p=>p.x<0)||points.every(p=>p.y<0)||points.every(p=>p.x>size.x)||points.every(p=>p.y>size.y))continue;
      if(!tile.el.complete||!tile.el.naturalWidth)throw Error('O mapa-base ainda está carregando. Aguarde ou escolha “Sem base”.');
      tiles.push({href:tile.el.src,positions});
    }
    if(!tiles.length)throw Error('O mapa-base ainda não carregou. Aguarde ou escolha “Sem base”.');
  }
  if(crop){
    const target=Math.max(10,Math.min(180,size.x-60)),center=[region.x+size.x/2,region.y+size.y/2],a=map.containerPointToLatLng(center),b=map.containerPointToLatLng([center[0]+target,center[1]]),max=map.distance(a,b),step=10**Math.floor(Math.log10(max/3));
    const segment=[1,1.5,2,2.5,3,4,5,6,8,10].map(n=>n*step).reverse().find(n=>n*3<=max)||step,unit=segment*3>=1000?'km':'m',divisor=unit==='km'?1000:1;
    scaleValues={width:target*segment*3/max,values:[0,1,2,3].map(n=>String(Number((n*segment/divisor).toPrecision(3)))),unit};
  }
  return {size,region,corners,layers,tiles,decorations,scaleValues,attribution,transparent};
}
export async function rasterExport(capture,{width,format,signal,progress=()=>{}}) {
  const dimensions=exportDimensions(capture.size.x,capture.size.y,width),canvas=document.createElement('canvas');canvas.width=dimensions.width;canvas.height=dimensions.height;
  const context=canvas.getContext('2d',{willReadFrequently:format==='geotiff'});if(!context)throw Error('Memória insuficiente para esta resolução. Escolha uma resolução menor.');
  if(!capture.transparent||format==='jpg'){context.fillStyle=capture.transparent?'#ffffff':'#b3c5cc';context.fillRect(0,0,canvas.width,canvas.height);}
  const sx=canvas.width/capture.size.x,sy=canvas.height/capture.size.y;
  const resources=new Map();
  async function dataURL(href){if(!resources.has(href))resources.set(href,resource(href,signal).then(blobData));return resources.get(href);}
  progress('Preparando mapa-base…');
  for(const tile of capture.tiles){
    const img=await image(await dataURL(tile.href),signal),[a,b,c]=tile.positions;
    context.save();context.scale(sx,sy);context.transform((b.x-a.x)/img.naturalWidth,(b.y-a.y)/img.naturalWidth,(c.x-a.x)/img.naturalHeight,(c.y-a.y)/img.naturalHeight,a.x,a.y);context.drawImage(img,0,0);context.restore();
  }
  progress('Renderizando camadas em alta resolução…');
  for(const svg of capture.layers){
    check(signal);
    for(const node of svg.querySelectorAll('image')){
      const href=node.getAttribute('href')||node.getAttributeNS('http://www.w3.org/1999/xlink','href');if(!href)continue;
      // Inline images before drawing SVG into canvas; no tainted or omitted icons.
      if(!href.startsWith('data:'))node.setAttribute('href',await dataURL(href));
      node.removeAttributeNS('http://www.w3.org/1999/xlink','href');
    }
    svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width',canvas.width);svg.setAttribute('height',canvas.height);svg.setAttribute('viewBox',`${capture.region.x} ${capture.region.y} ${capture.size.x} ${capture.size.y}`);svg.setAttribute('preserveAspectRatio','none');svg.style.width=canvas.width+'px';svg.style.height=canvas.height+'px';
    await renderSVG(svg,context,canvas.width,canvas.height,signal);
  }
  context.save();context.scale(sx,sy);
  if(capture.decorations){
    const {values,unit}=capture.scaleValues,bar=capture.scaleValues.width,w=bar+45,h=42,x=capture.size.x-w-18,y=capture.size.y-h-24;
    context.fillStyle='#142035e8';context.fillRect(x,y,w,h);context.font=`${Math.min(11,bar/(3*Math.max(...values.map(v=>v.length))*.65))}px monospace`;context.fillStyle='white';
    values.forEach((v,i)=>context.fillText(v,x+9+i*bar/3,y+13));context.fillText(unit,x+bar+15,y+34);
    for(let i=0;i<3;i++){context.fillStyle=i%2?'#172330':'#ffffff';context.fillRect(x+9+i*bar/3,y+23,bar/3,4);context.fillStyle=i%2?'#ffffff':'#172330';context.fillRect(x+9+i*bar/3,y+27,bar/3,4);}context.strokeStyle='white';context.strokeRect(x+9,y+23,bar,8);
  }
  if(!capture.transparent||capture.decorations){const credit='ATLANTICADOR · '+capture.attribution;context.font=`${Math.min(11,Math.max(1,(capture.size.x-16)/(credit.length*.6)))}px Arial`;const creditWidth=context.measureText(credit).width;context.fillStyle='#ffffffdf';context.fillRect(capture.size.x-creditWidth-16,capture.size.y-19,creditWidth+16,19);context.fillStyle='#162638';context.fillText(credit,capture.size.x-creditWidth-8,capture.size.y-5);}context.restore();
  check(signal);
  if(format==='geotiff'){
    progress('Gravando GeoTIFF georreferenciado…');await new Promise(requestAnimationFrame);check(signal);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height).data,transform=geoTransform(...capture.corners,canvas.width,canvas.height);
    return new Blob([encodeGeoTIFF({width:canvas.width,height:canvas.height,pixels,transform},bytes=>fflate.zlibSync(bytes,{level:6}))],{type:'image/tiff'});
  }
  progress(format==='jpg'?'Gravando JPG…':'Gravando PNG…');
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Falha ao gerar a imagem. Escolha uma resolução menor.')),format==='jpg'?'image/jpeg':'image/png',.94));
}

export async function kmzExport(scene,{selection=null,featureScale=1,opacity=1,signal,progress=()=>{},map=null}={}) {
  const subset=bakeCommandScene(exportSubset(scene,selection),map,featureScale);if(!subset.features.length)throw Error('Nenhuma feição nas camadas escolhidas.');
  const entries={},icons=new Map(),cache=new Map();let index=0;
  for(const layer of subset.nodes){
    if(layer.type!=='point')continue;check(signal);progress(`Preparando símbolos… ${++index}`);
    const s=layer.style||{},key=JSON.stringify([s.image?.data,s.symbolAffiliation,s.color,s.fill,s.symbol,s.nature,s.echelon]);
    if(cache.has(key)){icons.set(layer.id,cache.get(key));continue;}
    let href;
    if(s.image){
      href=s.image.type==='svg'?svgURL(s.image,s.color):s.image.data;
      if(!href.startsWith('data:'))href=await blobData(await resource(href,signal));
      if(s.symbolAffiliation==='vermelho'){const converted=s.image.hostile||await hostileSymbol({type:'png',data:href});if(converted)href=converted.type==='svg'?svgURL(converted,s.color):converted.data;}
      else if(s.symbolAffiliation==='azul'){const converted=await friendlySymbol({type:'png',data:href});if(converted)href=converted.data;}
    }else if(s.symbol==='circle'){
      const color=layer.kml?'none':s.color||'#ffffff',stroke=layer.kml?'#314c65':'#ffffff';
      href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="29" fill="${color}" stroke="${stroke}" stroke-width="3"/></svg>`);
    }else href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(symbolSVG({id:'export-'+index,party:layer.source?.party||'direx',kind:layer.source?.kind||'intervention',nature:s.nature,echelon:s.echelon},'direx',{color:s.color,fill:s.fill}));
    const img=await image(href,signal),canvas=document.createElement('canvas');canvas.width=256;canvas.height=Math.max(1,Math.round(256*img.naturalHeight/img.naturalWidth));const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!png)throw Error('Falha ao incorporar um símbolo.');
    const path=`files/symbol-${cache.size+1}.png`;entries[path]=new Uint8Array(await png.arrayBuffer());cache.set(key,path);icons.set(layer.id,path);
  }
  const statusIcons=new Map();for(const layer of subset.nodes){const state=layer.officialState,key=state?.condition==='destruido'?'destroyed':state?.condition==='neutralizado'?'neutralized':state?.condition==='bloqueado'?'blocked':state?.damage?`remaining-${Math.max(0,100-state.damage)}`:null;if(!key||statusIcons.has(key))continue;check(signal);const response=await fetch(`/assets/status/${key}.png`,{signal});if(!response.ok)throw Error('Selo de condição indisponível.');const path=`files/${key}.png`;entries[path]=new Uint8Array(await response.arrayBuffer());statusIcons.set(key,path);}
  check(signal);progress('Organizando as camadas do KMZ…');entries['doc.kml']=fflate.strToU8(snapshotKML(subset,icons,{featureScale,opacity,statusIcons}));
  return new Blob([fflate.zipSync(entries,{level:6})],{type:'application/vnd.google-earth.kmz'});
}
