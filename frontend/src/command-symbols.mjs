import {textStyle,textFonts} from './cartographic-text.mjs';
import {sanitizeSVG} from './assets.mjs';
let catalogue=null,pending;
export function loadCommandCatalogue(){return pending??=fetch('/assets/norms/catalogue.json').then(r=>{if(!r.ok)throw Error('Catálogo de normas indisponível.');return r.json();}).then(value=>(catalogue=value));}
export function commandPointAsset(id,color='#111111'){
 const symbol=catalogue?.points[id];if(!symbol)return null;
 const safe=/^#[\da-f]{6}$/i.test(color)?color:'#111111';
 return sanitizeSVG(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><g color="${safe}" fill="none" stroke="${safe}" stroke-width="2" stroke-linejoin="round">${symbol.svg}</g></svg>`);
}
export function commandPointStyle(id,color,size=36,rotation=0){const image=commandPointAsset(id,color);return image?{symbol:'image',image,calunga:false,sizeMode:'screen',screenSize:Math.max(8,Math.min(256,Number(size)||36)),size:6000,rotation:Number(rotation)||0,opacity:1,labelScale:1,labelColor:color,normAnchor:catalogue.points[id].anchor||'center',normPoint:id}:{};}

export function pathPosition(points,distance){
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);if(length&&distance<=length)return {x:a.x+(b.x-a.x)*distance/length,y:a.y+(b.y-a.y)*distance/length,angle:Math.atan2(b.y-a.y,b.x-a.x),index:i};distance-=length;}
 const a=points.at(-2),b=points.at(-1);return b&&a?{...b,angle:Math.atan2(b.y-a.y,b.x-a.x),index:points.length-1}:null;
}
export const pathLength=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
export function corridor(points,width,crossed=false){
 if(points.length<2)return [];const total=pathLength(points),head=Math.min(width*1.5,total*.3),base=pathPosition(points,Math.max(0,total-head)),end=points.at(-1),stem=[...points.slice(0,base.index),base],left=[],right=[];
 for(let i=0;i<stem.length;i++){const a=stem[Math.max(0,i-1)],b=stem[Math.min(stem.length-1,i+1)],angle=Math.atan2(b.y-a.y,b.x-a.x),factor=crossed?1-2*i/(stem.length-1):1,dx=-Math.sin(angle)*width/2*factor,dy=Math.cos(angle)*width/2*factor;left.push({x:stem[i].x+dx,y:stem[i].y+dy});right.push({x:stem[i].x-dx,y:stem[i].y-dy});}
 const nx=-Math.sin(base.angle),ny=Math.cos(base.angle),side=crossed?-1:1,a={x:base.x+nx*width*side,y:base.y+ny*width*side},b={x:base.x-nx*width*side,y:base.y-ny*width*side};return [...left,a,end,b,...right.reverse()];
}
export function paintCommandLine(svg,group,points,style){
 const kind=style.normStyle;if(!kind||kind==='plain'||points.length<2)return;
 const length=pathLength(points),color=style.color||'#111',weight=style.width||2;
 if(kind==='axis'||kind==='airborne'){const ring=corridor(points,Number(style.normWidth)||28,kind==='airborne');group.append(svg('path',{d:'M'+ring.map(p=>`${p.x},${p.y}`).join('L')+'Z',fill:'none',stroke:color,'stroke-width':weight,'stroke-dasharray':style.dash||'','pointer-events':'none',class:'command-corridor'}));return;}
 const positions=kind==='boundary'?[length/2]:Array.from({length:Math.min(300,Math.floor(length/28))},(_,i)=>(i+.5)*28);
 for(const distance of positions){const p=pathPosition(points,distance);if(!p)continue;const holder=svg('g',{transform:`translate(${p.x} ${p.y}) rotate(${p.angle*180/Math.PI})`,'pointer-events':'none'});
  if(kind==='boundary'){
   const echelon=style.normEchelon||'II';
   const halfGap=Math.max(12,Math.ceil(echelon.length*5+4));
   holder.append(
    svg('path',{d:`M${-halfGap} 0H${halfGap}`,stroke:'#fff','stroke-width':weight+5}),
    svg('text',{x:0,y:5,'text-anchor':'middle','font-size':16,fill:color},echelon),
   );
  }
  if(kind==='barrier')holder.append(svg('path',{d:'M-8 0 0-7 8 0 0 7Z',fill:'none',stroke:color,'stroke-width':weight}));
  if(kind==='ditch')holder.append(svg('path',{d:'M-7 0 0 10 7 0Z',fill:color,stroke:color,'stroke-width':1}));
  group.append(holder);
 }
}

export function readCommandStyle(value){
 const result={};if(!value||typeof value!=='object')return result;
 if(typeof value.textContent==='string'&&value.textContent.trim()&&value.textContent.length<=1000&&textFonts.includes(value.textFont)&&Number.isFinite(value.textSize)&&value.textSize>=8&&value.textSize<=120){Object.assign(result,{textBold:value.textBold===true,textSpacing:Number.isFinite(value.textSpacing)&&value.textSpacing>=.8&&value.textSpacing<=3?value.textSpacing:1.3,textOutline:['auto','none','light','dark'].includes(value.textOutline)?value.textOutline:'auto',textContent:value.textContent,textFont:value.textFont,textSize:value.textSize,color:/^#[0-9a-f]{6}$/i.test(value.color)?value.color:'#111111',opacity:Number.isFinite(value.opacity)?Math.max(0,Math.min(1,value.opacity)):1},textStyle({style:value}));}
 for(const key of ['normCommand','normRestrictions','normCeiling','normSeparation','normType','normGDHStart','normGDHEnd','normEchelon','normSideA','normSideB'])if(typeof value[key]==='string')result[key]=value[key].slice(0,80);
 for(const [key,min,max]of [['stretchX',.001,1000],['stretchY',.001,1000],['normWidth',4,200],['normSize',8,256],['normRotation',-3600,3600],['labelFont',8,40],['labelSpacing',40,2000],['labelX',-5000,5000],['labelY',-5000,5000]])if(Number.isFinite(value[key])&&value[key]>=min&&value[key]<=max)result[key]=value[key];
 if(['plain','boundary','axis','airborne','barrier','ditch'].includes(value.normStyle))result.normStyle=value.normStyle;
 if(['nucleus','objective'].includes(value.normArea))result.normArea=value.normArea;
 if(['single','cross'].includes(value.normHatch))result.normHatch=value.normHatch;
 if(['ends','center','repeat'].includes(value.labelPlacement))result.labelPlacement=value.labelPlacement;
 if(typeof value.normFire==='boolean')result.normFire=value.normFire;
 if(typeof value.cartographicLabel==='boolean')result.cartographicLabel=value.cartographicLabel;
 if(Array.isArray(value.labelPosition)&&value.labelPosition.length===2&&value.labelPosition.every(Number.isFinite)&&Math.abs(value.labelPosition[0])<=180&&Math.abs(value.labelPosition[1])<=90)result.labelPosition=value.labelPosition;
 return result;
}

export function commandAreaPresentation(style,name=''){
 const legacyNucleus=/^(?:I{1,3}|•••)$/.test(style.normType||'')&&style.normType===style.normEchelon;
 const nucleus=style.normArea==='nucleus'||legacyNucleus;
 const objective=style.normArea==='objective'||style.normType==='O'&&/^Objetivo\b/i.test(name);
 return {echelon:nucleus?style.normEchelon||style.normType:null,type:nucleus||objective?'':style.normType||''};
}
export function paintAreaEchelon(svg,group,points,style,name){
 const {echelon}=commandAreaPresentation(style,name);if(!echelon||!points.length)return;
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=(Math.min(...xs)+Math.max(...xs))/2,y=Math.min(...ys)-16;
 const badge=svg('g',{class:'command-echelon','data-echelon':echelon,'pointer-events':'none'});
 if(echelon==='•••')for(const dx of [-9,0,9])badge.append(svg('circle',{cx:x+dx,cy:y,r:3.1,fill:style.color}));
 else for(let i=0;i<echelon.length;i++){const px=x+(i-(echelon.length-1)/2)*7;badge.append(svg('path',{d:`M${px} ${y-7}V${y+7}`,stroke:style.color,'stroke-width':2.8,'stroke-linecap':'square'}));}
 group.append(badge);
}

export function commandLabelLines(style,name=''){
 const type=commandAreaPresentation(style,name).type,heading=style.normFire?type||name:[type,name].filter(Boolean).join(' ');
 return [heading,...(style.normCommand?[style.normCommand]:[]),...(style.normGDHStart?['GDH Ini '+style.normGDHStart]:[]),...(style.normGDHEnd?['GDH Fim '+style.normGDHEnd]:[]),...(style.normRestrictions?[style.normRestrictions]:[]),...(style.normCeiling?['Teto '+style.normCeiling+' pés']:[]),...(style.normSeparation?['Separação '+style.normSeparation+' pés']:[])];
}
