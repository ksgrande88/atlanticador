// Derive a hostile ground frame from a rectangular friendly bitmap in memory.
// Preserve external amplifiers and central ink; never rotate/distort the source glyph.
const blue=(r,g,b,a)=>a>80&&b-r>=32&&b>=g-18&&b>100;
const red=(r,g,b,a)=>a>80&&r-g>=35&&r-b>=35&&r>130;
export const SYMBOL_COLORS={friendly:'#a2d7ed',hostile:'#ff8080'};
function normalizeFrame(source,pixels,width,height,frame,hostile){
 const ctx=source.getContext('2d'),match=hostile?red:blue,color=hostile?[255,128,128]:[162,215,237];
 for(let y=frame.y0;y<=frame.y1;y++)for(let x=frame.x0;x<=frame.x1;x++){const i=(y*width+x)*4;if(match(pixels.data[i],pixels.data[i+1],pixels.data[i+2],pixels.data[i+3]))pixels.data.set(color,i);}
 ctx.putImageData(pixels,0,0);return {type:'png',data:source.toDataURL('image/png'),ratio:width/height,monochrome:false,affiliation:hostile?'hostile-ground':'friendly-ground'};
}
export function hostileFrame(data,width,height){
 let x0=width,y0=height,x1=-1,y1=-1,count=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;if(red(data[i],data[i+1],data[i+2],data[i+3])){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;}}
 const w=x1-x0+1,h=y1-y0+1;if(w<12||h<12||w/h<.65||w/h>1.5||count/(w*h)<.25)return null;
 const cx=(x0+x1)/2,cy=(y0+y1)/2;let outside=0;
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=(y*width+x)*4;if(red(data[i],data[i+1],data[i+2],data[i+3])&&Math.abs(x-cx)/(w/2)+Math.abs(y-cy)/(h/2)>1.15)outside++;}
 // Reject red rectangular labels and other icons, rather than changing their shape.
 if(outside/count>.035)return null;
 return {x0,y0,x1,y1,cx,cy,w,h};
}

