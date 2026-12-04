import {circleRing} from './map-measure.mjs';
import {foldDocksForMap} from './dock-layout.mjs';

export function circleDefinition(area){
 if(area.circle)return structuredClone(area.circle);
 // Recognize regular circles saved before center/radius metadata existed.
 if(!area.name?.startsWith('Área circular')||area.features.length!==1||area.features[0].rings.length!==1)return null;
 const ring=area.features[0].rings[0];if(ring.length<24)return null;
 const rad=Math.PI/180,v=[0,0,0];
 for(const {coord:[lng,lat]} of ring){v[0]+=Math.cos(lat*rad)*Math.cos(lng*rad);v[1]+=Math.cos(lat*rad)*Math.sin(lng*rad);v[2]+=Math.sin(lat*rad);}
 const center=[Math.atan2(v[1],v[0])/rad,Math.atan2(v[2],Math.hypot(v[0],v[1]))/rad];
 const distance=([lng,lat])=>6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.sin((lat-center[1])*rad/2)**2+Math.cos(lat*rad)*Math.cos(center[1]*rad)*Math.sin((lng-center[0])*rad/2)**2)));
 const distances=ring.map(vertex=>distance(vertex.coord)),radius=distances.reduce((a,b)=>a+b,0)/distances.length;
 if(Math.max(...distances)-Math.min(...distances)>Math.max(1,radius*.001))return null;
 return {center,radius};
}

export function editScenarioCircle(map,area,style,apply){
 const draft=structuredClone(area);draft.circle=circleDefinition(area);
 let appearance={...style},closed=false;
 const group=L.layerGroup().addTo(map),shape=L.polygon([],{...style,pane:'measurement',fillColor:style.color,weight:3,interactive:false}).addTo(group);
 const hint=document.createElement('div');hint.className='effect-draw-hint circle-edit-hint metal';
 const status=document.createElement('span');status.setAttribute('role','status');status.textContent='Arraste o centro para mover ou a borda para ajustar o raio.';
 const controls=document.createElement('div');
 function input(label,type,value){const host=document.createElement('label'),item=document.createElement('input');item.type=type;item.value=value;host.append(label+' ',item);controls.append(host);return item;}
 const radius=input('Raio em km','number',draft.circle.radius/1000);radius.min='.001';radius.max='5000';radius.step='any';
 const color=input('Cor','color',style.color||'#d1a94f');
 const opacity=input('Transparência','range',100*(1-(style.fillOpacity??.25)));opacity.min=0;opacity.max=100;
 const marker=(className,title)=>L.marker([0,0],{draggable:true,bubblingMouseEvents:false,title,icon:L.divIcon({className,iconSize:[16,16]})}).addTo(group);
 const center=marker('circle-center-handle measure-endpoint','Mover centro do círculo'),edge=marker('circle-radius-handle measure-endpoint','Ajustar raio do círculo');
 function draw(){
  const c=draft.circle,ring=circleRing({lng:c.center[0],lat:c.center[1]},c.radius);
  if(ring.some(p=>Math.abs(p.lng)>180||Math.abs(p.lat)>85.051129)){status.textContent='O círculo ultrapassa os limites de edição do mapa.';return false;}
  draft.features=[{rings:[ring.map(p=>({coord:[p.lng,p.lat]}))]}];
  shape.setLatLngs(ring);shape.setStyle({...appearance,fillColor:appearance.color});
  center.setLatLng([c.center[1],c.center[0]]);edge.setLatLng(ring[24]);radius.value=String(Number((c.radius/1000).toFixed(6)));return true;
 }
 let previous;
 for(const handle of [center,edge]){
  handle.on('click',event=>L.DomEvent.stopPropagation(event.originalEvent));
  handle.on('dragstart',()=>{previous=structuredClone(draft.circle);});
  handle.on('drag',()=>{
   const p=handle.getLatLng();
   if(handle===center)draft.circle.center=[p.lng,p.lat];
   else draft.circle.radius=Math.max(1,Math.min(5000000,map.distance(center.getLatLng(),p)));
   if(!draw()){draft.circle=structuredClone(previous);draw();}
  });
 }
 radius.onchange=()=>{if(!radius.reportValidity()||!radius.value)return;const old=draft.circle.radius;draft.circle.radius=radius.valueAsNumber*1000;if(!draw()){draft.circle.radius=old;draw();}};
 color.oninput=opacity.oninput=()=>{appearance={...appearance,color:color.value,fillOpacity:1-Number(opacity.value)/100};draw();};
 function close(){if(closed)return;closed=true;group.remove();hint.remove();document.removeEventListener('keydown',escape,true);map.getContainer().classList.remove('scenario-vertex-editing');}
 const escape=event=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}};
 for(const [label,action]of [['Salvar',()=>{if(!radius.reportValidity()||!radius.value||!draw())return;close();apply(draft,appearance);}],['Cancelar',close]]){const b=document.createElement('button');b.className='control';b.textContent=label;b.onclick=action;controls.append(b);}
 hint.append(status,controls);map.getContainer().parentElement.append(hint);map.getContainer().classList.add('scenario-vertex-editing');document.addEventListener('keydown',escape,true);draw();
 const viewport=map.getContainer().getBoundingClientRect();
 if(viewport.width<=800)foldDocksForMap();
 const right=Math.max(0,...[...document.querySelectorAll('.managed-dock')].filter(box=>!box.closest('[hidden]')&&!box.classList.contains('is-collapsed')).map(box=>box.getBoundingClientRect().right-viewport.left));
 const left=right<viewport.width-220?right+20:20;
 map.fitBounds(shape.getBounds(),{paddingTopLeft:[left,Math.max(120,hint.getBoundingClientRect().bottom-viewport.top+15)],paddingBottomRight:[30,45],maxZoom:14,animate:false});
 return close;
}
