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
const style = {color:'#ffcf80',weight:3,fillOpacity:.18,interactive:false};

export function installMapMeasure({map,trigger,canCreateArea,createArea,onMode,canStart}) {
  const container = map.getContainer();
  const pane = map.createPane('measurement');
  pane.style.zIndex = '475';
  pane.style.pointerEvents = 'none';
  const overlay = L.layerGroup().addTo(map);
  const menu = document.createElement('div');
  menu.className = 'measure-menu context-menu metal';
  menu.hidden = true;
  trigger.after(menu);
  const bar = document.createElement('section');
  bar.className = 'measure-bar metal';
  bar.setAttribute('aria-label','Medição no mapa');
  bar.hidden = true;
  container.parentElement.append(bar);
  const summary = document.createElement('p');
  const controls = document.createElement('div');
  const button = (parent,label,action)=>{
    const item=document.createElement('button');item.type='button';item.className='control';item.textContent=label;item.onclick=action;
    parent.append(item);return item;
  };
  const radiusLabel = document.createElement('label');
  radiusLabel.append('Raio em km ');
  const radiusInput = document.createElement('input');
  radiusInput.type='number';radiusInput.min='0.001';radiusInput.max='5000';radiusInput.step='any';
  radiusLabel.append(radiusInput);
  let mode, points=[], hover=null, done=false, entered=0;
  function closeMenu(){
    menu.hidden=true;trigger.setAttribute('aria-expanded','false');
  }
  function stop(){
    if(!mode)return;
    mode=null;bar.hidden=true;overlay.clearLayers();container.classList.remove('is-measuring');onMode(false);
  }
  function start(next){
    stop();closeMenu();
    if(!canStart()){trigger.focus();return;}
    mode=next;points=[];hover=null;done=false;entered=0;radiusInput.value='';
    bar.hidden=false;container.classList.add('is-measuring');onMode(true);render();
  }
  for(const [value,label] of Object.entries(modes))button(menu,label,()=>start(value));
  trigger.onclick=()=>{
    if(!menu.hidden){closeMenu();return;}
    menu.hidden=false;
    const bounds=trigger.getBoundingClientRect();
    menu.style.left=Math.max(4,Math.min(bounds.left,innerWidth-menu.offsetWidth-4))+'px';
    menu.style.top=bounds.bottom+4+'px';
    trigger.setAttribute('aria-expanded','true');menu.querySelector('button').focus();
  };
  document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target)&&!trigger.contains(event.target))closeMenu();});
  const undo=button(controls,'Desfazer ponto',()=>{
    points.pop();entered=0;radiusInput.value='';hover=null;done=false;render();
  });
  const finish=button(controls,'Concluir',()=>{done=true;hover=null;render();});
  const area=button(controls,'Criar área circular',()=>{
    const ring = circleRing(points[0],radius()).map(point=>[point.lng,point.lat]);
    if(ring.some(([lng,lat])=>Math.abs(lng)>180||Math.abs(lat)>85.051129)){
      summary.textContent='O círculo ultrapassa os limites de edição do mapa.';return;
    }
    createArea(ring);stop();
  });
  button(controls,'Fechar',()=>{stop();trigger.focus();});
  bar.append(summary,radiusLabel,controls);
  const radius=()=>entered||(points[0]&&(points[1]||hover)?map.distance(points[0],points[1]||hover):0);
  const multiple=()=>mode==='path'||mode==='polygon';
  function render(){
    overlay.clearLayers();
    const coords=hover&&!done&&points.length?[...points,hover]:points;
    const options={...style,pane:'measurement'};
    for(const point of points)L.circleMarker(point,{...options,radius:4,fillOpacity:1}).addTo(overlay);
    radiusLabel.hidden=mode!=='radius';radiusInput.disabled=!points.length;
    undo.disabled=!points.length;
    finish.hidden=!multiple()||done;finish.disabled=points.length<(mode==='polygon'?3:2);
    area.hidden=mode!=='radius'||!canCreateArea;
    area.disabled=!done||radius()<=0||radius()>5000000;
    let message=points.length?'Marque o próximo ponto.':mode==='radius'?'Marque o centro.':'Marque o primeiro ponto.';
    if(mode==='radius'&&radius()>0){
      if(radius()<=5000000)L.polygon(circleRing(points[0],radius()),options).addTo(overlay);
      if(!entered&&coords.length===2)L.polyline(coords,options).addTo(overlay);
      message='Raio: '+length(radius());
    }else if(mode==='rectangle'&&coords.length>=2){
      L.polygon(rectangleCorners(...coords),options).addTo(overlay);
      message='Área: '+surface(rectangleArea(...coords));
    }else if(coords.length>1){
      if(mode==='polygon'&&coords.length>=3){
        L.polygon(coords,options).addTo(overlay);message='Área: '+surface(polygonArea(coords));
      }else{
        L.polyline(coords,options).addTo(overlay);
        if(mode!=='polygon'){
          const distances=coords.slice(1).map((point,i)=>map.distance(coords[i],point));
          message=mode==='path'?'Trecho: '+length(distances.at(-1))+' · Total: ': 'Distância: ';
          message+=length(distances.reduce((sum,value)=>sum+value,0));
        }
      }
    }
    summary.textContent=modes[mode]+' · '+message;
  }
  radiusInput.addEventListener('change',()=>{
    if(!points.length||!radiusInput.value||!radiusInput.reportValidity())return;
    entered=radiusInput.valueAsNumber*1000;done=true;hover=null;render();
  });
  map.on('mousemove',event=>{
    if(!mode||done||!points.length)return;
    hover=event.latlng;render();
  });
  map.on('click',event=>{
    if(!mode||done)return;
    if(points.length>=2000)return;
    points.push(event.latlng);hover=null;
    if(!multiple()&&points.length===2){
      done=true;
      if(mode==='radius'){
        if(radius()>5000000){points.pop();done=false;render();summary.textContent='Escolha um raio de até 5.000 km.';return;}
        radiusInput.value=String(Number((radius()/1000).toFixed(3)));
      }
    }
    render();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&(mode||!menu.hidden)){
      event.preventDefault();closeMenu();stop();trigger.focus();
    }
  });
  return {stop};
}
