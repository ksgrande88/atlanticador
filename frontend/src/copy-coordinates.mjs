import {blockUntil,showWarning} from './feedback.mjs';
import {latLonToUtm,isUtmLatitudeSupported} from './utm.mjs';

const signed=(value,digits)=>`${value<0?'-':'+'}${Math.abs(value).toFixed(digits)}`;
const longitude=value=>((value+180)%360+360)%360-180;
export function coordinateText(points,format){
 return points.map(({label,lat,lng})=>{
  const lon=longitude(lng);
  if(format==='geo')return `${label}: latitude ${signed(lat,6)}; longitude ${signed(lon,6)}`;
  if(!isUtmLatitudeSupported(lat))throw Error('UTM disponível entre 80°S e 84°N. Use Geo para esta seleção.');
  const p=latLonToUtm(lat,lon);
  return `${label}: UTM ${p.zone}${p.hemisphere}; E ${signed(p.easting,2)} m; N ${signed(p.northing,2)} m`;
 }).join('\n');
}

export function installCopyCoordinates({map,trigger,canStart=()=>true,beforeStart=()=>{},onMode=()=>{}}){
 const container=map.getContainer(),box=document.createElement('section');
 box.className='coordinate-copy-assistant metal';box.hidden=true;box.setAttribute('aria-label','Copiar coordenadas');
 box.innerHTML='<header><strong>Copiar coordenadas</strong><button type="button" class="control" aria-label="Fechar cópia de coordenadas">×</button></header><p>Clique para ponto, arraste para área</p><div class="coordinate-copy-actions"><button type="button" class="control" data-format="geo">Geo</button><button type="button" class="control" data-format="utm">UTM</button></div><p role="status" aria-live="polite"></p><textarea aria-label="Coordenadas selecionadas" readonly hidden></textarea>';
 container.parentElement.append(box);
 const status=box.querySelector('[role=status]'),preview=box.querySelector('textarea'),buttons=[...box.querySelectorAll('[data-format]')];
 const shapes=L.layerGroup().addTo(map);
 let active=false,start=null,points=[],origin=null,locked=null;
 const swallow=event=>{event.preventDefault();event.stopImmediatePropagation();};
 function stop(){if(!active)return;active=false;start=null;points=[];shapes.clearLayers();box.hidden=true;container.classList.remove('is-copying-coordinates');trigger.setAttribute('aria-pressed','false');if(locked.dragging)map.dragging.enable();if(locked.doubleClickZoom)map.doubleClickZoom.enable();locked=null;onMode(false);}
 function draw(a,b,area){
  shapes.clearLayers();
  const options={color:'#fff',weight:6,interactive:false,fill:false},inner={...options,color:'#111',weight:3,dashArray:'7 5'};
  if(area){const bounds=L.latLngBounds(a,b);L.rectangle(bounds,options).addTo(shapes);L.rectangle(bounds,inner).addTo(shapes);points=[['NO',bounds.getNorthWest()],['NE',bounds.getNorthEast()],['SE',bounds.getSouthEast()],['SO',bounds.getSouthWest()]].map(([label,p])=>({label,lat:p.lat,lng:p.lng}));}
  else{L.circleMarker(b,{...options,radius:7}).addTo(shapes);L.circleMarker(b,{...inner,radius:7}).addTo(shapes);points=[{label:'Ponto',lat:b.lat,lng:b.lng}];}
 }
 function down(event){if(!active||event.button!==0)return;swallow(event);origin=map.mouseEventToContainerPoint(event);start=map.mouseEventToLatLng(event);preview.hidden=true;status.textContent='Selecionando…';buttons.forEach(b=>blockUntil(b,'Clique no mapa para marcar um ponto ou arraste para escolher uma área.'));}
 function move(event){if(!active||!start)return;swallow(event);draw(start,map.mouseEventToLatLng(event),origin.distanceTo(map.mouseEventToContainerPoint(event))>4);}
 function up(event){if(!active||!start||event.button!==0)return;swallow(event);draw(start,map.mouseEventToLatLng(event),origin.distanceTo(map.mouseEventToContainerPoint(event))>4);start=null;status.textContent=points.length===1?'Ponto selecionado.':'Área selecionada · quatro cantos.';buttons.forEach(b=>blockUntil(b,b.dataset.format==='utm'&&points.some(p=>!isUtmLatitudeSupported(p.lat))?'A seleção está fora da cobertura UTM. Use Geo.':''));}
 container.addEventListener('mousedown',down,true);window.addEventListener('mousemove',move,true);window.addEventListener('mouseup',up,true);
 for(const type of ['click','dblclick','contextmenu'])container.addEventListener(type,event=>{if(active)swallow(event);},true);
 container.addEventListener('pointerdown',event=>{if(active)event.stopImmediatePropagation();},true);
 window.addEventListener('blur',()=>{if(start){start=null;shapes.clearLayers();points=[];status.textContent='Selecione novamente.';}});
 trigger.onclick=()=>{if(active){stop();return;}if(!canStart()){showWarning('Encerre a ferramenta ativa antes de copiar coordenadas.');return;}beforeStart();locked={dragging:map.dragging.enabled(),doubleClickZoom:map.doubleClickZoom.enabled()};map.dragging.disable();map.doubleClickZoom.disable();active=true;box.hidden=false;preview.hidden=true;status.textContent='';buttons.forEach(b=>blockUntil(b,'Clique no mapa para marcar um ponto ou arraste para escolher uma área.'));container.classList.add('is-copying-coordinates');trigger.setAttribute('aria-pressed','true');onMode(true);};
 box.querySelector('header button').onclick=stop;
 for(const button of buttons)button.onclick=async()=>{try{const text=coordinateText(points,button.dataset.format);preview.value=text;await navigator.clipboard.writeText(text);status.textContent=`${button.textContent} copiado${points.length>1?' · quatro cantos':''}.`;preview.hidden=true;}catch(error){preview.hidden=false;preview.focus();preview.select();status.textContent=preview.value?'Não foi possível copiar automaticamente. Use Ctrl+C no texto selecionado.':error.message;}};
 document.addEventListener('keydown',event=>{if(active&&event.key==='Escape'){stop();trigger.focus();}});
 return {stop};
}
