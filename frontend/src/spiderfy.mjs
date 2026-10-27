// Screen-space separation only: source positions and geometry are never rewritten.
export function overlappingPoints(points, key) {
  const eligible=points.filter(p=>p.visible!==false&&(p.opacity??1)>0&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.width>0&&p.height>0);
  const target=eligible.find(p=>p.key===key);
  if(!target)return [];
  return eligible.filter(p=>Math.abs(p.x-target.x)<=Math.max(32,(p.width+target.width)/2+8)&&Math.abs(p.y-target.y)<=Math.max(32,(p.height+target.height)/2+8));
}

// A proper crossing excludes shared/coincident origins and collinear leaders.
function crosses(a,b,c,d) {
  const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  return side(a,b,c)*side(a,b,d)<-1e-8 && side(c,d,a)*side(c,d,b)<-1e-8;
}

export function spiderLayout(points,{width,height,left=18,right=18,top=34,bottom=30}) {
  if(points.length<2)return new Map();
  const average=axis=>points.reduce((sum,p)=>sum+p[axis],0)/points.length;
  const origin={x:average('x'),y:average('y')},count=points.length;
  const glyph=Math.max(...points.map(p=>Math.max(p.width,p.height))),spacing=glyph+20;
  // All groups use 360/N sectors; chord spacing keeps neighboring symbols apart.
  const radius=Math.max(45,spacing/(2*Math.sin(Math.PI/count)));
  const relative=points.map((_,i)=>({x:Math.cos(2*Math.PI*i/count)*radius,y:Math.sin(2*Math.PI*i/count)*radius}));
  const minX=Math.min(...relative.map(p=>p.x))-glyph/2-8,maxX=Math.max(...relative.map(p=>p.x))+glyph/2+8;
  const minY=Math.min(...relative.map(p=>p.y))-glyph/2-8,maxY=Math.max(...relative.map(p=>p.y))+glyph/2+25;
  const availableWidth=Math.max(32,width-left-right),availableHeight=Math.max(32,height-top-bottom);
  const scale=Math.min(1,availableWidth/(maxX-minX),availableHeight/(maxY-minY));
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
  const cx=clamp(origin.x,left-minX*scale,width-right-maxX*scale);
  const cy=clamp(origin.y,top-minY*scale,height-bottom-maxY*scale);
  const slots=relative.map(p=>({x:cx+p.x*scale,y:cy+p.y*scale,scale}));
  const angle=p=>(Math.atan2(p.y-origin.y,p.x-origin.x)+2*Math.PI)%(2*Math.PI);
  // Stable ties are necessary when multiple symbols share exactly one coordinate.
  const ordered=[...points].sort((a,b)=>angle(a)-angle(b)||Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||String(a.key).localeCompare(String(b.key)));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // Preserve circular order, selecting the rotation with the shortest leaders.
  let bestOffset=0,bestCost=Infinity;
  for(let offset=0;offset<count;offset++) {
    const cost=ordered.reduce((sum,p,i)=>sum+distance(p,slots[(i+offset)%count]),0);
    if(cost<bestCost-1e-8){bestCost=cost;bestOffset=offset;}
  }
  const assigned=ordered.map((_,i)=>slots[(i+bestOffset)%count]);
  // Different distances from the centroid or fitting near an edge can still
  // cross leaders. Uncross those pairs only when the total length decreases.
  for(let pass=0;pass<Math.min(count,16);pass++) {
    let changed=false;
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++) {
      if(!crosses(ordered[i],assigned[i],ordered[j],assigned[j]))continue;
      const current=distance(ordered[i],assigned[i])+distance(ordered[j],assigned[j]);
      const swapped=distance(ordered[i],assigned[j])+distance(ordered[j],assigned[i]);
      if(swapped<current-1e-8){[assigned[i],assigned[j]]=[assigned[j],assigned[i]];changed=true;}
    }
    if(!changed)break;
  }
  const result=new Map(ordered.map((p,i)=>[p.key,assigned[i]]));
  return new Map(points.map(p=>[p.key,result.get(p.key)]));
}
