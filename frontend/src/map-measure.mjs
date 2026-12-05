import {blockUntil} from './feedback.mjs';
import {dockBox} from './box-dock.mjs';
// Spherical measurements use the same Earth radius as Leaflet's distance calculation.
const earthRadius = 6371000;
const rad = Math.PI / 180;
const wrap = angle => ((angle + 180) % 360 + 360) % 360 - 180;

export function rectangleCorners(a, b) {
  const east = a.lng + wrap(b.lng - a.lng);
  return [a, {lat:a.lat,lng:east}, {lat:b.lat,lng:east}, {lat:b.lat,lng:a.lng}];
}

export function rectangleArea(a, b) {
  return earthRadius ** 2 * Math.abs(wrap(b.lng - a.lng) * rad *
    (Math.sin(b.lat * rad) - Math.sin(a.lat * rad)));
}

export function polygonArea(points) {
  if (points.length < 3) return 0;
  const vector = ({lat,lng}) => [Math.cos(lat * rad) * Math.cos(lng * rad),
    Math.cos(lat * rad) * Math.sin(lng * rad), Math.sin(lat * rad)];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const origin = vector(points[0]);
  let area = 0;
  for (let i = 1; i + 1 < points.length; i++) {
    const a = vector(points[i]), b = vector(points[i+1]);
    area += 2 * Math.atan2(dot(origin,cross(a,b)),1+dot(origin,a)+dot(a,b)+dot(b,origin));
  }
  const magnitude = Math.abs(area) % (4 * Math.PI);
  return Math.min(magnitude,4*Math.PI-magnitude) * earthRadius ** 2;
}

export function circleRing(center, metres, count = 96) {
  const lat = center.lat * rad, lng = center.lng * rad, distance = metres / earthRadius;
  return Array.from({length:count}, (_,index)=>{
    const bearing = index * 2 * Math.PI / count;
    const y = Math.asin(Math.sin(lat)*Math.cos(distance)+Math.cos(lat)*Math.sin(distance)*Math.cos(bearing));
    const x = lng + Math.atan2(Math.sin(bearing)*Math.sin(distance)*Math.cos(lat),Math.cos(distance)-Math.sin(lat)*Math.sin(y));
    return {lat:y/rad,lng:center.lng+wrap(x/rad-center.lng)};
  });
}

const modes = {line:'Linha reta',path:'Caminho',radius:'Raio',rectangle:'Área retangular',polygon:'Área de polígono'};
const format = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
const length = metres => metres >= 1000 ? format.format(metres/1000)+' km' : format.format(metres)+' m';
const surface = metres => metres < 100
  ? format.format(metres)+' m²'
  : format.format(metres/1e6)+' km² · '+format.format(metres/10000)+' ha';
const style={color:'#111',weight:3,fillColor:'#111',fillOpacity:.08,interactive:false,pane:'measurement'};