export async function friendlySymbol(asset){
 const image=new Image();image.src=asset.type==='svg'?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.data):asset.data;await image.decode();
 const width=image.naturalWidth,height=image.naturalHeight;if(!width||!height||width*height>16000000)return null;
 const source=document.createElement('canvas');source.width=width;source.height=height;const sourceContext=source.getContext('2d',{willReadFrequently:true});sourceContext.drawImage(image,0,0);
 const pixels=sourceContext.getImageData(0,0,width,height),frame=hostileFrame(pixels.data,width,height);if(!frame){const own=friendlyFrame(pixels.data,width,height);return own?normalizeFrame(source,pixels,width,height,own,false):null;}
 const output=document.createElement('canvas');output.width=width;output.height=height;const ctx=output.getContext('2d');ctx.drawImage(source,0,0);
 const border=Math.max(2,Math.ceil(Math.min(frame.w,frame.h)*.05)),left=Math.max(0,frame.x0-border),top=Math.max(0,frame.y0-border),right=Math.min(width,frame.x1+border+1),bottom=Math.min(height,frame.y1+border+1);
 ctx.clearRect(left,top,right-left,bottom-top);
 const fw=frame.w,fh=Math.round(frame.w*.62),fy=frame.cy-fh/2;ctx.fillStyle=SYMBOL_COLORS.friendly;ctx.fillRect(frame.x0,fy,fw,fh);ctx.strokeStyle='#111';ctx.lineWidth=Math.max(1.5,fw*.025);ctx.strokeRect(frame.x0,fy,fw,fh);
 const ink=sourceContext.createImageData(width,height);let ix0=width,iy0=height,ix1=-1,iy1=-1;
 for(let y=frame.y0;y<=frame.y1;y++)for(let x=frame.x0;x<=frame.x1;x++){
  if(Math.abs(x-frame.cx)/(frame.w/2)+Math.abs(y-frame.cy)/(frame.h/2)>.82)continue;
  const i=(y*width+x)*4,r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2],a=pixels.data[i+3];if(!a||red(r,g,b,a)||Math.max(r,g,b)>160)continue;
  ink.data.set([r,g,b,a],i);ix0=Math.min(ix0,x);ix1=Math.max(ix1,x);iy0=Math.min(iy0,y);iy1=Math.max(iy1,y);
 }
 if(ix1>=ix0){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').putImageData(ink,0,0);const iw=ix1-ix0+1,ih=iy1-iy0+1,scale=Math.min(1,fw*.82/iw,fh*.78/ih);ctx.drawImage(canvas,ix0,iy0,iw,ih,frame.cx-iw*scale/2,frame.cy-ih*scale/2,iw*scale,ih*scale);}
 return {type:'png',data:output.toDataURL('image/png'),ratio:width/height,monochrome:false,affiliation:'friendly-ground'};
}
export function friendlyFrame(data,width,height) {
  let x0=width,y0=height,x1=-1,y1=-1,count=0,blueSum=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    if(blue(data[i],data[i+1],data[i+2],data[i+3])){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;blueSum+=data[i+2];}
  }
  const w=x1-x0+1,h=y1-y0+1;
  if(w<12||h<10||count/(w*h)<.3)return null;
  const at=(x,y)=>{const i=(y*width+x)*4;return blue(data[i],data[i+1],data[i+2],data[i+3]);};
  const horizontal=y=>{let n=0;for(let x=x0;x<=x1;x++)n+=at(x,y);return n/w;};
  const vertical=x=>{let n=0;for(let y=y0;y<=y1;y++)n+=at(x,y);return n/h;};
  // A rectangle has blue nearly along every side. Do not invent a diamond from
  // round map pins, logos, air/sea frames or an unrecognized image.
  const inset=Math.max(1,Math.ceil(Math.min(w,h)*.04));
  const band=(fn,start,direction)=>Math.max(...Array.from({length:inset+1},(_,i)=>fn(start+direction*i)));
  if(band(horizontal,y0,1)<.6||band(horizontal,y1,-1)<.6||band(vertical,x0,1)<.6||band(vertical,x1,-1)<.6)return null;
  const dark=(x,y)=>{const i=(y*width+x)*4;return data[i+3]>80&&Math.max(data[i],data[i+1],data[i+2])<220;};
  const row=y=>{let n=0;for(let x=x0;x<=x1;x++)n+=dark(x,y);return n/w;};
  const col=x=>{let n=0;for(let y=y0;y<=y1;y++)n+=dark(x,y);return n/h;};
  const limit=Math.max(6,Math.ceil(Math.min(w,h)*.12));
  let left=x0,right=x1+1,top=y0,bottom=y1+1;
  for(let d=1;d<=limit&&x0-d>=0&&col(x0-d)>.35;d++)left=x0-d;
  for(let d=1;d<=limit&&x1+d<width&&col(x1+d)>.35;d++)right=x1+d+1;
  for(let d=1;d<=limit&&y0-d>=0&&row(y0-d)>.35;d++)top=y0-d;
  for(let d=1;d<=limit&&y1+d<height&&row(y1+d)>.35;d++)bottom=y1+d+1;
  const dashed=top<y0&&row(top)<.85;
  left=Math.max(0,left-1);right=Math.min(width,right+1);top=Math.max(0,top-1);bottom=Math.min(height,bottom+1);
  const staff=bottom+10<height&&[3,10].every(d=>Array.from({length:Math.max(1,x0-left+1)},(_,i)=>dark(left+i,bottom+d)).some(Boolean));
  // Include the pale outline around the old frame, so it is not copied as
  // detached horizontal/vertical strokes outside the replacement diamond.
  const halo=Math.max(2,Math.ceil(Math.min(w,h)*.03));
  left=Math.max(0,left-halo);right=Math.min(width,right+halo);top=Math.max(0,top-halo);bottom=Math.min(height,bottom+halo);
  return {x0,y0,x1,y1,left,right,top,bottom,inset,dashed,staff,blue:blueSum/count};
}
export async function hostileSymbol(asset) {
  const image=new Image();
  image.src=asset.type==='svg'?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(asset.data):asset.data;
  await image.decode();
  const width=image.naturalWidth,height=image.naturalHeight;
  if(!width||!height||width*height>16000000)return null;
  const source=document.createElement('canvas');source.width=width;source.height=height;
  const sourceContext=source.getContext('2d',{willReadFrequently:true});sourceContext.drawImage(image,0,0);
  const pixels=sourceContext.getImageData(0,0,width,height),existing=hostileFrame(pixels.data,width,height);
  if(existing)return normalizeFrame(source,pixels,width,height,existing,true);
  const frame=friendlyFrame(pixels.data,width,height);if(!frame)return null;
  const fw=frame.right-frame.left,fh=frame.bottom-frame.top;
  const diameter=Math.max(fw,fh),dx=diameter-fw,dy=diameter-fh;
  if((width+dx)*(height+dy)>16000000)return null;
  const output=document.createElement('canvas');output.width=width+dx;output.height=height+dy;
  const context=output.getContext('2d');
  // Copy text/echelon outside the frame in separate regions, moving it outward
  // only as needed to accommodate a square diamond. Side labels remain upright.
  if(frame.top)context.drawImage(source,0,0,width,frame.top,dx/2,0,width,frame.top);
  if(frame.bottom<height)context.drawImage(source,0,frame.bottom,width,height-frame.bottom,dx/2,frame.bottom+dy,width,height-frame.bottom);
  if(frame.left)context.drawImage(source,0,frame.top,frame.left,fh,0,frame.top+dy/2,frame.left,fh);
  if(frame.right<width)context.drawImage(source,frame.right,frame.top,width-frame.right,fh,frame.right+dx,frame.top+dy/2,width-frame.right,fh);
  const cx=frame.left+diameter/2,cy=frame.top+diameter/2,stroke=Math.max(1.5,Math.min(fw,fh)*.025),inset=stroke/2;
  if(frame.staff){context.beginPath();context.moveTo(frame.left+Math.max(1,frame.x0-frame.left)/2,cy);context.lineTo(frame.left+Math.max(1,frame.x0-frame.left)/2,frame.bottom+dy);context.strokeStyle='#111111';context.lineWidth=Math.max(1,frame.x0-frame.left);context.stroke();}
  context.beginPath();context.moveTo(cx,frame.top+inset);context.lineTo(frame.left+diameter-inset,cy);context.lineTo(cx,frame.top+diameter-inset);context.lineTo(frame.left+inset,cy);context.closePath();
  context.fillStyle=SYMBOL_COLORS.hostile;context.fill();context.strokeStyle='#111111';context.lineWidth=stroke;if(frame.dashed)context.setLineDash([stroke*4,stroke*3]);context.stroke();context.setLineDash([]);
  const ink=document.createElement('canvas');ink.width=width;ink.height=height;const inkContext=ink.getContext('2d');
  const imageData=inkContext.createImageData(width,height);let ix0=width,iy0=height,ix1=-1,iy1=-1;
  for(let y=frame.y0+frame.inset;y<frame.y1-frame.inset;y++)for(let x=frame.x0+frame.inset;x<frame.x1-frame.inset;x++){
    const i=(y*width+x)*4,r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2],alpha=pixels.data[i+3];
    if(!alpha||blue(r,g,b,alpha))continue;
    const tinted=b-r>4&&b>=g-18;
    const a=tinted?Math.round(alpha*Math.max(0,1-b/frame.blue)):alpha;
    if(a<8)continue;
    imageData.data[i]=tinted?0:r;imageData.data[i+1]=tinted?0:g;imageData.data[i+2]=tinted?0:b;imageData.data[i+3]=a;
    ix0=Math.min(ix0,x);ix1=Math.max(ix1,x);iy0=Math.min(iy0,y);iy1=Math.max(iy1,y);
  }
  if(ix1>=ix0){
    inkContext.putImageData(imageData,0,0);const iw=ix1-ix0+1,ih=iy1-iy0+1,scale=Math.min(1,.86*diameter/(iw+ih));
    context.drawImage(ink,ix0,iy0,iw,ih,cx-iw*scale/2,cy-ih*scale/2,iw*scale,ih*scale);
  }
  return {type:'png',data:output.toDataURL('image/png'),ratio:output.width/output.height,monochrome:false,affiliation:'hostile-ground'};
}
