import { vertex } from './scene.mjs';
export const distance2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2;
export function nearestOnSegment(p,a,b) {
  const d = distance2(a,b), t = d ? Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/d)) : 0;
  return { x:a.x+t*(b.x-a.x), y:a.y+t*(b.y-a.y) };
}
export function snapPoint(point, features, project, unproject, exclude = [], tolerance = 12) {
  let best = tolerance**2, result = null;
  for (const f of features) for (const ring of f.rings || [f.vertices]) {
    const pts = ring.map(v => project(v.coord));
    for (let i=0;i<ring.length;i++) {
      if (!exclude.includes(ring[i].id) && distance2(point,pts[i]) < best) { best=distance2(point,pts[i]); result=pts[i]; }
      const j=(i+1)%ring.length;
      if (!f.pointsOnly && (f.rings || i<ring.length-1) && !exclude.includes(ring[i].id) && !exclude.includes(ring[j].id)) {
        const p=nearestOnSegment(point,pts[i],pts[j]);
        if(distance2(point,p)<best) {best=distance2(point,p);result=p;}
      }
    }
  }
  return result ? unproject(result) : unproject(point);
}
export function validCoords(coords, type) {
  const unique = new Set(coords.map(c=>c.join(',')));
  if (unique.size < (type==='area'?3:type==='line'?2:1)) throw Error('Inclua mais pontos distintos antes de concluir.');
  if (coords.some(c=>!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[1])>85||Math.abs(c[0])>180)) throw Error('Coordenadas inválidas.');
  if(type==='area') {
    const area=coords.reduce((a,c,i)=>{const d=coords[(i+1)%coords.length];return a+c[0]*d[1]-d[0]*c[1]},0);
    if(Math.abs(area)<1e-12) throw Error('A área não pode ser uma linha.');
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    for(let i=0;i<coords.length;i++)for(let j=i+2;j<coords.length;j++) {
      if(i===0&&j===coords.length-1)continue;
      const a=coords[i],b=coords[(i+1)%coords.length],c=coords[j],d=coords[(j+1)%coords.length];
      if(cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0)throw Error('A área se cruza. Ajuste os vértices.');
    }
  }
  return true;
}
export function addTwist(feature, chosenId) {
  const list=feature.vertices;
  if(list.length<2)throw Error('O envolvimento requer uma linha.');
  let i=list.findIndex(v=>v.id===chosenId);if(i<0)i=0;
  // Near the end, fit inside the final segment rather than extending the path.
  if(i>=list.length-2) i=Math.max(0,list.length-2);
  while(list.length-i<3) {
    const a=list[i].coord,b=list[i+1].coord;
    list.splice(i+1,0,vertex([(a[0]+b[0])/2,(a[1]+b[1])/2]));
  }
  feature.twist=list.slice(i,i+3).map(v=>v.id);
}
export function pathD(points, smooth=false, close=false) {
  if(!points.length)return '';
  const fmt=p=>`${p.x.toFixed(2)},${p.y.toFixed(2)}`;
  if(!smooth||points.length<3)return `M${points.map(fmt).join('L')}${close?'Z':''}`;
  let d=`M${fmt(points[0])}`;
  const list=close?[...points,points[0],points[1]]:points;
  for(let i=1;i<list.length-1;i++) {
    const mid={x:(list[i].x+list[i+1].x)/2,y:(list[i].y+list[i+1].y)/2};
    d+=`Q${fmt(list[i])} ${fmt(mid)}`;
  }
  return d+(close?'Z':`L${fmt(points.at(-1))}`);
}
export function insideBox(points, box) { return points.length>0&&points.every(p=>p.x>=box.x&&p.x<=box.x+box.w&&p.y>=box.y&&p.y<=box.y+box.h); }
export function unionAreas(features, union) {
  if(features.length<2)throw Error('Selecione pelo menos duas áreas.');
  if(new Set(features.map(f=>f.layerId)).size!==1)throw Error('Unir exige áreas da mesma camada.');
  const inputs=features.map(f=>f.rings.map(r=>[...r.map(v=>v.coord),r[0].coord]));
  const result=union(...inputs);
  if(result.length!==1)throw Error('As áreas precisam se encostar por uma borda ou se sobrepor; partes desconectadas não são unidas.');
  return result[0].map(ring=>ring.slice(0,-1).map(vertex));
}