export function installMapMeasure({map,trigger,canCreateArea,createArea,onMode,canStart,onPanelChange=()=>{}}) {
  const container=map.getContainer();
  const pane=map.createPane('measurement');
  pane.style.zIndex='475';pane.style.pointerEvents='none';
  const shapes=L.layerGroup().addTo(map),handles=L.layerGroup().addTo(map);
  const box=document.createElement('section');
  box.className='layers-panel measure-panel metal is-open';box.setAttribute('aria-label','Medir');box.hidden=true;
  const assistant=document.createElement('section');
  assistant.className='measure-assistant metal';assistant.setAttribute('aria-label','Medição no mapa');assistant.hidden=true;
  const header=document.createElement('header');header.className='panel-heading';
  const ruler=document.createElementNS('http://www.w3.org/2000/svg','svg');
  ruler.setAttribute('viewBox','0 0 32 32');ruler.setAttribute('aria-hidden','true');
  ruler.innerHTML='<path d="M4 7h24v18H4Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 7v8m5-8v5m5-5v8m5-8v5" fill="none" stroke="currentColor" stroke-width="2"/>';
  const icon=document.createElement('button');icon.append(ruler);
  const button=(parent,label,action)=>{
    const item=document.createElement('button');item.type='button';item.className='control';
    item.textContent=label;item.onclick=action;parent.append(item);return item;
  };
  const modeButtons=document.createElement('div');modeButtons.className='measure-modes';
  const summary=document.createElement('p');summary.setAttribute('role','status');
  const controls=document.createElement('div');controls.className='measure-actions';
  const radiusLabel=document.createElement('label');radiusLabel.append('Raio em km ');
  const radiusInput=document.createElement('input');
  radiusInput.type='number';radiusInput.min='0.001';radiusInput.max='5000';radiusInput.step='any';radiusLabel.append(radiusInput);
  let mode=null,points=[],hover=null,done=false,entered=0,moving=false,locked=null;
  function unlock(){
    if(!locked)return;
    if(locked.dragging)map.dragging.enable();
    if(locked.doubleClickZoom)map.doubleClickZoom.enable();
    locked=null;
  }
  function lock(){
    if(locked)return;
    locked={dragging:map.dragging.enabled(),doubleClickZoom:map.doubleClickZoom.enabled()};
    map.dragging.disable();map.doubleClickZoom.disable();
  }
  function stop(){
    if(!box.hidden)onPanelChange(false);
    unlock();mode=null;box.hidden=assistant.hidden=true;shapes.clearLayers();handles.clearLayers();
    container.classList.remove('is-measuring');trigger.setAttribute('aria-expanded','false');onMode(false);
  }
  const body=document.createElement('div');body.className='panel-body';body.append(modeButtons);
  box.append(header,body);
  const dock=dockBox(box,{title:'Medir',icon,onClose:()=>{stop();trigger.focus();},onCollapse:collapsed=>{
    box.classList.toggle('is-open',!collapsed);body.hidden=collapsed;
  }});
  assistant.append(summary,radiusLabel,controls);
  container.parentElement.append(box,assistant);
  function start(next){
    if(!mode&&!canStart())return;
    unlock();mode=next;points=[];hover=null;done=false;entered=0;radiusInput.value='';
    lock();box.hidden=assistant.hidden=false;container.classList.add('is-measuring');onMode(true);render();
    if(innerWidth<=800)dock.setCollapsed(true);
  }
  const choices=new Map(Object.entries(modes).map(([value,label])=>[value,button(modeButtons,label,()=>start(value))]));
  trigger.onclick=()=>{
    if(!box.hidden){stop();return;}
    box.hidden=false;dock.setCollapsed(false);onPanelChange(true);trigger.setAttribute('aria-expanded','true');summary.textContent='Escolha uma medição.';
    radiusLabel.hidden=controls.hidden=true;
  };
  const undo=button(controls,'Desfazer ponto',()=>{
    points.pop();entered=0;radiusInput.value='';hover=null;done=false;lock();render();
  });
  button(controls,'Fechar',()=>{stop();trigger.focus();});
  const multiple=()=>mode==='path'||mode==='polygon';
  function complete(){
    if(!mode||done||!multiple()||points.length<(mode==='polygon'?3:2))return;
    done=true;hover=null;unlock();render();
  }
  const finish=button(controls,'Concluir',complete);
  const area=button(controls,'Criar área circular',()=>{
    const ring=circleRing(points[0],radius()).map(point=>[point.lng,point.lat]);
    if(ring.some(([lng,lat])=>Math.abs(lng)>180||Math.abs(lat)>85.051129)){
      summary.textContent='O círculo ultrapassa os limites de edição do mapa.';return;
    }
    createArea(ring,{center:[points[0].lng,points[0].lat],radius:radius()});stop();
  });
  const radius=()=>entered||(points[0]&&(points[1]||hover)?map.distance(points[0],points[1]||hover):0);
  function draw(kind,coords){
    L[kind](coords,{...style,color:'#fff',weight:7,fill:false}).addTo(shapes);
    L[kind](coords,style).addTo(shapes);
  }
  function render(refreshHandles=true){
    shapes.clearLayers();
    if(refreshHandles)handles.clearLayers();
    controls.hidden=false;
    for(const [value,item] of choices)item.setAttribute('aria-pressed',String(value===mode));
    const coords=hover&&!done&&points.length?[...points,hover]:points;
    if(refreshHandles){
      const editable=mode==='radius'&&done&&radius()>0?[points[0],circleRing(points[0],radius())[24]]:points;
      editable.forEach((point,index)=>{
        if(mode==='line'||(mode==='radius'&&done)){
          const marker=L.marker(point,{pane:'measurement',draggable:true,bubblingMouseEvents:false,
            title:mode==='radius'?(index?'Ajustar raio':'Mover centro'):'Mover extremo '+(index+1),icon:L.divIcon({className:'measure-endpoint',iconSize:[14,14]})}).addTo(handles);
          marker.on('click',event=>L.DomEvent.stopPropagation(event.originalEvent));
          marker.on('dragstart',()=>{if(mode==='radius')entered=radius();moving=true;hover=null;container.classList.add('measure-dragging');});
          marker.on('drag',()=>{
            if(mode==='radius'){
              if(index)entered=Math.max(1,Math.min(5000000,map.distance(points[0],marker.getLatLng())));
              else points[0]=marker.getLatLng();
              points[1]=circleRing(points[0],entered)[24];radiusInput.value=String(Number((entered/1000).toFixed(6)));
              if(!index)handles.eachLayer(handle=>{if(handle!==marker&&handle.setLatLng)handle.setLatLng(points[1]);});
            }else points[index]=marker.getLatLng();
            render(false);
          });
          marker.on('dragend',()=>{moving=false;container.classList.remove('measure-dragging');render();});
        }else L.circleMarker(point,{...style,color:'#fff',weight:2,radius:5,fillColor:'#111',fillOpacity:1}).addTo(handles);
      });
    }
    radiusLabel.hidden=mode!=='radius';radiusInput.disabled=!points.length;
    blockUntil(undo,points.length?'':'Marque um ponto no mapa antes de desfazer.');
    finish.hidden=!multiple()||done;blockUntil(finish,points.length>=(mode==='polygon'?3:2)?'':mode==='polygon'?'Marque pelo menos três pontos para fechar o polígono.':'Marque pelo menos dois pontos para encerrar o caminho.');
    area.hidden=mode!=='radius'||!canCreateArea;blockUntil(area,!done||radius()<=0?'Marque o centro e defina um raio antes de criar a área.':radius()>5000000?'Defina um raio de até 5.000 km.':'');
    let message=points.length?'Marque o próximo ponto.':mode==='radius'?'Marque o centro.':'Marque o primeiro ponto.';
    if(mode==='radius'&&radius()>0){
      if(radius()<=5000000)draw('polygon',circleRing(points[0],radius()));
      if(!entered&&coords.length===2)draw('polyline',coords);
      message='Raio: '+length(radius());
    }else if(mode==='rectangle'&&coords.length>=2){
      draw('polygon',rectangleCorners(...coords));message='Área: '+surface(rectangleArea(...coords));
    }else if(coords.length>1){
      if(mode==='polygon'&&coords.length>=3){
        draw('polygon',coords);message='Área: '+surface(polygonArea(coords));
      }else{
        draw('polyline',coords);
        if(mode!=='polygon'){
          const distances=coords.slice(1).map((point,i)=>map.distance(coords[i],point));
          message=(mode==='path'?'Trecho: '+length(distances.at(-1))+' · Total: ':'Distância: ')+length(distances.reduce((sum,value)=>sum+value,0));
        }
      }
    }
    summary.textContent=modes[mode]+' · '+message;
  }
  radiusInput.addEventListener('change',()=>{
    if(!points.length||!radiusInput.value||!radiusInput.reportValidity())return;
    entered=radiusInput.valueAsNumber*1000;done=true;hover=null;unlock();render();
  });
  map.on('mousemove',event=>{
    if(!mode||done||moving||!points.length)return;
    hover=event.latlng;render();
  });
  map.on('click',event=>{
    if(!mode||done||moving||points.length>=2000||event.originalEvent?.detail>1)return;
    if(points.length&&map.distance(points.at(-1),event.latlng)<.01)return;
    points.push(event.latlng);hover=null;
    if(!multiple()&&points.length===2){
      done=true;
      if(mode==='radius'){
        if(radius()>5000000){points.pop();done=false;render();summary.textContent='Escolha um raio de até 5.000 km.';return;}
        radiusInput.value=String(Number((radius()/1000).toFixed(3)));
      }
      unlock();
    }
    render();
  });
  map.on('dblclick contextmenu',event=>{
    if(!mode||done)return;
    if(event.originalEvent)L.DomEvent.preventDefault(event.originalEvent);
    complete();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!box.hidden){event.preventDefault();stop();trigger.focus();}
  });
  return {stop};
}
