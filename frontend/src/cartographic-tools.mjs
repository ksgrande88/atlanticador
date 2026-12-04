// Geographic editing uses Web Mercator consistently with the working map.
const R=6378137,rad=Math.PI/180;
export const mercator=([x,y])=>[R*x*rad,R*Math.log(Math.tan(Math.PI/4+y*rad/2))];
export const geographic=([x,y])=>[x/R/rad,(2*Math.atan(Math.exp(y/R))-Math.PI/2)/rad];
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
export function bezierPoint(a,b,c,d,t){const u=1-t;return a.map((v,k)=>u*u*u*v+3*u*u*t*b[k]+3*u*t*t*c[k]+t*t*t*d[k]);}
export function curveDrawing(item){
 const out=structuredClone(item);out.style.smooth=false;out.controls={};delete out.circle;
 const points=out.coordinates.map(mercator),closed=out.kind==='area';
 points.forEach((p,i)=>{const a=points[i-1]||(closed?points.at(-1):null),b=points[i+1]||(closed?points[0]:null),incoming=a?p.map((x,k)=>x-a[k]):null,outgoing=b?b.map((x,k)=>x-p[k]):null,la=incoming?Math.hypot(...incoming):0,lb=outgoing?Math.hypot(...outgoing):0;
  // Bisect unit directions and cap by the shorter adjacent edge. Unequal
  // segment lengths must not create loops at a tight corner.
  let direction=a&&b?p.map((_,k)=>(la?incoming[k]/la:0)+(lb?outgoing[k]/lb:0)):(incoming||outgoing||[0,0]);const length=Math.hypot(...direction),reach=(a&&b?Math.min(la,lb):Math.max(la,lb))/3,v=direction.map(x=>length>1e-9?x/length*reach:0);
  out.controls[i]={in:geographic(p.map((x,k)=>x-v[k])),out:geographic(p.map((x,k)=>x+v[k]))};});return out;
}
// Round corners with quadratic midpoint spans, represented as cubic segments
// so cutting, export and vertex editing all use the same geographic curve.
export function smoothingGeometry(item){const value={smooth:!!item.style.smooth};for(const key of ['coordinates','holes','controls','circle'])if(item[key]!==undefined)value[key]=structuredClone(item[key]);return value;}
export function toggleSmoothing(item){
 if(item.smoothingOriginal){const out=structuredClone(item),original=out.smoothingOriginal;for(const key of ['coordinates','holes','controls','circle']){if(original[key]===undefined)delete out[key];else out[key]=structuredClone(original[key]);}out.style.smooth=original.smooth;delete out.smoothingOriginal;return out;}
 const out=smoothDrawing(item);out.smoothingOriginal=smoothingGeometry(item);return out;
}
export function smoothDrawing(item){
 const out=structuredClone(item);delete out.circle;out.style.smooth=false;out.controls={};
 const p=item.coordinates.map(mercator),closed=item.kind==='area';if(p.length<3)return structuredClone(item);
 const knots=[],spans=[];
 if(closed){knots.push(mix(p.at(-1),p[0],.5));for(let i=0;i<p.length;i++){spans.push(p[i]);if(i<p.length-1)knots.push(mix(p[i],p[i+1],.5));}}
 else{knots.push(p[0],mix(p[0],p[1],.5));spans.push(null);for(let i=1;i<p.length-1;i++){spans.push(p[i]);knots.push(mix(p[i],p[i+1],.5));}spans.push(null);knots.push(p.at(-1));}
 out.coordinates=knots.map(geographic);
 spans.forEach((control,i)=>{if(!control)return;const next=(i+1)%knots.length;out.controls[i]={...out.controls[i],out:geographic(mix(knots[i],control,2/3))};out.controls[next]={...out.controls[next],in:geographic(mix(knots[next],control,2/3))};});
 return out;
}
export function sampledPath(item,steps=16){
 const points=item.coordinates;if(!item.controls||!Object.keys(item.controls).length)return points.map(p=>[...p]);
 const result=[[...points[0]]],count=points.length-(item.kind==='area'?0:1),curved=Array.from({length:count},(_,i)=>!!(item.controls[i]?.out||item.controls[(i+1)%points.length]?.in)).filter(Boolean).length,budget=2000-(item.holes||[]).reduce((sum,r)=>sum+r.length,0),curveSteps=Math.max(1,Math.min(steps,Math.floor((budget-1-(count-curved))/Math.max(1,curved))));
 for(let i=0;i<count;i++){const next=(i+1)%points.length,a=mercator(points[i]),d=mercator(points[next]),b=mercator(item.controls[i]?.out||points[i]),c=mercator(item.controls[next]?.in||points[next]);
  const n=item.controls[i]?.out||item.controls[next]?.in?curveSteps:1;for(let j=1;j<=n;j++)result.push(geographic(bezierPoint(a,b,c,d,j/n)));
 }
 if(item.kind==='area')result.pop();return result;
}
export function nearestCurve(item,point,project=p=>p){
 const q=project(point);let best=null;const points=item.coordinates,count=points.length-(item.kind==='area'?0:1);
 for(let i=0;i<count;i++){const next=(i+1)%points.length,a=mercator(points[i]),b=mercator(item.controls?.[i]?.out||points[i]),c=mercator(item.controls?.[next]?.in||points[next]),d=mercator(points[next]);
  const n=item.controls?.[i]?.out||item.controls?.[next]?.in?64:1;
  if(n===1){const p0=project(points[i]),p1=project(points[next]),v=p1.map((x,k)=>x-p0[k]),den=v[0]**2+v[1]**2,t=den?Math.max(0,Math.min(1,((q[0]-p0[0])*v[0]+(q[1]-p0[1])*v[1])/den)):0,coord=geographic(mix(a,d,t)),p=project(coord),distance=Math.hypot(p[0]-q[0],p[1]-q[1]);if(!best||distance<best.distance)best={index:i,t,distance,coord};continue;}
  for(let j=0;j<n;j++){const t0=j/n,t1=(j+1)/n,p0=project(geographic(bezierPoint(a,b,c,d,t0))),p1=project(geographic(bezierPoint(a,b,c,d,t1))),v=p1.map((x,k)=>x-p0[k]),den=v[0]**2+v[1]**2,f=den?Math.max(0,Math.min(1,((q[0]-p0[0])*v[0]+(q[1]-p0[1])*v[1])/den)):0,t=t0+(t1-t0)*f,p=project(geographic(bezierPoint(a,b,c,d,t))),distance=Math.hypot(p[0]-q[0],p[1]-q[1]);
   if(!best||distance<best.distance)best={index:i,t,distance,coord:geographic(bezierPoint(a,b,c,d,t))};
  }
 }return best;
}
export function curveSegmentPoint(item,index,t=.5){
 const next=(index+1)%item.coordinates.length,a=mercator(item.coordinates[index]),d=mercator(item.coordinates[next]);
 if(!item.controls?.[index]?.out&&!item.controls?.[next]?.in)return geographic(mix(a,d,t));
 return geographic(bezierPoint(a,mercator(item.controls?.[index]?.out||item.coordinates[index]),mercator(item.controls?.[next]?.in||item.coordinates[next]),d,t));
}
export function insertCurveVertex(item,at){
 const result=structuredClone(item),i=at.index,next=(i+1)%item.coordinates.length,t=at.t;
 if(t<1e-6||t>1-1e-6)throw Error('Escolha uma posição no interior da aresta.');
 const a=mercator(item.coordinates[i]),b=mercator(item.controls?.[i]?.out||item.coordinates[i]),c=mercator(item.controls?.[next]?.in||item.coordinates[next]),d=mercator(item.coordinates[next]);
 const ab=mix(a,b,t),bc=mix(b,c,t),cd=mix(c,d,t),abc=mix(ab,bc,t),bcd=mix(bc,cd,t),p=item.controls?.[i]?.out||item.controls?.[next]?.in?mix(abc,bcd,t):mix(a,d,t);
 result.coordinates.splice(i+1,0,geographic(p));const controls={};for(const [key,value]of Object.entries(item.controls||{}))controls[Number(key)>i?Number(key)+1:Number(key)]=structuredClone(value);
 if(item.controls?.[i]?.out||item.controls?.[next]?.in){controls[i]={...controls[i],out:geographic(ab)};const ni=next===0?0:next+1;controls[ni]={...controls[ni],in:geographic(cd)};controls[i+1]={in:geographic(abc),out:geographic(bcd)};}
 result.controls=controls;return result;
}
export function cutCurve(item,at){
 if(item.kind==='area'||item.kind==='point')throw Error('Escolha uma linha para cortar.');
 const boundary=at.t<1e-6?at.index:at.t>1-1e-6?at.index+1:null;
 if(boundary===0||boundary===item.coordinates.length-1)throw Error('Escolha um ponto entre as extremidades da linha.');
 const inserted=boundary===null?insertCurveVertex(item,at):structuredClone(item),split=boundary??at.index+1;
 return [inserted.coordinates.slice(0,split+1),inserted.coordinates.slice(split)].map((coordinates,part)=>{
  const controls={};for(const [key,value]of Object.entries(inserted.controls||{})){const k=Number(key);if(part===0?k<=split:k>=split)controls[part?k-split:k]=structuredClone(value);}
  const piece={...structuredClone(item),coordinates,controls,name:item.name.slice(0,110)+' · '+(part+1)};if(piece.smoothingOriginal)piece.smoothingOriginal={coordinates:structuredClone(coordinates),controls:{},smooth:false};return piece;
 });
}
export function trimCurve(item,first,second){
 const rank=a=>a.index+a.t;if(Math.abs(rank(first)-rank(second))<1e-5)throw Error('Indique dois cortes distintos.');
 const [a,b]=rank(first)<rank(second)?[first,second]:[second,first];
 // Cut the later section first so the earlier segment index remains stable.
 const [left,right]=cutCurve(item,b),[before]=cutCurve(left,a.index===b.index?{...a,t:a.t/b.t}:a);return [before,right];
}
export function moveVertex(item,index,coord,ring=0){
 delete item.circle;const target=ring?item.holes[ring-1]:item.coordinates,old=target[index],delta=coord.map((v,k)=>v-old[k]);target[index]=[...coord];
 if(!ring&&item.controls?.[index])for(const key of ['in','out'])if(item.controls[index][key])item.controls[index][key]=item.controls[index][key].map((v,k)=>v+delta[k]);
}
export function snapCoordinate(coord,items,project,{exclude=null,threshold=12}={}){
 const q=project(coord);let result=coord,distance=threshold;
 for(const item of items)for(const [ring,points]of [item.coordinates,...item.holes||[]].entries())for(let i=0;i<points.length;i++){
  if(exclude?.(item.id,ring,i))continue;const p=project(points[i]),d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<distance){distance=d;result=[...points[i]];}
 }return result;
}
export function intersectSegments(a,b,c,d){const cross=(u,v)=>u[0]*v[1]-u[1]*v[0],r=b.map((x,k)=>x-a[k]),s=d.map((x,k)=>x-c[k]),den=cross(r,s);if(Math.abs(den)<1e-12)return null;const ca=c.map((x,k)=>x-a[k]),t=cross(ca,s)/den,u=cross(ca,r)/den;return t>=0&&t<=1&&u>=0&&u<=1?mix(a,b,t):null;}
export function pathIntersectsBox(points,box,closed=false){
 const [x0,y0,x1,y1]=box,inside=p=>p[0]>=x0&&p[0]<=x1&&p[1]>=y0&&p[1]<=y1;
 if(points.some(inside))return true;const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
 for(let i=0;i<points.length-(closed?0:1);i++)for(let j=0;j<4;j++)if(intersectSegments(points[i],points[(i+1)%points.length],corners[j],corners[(j+1)%4]))return true;
 if(closed){let yes=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a[1]>y0)!==(b[1]>y0)&&x0<(b[0]-a[0])*(y0-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}return false;
}
export function combineAreas(items,operator,clipping){
 if(items.length<2||items.some(x=>x.kind!=='area')||new Set(items.map(x=>x.source)).size!==1)throw Error('Selecione pelo menos duas áreas de um mesmo partido.');
 const geometries=items.map(item=>[sampledPath(item),...item.holes||[]].map(r=>[...r,[...r[0]]]));
 const polygons=clipping[operator](...geometries);if(!polygons.length)throw Error('A operação não deixou área. Os originais foram preservados.');
 return polygons.map((polygon,i)=>({...structuredClone(items[0]),coordinates:polygon[0].slice(0,-1),holes:polygon.slice(1).map(r=>r.slice(0,-1)),controls:{},circle:undefined,style:{...items[0].style,smooth:false},name:({union:'União',difference:'Subtração',intersection:'Intersecção'}[operator])+' '+(i+1)}));
}

export function reverseDrawing(item){const result=structuredClone(item),count=item.coordinates.length;result.coordinates.reverse();result.controls={};for(const [key,value]of Object.entries(item.controls||{}))result.controls[count-1-Number(key)]={...(value.out?{in:value.out}:{}),...(value.in?{out:value.in}:{})};return result;}
