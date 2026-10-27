// Screen-space separation only: source positions and geometry are never rewritten.
export function overlappingPoints(points, key) {
  const eligible=points.filter(p=>p.visible!==false&&(p.opacity??1)>0&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.width>0&&p.height>0);
  const target=eligible.find(p=>p.key===key);
  if(!target)return [];
  return eligible.filter(p=>Math.abs(p.x-target.x)<=Math.max(32,(p.width+target.width)/2+8)&&Math.abs(p.y-target.y)<=Math.max(32,(p.height+target.height)/2+8));
}

export function spiderLayout(points,{width,height,left=18,right=18,top=34,bottom=30}) {
  if(points.length<2)return new Map();
  const glyph=Math.max(...points.map(p=>Math.max(p.width,p.height))),spacing=glyph+20;
  let radius=points.length<=12?Math.max(45,spacing*points.length/(2*Math.PI)):spacing*.65,angle=-Math.PI/2;
  const relative=points.map((p,index)=>{
    if(points.length<=12){const a=angle+2*Math.PI*index/points.length;return {key:p.key,x:Math.cos(a)*radius,y:Math.sin(a)*radius};}
    const result={key:p.key,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius};
    const increment=spacing/radius;angle+=increment;radius+=spacing*increment/(2*Math.PI);return result;
  });
  const minX=Math.min(...relative.map(p=>p.x))-glyph/2-8,maxX=Math.max(...relative.map(p=>p.x))+glyph/2+8;
  const minY=Math.min(...relative.map(p=>p.y))-glyph/2-8,maxY=Math.max(...relative.map(p=>p.y))+glyph/2+25;
  const availableWidth=Math.max(32,width-left-right),availableHeight=Math.max(32,height-top-bottom);
  const scale=Math.min(1,availableWidth/(maxX-minX),availableHeight/(maxY-minY));
  const average=axis=>points.reduce((sum,p)=>sum+p[axis],0)/points.length;
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
  const cx=clamp(average('x'),left-minX*scale,width-right-maxX*scale);
  const cy=clamp(average('y'),top-minY*scale,height-bottom-maxY*scale);
  return new Map(relative.map(p=>[p.key,{x:cx+p.x*scale,y:cy+p.y*scale,scale}]));
}
