import {sampledPath} from './cartographic-tools.mjs';
import {transformDrawing,validateDrawing} from './cartographic-geometry.mjs';

export function rotationCentroid(items){
 const visiblePoints=item=>item.kind==='point'?[item.visual||item.coordinates[0]]:sampledPath(item);
 if(items.length>1){const points=items.flatMap(visiblePoints);return[(Math.min(...points.map(p=>p[0]))+Math.max(...points.map(p=>p[0])))/2,(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2];}
 const item=items[0],points=visiblePoints(item);if(item.kind==='point')return[...points[0]];
 if(item.kind==='area'){
  const origin=points[0];let sx=0,sy=0,mass=0;
  for(const [i,ring]of [points,...item.holes||[]].entries()){let cross=0,x=0,y=0;for(let j=0;j<ring.length;j++){const aa=ring[j],bb=ring[(j+1)%ring.length],a=[aa[0]-origin[0],aa[1]-origin[1]],b=[bb[0]-origin[0],bb[1]-origin[1]],c=a[0]*b[1]-b[0]*a[1];cross+=c;x+=(a[0]+b[0])*c;y+=(a[1]+b[1])*c;}if(Math.abs(cross)>1e-16){const weight=Math.abs(cross)*(i?-1:1);sx+=x/(3*cross)*weight;sy+=y/(3*cross)*weight;mass+=weight;}}
  if(mass>1e-16)return[origin[0]+sx/mass,origin[1]+sy/mass];
 }
 let length=0,x=0,y=0;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],weight=Math.hypot((b[0]-a[0])*Math.cos((a[1]+b[1])/2*Math.PI/180),b[1]-a[1]);length+=weight;x+=(a[0]+b[0])/2*weight;y+=(a[1]+b[1])/2*weight;}
 return length?[x/length,y/length]:[...points[0]];
}

