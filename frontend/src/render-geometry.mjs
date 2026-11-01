// Display-only reduction; original coordinates remain available for editing/export.
export function simplifyScreen(points,tolerance=0,closed=false){
 if(tolerance<=0||points.length<8)return points;
 const end=points.length-1,keep=new Uint8Array(points.length);keep[0]=keep[end]=1;
 const stack=[[0,end]],sq=tolerance*tolerance;
 while(stack.length){const [a,b]=stack.pop(),p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;let best=sq,index=-1;
  for(let i=a+1;i<b;i++){const v=points[i],t=len?Math.max(0,Math.min(1,((v.x-p.x)*dx+(v.y-p.y)*dy)/len)):0,d=(v.x-p.x-t*dx)**2+(v.y-p.y-t*dy)**2;if(d>best){best=d;index=i;}}
  if(index>=0){keep[index]=1;stack.push([a,index],[index,b]);}
 }
 const result=points.filter((_,i)=>keep[i]);return closed&&result.length<3?points:result;
}
export function intersectsViewport(box,size,margin=256){return box[2]>=-margin&&box[3]>=-margin&&box[0]<=size.x+margin&&box[1]<=size.y+margin;}