export function startManualRotation({map,items,onPreview,onStart,onCommit,onCancel,onError}){
 const container=map.getContainer(),root=document.createElement('div');root.className='cartographic-rotation';container.append(root);container.classList.add('cartographic-rotating');
 const wasDragging=map.dragging.enabled(),wasDouble=map.doubleClickZoom.enabled();map.dragging.disable();map.doubleClickZoom.disable();
 let pivot=rotationCentroid(items),drag=null,closed=false,corners=null;
 const ns='http://www.w3.org/2000/svg',frame=document.createElementNS(ns,'svg');frame.classList.add('cartographic-rotation-frame');root.append(frame);
 const outlines=['#fff','#000'].map((stroke,i)=>{const polygon=document.createElementNS(ns,'polygon');for(const[key,value]of Object.entries({fill:'none',stroke,'stroke-width':i?2.5:6,'stroke-dasharray':'10 6','stroke-linejoin':'round'}))polygon.setAttribute(key,value);frame.append(polygon);return polygon;});
 const project=p=>map.latLngToContainerPoint([p[1],p[0]]),coord=p=>{const q=map.containerPointToLatLng(p);return[q.lng,q.lat];};
 function handle(label,kind){const b=document.createElement('button');b.type='button';b.className='cartographic-rotation-handle '+(kind==='pivot'?'is-pivot':'');b.setAttribute('aria-label',label);b.title=label;if(kind==='pivot')b.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="8" fill="none" stroke="white" stroke-width="5"/><path d="M14 3v22M3 14h22" stroke="white" stroke-width="5"/><circle cx="14" cy="14" r="8" fill="none" stroke="#16283d" stroke-width="2"/><path d="M14 3v22M3 14h22" stroke="#16283d" stroke-width="2"/></svg>';else b.innerHTML='<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M5 24A19 19 0 0 1 24 5M17 2l7 3-3 7M2 17l3 7 7-3" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 24A19 19 0 0 1 24 5M17 2l7 3-3 7M2 17l3 7 7-3" fill="none" stroke="#16283d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';b.onpointerdown=e=>{e.preventDefault();e.stopPropagation();if(e.button!==0)return;const bounds=container.getBoundingClientRect(),p=project(pivot);drag={kind,corners:structuredClone(corners),before:structuredClone(items),snapshot:onStart(),pivot:[...pivot],start:Math.atan2(e.clientY-bounds.top-p.y,e.clientX-bounds.left-p.x),angle:0};};root.append(b);return b;}
 const knobs=['superior esquerdo','superior direito','inferior direito','inferior esquerdo'].map((side,i)=>{const b=handle('Girar pelo vértice '+side,'rotate');b.querySelector('svg').style.transform=`rotate(${i*90}deg)`;return b;}),center=handle('Mover centro de giro','pivot');
 function render(){if(closed)return;
 if(!corners){const points=items.flatMap(item=>(item.kind==='point'?[item.visual||item.coordinates[0]]:sampledPath(item)).map(project)),xs=points.map(p=>p.x),ys=points.map(p=>p.y);let left=Math.min(...xs)-12,right=Math.max(...xs)+12,top=Math.min(...ys)-12,bottom=Math.max(...ys)+12;
 if(right-left<56){const x=(left+right)/2;left=x-28;right=x+28;}if(bottom-top<56){const y=(top+bottom)/2;top=y-28;bottom=y+28;}
 corners=[[left,top],[right,top],[right,bottom],[left,bottom]].map(coord);
 }
 const positions=corners.map(project),points=positions.map(p=>p.x+','+p.y).join(' ');for(const outline of outlines)outline.setAttribute('points',points);
 const direction=Math.atan2(positions[1].y-positions[0].y,positions[1].x-positions[0].x)*180/Math.PI;knobs.forEach((b,i)=>b.querySelector('svg').style.transform=`rotate(${direction+i*90}deg)`);
 const p=project(pivot);[...knobs,center].forEach((b,i)=>{const point=i<4?positions[i]:p;Object.assign(b.style,{left:point.x+'px',top:point.y+'px'});});
 }

 function move(e){if(!drag)return;e.preventDefault();const bounds=container.getBoundingClientRect(),x=e.clientX-bounds.left,y=e.clientY-bounds.top;
 if(drag.kind==='pivot'){pivot=coord([x,y]);render();return;}
 const p=project(drag.pivot);drag.angle=-(Math.atan2(y-p.y,x-p.x)-drag.start)*180/Math.PI;
 try{const transformed=drag.before.map(item=>transformDrawing(item,{angle:drag.angle,origin:drag.pivot}));const nextCorners=transformDrawing({kind:'area',name:'Moldura de giro',coordinates:drag.corners,style:{}},{angle:drag.angle,origin:drag.pivot}).coordinates;items.forEach((item,i)=>Object.assign(item,transformed[i]));corners=nextCorners;onPreview();render();}catch(error){onError(error);}
 }
 function up(e){if(!drag)return;const previous=drag;drag=null;
 if(e.type==='pointercancel'){items.forEach((item,i)=>Object.assign(item,previous.before[i]));pivot=previous.pivot;corners=previous.corners;onCancel();render();return;}
 if(previous.kind==='rotate'&&Math.abs(previous.angle)>1e-6){try{items.forEach(validateDrawing);onCommit(previous.snapshot);}catch(error){items.forEach((item,i)=>Object.assign(item,previous.before[i]));corners=previous.corners;onPreview();onError(error);}}render();
 }
 document.addEventListener('pointermove',move,{passive:false});document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);map.on('move zoom',render);render();
 return ()=>{if(closed)return;if(drag){items.forEach((item,i)=>Object.assign(item,drag.before[i]));onCancel();drag=null;}closed=true;root.remove();container.classList.remove('cartographic-rotating');document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);map.off('move zoom',render);if(wasDragging)map.dragging.enable();if(wasDouble)map.doubleClickZoom.enable();};
}
